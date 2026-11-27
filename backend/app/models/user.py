# app/models/user.py
import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Enum, Text, ForeignKey, Date, JSON, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
import enum

class UserRole(str, enum.Enum):
    PATIENT = "PATIENT"
    PHYSIOTHERAPIST = "PHYSIOTHERAPIST"
    ORTHOPEDIC_DOCTOR = "ORTHOPEDIC_DOCTOR"
    ADMIN = "ADMIN"

class ApprovalStatus(str, enum.Enum):
    N_A = "N/A"
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"

class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    mobile: Mapped[str | None] = mapped_column(String(20), unique=True, nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    dob: Mapped[datetime | None] = mapped_column(Date, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(10), nullable=True)
    
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), nullable=False, default=UserRole.PATIENT)
    
    # Auth & Status
    is_active: Mapped[bool] = mapped_column(Boolean, default=False)
    is_email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    approval_status: Mapped[ApprovalStatus] = mapped_column(Enum(ApprovalStatus), default=ApprovalStatus.N_A)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    mfa_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Timestamps (Strict UTC)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships (1-to-1)
    # patient_profile: Mapped["PatientProfile"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    patient_profile: Mapped["PatientProfile"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan", foreign_keys="PatientProfile.user_id")
    physio_profile: Mapped["PhysiotherapistProfile"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    doctor_profile: Mapped["OrthopedicDoctorProfile"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class PatientProfile(Base):
    __tablename__ = "patient_profiles"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    
    medical_history: Mapped[list | None] = mapped_column(JSON, default=list)
    emergency_contact: Mapped[str | None] = mapped_column(String(100), nullable=True)
    consent_given_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    consent_policy_version: Mapped[str | None] = mapped_column(String(20), nullable=True)
    
    current_streak: Mapped[int] = mapped_column(Integer, default=0)
    longest_streak: Mapped[int] = mapped_column(Integer, default=0)

    assigned_doctor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    # user: Mapped["User"] = relationship(back_populates="patient_profile")
    user: Mapped["User"] = relationship(back_populates="patient_profile", foreign_keys=[user_id])



class PhysiotherapistProfile(Base):
    __tablename__ = "physio_profiles"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    
    license_number: Mapped[str] = mapped_column(String(50), unique=True)
    specialization: Mapped[str] = mapped_column(String(100))
    experience_years: Mapped[int] = mapped_column(Integer, default=0)
    is_accepting_patients: Mapped[bool] = mapped_column(Boolean, default=True)

    user: Mapped["User"] = relationship(back_populates="physio_profile")

class OrthopedicDoctorProfile(Base):
    __tablename__ = "doctor_profiles"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    
    license_number: Mapped[str] = mapped_column(String(50), unique=True)
    specialization: Mapped[str] = mapped_column(String(100))
    hospital_affiliation: Mapped[str | None] = mapped_column(String(255), nullable=True)

    user: Mapped["User"] = relationship(back_populates="doctor_profile")