# app/services/session.py
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException
from uuid import UUID
from datetime import datetime, timezone, timedelta

from app.models.domain import ExerciseSession, PlanItem, ExerciseLibrary, ExercisePlan, CoachAssignment, AssignmentStatus
from app.models.user import PatientProfile, User, UserRole
from app.schemas.exercise import MLSessionPayload

from app.services.neural_stride_analyzer import NeuralStrideAnalyzer
from typing import Dict, List, Optional, Sequence, Union


async def _validate_session_references(
    db: AsyncSession,
    patient_id: UUID,
    exercise_id: UUID,
    plan_item_id: Optional[UUID],
) -> tuple[str, Optional[dict]]:
    """Verify exercise exists and plan_item (if provided) belongs to patient_id. Returns (exercise_name, target_angle_snapshot)."""
    ex_res = await db.execute(select(ExerciseLibrary).where(ExerciseLibrary.id == exercise_id))
    exercise = ex_res.scalar_one_or_none()
    if not exercise:
        raise HTTPException(status_code=404, detail="Exercise not found")

    if not plan_item_id:
        return exercise.name, None

    stmt = (
        select(PlanItem, ExercisePlan.patient_id)
        .join(ExercisePlan, ExercisePlan.id == PlanItem.plan_id)
        .where(PlanItem.id == plan_item_id)
    )
    result = await db.execute(stmt)
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Plan item not found")
    plan_item, plan_owner_id = row
    if plan_owner_id != patient_id:
        raise HTTPException(status_code=403, detail="Plan item does not belong to this patient")
    return exercise.name, plan_item.target_angle_snapshot


async def _update_patient_streak(db: AsyncSession, patient_id: UUID, today) -> None:
    """
    Idempotent streak update. MUST be called before db.add(new_session) so
    SQLAlchemy autoflush does not include the new session in stmt_today.
    """
    stmt = select(PatientProfile).where(PatientProfile.user_id == patient_id)
    result = await db.execute(stmt)
    profile = result.scalar_one_or_none()
    if not profile:
        return

    stmt_today = select(ExerciseSession.id).where(
        ExerciseSession.patient_id == patient_id,
        ExerciseSession.date == today,
        ExerciseSession.tracking_lost == False,
    )
    res_today = await db.execute(stmt_today)

    # Only update streak on the FIRST valid session of the day
    if not res_today.scalars().first():
        yesterday = today - timedelta(days=1)
        stmt_yesterday = select(ExerciseSession.id).where(
            ExerciseSession.patient_id == patient_id,
            ExerciseSession.date == yesterday,
            ExerciseSession.tracking_lost == False,
        )
        res_yesterday = await db.execute(stmt_yesterday)

        if res_yesterday.scalars().first():
            profile.current_streak += 1
        else:
            profile.current_streak = 1

        if profile.current_streak > profile.longest_streak:
            profile.longest_streak = profile.current_streak


def calculate_daily_score(reps_completed: int, target_reps: int, avg_joint_angle: float, target_angle_snapshot: dict | None) -> float:
    """
    40% weight on completion, 60% weight on form accuracy.
    """
    completion_rate = min((reps_completed / max(target_reps, 1)) * 100, 100.0)
    
    form_score = 100.0
    if target_angle_snapshot and "min" in target_angle_snapshot and "max" in target_angle_snapshot:
        min_angle = target_angle_snapshot["min"]
        max_angle = target_angle_snapshot["max"]
        if min_angle <= avg_joint_angle <= max_angle:
            form_score = 100.0
        else:
            deviation = min(abs(avg_joint_angle - min_angle), abs(avg_joint_angle - max_angle))
            # Deduct 2 points for every degree off, min 0
            form_score = max(0.0, 100.0 - (deviation * 2))

    return round((completion_rate * 0.4) + (form_score * 0.6), 2)

async def submit_session(db: AsyncSession, patient_id: UUID, payload: MLSessionPayload):
    # 1. ML Visibility Guard: If camera loses track of patient (<70% confidence), flag it
    tracking_lost = payload.min_landmark_visibility < 0.7
    daily_score = None

    # 2. Validate references & fetch snapshotted target angles
    _exercise_name, target_angle_snapshot = await _validate_session_references(
        db, patient_id, payload.exercise_id, payload.plan_item_id
    )

    # 3. Calculate Score (Only if tracking wasn't lost)
    if not tracking_lost:
        daily_score = calculate_daily_score(
            payload.reps_completed, 
            payload.target_reps, 
            payload.avg_joint_angle, 
            target_angle_snapshot
        )

    # 4. Idempotent Streak Logic (run BEFORE db.add so autoflush doesn't include new session)
    today = datetime.now(timezone.utc).date()
    if not tracking_lost:
        await _update_patient_streak(db, patient_id, today)

    # 5. Create Session Record
    session = ExerciseSession(
        patient_id=patient_id,
        exercise_id=payload.exercise_id,
        plan_item_id=payload.plan_item_id,
        date=today,
        reps_completed=payload.reps_completed,
        target_reps=payload.target_reps,
        avg_joint_angle=payload.avg_joint_angle,
        form_deviation_score=daily_score,
        daily_score=daily_score,
        tracking_lost=tracking_lost,
        min_landmark_visibility=payload.min_landmark_visibility
    )
    db.add(session)

    await db.commit()
    await db.refresh(session)
    return session

