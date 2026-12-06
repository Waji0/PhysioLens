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


class PatientProfileRead(BaseModel):
    medical_history: List[str] = Field(default_factory=list)
    emergency_contact: Optional[str] = None
    current_streak: int = 0
    longest_streak: int = 0

    class Config:
        from_attributes = True


class PhysioProfileRead(BaseModel):
    license_number: str
    specialization: str
    experience_years: int = 0
    is_accepting_patients: bool = True

    class Config:
        from_attributes = True


class DoctorProfileRead(BaseModel):
    license_number: str
    specialization: str
    hospital_affiliation: Optional[str] = None

    class Config:
        from_attributes = True


class UserProfileRead(UserRead):
    joined_at: Optional[datetime] = None
    patient_profile: Optional[PatientProfileRead] = None
    physio_profile: Optional[PhysioProfileRead] = None
    doctor_profile: Optional[DoctorProfileRead] = None


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    mobile: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = None
    dob: Optional[date] = None
    gender: Optional[str] = Field(default=None, max_length=10)

    # Patient-specific fields
    emergency_contact: Optional[str] = Field(default=None, max_length=100)
    medical_history: Optional[List[str]] = None

    # Physiotherapist-specific fields
    specialization: Optional[str] = Field(default=None, min_length=1, max_length=100)
    experience_years: Optional[int] = Field(default=None, ge=0, le=80)
    is_accepting_patients: Optional[bool] = None

    # Orthopedic doctor-specific fields
    hospital_affiliation: Optional[str] = Field(default=None, max_length=255)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)

