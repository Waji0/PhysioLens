# app/schemas/admin.py
from pydantic import BaseModel, EmailStr
from uuid import UUID
from typing import Optional
from app.schemas.user import UserRole
from datetime import datetime


class PendingProfessionalRead(BaseModel):
    id: UUID
    full_name: str
    email: EmailStr
    role: UserRole
    is_email_verified: bool
    license_number: Optional[str] = None
    specialization: Optional[str] = None
    experience_years: Optional[int] = None
    hospital_affiliation: Optional[str] = None


class RejectRequest(BaseModel):
    rejection_reason: str


class Message(BaseModel):
    message: str


class AuditLogRead(BaseModel):
    id: UUID
    actor_user_id: Optional[UUID] = None
    action: str
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True