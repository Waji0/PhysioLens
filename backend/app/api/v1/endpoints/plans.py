# # app/api/v1/endpoints/plans.py
# from typing import List
# from uuid import UUID
# from fastapi import APIRouter, Depends, HTTPException
# from sqlalchemy.ext.asyncio import AsyncSession

# from app.core.database import get_db
# from app.api.deps import get_current_patient, get_current_physio
# from app.models.user import User
# from app.services import exercise as exercise_service
# from app.schemas.exercise import ExercisePlanCreate, ExercisePlanRead, ExercisePlanUpdate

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
from app.api.deps import get_current_patient, get_current_physio, get_current_user, require_role
from app.models.user import User, UserRole
from app.models.domain import ExerciseLibrary
from app.services import exercise as exercise_service
from app.services import coach as coach_service
from app.schemas.auth import Message
from app.schemas.exercise import ExercisePlanCreate, ExercisePlanRead, ExercisePlanUpdate

router = APIRouter()

ALLOWED_PLAN_EXERCISES = [
    {
        "name": "Leg Raise",
        "target_joint": "HIP",
        "ideal_angle_range": {"min": 45, "max": 90},
        "description": "Side leg raise with straight knee and controlled hip abduction.",
    },
    {
        "name": "Squat",
        "target_joint": "KNEE",
        "ideal_angle_range": {"min": 80, "max": 100},
        "description": "Controlled bilateral knee flexion squat.",
    },
    {
        "name": "Bicep Curl",
        "target_joint": "ELBOW",
        "ideal_angle_range": {"min": 30, "max": 150},
        "description": "Controlled elbow flexion and extension curl.",
    },
]
ALLOWED_EXERCISE_NAMES = [ex["name"] for ex in ALLOWED_PLAN_EXERCISES]


# Exercise library endpoint (restricted to Leg Raise, Squat, Bicep Curl)
@router.get("/exercise-library")
async def exercise_library(
    current: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ExerciseLibrary).where(ExerciseLibrary.name.in_(ALLOWED_EXERCISE_NAMES))
    rows = (await db.execute(stmt)).scalars().all()
    existing_by_name = {e.name: e for e in rows}

    created = False
    for spec in ALLOWED_PLAN_EXERCISES:
        if spec["name"] not in existing_by_name:
            new_ex = ExerciseLibrary(**spec)
            db.add(new_ex)
            existing_by_name[spec["name"]] = new_ex
            created = True

    if created:
        await db.commit()
        for ex in existing_by_name.values():
            await db.refresh(ex)

    ordered = [existing_by_name[name] for name in ALLOWED_EXERCISE_NAMES if name in existing_by_name]
    return [
        {
            "id": str(e.id),
            "name": e.name,
            "target_joint": e.target_joint,
            "description": e.description,
            "ideal_angle_range": e.ideal_angle_range,
        }
        for e in ordered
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
    await coach_service.verify_active_coach(db, physio.id, patient_id)
    plans = await exercise_service.get_patient_plans(db, patient_id)
    return plans


@router.put("/{plan_id}", response_model=ExercisePlanRead)
async def update_plan(
    plan_id: UUID,
    plan_data: ExercisePlanUpdate,
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    return await exercise_service.update_exercise_plan(
        db=db,
        plan_id=plan_id,
        physio_id=physio.id,
        title=plan_data.title,
        scheduled_time=plan_data.scheduled_time,
        duration_weeks=plan_data.duration_weeks,
        items=plan_data.items,
    )


@router.delete("/{plan_id}", response_model=Message)
async def archive_plan(
    plan_id: UUID,
    actor: User = Depends(require_role(UserRole.PHYSIOTHERAPIST, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await exercise_service.deactivate_exercise_plan(db, plan_id, actor)
    return {"message": "Exercise plan archived successfully"}