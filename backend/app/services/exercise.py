# app/services/exercise.py
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from fastapi import HTTPException
from uuid import UUID

from app.models.domain import (
    ExercisePlan, PlanItem, ExerciseLibrary, 
    CoachAssignment, AssignmentStatus
)
from app.models.user import UserRole

from app.services.coach import verify_active_coach

# async def create_exercise_plan(
#     db: AsyncSession, 
#     physio_id: UUID, 
#     patient_id: UUID, 
#     title: str, 
#     scheduled_time, 
#     items: list
# ):
#     # 1. Verify active coach relationship
#     stmt = select(CoachAssignment).where(
#         CoachAssignment.patient_id == patient_id,
#         CoachAssignment.physio_id == physio_id,
#         CoachAssignment.status == AssignmentStatus.ACTIVE
#     )
#     result = await db.execute(stmt)
#     if not result.scalar_one_or_none():
#         raise HTTPException(403, "You are not the active coach for this patient")

#     # 2. Create the plan
#     plan = ExercisePlan(
#         patient_id=patient_id,
#         created_by_id=physio_id,
#         title=title,
#         scheduled_time=scheduled_time,
#         is_active=True
#     )
#     db.add(plan)
#     await db.flush()

#     # 3. Add plan items and snapshot the angle rules (Boss-level feature!)
#     for item in items:
#         ex_stmt = select(ExerciseLibrary).where(ExerciseLibrary.id == item.exercise_id)
#         ex_res = await db.execute(ex_stmt)
#         exercise = ex_res.scalar_one_or_none()
        
#         if not exercise:
#             raise HTTPException(404, f"Exercise {item.exercise_id} not found")

#         plan_item = PlanItem(
#             plan_id=plan.id,
#             exercise_id=item.exercise_id,
#             target_reps=item.target_reps,
#             target_sets=item.target_sets,
#             order_index=item.order_index,
#             target_angle_snapshot=exercise.ideal_angle_range # Snapshot prevents retroactive grading changes
#         )
#         db.add(plan_item)

#     await db.commit()
    
#     # 4. Fetch and return with items loaded
#     return await get_plan_details(db, plan.id)


async def create_exercise_plan(
    db: AsyncSession,
    physio_id: UUID,
    patient_id: UUID,
    title: str,
    items: list,
    scheduled_time=None,
    duration_weeks: int | None = None,
):
    await verify_active_coach(db, physio_id, patient_id)

    plan = ExercisePlan(
        patient_id=patient_id,
        created_by_id=physio_id,
        title=title,
        scheduled_time=scheduled_time,
        duration_weeks=duration_weeks,
    )
    db.add(plan)
    await db.flush()

    for item in items:
        ex_stmt = select(ExerciseLibrary).where(ExerciseLibrary.id == item.exercise_id)
        exercise = (await db.execute(ex_stmt)).scalar_one_or_none()
        if not exercise:
            raise HTTPException(404, f"Exercise {item.exercise_id} not found")

        db.add(PlanItem(
            plan_id=plan.id,
            exercise_id=item.exercise_id,
            target_reps=item.target_reps,
            target_sets=item.target_sets,
            order_index=item.order_index,
            target_angle_snapshot=exercise.ideal_angle_range,  # snapshot for immutable grading
        ))

    await db.commit()

    # Fetch the plan WITH items eagerly loaded (prevents lazy loading error)
    stmt = (
        select(ExercisePlan)
        .where(ExercisePlan.id == plan.id)
        .options(
            selectinload(ExercisePlan.items).selectinload(PlanItem.exercise)
        )
    )
    result = await db.execute(stmt)
    plan = result.scalar_one_or_none()
    
    return plan

    # await db.refresh(plan)
    # return plan

async def get_plan_details(db: AsyncSession, plan_id: UUID):
    stmt = (
        select(ExercisePlan)
        .where(ExercisePlan.id == plan_id)
        .options(
            selectinload(ExercisePlan.items).selectinload(PlanItem.exercise)
        )
    )
    result = await db.execute(stmt)
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(404, "Plan not found")
    return plan

async def get_patient_plans(db: AsyncSession, patient_id: UUID):
    stmt = (
        select(ExercisePlan)
        .where(ExercisePlan.patient_id == patient_id, ExercisePlan.is_active == True)
        .options(
            selectinload(ExercisePlan.items).selectinload(PlanItem.exercise)
        )
    )
    result = await db.execute(stmt)
    return result.scalars().all()