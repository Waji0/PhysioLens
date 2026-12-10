# app/api/v1/endpoints/sessions.py
import asyncio
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import (
    UserSnapshot,
    get_current_user,
    get_current_patient,
    get_current_patient_snapshot,
    get_current_physio,
)
from app.models.user import User
from app.services import session as session_service
from app.schemas.exercise import MLSessionPayload, ExerciseSessionRead

from uuid import UUID
from app.services import coach as coach_service

from app.services.session import submit_session_with_analysis
from app.services.neural_stride_analyzer import get_legraise_classifier
from typing import Annotated, Dict, Optional, Union
from pydantic import BaseModel, Field, UUID4, field_validator, model_validator

CompactFrame = List[Annotated[List[float], Field(min_length=4, max_length=4)]]
LandmarkFrames = Union[List[CompactFrame], List[List[Dict[str, float]]]]
EXPECTED_LANDMARKS_PER_FRAME = 33
MAX_SESSION_FRAMES = 6000


def _validate_frames_shape(frames: LandmarkFrames) -> LandmarkFrames:
    for idx, frame in enumerate(frames):
        if len(frame) != EXPECTED_LANDMARKS_PER_FRAME:
            raise ValueError(
                f"Frame {idx} must contain exactly {EXPECTED_LANDMARKS_PER_FRAME} landmarks (got {len(frame)})"
            )
    return frames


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
    
    # Full landmark data for Neural-Stride (accepts compact [x,y,z,v] or dict landmarks)
    landmarks_list: LandmarkFrames = Field(default_factory=list, max_length=MAX_SESSION_FRAMES)
    timestamps: List[float] = Field(default_factory=list, max_length=MAX_SESSION_FRAMES)

    @field_validator("landmarks_list")
    @classmethod
    def validate_landmarks_shape(cls, v: LandmarkFrames) -> LandmarkFrames:
        return _validate_frames_shape(v)

    @model_validator(mode="after")
    def validate_lengths_match(self):
        if len(self.landmarks_list) != len(self.timestamps):
            raise ValueError("landmarks_list and timestamps must have the same length")
        return self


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


class LiveRepScorePayload(BaseModel):
    """Single completed rep's landmarks for live CNN-LSTM scoring."""
    rep_number: int = Field(ge=1, le=500)
    frames: LandmarkFrames = Field(min_length=1, max_length=600)
    side: Optional[str] = None

    @field_validator("frames")
    @classmethod
    def validate_frames_shape(cls, v: LandmarkFrames) -> LandmarkFrames:
        return _validate_frames_shape(v)


@router.post("/score-rep")
async def score_live_rep(
    payload: LiveRepScorePayload,
    patient: UserSnapshot = Depends(get_current_patient_snapshot),
):
    clf_pack = await asyncio.to_thread(get_legraise_classifier)
    if clf_pack is None:
        return {"available": False, "rep_number": payload.rep_number, "reason": "Classifier unavailable"}
    clf, _ = clf_pack
    try:
        pred = await asyncio.to_thread(clf.predict_rep, payload.frames)
        return {
            "available": True,
            "rep_number": payload.rep_number,
            "side": payload.side,
            **pred,
        }
    except (ValueError, IndexError) as e:
        return {"available": False, "rep_number": payload.rep_number, "reason": str(e)}


@router.get("/{session_id}/analysis")
async def get_session_analysis_report(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Returns full stored NeuralStride analysis (rule engine + CNN-LSTM per-rep breakdown)
    for a past session. Accessible by the owning patient, their active physio, their
    assigned orthopedic doctor, or an admin.
    """
    return await session_service.get_session_analysis(db, session_id, current_user)