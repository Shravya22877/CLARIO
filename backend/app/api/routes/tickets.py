
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.models.ticket import Ticket
from app.models.audit_log import AuditLog
from app.schemas.audit import TicketAuditResponse
from app.schemas.tickets import (
    TicketCreate,
    TicketResponse,
    AdminTicketResponse,
    AdminTicketUpdate,
)


router = APIRouter(prefix="/tickets", tags=["Support Tickets"])


def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )

    return current_user


def add_audit_entry(
    db: Session,
    actor: User,
    action_type: str,
    ticket_id: int | None,
    previous_value: str | None = None,
    new_value: str | None = None,
    metadata: dict[str, str | int | bool] | None = None,
) -> None:
    db.add(
        AuditLog(
            actor_id=actor.id,
            actor_role=actor.role,
            action_type=action_type,
            ticket_id=ticket_id,
            previous_value=previous_value,
            new_value=new_value,
            details=metadata or {},
        )
    )


def generate_ticket_number():
    date_part = datetime.now().strftime("%Y%m%d")
    unique_part = uuid.uuid4().hex[:6].upper()

    return f"CL-{date_part}-{unique_part}"


def build_admin_ticket_response(ticket: Ticket, student: User):
    ticket_data = TicketResponse.model_validate(ticket).model_dump()

    return AdminTicketResponse(
        **ticket_data,
        student_full_name=student.full_name,
        student_email=student.email,
        student_usn=student.usn,
    )


# STUDENT: CREATE TICKET
@router.post(
    "/",
    response_model=TicketResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_ticket(
    data: TicketCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only students can create support tickets.",
        )

    ticket = Ticket(
        ticket_number=generate_ticket_number(),
        student_id=current_user.id,
        category=data.category,
        subject=data.subject.strip(),
        description=data.description.strip(),
        ai_summary=data.ai_summary,
        status="open",
    )

    db.add(ticket)
    db.flush()
    add_audit_entry(
        db=db,
        actor=current_user,
        action_type="ticket.created",
        ticket_id=ticket.id,
        new_value=ticket.status,
        metadata={"category": ticket.category},
    )
    db.commit()
    db.refresh(ticket)

    return ticket


# STUDENT: VIEW OWN TICKETS
@router.get(
    "/my",
    response_model=list[TicketResponse],
)
def get_my_tickets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Ticket)
        .filter(Ticket.student_id == current_user.id)
        .order_by(Ticket.created_at.desc())
        .all()
    )


# STUDENT: VIEW ONE OWN TICKET
@router.get(
    "/my/{ticket_id}",
    response_model=TicketResponse,
)
def get_my_ticket(
    ticket_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ticket = (
        db.query(Ticket)
        .filter(
            Ticket.id == ticket_id,
            Ticket.student_id == current_user.id,
        )
        .first()
    )

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    return ticket


# ADMIN: VIEW ALL TICKETS WITH STUDENT DETAILS
@router.get(
    "/admin/all",
    response_model=list[AdminTicketResponse],
)
def get_all_tickets(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    results = (
        db.query(Ticket, User)
        .join(User, Ticket.student_id == User.id)
        .order_by(Ticket.created_at.desc())
        .all()
    )

    return [
        build_admin_ticket_response(ticket, student)
        for ticket, student in results
    ]


# ADMIN: VIEW AUDIT HISTORY
@router.get(
    "/admin/audit",
    response_model=list[TicketAuditResponse],
)
def get_audit_history(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
    limit: int = Query(default=100, ge=1, le=500),
):
    entries = (
        db.query(AuditLog, Ticket.ticket_number)
        .outerjoin(Ticket, AuditLog.ticket_id == Ticket.id)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
        .all()
    )

    return [
        TicketAuditResponse(
            id=audit.id,
            actor_id=audit.actor_id,
            actor_role=audit.actor_role,
            action_type=audit.action_type,
            ticket_id=audit.ticket_id,
            ticket_number=ticket_number,
            previous_value=audit.previous_value,
            new_value=audit.new_value,
            occurred_at=audit.created_at,
            metadata=audit.details or {},
        )
        for audit, ticket_number in entries
    ]


# ADMIN: UPDATE TICKET STATUS AND RESPONSE
@router.patch(
    "/admin/{ticket_id}",
    response_model=AdminTicketResponse,
)
def update_ticket(
    ticket_id: int,
    data: AdminTicketUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    result = (
        db.query(Ticket, User)
        .join(User, Ticket.student_id == User.id)
        .filter(Ticket.id == ticket_id)
        .first()
    )

    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    ticket, student = result

    previous_status = ticket.status
    previous_response = ticket.admin_response
    ticket.status = data.status

    if data.admin_response is not None:
        ticket.admin_response = data.admin_response.strip()

    if previous_status != ticket.status:
        add_audit_entry(
            db=db,
            actor=admin,
            action_type="ticket.status_changed",
            ticket_id=ticket.id,
            previous_value=previous_status,
            new_value=ticket.status,
        )

    if previous_response != ticket.admin_response:
        response_action = (
            "added"
            if ticket.admin_response and not previous_response
            else "cleared"
            if previous_response and not ticket.admin_response
            else "edited"
        )
        add_audit_entry(
            db=db,
            actor=admin,
            action_type=(
                "ticket.admin_response_added"
                if response_action == "added"
                else "ticket.admin_response_edited"
            ),
            ticket_id=ticket.id,
            previous_value="present" if previous_response else "absent",
            new_value="present" if ticket.admin_response else "absent",
            metadata={
                "response_action": response_action,
                "previous_length": len(previous_response or ""),
                "new_length": len(ticket.admin_response or ""),
            },
        )

    db.commit()
    db.refresh(ticket)

    return build_admin_ticket_response(ticket, student)
