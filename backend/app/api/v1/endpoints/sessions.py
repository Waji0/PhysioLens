# app/api/v1/endpoints/sessions.py
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_patient
from app.models.user import User
from app.services import session as session_service
from app.schemas.exercise import MLSessionPayload, ExerciseSessionRead

from uuid import UUID
from app.api.deps import get_current_physio
from app.services import coach as coach_service

from app.services.session import submit_session_with_analysis
from typing import Dict, Optional
from pydantic import BaseModel, Field, UUID4


router = APIRouter()

@router.post("/", response_model=ExerciseSessionRead)
async def submit_exercise_session(
    payload: MLSessionPayload,
    patient: User = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    """
    React frontend runs MediaPipe, extracts landmarks, and POSTs the summary here.
    """
    return await session_service.submit_session(db, patient.id, payload)

@router.get("/history", response_model=List[ExerciseSessionRead])
async def get_my_history(
    patient: User = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    """
    Returns data formatted for Recharts/Chart.js on the Patient Analytics Dashboard.
    """
    return await session_service.get_patient_history(db, patient.id)

@router.get("/physio/patients/{patient_id}/history", response_model=List[ExerciseSessionRead])
async def get_patient_history_for_physio(
    patient_id: UUID,
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    """
    Physio views a specific patient's progress. 
    Fails with 403 if the physio is not the active coach.
    """
    await coach_service.verify_active_coach(db, physio.id, patient_id)
    return await session_service.get_patient_history(db, patient_id)


class MLSessionPayloadWithLandmarks(BaseModel):
    """Extended payload with full landmark data."""
    exercise_id: UUID4
    plan_item_id: Optional[UUID4] = None
    reps_completed: int = Field(ge=0, le=500)
    target_reps: int = Field(ge=0, le=500)
    avg_joint_angle: float = Field(ge=0.0, le=180.0)
    min_landmark_visibility: float = Field(ge=0.0, le=1.0, default=1.0)
    
    # NEW: Full landmark data for Neural-Stride
    landmarks_list: List[List[Dict[str, float]]] = Field(default_factory=list)
    timestamps: List[float] = Field(default_factory=list)

# @router.post("/analyze", response_model=ExerciseSessionRead)
# @router.post("/analyze")
# async def submit_exercise_session_with_analysis(
#     payload: MLSessionPayloadWithLandmarks,
#     patient: User = Depends(get_current_patient),
#     db: AsyncSession = Depends(get_db),
# ):
#     """
#     Submit session with full Neural-Stride analysis.
#     Frontend sends landmarks per-frame, backend runs Neural-Stride.
#     """
#     session, analysis = await submit_session_with_analysis(
#         db=db,
#         patient_id=patient.id,
#         payload=payload,
#         landmarks_list=payload.landmarks_list,
#         timestamps=payload.timestamps
#     )
#     # return session
#     return {
#         "id": str(session.id),
#         "daily_score": session.daily_score,
#         "reps_completed": session.reps_completed,
#         "target_reps": session.target_reps,
#         "analysis": analysis,   # Neural-Stride summary: clean_percentage, form_issues, rep_details
#     }

@router.post("/analyze")
async def submit_exercise_session_with_analysis(
    payload: MLSessionPayloadWithLandmarks,
    patient: User = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    session, analysis = await submit_session_with_analysis(
        db=db,
        patient_id=patient.id,
        payload=payload,
        landmarks_list=payload.landmarks_list,
        timestamps=payload.timestamps,
    )

    return {
        "id": str(session.id),
        "daily_score": session.daily_score,
        "reps_completed": session.reps_completed,
        "target_reps": session.target_reps,
        "avg_joint_angle": session.avg_joint_angle,
        "tracking_lost": session.tracking_lost,
        "analysis": analysis,
    }