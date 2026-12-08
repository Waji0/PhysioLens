# app/services/session.py
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException
from uuid import UUID
from datetime import datetime, timezone, timedelta

from app.models.domain import ExerciseSession, PlanItem, ExerciseLibrary
from app.models.user import PatientProfile
from app.schemas.exercise import MLSessionPayload

from app.services.neural_stride_analyzer import NeuralStrideAnalyzer
from typing import Dict, List, Sequence, Union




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
    target_angle_snapshot = None
    
    # 2. Fetch PlanItem to get the snapshotted target angles
    if payload.plan_item_id:
        stmt = select(PlanItem).where(PlanItem.id == payload.plan_item_id)
        result = await db.execute(stmt)
        plan_item = result.scalar_one_or_none()
        if plan_item:
            target_angle_snapshot = plan_item.target_angle_snapshot

    # 3. Calculate Score (Only if tracking wasn't lost)
    if not tracking_lost:
        daily_score = calculate_daily_score(
            payload.reps_completed, 
            payload.target_reps, 
            payload.avg_joint_angle, 
            target_angle_snapshot
        )

    # 4. Create Session Record
    today = datetime.now(timezone.utc).date()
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
    
    # 5. Idempotent Streak Logic
    if not tracking_lost: 
        stmt = select(PatientProfile).where(PatientProfile.user_id == patient_id)
        result = await db.execute(stmt)
        profile = result.scalar_one_or_none()
        
        if profile:
            # Check if they already had a valid session today
            stmt_today = select(ExerciseSession).where(
                ExerciseSession.patient_id == patient_id,
                ExerciseSession.date == today,
                ExerciseSession.tracking_lost == False
            )
            res_today = await db.execute(stmt_today)
            
            # If this is the FIRST valid session of the day, update streak
            if not res_today.scalars().first():
                yesterday = today - timedelta(days=1)
                stmt_yesterday = select(ExerciseSession).where(
                    ExerciseSession.patient_id == patient_id,
                    ExerciseSession.date == yesterday,
                    ExerciseSession.tracking_lost == False
                )
                res_yesterday = await db.execute(stmt_yesterday)
                
                if res_yesterday.scalars().first():
                    profile.current_streak += 1
                else:
                    profile.current_streak = 1 # Reset or start
                    
                if profile.current_streak > profile.longest_streak:
                    profile.longest_streak = profile.current_streak

    await db.commit()
    await db.refresh(session)
    return session

async def get_patient_history(db: AsyncSession, patient_id: UUID):
    # Uses the composite index (patient_id, date) we created in Phase 1!
    stmt = (
        select(ExerciseSession, ExerciseLibrary.name)
        .outerjoin(ExerciseLibrary, ExerciseLibrary.id == ExerciseSession.exercise_id)
        .where(ExerciseSession.patient_id == patient_id)
        .order_by(ExerciseSession.date.desc(), ExerciseSession.created_at.desc())
    )
    result = await db.execute(stmt)
    sessions = []
    for sess, ex_name in result.all():
        sess.exercise_name = ex_name
        sessions.append(sess)
    return sessions

async def submit_session_with_analysis(
    db: AsyncSession,
    patient_id: UUID,
    payload: MLSessionPayload,
    landmarks_list: List[List[Union[Dict[str, float], Sequence[float]]]],  # NEW: Full landmark data
    timestamps: List[float]  # NEW: Timestamps for each frame
):
    """
    Submit session with Neural-Stride analysis.
    """
    # Run Neural-Stride analysis off the event loop
    analyzer = NeuralStrideAnalyzer(exercise_name="Side Leg Raise")
    analysis = await asyncio.to_thread(analyzer.analyze_session, landmarks_list, timestamps)
    
    # Use Neural-Stride's rep count (more accurate)
    reps_completed = analysis["total_reps"]
    
    # Calculate daily score from analysis
    # daily_score = analysis["form_accuracy"]
    daily_score = analysis.get("recommended_score", analysis.get("form_accuracy", 0))
    tracking_lost = False  # Neural-Stride handles visibility
    
    # Get target angle snapshot
    target_angle_snapshot = None
    if payload.plan_item_id:
        stmt = select(PlanItem).where(PlanItem.id == payload.plan_item_id)
        result = await db.execute(stmt)
        plan_item = result.scalar_one_or_none()
        if plan_item:
            target_angle_snapshot = plan_item.target_angle_snapshot
    
    # Create session record
    today = datetime.now(timezone.utc).date()
    session = ExerciseSession(
        patient_id=patient_id,
        exercise_id=payload.exercise_id,
        plan_item_id=payload.plan_item_id,
        date=today,
        reps_completed=reps_completed,
        target_reps=payload.target_reps,
        avg_joint_angle=analysis["rep_details"][-1]["avg_knee_angle"] if analysis["rep_details"] else 0,
        form_deviation_score=daily_score,
        daily_score=daily_score,
        tracking_lost=tracking_lost,
        min_landmark_visibility=1.0,
        # NEW: Store Neural-Stride analysis
        neural_stride_analysis=analysis  # We'll add this field to the model
    )
    db.add(session)
    
    # Update streak (existing logic)
    # ... your existing streak logic ...
    
    await db.commit()
    await db.refresh(session)
    return session, analysis