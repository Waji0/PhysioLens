# app/api/v1/endpoints/auth.py
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.services import auth as auth_service
from app.services import email as email_service
from app.schemas.auth import (
    LoginRequest,
    Token,
    Message,
    RefreshRequest,
    VerifyEmailRequest,
    ResendVerificationRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
)
from app.schemas.user import (
    PatientCreate,
    PhysioCreate,
    DoctorCreate,
    UserRead,
    UserProfileRead,
    UserProfileUpdate,
    ChangePasswordRequest,
)

from app.api.deps import get_current_user, invalidate_user_snapshot
from app.models.user import User


router = APIRouter()

@router.post("/register/patient", response_model=Message)
async def register_patient(user_in: PatientCreate, db: AsyncSession = Depends(get_db)):
    user, raw_token = await auth_service.register_patient(db, user_in)
    await email_service.send_verification_email(user.email, user.full_name, raw_token)
    return {"message": "Registration successful. Please check your email to verify your account."}

@router.post("/register/physio", response_model=Message)
async def register_physio(user_in: PhysioCreate, db: AsyncSession = Depends(get_db)):
    user, raw_token = await auth_service.register_physio(db, user_in)
    await email_service.send_verification_email(user.email, user.full_name, raw_token)
    return {"message": "Registration successful. Please verify your email. Admin approval is pending."}

@router.post("/register/doctor", response_model=Message)
async def register_doctor(user_in: DoctorCreate, db: AsyncSession = Depends(get_db)):
    user, raw_token = await auth_service.register_doctor(db, user_in)
    await email_service.send_verification_email(user.email, user.full_name, raw_token)
    return {"message": "Registration successful. Please verify your email. Admin approval is pending."}

@router.get("/verify-email", response_model=Message)
async def verify_email_get(token: str, db: AsyncSession = Depends(get_db)):
    user = await auth_service.verify_email(db, token)
    if user.role.value == "PATIENT":
        return {"message": "Email verified. You can now log in."}
    return {"message": "Email verified. Your account is now pending admin approval."}

@router.post("/verify-email", response_model=Message)
async def verify_email_post(body: VerifyEmailRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_service.verify_email(db, body.token)
    if user.role.value == "PATIENT":
        return {"message": "Email verified. You can now log in."}
    return {"message": "Email verified. Your account is now pending admin approval."}

@router.post("/resend-verification", response_model=Message)
async def resend_verification(body: ResendVerificationRequest, db: AsyncSession = Depends(get_db)):
    result = await auth_service.create_resend_verification_token(db, body.email)
    if result:
        user, raw_token = result
        await email_service.send_verification_email(user.email, user.full_name, raw_token)
    return {"message": "If an unverified account exists for that email, a new verification link has been sent."}

@router.post("/forgot-password", response_model=Message)
async def forgot_password(body: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    result = await auth_service.create_password_reset_token(db, body.email)
    if result:
        user, raw_token = result
        await email_service.send_password_reset_email(user.email, user.full_name, raw_token)
    return {"message": "If an account exists for that email, a password reset link has been sent."}

@router.post("/reset-password", response_model=Message)
async def reset_password(body: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_service.reset_password_with_token(db, body.token, body.new_password)
    invalidate_user_snapshot(user.id)
    return {"message": "Password has been reset successfully. You can now log in."}

@router.post("/login", response_model=Token)
async def login(request: Request, credentials: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await auth_service.authenticate_user(db, credentials.email, credentials.password)
    
    device_info = request.headers.get("User-Agent")
    ip_address = request.client.host if request.client else "127.0.0.1"
    
    tokens = await auth_service.create_tokens(db, user, device_info, ip_address)
    return tokens

@router.get("/me", response_model=UserRead)
async def get_me(
    current_user: User = Depends(get_current_user),
):
    return current_user

@router.get("/profile", response_model=UserProfileRead)
async def get_my_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await auth_service.get_user_profile(db, current_user.id)

@router.put("/profile", response_model=UserProfileRead)
async def update_my_profile(
    profile_in: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await auth_service.update_user_profile(db, current_user.id, profile_in)

@router.post("/change-password", response_model=Message)
async def change_password(
    body: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await auth_service.change_user_password(
        db=db,
        user=current_user,
        current_password=body.current_password,
        new_password=body.new_password,
    )
    invalidate_user_snapshot(current_user.id)
    return {"message": "Password updated successfully"}

@router.post("/refresh", response_model=Token)
async def refresh_token(
    request: Request,
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
):
    device_info = request.headers.get("User-Agent")
    ip_address = request.client.host if request.client else "127.0.0.1"

    return await auth_service.refresh_tokens(
        db=db,
        refresh_token=body.refresh_token,
        device_info=device_info,
        ip_address=ip_address,
    )

@router.post("/logout", response_model=Message)
async def logout(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
):
    revoked_user_id = await auth_service.revoke_refresh_token(db, body.refresh_token)
    if revoked_user_id is not None:
        invalidate_user_snapshot(revoked_user_id)
    return {"message": "Logged out successfully"}

@router.post("/logout-all", response_model=Message)
async def logout_all(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await auth_service.revoke_all_sessions(db, current_user.id)
    invalidate_user_snapshot(current_user.id)
    return {"message": "Logged out from all devices"}

