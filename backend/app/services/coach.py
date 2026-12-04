# # app/services/coach.py
# from sqlalchemy.ext.asyncio import AsyncSession
# from sqlalchemy import select
# from sqlalchemy.orm import selectinload
# from fastapi import HTTPException
# from uuid import UUID
# from datetime import datetime, timezone

# # from app.models.user import User, UserRole, PhysiotherapistProfile
# from app.models.domain import CoachAssignment, AssignmentStatus
# from app.models.user import User, UserRole, ApprovalStatus, PhysiotherapistProfile

# # async def list_available_physios(db: AsyncSession):
# #     stmt = (
# #         select(User)
# #         .join(PhysiotherapistProfile, PhysiotherapistProfile.user_id == User.id)
# #         .where(
# #             User.role == UserRole.PHYSIOTHERAPIST,
# #             User.is_active == True,
# #             User.approval_status == "APPROVED",
# #             PhysiotherapistProfile.is_accepting_patients == True
# #         )
# #     )
# #     result = await db.execute(stmt)
# #     return result.scalars().all()

# async def list_available_physios(db: AsyncSession):
#     # Select BOTH the User and their Profile
#     stmt = (
#         select(User, PhysiotherapistProfile)
#         .join(PhysiotherapistProfile, PhysiotherapistProfile.user_id == User.id)
#         .where(
#             User.role == UserRole.PHYSIOTHERAPIST,
#             User.is_active == True,
#             User.approval_status == ApprovalStatus.APPROVED, # Use the Enum, not a string!
#             PhysiotherapistProfile.is_accepting_patients == True
#         )
#     )
#     result = await db.execute(stmt)
#     rows = result.all()
    
#     # Explicitly map the joined data into the dictionary structure Pydantic expects
#     return [
#         {
#             "id": user.id,
#             "full_name": user.full_name,
#             "specialization": profile.specialization,
#             "experience_years": profile.experience_years
#         }
#         for user, profile in rows
#     ]

# async def request_coach(db: AsyncSession, patient_id: UUID, physio_id: UUID):
#     # 1. Check physio exists and is accepting
#     stmt = select(PhysiotherapistProfile).where(PhysiotherapistProfile.user_id == physio_id)
#     result = await db.execute(stmt)
#     physio_profile = result.scalar_one_or_none()
    
#     if not physio_profile or not physio_profile.is_accepting_patients:
#         raise HTTPException(400, "Physiotherapist not found or not accepting patients")

#     # 2. Check if patient already has an ACTIVE coach
#     stmt = select(CoachAssignment).where(
#         CoachAssignment.patient_id == patient_id,
#         CoachAssignment.status == AssignmentStatus.ACTIVE
#     )
#     result = await db.execute(stmt)
#     if result.scalar_one_or_none():
#         raise HTTPException(400, "You already have an active coach")

#     # 3. Check for duplicate pending request
#     stmt = select(CoachAssignment).where(
#         CoachAssignment.patient_id == patient_id,
#         CoachAssignment.physio_id == physio_id,
#         CoachAssignment.status == AssignmentStatus.REQUESTED
#     )
#     result = await db.execute(stmt)
#     if result.scalar_one_or_none():
#         raise HTTPException(400, "Request already sent to this physiotherapist")

#     # 4. Create request
#     new_req = CoachAssignment(
#         patient_id=patient_id,
#         physio_id=physio_id,
#         status=AssignmentStatus.REQUESTED
#     )
#     db.add(new_req)
#     await db.commit()
#     await db.refresh(new_req)
#     return new_req

# # async def get_physio_requests(db: AsyncSession, physio_id: UUID, status: AssignmentStatus):
# #     stmt = (
# #         select(CoachAssignment)
# #         .where(
# #             CoachAssignment.physio_id == physio_id,
# #             CoachAssignment.status == status
# #         )
# #         .options(selectinload(CoachAssignment.patient).selectinload(User.patient_profile)) # Eager load for name
# #     )
# #     # Note: Since CoachAssignment links to users.id directly, we can use standard relationship loading if defined.
# #     # We will manually fetch the patient name below to avoid ORM relationship setup for now.
# #     result = await db.execute(stmt)
# #     assignments = result.scalars().all()
    
# #     # Manually attach patient name for the schema
# #     for assign in assignments:
# #         p_stmt = select(User).where(User.id == assign.patient_id)
# #         p_res = await db.execute(p_stmt)
# #         patient = p_res.scalar_one_or_none()
# #         assign.patient_name = patient.full_name if patient else "Unknown"
        
# #     return assignments

# async def get_physio_requests(db: AsyncSession, physio_id: UUID, status: AssignmentStatus):
#     # FIX: Removed the .options(selectinload(...)) line
#     stmt = (
#         select(CoachAssignment)
#         .where(
#             CoachAssignment.physio_id == physio_id,
#             CoachAssignment.status == status
#         )
#     )
    
