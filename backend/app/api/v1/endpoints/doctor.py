from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_doctor
from app.models.user import User
from app.services import doctor as doctor_service
from app.schemas.exercise import ExerciseSessionRead

router = APIRouter()

@router.get("/my-patients")
async def my_patients(
    doctor: User = Depends(get_current_doctor),
    db: AsyncSession = Depends(get_db),
):
    return await doctor_service.get_doctor_patients(db, doctor.id)

@router.get("/patients/{patient_id}/history", response_model=List[ExerciseSessionRead])
async def patient_history(
    patient_id: UUID,
    doctor: User = Depends(get_current_doctor),
    db: AsyncSession = Depends(get_db),
):
    return await doctor_service.get_patient_history_for_doctor(db, doctor.id, patient_id)