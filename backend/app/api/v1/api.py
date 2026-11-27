# app/api/v1/api.py
from fastapi import APIRouter
from app.api.v1.endpoints import auth, admin, public, coach, plans, sessions, doctor



api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"])
api_router.include_router(public.router, prefix="/public", tags=["public"])
api_router.include_router(coach.router, prefix="/coach", tags=["coach"])
api_router.include_router(plans.router, prefix="/plans", tags=["plans"])
api_router.include_router(sessions.router, prefix="/sessions", tags=["sessions"])
api_router.include_router(doctor.router, prefix="/doctor", tags=["doctor"])