#     result = await db.execute(stmt)
#     assignments = result.scalars().all()
    
#     # This manual fetch loop works perfectly and attaches the name for the schema
#     for assign in assignments:
#         p_stmt = select(User).where(User.id == assign.patient_id)
#         p_res = await db.execute(p_stmt)
#         patient = p_res.scalar_one_or_none()
#         assign.patient_name = patient.full_name if patient else "Unknown"
        
#     return assignments

# async def respond_to_request(
#     db: AsyncSession, 
#     physio_id: UUID, 
#     assignment_id: UUID, 
#     accept: bool
# ):
#     stmt = select(CoachAssignment).where(
#         CoachAssignment.id == assignment_id,
#         CoachAssignment.physio_id == physio_id,
#         CoachAssignment.status == AssignmentStatus.REQUESTED
#     )
#     result = await db.execute(stmt)
#     assignment = result.scalar_one_or_none()
    
#     if not assignment:
#         raise HTTPException(404, "Pending request not found")

#     if accept:
#         assignment.status = AssignmentStatus.ACTIVE
#     else:
#         assignment.status = AssignmentStatus.CANCELLED
        
#     assignment.responded_at = datetime.now(timezone.utc)
#     await db.commit()
#     return assignment



# async def verify_active_coach(db: AsyncSession, physio_id: UUID, patient_id: UUID):
#     stmt = select(CoachAssignment).where(
#         CoachAssignment.patient_id == patient_id,
#         CoachAssignment.physio_id == physio_id,
#         CoachAssignment.status == AssignmentStatus.ACTIVE
#     )
#     result = await db.execute(stmt)
#     if not result.scalar_one_or_none():
#         raise HTTPException(403, "You are not the active coach for this patient")


# async def get_active_patients_for_physio(db: AsyncSession, physio_id: UUID):
#     stmt = (
#         select(CoachAssignment, User)
#         .join(User, User.id == CoachAssignment.patient_id)
#         .where(
#             CoachAssignment.physio_id == physio_id,
#             CoachAssignment.status == AssignmentStatus.ACTIVE,
#         )
#     )
#     result = await db.execute(stmt)
#     return [
#         {"patient_id": str(a.patient_id), "full_name": u.full_name, "email": u.email}
#         for a, u in result.all()
#     ]











from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload
from fastapi import HTTPException
from uuid import UUID
from datetime import datetime, timezone

from app.models.domain import CoachAssignment, AssignmentStatus
from app.models.user import User, UserRole, ApprovalStatus, PhysiotherapistProfile

async def list_available_physios(db: AsyncSession):
    """Get all approved physios accepting patients."""
    stmt = (
        select(User, PhysiotherapistProfile)
        .join(PhysiotherapistProfile, PhysiotherapistProfile.user_id == User.id)
        .where(
            User.role == UserRole.PHYSIOTHERAPIST,
            User.is_active == True,
            User.approval_status == ApprovalStatus.APPROVED,
            PhysiotherapistProfile.is_accepting_patients == True
        )
    )
    result = await db.execute(stmt)
    rows = result.all()
    
    return [
        {
            "id": user.id,
            "full_name": user.full_name,
            "specialization": profile.specialization,
            "experience_years": profile.experience_years
        }
        for user, profile in rows
    ]


# NEW: Directory with relationship status for current patient
async def get_directory_for_patient(db: AsyncSession, patient_id: UUID):
    """
    Get physio list + this patient's relationship status with each.
    Returns: null (no relationship), REQUESTED, ACTIVE, CANCELLED, EXPIRED
    """
    stmt = (
        select(User, PhysiotherapistProfile, CoachAssignment)
        .join(PhysiotherapistProfile, PhysiotherapistProfile.user_id == User.id)
        .outerjoin(
            CoachAssignment,
            and_(CoachAssignment.physio_id == User.id, CoachAssignment.patient_id == patient_id),
        )
        .where(
            User.role == UserRole.PHYSIOTHERAPIST,
            User.approval_status == ApprovalStatus.APPROVED,
            User.is_active == True,
        )
        .order_by(User.full_name, CoachAssignment.requested_at.desc())
    )
    rows = (await db.execute(stmt)).all()

    priority = {
        AssignmentStatus.ACTIVE: 4,
        AssignmentStatus.REQUESTED: 3,
        AssignmentStatus.CANCELLED: 2,
        AssignmentStatus.EXPIRED: 1,
    }
    by_physio = {}
    for u, p, assignment in rows:
        pid = str(u.id)
        status_enum = assignment.status if assignment else None
        if pid not in by_physio:
            by_physio[pid] = {
                "id": pid,
                "full_name": u.full_name,
                "specialization": p.specialization,
                "experience_years": p.experience_years,
                "is_accepting_patients": p.is_accepting_patients,
                "status": status_enum.value if status_enum else None,
                "_prio": priority.get(status_enum, 0) if status_enum else 0,
            }
        else:
            new_prio = priority.get(status_enum, 0) if status_enum else 0
            if new_prio > by_physio[pid]["_prio"]:
                by_physio[pid]["status"] = status_enum.value if status_enum else None
                by_physio[pid]["_prio"] = new_prio

    return [
        {k: v for k, v in item.items() if k != "_prio"}
        for item in by_physio.values()
    ]


