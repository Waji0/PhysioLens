from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException
from uuid import UUID

from app.models.user import User, PatientProfile
from app.services import session as session_service


async def get_doctor_patients(db: AsyncSession, doctor_id: UUID):
    stmt = (
        select(User)
        .join(PatientProfile, PatientProfile.user_id == User.id)
        .where(PatientProfile.assigned_doctor_id == doctor_id)
    )
    result = await db.execute(stmt)
    return [
        {"patient_id": str(u.id), "full_name": u.full_name, "email": u.email}
        for u in result.scalars().all()
    ]


async def get_patient_history_for_doctor(db: AsyncSession, doctor_id: UUID, patient_id: UUID):
    stmt = select(PatientProfile).where(
        PatientProfile.user_id == patient_id,
        PatientProfile.assigned_doctor_id == doctor_id,
    )
    result = await db.execute(stmt)
    if not result.scalar_one_or_none():
        raise HTTPException(403, "This patient is not under your care")

    return await session_service.get_patient_history(db, patient_id)