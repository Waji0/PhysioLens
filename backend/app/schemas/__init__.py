# app/schemas/__init__.py
from app.schemas.user import (
    UserBase, UserCreate, PatientCreate, PhysioCreate, 
    DoctorCreate, UserRead, UserRole
)
from app.schemas.auth import LoginRequest, Token, RefreshRequest, Message