async def get_patient_history(db: AsyncSession, patient_id: UUID):
    # Uses the composite index (patient_id, date) we created in Phase 1!
    stmt = (
        select(
            ExerciseSession,
            ExerciseLibrary.name,
            ExercisePlan.id,
            ExercisePlan.title,
        )
        .outerjoin(ExerciseLibrary, ExerciseLibrary.id == ExerciseSession.exercise_id)
        .outerjoin(PlanItem, PlanItem.id == ExerciseSession.plan_item_id)
        .outerjoin(ExercisePlan, ExercisePlan.id == PlanItem.plan_id)
        .where(ExerciseSession.patient_id == patient_id)
        .order_by(ExerciseSession.date.desc(), ExerciseSession.created_at.desc())
    )
    result = await db.execute(stmt)
    sessions = []
    for sess, ex_name, plan_id, plan_title in result.all():
        sess.exercise_name = ex_name
        sess.plan_id = plan_id
        sess.plan_title = plan_title
        sessions.append(sess)
    return sessions

async def submit_session_with_analysis(
    db: AsyncSession,
    patient_id: UUID,
    payload: MLSessionPayload,
    landmarks_list: List[List[Union[Dict[str, float], Sequence[float]]]],
    timestamps: List[float]
):
    """
    Submit session with Neural-Stride analysis.
    """
    # Validate exercise_id & plan_item_id ownership before running heavy ML analysis
    exercise_name, _target_angle_snapshot = await _validate_session_references(
        db, patient_id, payload.exercise_id, payload.plan_item_id
    )

    # Run Neural-Stride analysis off the event loop using the exercise's registered detector
    analyzer = NeuralStrideAnalyzer(exercise_name=exercise_name)
    analysis = await asyncio.to_thread(analyzer.analyze_session, landmarks_list, timestamps)
    
    # Use Neural-Stride's rep count (more accurate)
    reps_completed = analysis["total_reps"]
    daily_score = analysis.get("recommended_score", analysis.get("form_accuracy", 0))
    tracking_lost = False

    # Compute true mean joint angle across all detected reps
    rep_details = analysis.get("rep_details") or []
    if rep_details:
        angles = [float(r.get("avg_knee_angle", 0.0)) for r in rep_details]
        avg_joint_angle = round(sum(angles) / len(angles), 1)
    else:
        avg_joint_angle = payload.avg_joint_angle

    # Update streak BEFORE db.add(session)
    today = datetime.now(timezone.utc).date()
    if not tracking_lost:
        await _update_patient_streak(db, patient_id, today)

    # Create session record
    session = ExerciseSession(
        patient_id=patient_id,
        exercise_id=payload.exercise_id,
        plan_item_id=payload.plan_item_id,
        date=today,
        reps_completed=reps_completed,
        target_reps=payload.target_reps,
        avg_joint_angle=avg_joint_angle,
        form_deviation_score=daily_score,
        daily_score=daily_score,
        tracking_lost=tracking_lost,
        min_landmark_visibility=payload.min_landmark_visibility,
        neural_stride_analysis=analysis,
    )
    db.add(session)

    await db.commit()
    await db.refresh(session)
    return session, analysis


async def get_session_analysis(db: AsyncSession, session_id: UUID, current_user: User) -> dict:
    """
    Fetch stored neural_stride_analysis + summary metadata for a session,
    enforcing role-based access control:
    - ADMIN: any session
    - PATIENT: own sessions only
    - PHYSIOTHERAPIST: active patients only
    - ORTHOPEDIC_DOCTOR: assigned patients only
    """
    stmt = (
        select(ExerciseSession, ExerciseLibrary.name)
        .outerjoin(ExerciseLibrary, ExerciseLibrary.id == ExerciseSession.exercise_id)
        .where(ExerciseSession.id == session_id)
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(status_code=404, detail="Session not found")

    session_obj, exercise_name = row

    if current_user.role == UserRole.ADMIN:
        pass
    elif current_user.role == UserRole.PATIENT:
        if session_obj.patient_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have access to this session")
    elif current_user.role == UserRole.PHYSIOTHERAPIST:
        assign_stmt = select(CoachAssignment.id).where(
            CoachAssignment.patient_id == session_obj.patient_id,
            CoachAssignment.physio_id == current_user.id,
            CoachAssignment.status == AssignmentStatus.ACTIVE,
        )
        if not (await db.execute(assign_stmt)).scalar_one_or_none():
            raise HTTPException(status_code=403, detail="You are not the active coach for this patient")
    elif current_user.role == UserRole.ORTHOPEDIC_DOCTOR:
        doc_stmt = select(PatientProfile.user_id).where(
            PatientProfile.user_id == session_obj.patient_id,
            PatientProfile.assigned_doctor_id == current_user.id,
        )
        if not (await db.execute(doc_stmt)).scalar_one_or_none():
            raise HTTPException(status_code=403, detail="You are not assigned to this patient")
    else:
        raise HTTPException(status_code=403, detail="Access denied")

    return {
        "id": str(session_obj.id),
        "patient_id": str(session_obj.patient_id),
        "exercise_id": str(session_obj.exercise_id),
        "exercise_name": exercise_name or "Exercise",
        "date": session_obj.date.isoformat(),
        "reps_completed": session_obj.reps_completed,
        "target_reps": session_obj.target_reps,
        "avg_joint_angle": session_obj.avg_joint_angle,
        "daily_score": session_obj.daily_score,
        "tracking_lost": session_obj.tracking_lost,
        "min_landmark_visibility": session_obj.min_landmark_visibility,
        "created_at": session_obj.created_at.isoformat() if session_obj.created_at else None,
        "analysis": session_obj.neural_stride_analysis,
    }