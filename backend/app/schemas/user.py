# app/schemas/user.py
from pydantic import BaseModel, EmailStr, Field
from uuid import UUID
from datetime import date, datetime
from typing import Optional, List
from enum import Enum

# from datetime import datetime
# from typing import Optional

class UserRole(str, Enum):
    PATIENT = "PATIENT"
    PHYSIOTHERAPIST = "PHYSIOTHERAPIST"
    ORTHOPEDIC_DOCTOR = "ORTHOPEDIC_DOCTOR"
    ADMIN = "ADMIN"

class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=1, max_length=100)
    mobile: Optional[str] = None
    address: Optional[str] = None
    dob: Optional[date] = None
    gender: Optional[str] = None

class UserCreate(UserBase):
    password: str = Field(..., min_length=8)

class PatientCreate(UserCreate):
    medical_history: Optional[List[str]] = []
    emergency_contact: Optional[str] = None

class PhysioCreate(UserCreate):
    license_number: str
    specialization: str
    experience_years: int = 0

class DoctorCreate(UserCreate):
    license_number: str
    specialization: str
    hospital_affiliation: Optional[str] = None

class UserRead(UserBase):
    id: UUID
    role: UserRole
    is_active: bool
    is_email_verified: bool
    approval_status: str
    mfa_enabled: bool
    last_login_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

