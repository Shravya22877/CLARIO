import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.routes.auth import router as auth_router
from app.api.routes.tickets import router as tickets_router
from app.core.security import hash_password
from app.db.database import Base, get_db
from app.models.user import User


PASSWORD = "Test-password-123!"


@pytest.fixture
def workflow_client(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'ticket_workflow.db'}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)

    password_hash = hash_password(PASSWORD)
    with session_factory() as db:
        db.add_all(
            [
                User(
                    full_name="First Student",
                    email="first@example.com",
                    usn="FIRST001",
                    hashed_password=password_hash,
                    role="student",
                ),
                User(
                    full_name="Second Student",
                    email="second@example.com",
                    usn="SECOND001",
                    hashed_password=password_hash,
                    role="student",
                ),
                User(
                    full_name="Workflow Admin",
                    email="admin@example.com",
                    usn=None,
                    hashed_password=password_hash,
                    role="admin",
                ),
            ]
        )
        db.commit()

    app = FastAPI()
    app.include_router(auth_router)
    app.include_router(tickets_router)

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(app) as client:
            yield client
    finally:
        engine.dispose()


def login(client, endpoint, email):
    response = client.post(
        endpoint,
        json={"email": email, "password": PASSWORD},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def create_ticket(client, token, subject):
    response = client.post(
        "/tickets/",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "category": "fees",
            "subject": subject,
            "description": "The student payment page reports a failure.",
            "ai_summary": None,
        },
    )
    assert response.status_code == 201
    return response.json()


def test_admin_ticket_workflow_and_student_updates(workflow_client):
    client = workflow_client
    admin_token = login(
        client,
        "/auth/admin/login",
        "admin@example.com",
    )
    first_student_token = login(
        client,
        "/auth/login",
        "first@example.com",
    )
    second_student_token = login(
        client,
        "/auth/login",
        "second@example.com",
    )

    first_ticket = create_ticket(
        client,
        first_student_token,
        "First student fee issue",
    )
    second_ticket = create_ticket(
        client,
        second_student_token,
        "Second student fee issue",
    )

    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    tickets_response = client.get(
        "/tickets/admin/all",
        headers=admin_headers,
    )
    assert tickets_response.status_code == 200
    tickets = tickets_response.json()
    assert {ticket["id"] for ticket in tickets} == {
        first_ticket["id"],
        second_ticket["id"],
    }

    first_admin_ticket = next(
        ticket for ticket in tickets if ticket["id"] == first_ticket["id"]
    )
    assert first_admin_ticket["student_full_name"] == "First Student"
    assert first_admin_ticket["student_email"] == "first@example.com"
    assert first_admin_ticket["student_usn"] == "FIRST001"

    assert client.get(
        "/tickets/admin/all",
        headers={"Authorization": f"Bearer {first_student_token}"},
    ).status_code == 403

    assert client.get(
        f"/tickets/my/{first_ticket['id']}",
        headers={"Authorization": f"Bearer {second_student_token}"},
    ).status_code == 404

    update_response = client.patch(
        f"/tickets/admin/{first_ticket['id']}",
        headers=admin_headers,
        json={
            "status": "resolved",
            "admin_response": "The payment issue has been reviewed.",
        },
    )
    assert update_response.status_code == 200
    assert update_response.json()["status"] == "resolved"
    assert update_response.json()["admin_response"] == (
        "The payment issue has been reviewed."
    )

    refreshed_tickets_response = client.get(
        "/tickets/admin/all",
        headers=admin_headers,
    )
    assert refreshed_tickets_response.status_code == 200
    refreshed_ticket = next(
        ticket
        for ticket in refreshed_tickets_response.json()
        if ticket["id"] == first_ticket["id"]
    )
    assert refreshed_ticket["status"] == "resolved"
    assert refreshed_ticket["admin_response"] == (
        "The payment issue has been reviewed."
    )

    updates_response = client.get(
        "/tickets/my",
        headers={"Authorization": f"Bearer {first_student_token}"},
    )
    assert updates_response.status_code == 200
    student_tickets = updates_response.json()
    assert len(student_tickets) == 1
    assert student_tickets[0]["id"] == first_ticket["id"]
    assert student_tickets[0]["status"] == "resolved"
    assert student_tickets[0]["admin_response"] == (
        "The payment issue has been reviewed."
    )


def test_invalid_admin_token_is_rejected(workflow_client):
    response = workflow_client.get(
        "/tickets/admin/all",
        headers={"Authorization": "Bearer invalid-token"},
    )

    assert response.status_code == 401

