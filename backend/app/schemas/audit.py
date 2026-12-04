from datetime import datetime

from pydantic import BaseModel


class TicketAuditResponse(BaseModel):
    id: int
    actor_id: int
    actor_role: str
    action_type: str
    ticket_id: int | None
    ticket_number: str | None
    previous_value: str | None
    new_value: str | None
    occurred_at: datetime
    metadata: dict[str, str | int | bool]
