# # app/api/v1/endpoints/coach.py
# from typing import List
# from uuid import UUID
# from fastapi import APIRouter, Depends
# from sqlalchemy.ext.asyncio import AsyncSession

# from app.core.database import get_db
# from app.api.deps import get_current_patient, get_current_physio
# from app.models.user import User
# from app.services import coach as coach_service
# from app.schemas.coach import CoachRequestCreate, CoachAssignmentRead
# from app.schemas.auth import Message

# router = APIRouter()

# # --- Patient Endpoints ---
# @router.post("/request", response_model=Message)
# async def request_coach(
#     body: CoachRequestCreate,
#     patient: User = Depends(get_current_patient),
#     db: AsyncSession = Depends(get_db),
# ):
#     await coach_service.request_coach(db, patient.id, body.physio_id)
#     return {"message": "Request sent to physiotherapist"}

# # --- Physio Endpoints ---
# @router.get("/requests", response_model=List[CoachAssignmentRead])
# async def get_pending_requests(
#     physio: User = Depends(get_current_physio),
#     db: AsyncSession = Depends(get_db),
# ):
#     return await coach_service.get_physio_requests(db, physio.id, "REQUESTED")

# @router.post("/requests/{assignment_id}/accept", response_model=Message)
# async def accept_request(
#     assignment_id: UUID,
#     physio: User = Depends(get_current_physio),
#     db: AsyncSession = Depends(get_db),
# ):
#     await coach_service.respond_to_request(db, physio.id, assignment_id, accept=True)
#     return {"message": "Request accepted. Patient is now active."}

# @router.post("/requests/{assignment_id}/reject", response_model=Message)
# async def reject_request(
#     assignment_id: UUID,
#     physio: User = Depends(get_current_physio),
#     db: AsyncSession = Depends(get_db),
# ):
#     await coach_service.respond_to_request(db, physio.id, assignment_id, accept=False)
#     return {"message": "Request rejected"}

# @router.get("/my-patients")
# async def my_patients(
#     physio: User = Depends(get_current_physio),
#     db: AsyncSession = Depends(get_db),
# ):
#     return await coach_service.get_active_patients_for_physio(db, physio.id)



from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_patient, get_current_physio
from app.models.user import User
from app.services import coach as coach_service
from app.schemas.coach import CoachRequestCreate, CoachAssignmentRead
from app.schemas.auth import Message

router = APIRouter()

# --- Patient Endpoints ---
@router.post("/request", response_model=Message)
async def request_coach(
    body: CoachRequestCreate,
    patient: User = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    await coach_service.request_coach(db, patient.id, body.physio_id)
    return {"message": "Request sent to physiotherapist"}


# NEW: Directory with status
@router.get("/directory")
async def directory(
    patient: User = Depends(get_current_patient),
    db: AsyncSession = Depends(get_db),
):
    return await coach_service.get_directory_for_patient(db, patient.id)


# --- Physio Endpoints ---
@router.get("/requests", response_model=List[CoachAssignmentRead])
async def get_pending_requests(
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    return await coach_service.get_physio_requests(db, physio.id, "REQUESTED")

@router.post("/requests/{assignment_id}/accept", response_model=Message)
async def accept_request(
    assignment_id: UUID,
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    await coach_service.respond_to_request(db, physio.id, assignment_id, accept=True)
    return {"message": "Request accepted. Patient is now active."}

@router.post("/requests/{assignment_id}/reject", response_model=Message)
async def reject_request(
    assignment_id: UUID,
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    await coach_service.respond_to_request(db, physio.id, assignment_id, accept=False)
    return {"message": "Request rejected"}

@router.get("/my-patients")
async def my_patients(
    physio: User = Depends(get_current_physio),
    db: AsyncSession = Depends(get_db),
):
    return await coach_service.get_active_patients_for_physio(db, physio.id)