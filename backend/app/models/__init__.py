# app/models/__init__.py
from app.core.database import Base
from app.models.user import User, PatientProfile, PhysiotherapistProfile, OrthopedicDoctorProfile
from app.models.domain import CoachAssignment, ExerciseLibrary, ExercisePlan, PlanItem, ExerciseSession
from app.models.auth import EmailVerificationToken, RefreshSession

from app.models.audit import AuditLog


# This ensures all models are registered with the Base metadata
__all__ = [
    "Base", "User", "PatientProfile", "PhysiotherapistProfile", "OrthopedicDoctorProfile",
    "CoachAssignment", "ExerciseLibrary", "ExercisePlan", "PlanItem", "ExerciseSession",
    "EmailVerificationToken", "RefreshSession", "AuditLog",
]