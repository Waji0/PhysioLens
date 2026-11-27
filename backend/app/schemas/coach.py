# app/schemas/coach.py
from pydantic import BaseModel, UUID4
from datetime import datetime
from enum import Enum
from typing import Optional

class CoachStatus(str, Enum):
    REQUESTED = "REQUESTED"
    ACTIVE = "ACTIVE"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"

class PhysioDirectoryRead(BaseModel):
    id: UUID4
    full_name: str
    specialization: str
    experience_years: int
    
    class Config:
        from_attributes = True

class CoachRequestCreate(BaseModel):
    physio_id: UUID4

class CoachAssignmentRead(BaseModel):
    id: UUID4
    patient_id: UUID4
    physio_id: UUID4
    status: CoachStatus
    requested_at: datetime
    responded_at: Optional[datetime] = None
    patient_name: Optional[str] = None
    
    class Config:
        from_attributes = True