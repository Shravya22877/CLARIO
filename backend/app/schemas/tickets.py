
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


TicketCategory = Literal[
    "examination",
    "fees",
    "attendance",
    "certificates",
    "other",
]

TicketStatus = Literal[
    "open",
    "in_progress",
    "resolved",
    "closed",
]


class TicketCreate(BaseModel):
    category: TicketCategory

    subject: str = Field(
        min_length=5,
        max_length=200,
    )

    description: str = Field(
        min_length=10,
        max_length=5000,
    )

    ai_summary: str | None = Field(
        default=None,
        max_length=5000,
    )


class TicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_number: str
    student_id: int
    category: str
    subject: str
    description: str
    ai_summary: str | None
    status: str
    admin_response: str | None
    created_at: datetime
    updated_at: datetime


class AdminTicketResponse(TicketResponse):
    student_full_name: str
    student_email: str
    student_usn: str | None


class AdminTicketUpdate(BaseModel):
    status: TicketStatus

    admin_response: str | None = Field(
        default=None,
        max_length=5000,
    )
