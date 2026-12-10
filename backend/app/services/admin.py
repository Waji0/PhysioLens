# app/services/admin.py
# from sqlalchemy import select
# from sqlalchemy.orm import selectinload
# from sqlalchemy.ext.asyncio import AsyncSession
# from fastapi import HTTPException

# from app.models.user import (
#     User, UserRole, ApprovalStatus,
# )
# from app.models.audit import AuditLog
# from app.schemas.admin import PendingProfessionalRead

# from sqlalchemy import func
# from app.models.user import PatientProfile

# from app.models.domain import CoachAssignment, AssignmentStatus, ExerciseSession
# from app.models.user import PhysiotherapistProfile, OrthopedicDoctorProfile


# PROFESSIONAL_ROLES = [UserRole.PHYSIOTHERAPIST, UserRole.ORTHOPEDIC_DOCTOR]



from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload, aliased
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException
from datetime import datetime, timezone

from app.models.user import (
    User, UserRole, ApprovalStatus, PatientProfile,
    PhysiotherapistProfile, OrthopedicDoctorProfile,
)
from app.models.audit import AuditLog
from app.models.domain import CoachAssignment, AssignmentStatus, ExerciseSession, ExerciseLibrary
from app.schemas.admin import PendingProfessionalRead



PROFESSIONAL_ROLES = [UserRole.PHYSIOTHERAPIST, UserRole.ORTHOPEDIC_DOCTOR]


def to_pending_read(user: User) -> PendingProfessionalRead:
    prof = user.physio_profile or user.doctor_profile
    return PendingProfessionalRead(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        is_email_verified=user.is_email_verified,
        license_number=getattr(prof, "license_number", None),
        specialization=getattr(prof, "specialization", None),
        experience_years=getattr(prof, "experience_years", None),
        hospital_affiliation=getattr(prof, "hospital_affiliation", None),
    )


async def list_pending_professionals(db: AsyncSession):
    result = await db.execute(
        select(User)
        .where(User.approval_status == ApprovalStatus.PENDING)
        .options(
            selectinload(User.physio_profile),
            selectinload(User.doctor_profile),
        )
        .order_by(User.joined_at) # .order_by(User.created_at)
    )
    return result.scalars().all()


