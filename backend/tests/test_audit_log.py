from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker

from app.api.routes.tickets import router as tickets_router
from app.core.dependencies import get_current_user
from app.db.database import Base, get_db
from app.models.audit_log import AuditLog
from app.models.ticket import Ticket
from app.models.user import User


def create_app(session_factory, actor_state):
    app = FastAPI()
    app.include_router(tickets_router)

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: actor_state["user"]
    return app


@pytest.fixture
def audit_environment(tmp_path):
    database_url = URL.create(
        "sqlite",
        database=str(tmp_path / "audit_test.db"),
    )
    engine = create_engine(
        database_url,
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)

    with session_factory() as db:
        student = User(
            full_name="Test Student",
            email="student@example.test",
            usn="TEST001",
            hashed_password="unused",
            role="student",
        )
        admin = User(
            full_name="Test Admin",
            email="admin@example.test",
            usn=None,
            hashed_password="unused",
            role="admin",
        )
        db.add_all([student, admin])
        db.commit()
        student_actor = SimpleNamespace(id=student.id, role="student")
        admin_actor = SimpleNamespace(id=admin.id, role="admin")

    actor_state = {"user": student_actor}
    yield {
        "actor_state": actor_state,
        "database_url": database_url,
        "engine": engine,
        "session_factory": session_factory,
        "student": student_actor,
        "admin": admin_actor,
    }
    engine.dispose()


def create_ticket(client):
    response = client.post(
        "/tickets/",
        json={
            "category": "fees",
            "subject": "Payment portal issue",
            "description": "The payment page reports a failure.",
            "ai_summary": "Visible failure message; payment not verified.",
        },
    )
    assert response.status_code == 201
    return response.json()


def test_ticket_creation_audit_persists_after_database_restart(
    audit_environment,
):
    setup = audit_environment
    app = create_app(setup["session_factory"], setup["actor_state"])

    with TestClient(app) as client:
        ticket = create_ticket(client)
        assert client.get("/tickets/my").status_code == 200

        setup["actor_state"]["user"] = setup["admin"]
        response = client.get("/tickets/admin/audit")
        assert response.status_code == 200
        created_entry = next(
            entry
            for entry in response.json()
            if entry["action_type"] == "ticket.created"
        )
        assert created_entry["actor_id"] == setup["student"].id
        assert created_entry["actor_role"] == "student"
        assert created_entry["ticket_id"] == ticket["id"]
        assert created_entry["ticket_number"] == ticket["ticket_number"]
        assert created_entry["new_value"] == "open"

    setup["engine"].dispose()
    restarted_engine = create_engine(
        setup["database_url"],
        connect_args={"check_same_thread": False},
    )
    restarted_session_factory = sessionmaker(
        bind=restarted_engine,
        expire_on_commit=False,
    )

    try:
        restarted_app = create_app(
            restarted_session_factory,
            setup["actor_state"],
        )
        with TestClient(restarted_app) as restarted_client:
            response = restarted_client.get("/tickets/admin/audit")
            assert response.status_code == 200
            assert any(
                entry["action_type"] == "ticket.created"
                for entry in response.json()
            )
    finally:
        restarted_engine.dispose()


def test_ticket_status_and_response_changes_are_audited(audit_environment):
    setup = audit_environment
    app = create_app(setup["session_factory"], setup["actor_state"])

    with TestClient(app) as client:
        ticket = create_ticket(client)
        setup["actor_state"]["user"] = setup["admin"]

        response = client.patch(
            f"/tickets/admin/{ticket['id']}",
            json={
                "status": "resolved",
                "admin_response": "Please contact the accounts office.",
            },
        )

        assert response.status_code == 200
        audit_response = client.get("/tickets/admin/audit")
        assert audit_response.status_code == 200
        entries = audit_response.json()

        status_entry = next(
            entry
            for entry in entries
            if entry["action_type"] == "ticket.status_changed"
        )
        response_entry = next(
            entry
            for entry in entries
            if entry["action_type"] == "ticket.admin_response_added"
        )

        assert status_entry["actor_id"] == setup["admin"].id
        assert status_entry["actor_role"] == "admin"
        assert status_entry["previous_value"] == "open"
        assert status_entry["new_value"] == "resolved"
        assert status_entry["ticket_id"] == ticket["id"]
        assert response_entry["metadata"]["response_action"] == "added"
        assert response_entry["previous_value"] == "absent"
        assert response_entry["new_value"] == "present"
        assert "Please contact" not in str(response_entry)

        response = client.patch(
            f"/tickets/admin/{ticket['id']}",
            json={
                "status": "closed",
                "admin_response": "Your request has been reviewed.",
            },
        )
        assert response.status_code == 200
        entries = client.get("/tickets/admin/audit").json()
        assert any(
            entry["action_type"] == "ticket.status_changed"
            and entry["new_value"] == "closed"
            for entry in entries
        )
        assert any(
            entry["action_type"] == "ticket.admin_response_edited"
            and entry["metadata"]["response_action"] == "edited"
            for entry in entries
        )


def test_students_cannot_read_or_modify_audit_records(audit_environment):
    setup = audit_environment
    app = create_app(setup["session_factory"], setup["actor_state"])

    with TestClient(app) as client:
        ticket = create_ticket(client)
        assert client.get("/tickets/admin/audit").status_code == 403
        assert client.post("/tickets/admin/audit").status_code == 405
        assert client.patch("/tickets/admin/audit/1").status_code == 404
        assert client.delete("/tickets/admin/audit/1").status_code == 404
        assert (
            client.patch(
                f"/tickets/admin/{ticket['id']}",
                json={"status": "resolved"},
            ).status_code
            == 403
        )

        with setup["session_factory"]() as db:
            assert db.query(AuditLog).count() == 1
            assert db.query(Ticket).filter(Ticket.id == ticket["id"]).first().status == "open"