async def request_coach(db: AsyncSession, patient_id: UUID, physio_id: UUID):
    # 1. Check physio exists and is accepting
    stmt = select(PhysiotherapistProfile).where(PhysiotherapistProfile.user_id == physio_id)
    result = await db.execute(stmt)
    physio_profile = result.scalar_one_or_none()
    
    if not physio_profile or not physio_profile.is_accepting_patients:
        raise HTTPException(400, "Physiotherapist not found or not accepting patients")

    # 2. Check for existing relationship with this physio
    stmt = (
        select(CoachAssignment)
        .where(
            CoachAssignment.patient_id == patient_id,
            CoachAssignment.physio_id == physio_id,
        )
        .order_by(CoachAssignment.requested_at.desc())
    )
    existing = (await db.execute(stmt)).scalars().first()
    
    if existing:
        if existing.status == AssignmentStatus.ACTIVE:
            raise HTTPException(400, "This physiotherapist is already your coach")
        if existing.status == AssignmentStatus.REQUESTED:
            raise HTTPException(400, "Request already pending — wait for acceptance")
        if existing.status in (AssignmentStatus.CANCELLED, AssignmentStatus.EXPIRED):
            # Allow re-request after decline or previous replacement
            existing.status = AssignmentStatus.REQUESTED
            existing.requested_at = datetime.now(timezone.utc)
            existing.responded_at = None
            await db.commit()
            return existing

    # 3. Create new request
    new_req = CoachAssignment(
        patient_id=patient_id,
        physio_id=physio_id,
        status=AssignmentStatus.REQUESTED
    )
    db.add(new_req)
    await db.commit()
    await db.refresh(new_req)
    return new_req


async def get_physio_requests(db: AsyncSession, physio_id: UUID, status: AssignmentStatus):
    stmt = (
        select(CoachAssignment)
        .where(
            CoachAssignment.physio_id == physio_id,
            CoachAssignment.status == status
        )
    )
    
    result = await db.execute(stmt)
    assignments = result.scalars().all()
    
    for assign in assignments:
        p_stmt = select(User).where(User.id == assign.patient_id)
        p_res = await db.execute(p_stmt)
        patient = p_res.scalar_one_or_none()
        assign.patient_name = patient.full_name if patient else "Unknown"
        
    return assignments


async def respond_to_request(
    db: AsyncSession, 
    physio_id: UUID, 
    assignment_id: UUID, 
    accept: bool
):
    stmt = select(CoachAssignment).where(
        CoachAssignment.id == assignment_id,
        CoachAssignment.physio_id == physio_id,
        CoachAssignment.status == AssignmentStatus.REQUESTED
    )
    result = await db.execute(stmt)
    assignment = result.scalar_one_or_none()
    
    if not assignment:
        raise HTTPException(404, "Pending request not found")

    if accept:
        # Expire any previous active coach for this patient when switching to a newly accepted physio
        prev_stmt = select(CoachAssignment).where(
            CoachAssignment.patient_id == assignment.patient_id,
            CoachAssignment.status == AssignmentStatus.ACTIVE,
            CoachAssignment.id != assignment.id,
        )
        for prev in (await db.execute(prev_stmt)).scalars().all():
            prev.status = AssignmentStatus.EXPIRED
            prev.responded_at = datetime.now(timezone.utc)
        assignment.status = AssignmentStatus.ACTIVE
    else:
        assignment.status = AssignmentStatus.CANCELLED
        
    assignment.responded_at = datetime.now(timezone.utc)
    await db.commit()
    return assignment


async def verify_active_coach(db: AsyncSession, physio_id: UUID, patient_id: UUID):
    stmt = select(CoachAssignment).where(
        CoachAssignment.patient_id == patient_id,
        CoachAssignment.physio_id == physio_id,
        CoachAssignment.status == AssignmentStatus.ACTIVE
    )
    result = await db.execute(stmt)
    if not result.scalar_one_or_none():
        raise HTTPException(403, "You are not the active coach for this patient")


async def get_active_patients_for_physio(db: AsyncSession, physio_id: UUID):
    stmt = (
        select(CoachAssignment, User)
        .join(User, User.id == CoachAssignment.patient_id)
        .where(
            CoachAssignment.physio_id == physio_id,
            CoachAssignment.status == AssignmentStatus.ACTIVE,
        )
    )
    result = await db.execute(stmt)
    return [
        {"patient_id": str(a.patient_id), "full_name": u.full_name, "email": u.email}
        for a, u in result.all()
    ]