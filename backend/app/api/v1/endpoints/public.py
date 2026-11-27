# app/api/v1/endpoints/public.py
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.services import coach as coach_service
from app.schemas.coach import PhysioDirectoryRead

from sqlalchemy import select
from app.models.domain import ExerciseLibrary
from app.schemas.exercise import ExerciseRead

router = APIRouter()

@router.get("/physiotherapists", response_model=List[PhysioDirectoryRead])
async def get_physiotherapist_directory(db: AsyncSession = Depends(get_db)):
    return await coach_service.list_available_physios(db)

# NEW: Get list of exercises to grab their IDs
@router.get("/exercises", response_model=List[ExerciseRead])
async def get_exercises(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ExerciseLibrary))
    return result.scalars().all()