async def _get_professional_or_404(db: AsyncSession, user_id) -> User:
    result = await db.execute(
        select(User)
        .where(User.id == user_id, User.role.in_(PROFESSIONAL_ROLES))
        .options(
            selectinload(User.physio_profile),
            selectinload(User.doctor_profile),
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Professional not found")
    return user


async def approve_professional(db: AsyncSession, user_id, admin: User) -> User:
    user = await _get_professional_or_404(db, user_id)

    if user.approval_status != ApprovalStatus.PENDING:
        raise HTTPException(
            status_code=400,
            detail=f"User is not pending (status: {user.approval_status.value})",
        )
    if not user.is_email_verified:
        raise HTTPException(
            status_code=400,
            detail="Professional has not verified their email yet",
        )

    user.approval_status = ApprovalStatus.APPROVED
    user.is_active = True

    db.add(AuditLog(
        actor_user_id=admin.id,
        action="PROFESSIONAL_APPROVED",
        resource_type="user",
        resource_id=str(user.id),
    ))
    await db.commit()
    return user


async def reject_professional(
    db: AsyncSession, user_id, reason: str, admin: User
) -> User:
    user = await _get_professional_or_404(db, user_id)

    if user.approval_status != ApprovalStatus.PENDING:
        raise HTTPException(status_code=400, detail="User is not pending")

    user.approval_status = ApprovalStatus.REJECTED
    user.is_active = False
    user.rejection_reason = reason

    db.add(AuditLog(
        actor_user_id=admin.id,
        action="PROFESSIONAL_REJECTED",
        resource_type="user",
        resource_id=str(user.id),
    ))
    await db.commit()
    return user


async def assign_doctor_to_patient(db: AsyncSession, patient_id, doctor_id, admin: User):
    stmt = select(User).where(
        User.id == doctor_id,
        User.role == UserRole.ORTHOPEDIC_DOCTOR,
        User.approval_status == ApprovalStatus.APPROVED,
    )
    if not (await db.execute(stmt)).scalar_one_or_none():
        raise HTTPException(404, "Approved doctor not found")

    stmt = select(PatientProfile).where(PatientProfile.user_id == patient_id)
    profile = (await db.execute(stmt)).scalar_one_or_none()
    if not profile:
        raise HTTPException(404, "Patient profile not found")

    profile.assigned_doctor_id = doctor_id
    db.add(AuditLog(
        actor_user_id=admin.id, action="DOCTOR_ASSIGNED",
        resource_type="patient", resource_id=str(patient_id),
    ))
    await db.commit()
    return True


async def get_audit_logs(db: AsyncSession, limit: int = 50):
    stmt = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    return (await db.execute(stmt)).scalars().all()


async def get_platform_stats(db: AsyncSession):
    async def count(role=None, approval=None):
        stmt = select(func.count(User.id))
        if role: stmt = stmt.where(User.role == role)
        if approval: stmt = stmt.where(User.approval_status == approval)
        return (await db.execute(stmt)).scalar() or 0

    return {
        "total_patients": await count(UserRole.PATIENT),
        "total_physios": await count(UserRole.PHYSIOTHERAPIST),
        "total_doctors": await count(UserRole.ORTHOPEDIC_DOCTOR),
        "pending_approvals": await count(approval=ApprovalStatus.PENDING),
    }


async def list_patients(db: AsyncSession):
    stmt = select(User).where(User.role == UserRole.PATIENT)
    return [{"id": str(u.id), "full_name": u.full_name, "email": u.email}
            for u in (await db.execute(stmt)).scalars().all()]


async def list_approved_doctors(db: AsyncSession):
    stmt = select(User).where(
        User.role == UserRole.ORTHOPEDIC_DOCTOR,
        User.approval_status == ApprovalStatus.APPROVED,
    )
    return [{"id": str(u.id), "full_name": u.full_name}
            for u in (await db.execute(stmt)).scalars().all()]


from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload, aliased
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException
from datetime import datetime, timezone

from app.models.user import (
    User, UserRole, ApprovalStatus, PatientProfile,
    PhysiotherapistProfile, OrthopedicDoctorProfile,
)
from app.models.audit import AuditLog
from app.models.domain import CoachAssignment, AssignmentStatus, ExerciseSession
from app.schemas.admin import PendingProfessionalRead

PROFESSIONAL_ROLES = [UserRole.PHYSIOTHERAPIST, UserRole.ORTHOPEDIC_DOCTOR]


# ---------- LISTS ----------
async def list_physios(db: AsyncSession):
    stmt = (
        select(User, PhysiotherapistProfile)
        .join(PhysiotherapistProfile, PhysiotherapistProfile.user_id == User.id)
        .where(User.role == UserRole.PHYSIOTHERAPIST)
        .order_by(User.full_name)
    )
    return [
        {
            "id": str(u.id), "full_name": u.full_name, "email": u.email,
            "specialization": p.specialization, "experience_years": p.experience_years,
            "license_number": p.license_number,
            "is_accepting_patients": p.is_accepting_patients,
            "approval_status": u.approval_status.value,
        }
        for u, p in (await db.execute(stmt)).all()
    ]


async def list_doctors_full(db: AsyncSession):
    stmt = (
        select(User, OrthopedicDoctorProfile)
        .join(OrthopedicDoctorProfile, OrthopedicDoctorProfile.user_id == User.id)
        .where(User.role == UserRole.ORTHOPEDIC_DOCTOR)
        .order_by(User.full_name)
    )
    return [
        {
            "id": str(u.id), "full_name": u.full_name, "email": u.email,
            "specialization": p.specialization, "hospital_affiliation": p.hospital_affiliation,
            "license_number": p.license_number,
            "approval_status": u.approval_status.value,
        }
        for u, p in (await db.execute(stmt)).all()
    ]





# ... existing functions (list_pending_professionals, approve_professional, reject_professional, etc.) ...

# NEW: Care teams (who is under whom)
async def get_care_teams(db: AsyncSession):
    """Get all patients with their assigned physio and doctor (deduplicated per patient)."""
    physio_u = aliased(User)
    doc_u = aliased(User)
    stmt = (
        select(
            User,
            CoachAssignment.physio_id,
            physio_u.full_name,
            PatientProfile.assigned_doctor_id,
            doc_u.full_name,
        )
        .join(PatientProfile, PatientProfile.user_id == User.id)
        .outerjoin(
            CoachAssignment,
            and_(CoachAssignment.patient_id == User.id, CoachAssignment.status == AssignmentStatus.ACTIVE),
        )
        .outerjoin(physio_u, physio_u.id == CoachAssignment.physio_id)
        .outerjoin(doc_u, doc_u.id == PatientProfile.assigned_doctor_id)
        .where(User.role == UserRole.PATIENT)
        .order_by(User.full_name, CoachAssignment.responded_at.desc())
    )
    rows = (await db.execute(stmt)).all()
    seen: dict[str, dict] = {}
    for u, pid, pn, did, dn in rows:
        uid = str(u.id)
        if uid not in seen:
            seen[uid] = {
                "patient_id": uid,
                "patient_name": u.full_name,
                "patient_email": u.email,
                "physio_id": str(pid) if pid else None,
                "physio_name": pn,
                "doctor_id": str(did) if did else None,
                "doctor_name": dn,
            }
    return list(seen.values())


# NEW: Admin can assign physio to patient (override)
async def assign_physio_to_patient(db: AsyncSession, patient_id, physio_id, admin: User):
    # Verify patient exists and has PATIENT role
    patient_stmt = select(User.id).where(
        User.id == patient_id,
        User.role == UserRole.PATIENT,
    )
    if not (await db.execute(patient_stmt)).scalar_one_or_none():
        raise HTTPException(404, "Patient not found")

    # Verify physio exists and is approved
    stmt = select(User).where(
        User.id == physio_id,
        User.role == UserRole.PHYSIOTHERAPIST,
        User.approval_status == ApprovalStatus.APPROVED,
    )
    if not (await db.execute(stmt)).scalar_one_or_none():
        raise HTTPException(404, "Approved physiotherapist not found")

    # Deactivate current active coach (admin override)
    stmt = select(CoachAssignment).where(
        CoachAssignment.patient_id == patient_id,
        CoachAssignment.status == AssignmentStatus.ACTIVE,
    )
    for old in (await db.execute(stmt)).scalars().all():
        old.status = AssignmentStatus.CANCELLED
        old.responded_at = datetime.now(timezone.utc)

    # Create new ACTIVE assignment
    db.add(CoachAssignment(
        patient_id=patient_id,
        physio_id=physio_id,
        status=AssignmentStatus.ACTIVE,
        requested_at=datetime.now(timezone.utc),
        responded_at=datetime.now(timezone.utc),
    ))
    db.add(AuditLog(
        actor_user_id=admin.id, action="COACH_ASSIGNED_BY_ADMIN",
        resource_type="patient", resource_id=str(patient_id),
    ))
    await db.commit()
    return True


# NEW: All sessions monitor
async def get_all_sessions(db: AsyncSession, limit: int = 100):
    stmt = (
        select(ExerciseSession, User.full_name, ExerciseLibrary.name)
        .join(User, User.id == ExerciseSession.patient_id)
        .join(ExerciseLibrary, ExerciseLibrary.id == ExerciseSession.exercise_id)
        .order_by(ExerciseSession.created_at.desc())
        .limit(limit)
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "id": str(s.id),
            "patient_name": pn,
            "exercise_name": en,
            "date": s.date.isoformat(),
            "reps_completed": s.reps_completed,
            "target_reps": s.target_reps,
            "daily_score": s.daily_score,
            "tracking_lost": s.tracking_lost,
        }
        for s, pn, en in rows
    ]




# ---------- PATIENT DETAIL ----------
async def get_patient_detail(db: AsyncSession, patient_id):
    stmt = (
        select(User, PatientProfile)
        .join(PatientProfile, PatientProfile.user_id == User.id)
        .where(User.id == patient_id, User.role == UserRole.PATIENT)
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(404, "Patient not found")
    user, profile = row

    physio_stmt = (
        select(User.full_name)
        .join(CoachAssignment, CoachAssignment.physio_id == User.id)
        .where(
            CoachAssignment.patient_id == patient_id,
            CoachAssignment.status == AssignmentStatus.ACTIVE,
        )
    )
    assigned_physio = (await db.execute(physio_stmt)).scalar_one_or_none()

    assigned_doctor = None
    if profile.assigned_doctor_id:
        doc_stmt = select(User.full_name).where(User.id == profile.assigned_doctor_id)
        assigned_doctor = (await db.execute(doc_stmt)).scalar_one_or_none()

    return {
        "id": str(user.id),
        "full_name": user.full_name,
        "email": user.email,
        "mobile": user.mobile,
        "dob": user.dob.isoformat() if user.dob else None,
        "gender": user.gender,
        "joined_at": user.joined_at,
        "medical_history": profile.medical_history or [],
        "current_streak": profile.current_streak,
        "longest_streak": profile.longest_streak,
        "assigned_physio": assigned_physio,
        "assigned_doctor": assigned_doctor,
    }


# ---------- PHYSIO DETAIL ----------
async def get_physio_detail(db: AsyncSession, physio_id):
    stmt = (
        select(User, PhysiotherapistProfile)
        .join(PhysiotherapistProfile, PhysiotherapistProfile.user_id == User.id)
        .where(User.id == physio_id, User.role == UserRole.PHYSIOTHERAPIST)
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(404, "Physiotherapist not found")
    user, profile = row

    pat_stmt = (
        select(User.id, User.full_name, User.email)
        .join(CoachAssignment, CoachAssignment.patient_id == User.id)
        .where(
            CoachAssignment.physio_id == physio_id,
            CoachAssignment.status == AssignmentStatus.ACTIVE,
        )
    )
    pat_rows = (await db.execute(pat_stmt)).all()
    patients = [{"id": str(r[0]), "full_name": r[1], "email": r[2]} for r in pat_rows]
    patient_uuids = [r[0] for r in pat_rows]

    total_sessions, avg_score = 0, None
    if patient_uuids:
        s_stmt = select(func.count(ExerciseSession.id), func.avg(ExerciseSession.daily_score)).where(
            ExerciseSession.patient_id.in_(patient_uuids),
            ExerciseSession.tracking_lost == False,
        )
        total_sessions, avg_score = (await db.execute(s_stmt)).first()

    return {
        "id": str(user.id), "full_name": user.full_name, "email": user.email,
        "specialization": profile.specialization,
        "experience_years": profile.experience_years,
        "license_number": profile.license_number,
        "is_accepting_patients": profile.is_accepting_patients,
        "patients": patients,
        "stats": {
            "active_patients": len(patients),
            "total_sessions": total_sessions or 0,
            "avg_score": round(avg_score, 1) if avg_score else None,
        },
    }


# ---------- DOCTOR DETAIL ----------
async def get_doctor_detail(db: AsyncSession, doctor_id):
    stmt = (
        select(User, OrthopedicDoctorProfile)
        .join(OrthopedicDoctorProfile, OrthopedicDoctorProfile.user_id == User.id)
        .where(User.id == doctor_id, User.role == UserRole.ORTHOPEDIC_DOCTOR)
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(404, "Doctor not found")
    user, profile = row

    pat_stmt = (
        select(User.id, User.full_name, User.email)
        .join(PatientProfile, PatientProfile.user_id == User.id)
        .where(PatientProfile.assigned_doctor_id == doctor_id)
    )
    pat_rows = (await db.execute(pat_stmt)).all()
    patients = [{"id": str(r[0]), "full_name": r[1], "email": r[2]} for r in pat_rows]
    patient_uuids = [r[0] for r in pat_rows]

    total_sessions, avg_score = 0, None
    if patient_uuids:
        s_stmt = select(func.count(ExerciseSession.id), func.avg(ExerciseSession.daily_score)).where(
            ExerciseSession.patient_id.in_(patient_uuids),
            ExerciseSession.tracking_lost == False,
        )
        total_sessions, avg_score = (await db.execute(s_stmt)).first()

    return {
        "id": str(user.id), "full_name": user.full_name, "email": user.email,
        "specialization": profile.specialization,
        "hospital_affiliation": profile.hospital_affiliation,
        "license_number": profile.license_number,
        "patients": patients,
        "stats": {
            "assigned_patients": len(patients),
            "total_sessions": total_sessions or 0,
            "avg_score": round(avg_score, 1) if avg_score else None,
        },
    }


