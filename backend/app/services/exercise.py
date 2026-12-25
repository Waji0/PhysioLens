# app/services/exercise.py
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update
from sqlalchemy.orm import selectinload
from fastapi import HTTPException
from uuid import UUID

from app.models.domain import (
    ExercisePlan, PlanItem, ExerciseLibrary, ExerciseSession,
    CoachAssignment, AssignmentStatus
)
from app.models.user import User, UserRole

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


async def _attach_creator_names(db: AsyncSession, plans: list[ExercisePlan]) -> list[ExercisePlan]:
    creator_ids = {p.created_by_id for p in plans if p.created_by_id}
    if not creator_ids:
        return plans
    stmt = select(User.id, User.full_name).where(User.id.in_(creator_ids))
    rows = (await db.execute(stmt)).all()
    name_by_id = {uid: name for uid, name in rows}
    for plan in plans:
        plan.created_by_name = name_by_id.get(plan.created_by_id)
    return plans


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

    cleaned_title = title.strip()
    if not cleaned_title:
        raise HTTPException(400, "Plan title cannot be empty")
    if not items:
        raise HTTPException(400, "Plan must include at least one exercise")

    # Enforce unique active plan name per patient (case-insensitive)
    dup_stmt = select(ExercisePlan.id).where(
        ExercisePlan.patient_id == patient_id,
        ExercisePlan.is_active == True,
        func.lower(ExercisePlan.title) == cleaned_title.lower(),
    )
    if (await db.execute(dup_stmt)).scalars().first():
        raise HTTPException(
            status_code=409,
            detail=f'A plan named "{cleaned_title}" already exists for this patient. Please choose a unique plan name.',
        )

    plan = ExercisePlan(
        patient_id=patient_id,
        created_by_id=physio_id,
        title=cleaned_title,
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
    if plan:
        await _attach_creator_names(db, [plan])

    return plan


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
    await _attach_creator_names(db, [plan])
    return plan


async def get_patient_plans(db: AsyncSession, patient_id: UUID):
    stmt = (
        select(ExercisePlan)
        .where(ExercisePlan.patient_id == patient_id, ExercisePlan.is_active == True)
        .options(
            selectinload(ExercisePlan.items).selectinload(PlanItem.exercise)
        )
        .order_by(ExercisePlan.created_at.desc())
    )
    result = await db.execute(stmt)
    plans = list(result.scalars().all())
    return await _attach_creator_names(db, plans)


async def update_exercise_plan(
    db: AsyncSession,
    plan_id: UUID,
    physio_id: UUID,
    title: str,
    items: list,
    scheduled_time=None,
    duration_weeks: int | None = None,
):
    stmt = (
        select(ExercisePlan)
        .where(ExercisePlan.id == plan_id)
        .options(selectinload(ExercisePlan.items))
    )
    plan = (await db.execute(stmt)).scalar_one_or_none()
    if not plan or not plan.is_active:
        raise HTTPException(404, "Active exercise plan not found")

    await verify_active_coach(db, physio_id, plan.patient_id)

    if plan.created_by_id != physio_id:
        raise HTTPException(403, "You can only edit exercise plans that you created")

    cleaned_title = title.strip()
    if not cleaned_title:
        raise HTTPException(400, "Plan title cannot be empty")
    if not items:
        raise HTTPException(400, "Plan must include at least one exercise")

    # Enforce unique active plan name per patient (excluding this plan)
    dup_stmt = select(ExercisePlan.id).where(
        ExercisePlan.patient_id == plan.patient_id,
        ExercisePlan.is_active == True,
        ExercisePlan.id != plan.id,
        func.lower(ExercisePlan.title) == cleaned_title.lower(),
    )
    if (await db.execute(dup_stmt)).scalars().first():
        raise HTTPException(
            status_code=409,
            detail=f'A plan named "{cleaned_title}" already exists for this patient. Please choose a unique plan name.',
        )

    plan.title = cleaned_title
    plan.scheduled_time = scheduled_time
    plan.duration_weeks = duration_weeks

    existing_by_id = {it.id: it for it in plan.items}
    kept_ids: set[UUID] = set()

    for item in items:
        ex_stmt = select(ExerciseLibrary).where(ExerciseLibrary.id == item.exercise_id)
        exercise = (await db.execute(ex_stmt)).scalar_one_or_none()
        if not exercise:
            raise HTTPException(404, f"Exercise {item.exercise_id} not found")

        item_id = getattr(item, "id", None)
        if item_id and item_id in existing_by_id:
            existing_item = existing_by_id[item_id]
            kept_ids.add(item_id)
            if existing_item.exercise_id != item.exercise_id:
                existing_item.exercise_id = item.exercise_id
                existing_item.target_angle_snapshot = exercise.ideal_angle_range
            existing_item.target_reps = item.target_reps
            existing_item.target_sets = item.target_sets
            existing_item.order_index = item.order_index
        else:
            db.add(PlanItem(
                plan_id=plan.id,
                exercise_id=item.exercise_id,
                target_reps=item.target_reps,
                target_sets=item.target_sets,
                order_index=item.order_index,
                target_angle_snapshot=exercise.ideal_angle_range,
            ))

    # Detach historical sessions from any removed plan items before deleting them
    removed_ids = [pid for pid in existing_by_id.keys() if pid not in kept_ids]
    if removed_ids:
        await db.execute(
            update(ExerciseSession)
            .where(ExerciseSession.plan_item_id.in_(removed_ids))
            .values(plan_item_id=None)
        )
        for rid in removed_ids:
            await db.delete(existing_by_id[rid])

    await db.commit()
    return await get_plan_details(db, plan.id)


async def deactivate_exercise_plan(db: AsyncSession, plan_id: UUID, actor: User):
    stmt = select(ExercisePlan).where(ExercisePlan.id == plan_id)
    plan = (await db.execute(stmt)).scalar_one_or_none()
    if not plan:
        raise HTTPException(404, "Exercise plan not found")

    if actor.role != UserRole.ADMIN and plan.created_by_id != actor.id:
        raise HTTPException(403, "You can only archive exercise plans that you created")

    if not plan.is_active:
        return plan

    plan.is_active = False
    await db.commit()
    return plan