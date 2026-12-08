# app/api/v1/endpoints/admin.py
# from typing import List
# from uuid import UUID

# from fastapi import APIRouter, Depends
# from sqlalchemy.ext.asyncio import AsyncSession

# from app.core.database import get_db
# from app.api.deps import get_current_admin, invalidate_user_snapshot
# from app.models.user import User
# from app.services import admin as admin_service
# from app.schemas.admin import PendingProfessionalRead, RejectRequest, Message

# from pydantic import BaseModel as PydanticBase
# from app.schemas.admin import AuditLogRead

# from app.services import session as session_service
# from app.schemas.exercise import ExerciseSessionRead




from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel as PydanticBase

from app.core.database import get_db
from app.api.deps import get_current_admin, invalidate_user_snapshot
from app.models.user import User
from app.services import admin as admin_service
from app.services import session as session_service
from app.schemas.admin import PendingProfessionalRead, RejectRequest, Message, AuditLogRead
from app.schemas.exercise import ExerciseSessionRead

router = APIRouter()

class AssignDoctorRequest(PydanticBase):
    doctor_id: UUID

class AssignPhysioRequest(PydanticBase):
    physio_id: UUID




# ... existing endpoints (pending-professionals, approve, reject, assign-doctor, audit-logs, stats, patients, doctors, physios, details) ...


@router.get("/pending-professionals", response_model=List[PendingProfessionalRead])
async def pending_professionals(
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    users = await admin_service.list_pending_professionals(db)
    return [admin_service.to_pending_read(u) for u in users]


@router.post("/professionals/{user_id}/approve", response_model=Message)
async def approve_professional(
    user_id: UUID,
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await admin_service.approve_professional(db, user_id, admin)
    invalidate_user_snapshot(user_id)
    return {"message": f"{user.full_name} approved successfully"}


@router.post("/professionals/{user_id}/reject", response_model=Message)
async def reject_professional(
    user_id: UUID,
    body: RejectRequest,
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await admin_service.reject_professional(db, user_id, body.rejection_reason, admin)
    invalidate_user_snapshot(user_id)
    return {"message": f"{user.full_name} rejected"}

@router.post("/patients/{patient_id}/assign-doctor")
async def assign_doctor(
    patient_id: UUID,
    body: AssignDoctorRequest,
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    await admin_service.assign_doctor_to_patient(db, patient_id, body.doctor_id, admin)
    return {"message": "Doctor assigned successfully"}

@router.get("/audit-logs", response_model=List[AuditLogRead])
async def audit_logs(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.get_audit_logs(db)

@router.get("/stats")
async def stats(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.get_platform_stats(db)

@router.get("/patients")
async def patients(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.list_patients(db)

# @router.get("/doctors")
# async def doctors(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
#     return await admin_service.list_approved_doctors(db)

@router.get("/doctors")
async def doctors(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.list_doctors_full(db)

@router.get("/physios")
async def physios(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.list_physios(db)

@router.get("/patients/{patient_id}/detail")
async def patient_detail(patient_id: UUID, admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.get_patient_detail(db, patient_id)

@router.get("/patients/{patient_id}/history", response_model=List[ExerciseSessionRead])
async def patient_history(patient_id: UUID, admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await session_service.get_patient_history(db, patient_id)

@router.get("/physios/{physio_id}/detail")
async def physio_detail(physio_id: UUID, admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.get_physio_detail(db, physio_id)

@router.get("/doctors/{doctor_id}/detail")
async def doctor_detail(doctor_id: UUID, admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.get_doctor_detail(db, doctor_id)


# NEW: Care teams
@router.get("/care-teams")
async def care_teams(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.get_care_teams(db)

# NEW: Assign physio to patient (admin override)
@router.post("/patients/{patient_id}/assign-physio")
async def assign_physio(
    patient_id: UUID,
    body: AssignPhysioRequest,
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    await admin_service.assign_physio_to_patient(db, patient_id, body.physio_id, admin)
    return {"message": "Physiotherapist assigned"}

# NEW: All sessions monitor
@router.get("/sessions")
async def all_sessions(admin: User = Depends(get_current_admin), db: AsyncSession = Depends(get_db)):
    return await admin_service.get_all_sessions(db)