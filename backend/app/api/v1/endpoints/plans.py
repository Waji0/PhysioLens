# # app/api/v1/endpoints/plans.py
# from typing import List
# from uuid import UUID
# from fastapi import APIRouter, Depends, HTTPException
# from sqlalchemy.ext.asyncio import AsyncSession

# from app.core.database import get_db
# from app.api.deps import get_current_patient, get_current_physio
# from app.models.user import User
# from app.services import exercise as exercise_service
# from app.schemas.exercise import ExercisePlanCreate, ExercisePlanRead

# router = APIRouter()

# @router.post("/patients/{patient_id}/plans", response_model=ExercisePlanRead)
# async def create_plan(
#     patient_id: UUID,
#     plan_data: ExercisePlanCreate,
#     physio: User = Depends(get_current_physio),
#     db: AsyncSession = Depends(get_db),
# ):
#     plan = await exercise_service.create_exercise_plan(
#         db=db,
#         physio_id=physio.id,
#         patient_id=patient_id,
#         title=plan_data.title,
#         scheduled_time=plan_data.scheduled_time,
#         items=plan_data.items,
#     )
#     return plan

# @router.get("/me/plans", response_model=List[ExercisePlanRead])
# async def get_my_plans(
#     patient: User = Depends(get_current_patient),
#     db: AsyncSession = Depends(get_db),
# ):
#     return await exercise_service.get_patient_plans(db, patient.id)

# @router.get("/patients/{patient_id}/plans", response_model=List[ExercisePlanRead])
# async def get_patient_plans(
#     patient_id: UUID,
#     physio: User = Depends(get_current_physio),
#     db: AsyncSession = Depends(get_db),
# ):
#     # Optional: Add check here to ensure physio actually owns this patient
#     plans = await exercise_service.get_patient_plans(db, patient_id)
#     return plans



from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.deps import get_current_patient, get_current_physio, get_current_user
from app.models.user import User
from app.models.domain import ExerciseLibrary
from app.services import exercise as exercise_service
from app.schemas.exercise import ExercisePlanCreate, ExercisePlanRead

router = APIRouter()

# NEW: Exercise library endpoint
@router.get("/exercise-library")
async def exercise_library(
    current: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ExerciseLibrary).order_by(ExerciseLibrary.name)
    rows = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": str(e.id),
            "name": e.name,
            "description": e.description,
            "ideal_angle_range": e.ideal_angle_range,
        }
        for e in rows
    ]


@router.post("/patients/{patient_id}/plans", response_model=ExercisePlanRead)
async def create_plan(
    patient_id: UUID,
    plan_data: ExercisePlanCreate,
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    plan = await exercise_service.create_exercise_plan(
        db=db,
        physio_id=physio.id,
        patient_id=patient_id,
        title=plan_data.title,
        scheduled_time=plan_data.scheduled_time,
        duration_weeks=plan_data.duration_weeks,  # NEW
        items=plan_data.items,
    )
    return plan

@router.get("/me/plans", response_model=List[ExercisePlanRead])
async def get_my_plans(
    patient: User = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    return await exercise_service.get_patient_plans(db, patient.id)

@router.get("/patients/{patient_id}/plans", response_model=List[ExercisePlanRead])
async def get_patient_plans(
    patient_id: UUID,
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    plans = await exercise_service.get_patient_plans(db, patient_id)
    return plans