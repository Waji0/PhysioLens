# app/services/auth.py
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status
from uuid import UUID

from app.models.user import User, PatientProfile, PhysiotherapistProfile, OrthopedicDoctorProfile, UserRole, ApprovalStatus
from app.models.auth import EmailVerificationToken, PasswordResetToken, RefreshSession
from app.schemas.user import PatientCreate, PhysioCreate, DoctorCreate, UserProfileUpdate
from app.core.security import (
    get_password_hash, verify_password, create_access_token, 
    create_refresh_token, get_token_hash, create_email_verification_token
)
from app.core.config import settings

from app.core.security import decode_token


async def get_user_by_email(db: AsyncSession, email: str) -> Optional[User]:
    normalized = email.strip().lower()
    result = await db.execute(select(User).where(func.lower(User.email) == normalized))
    return result.scalar_one_or_none()


async def _normalize_and_check_mobile(db: AsyncSession, mobile: Optional[str]) -> Optional[str]:
    cleaned = mobile.strip() if mobile and mobile.strip() else None
    if cleaned:
        existing = await db.execute(select(User.id).where(User.mobile == cleaned))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=409, detail="Mobile number is already in use")
    return cleaned


async def _check_license_unique(db: AsyncSession, profile_cls, license_number: str) -> str:
    cleaned = license_number.strip()
    existing = await db.execute(select(profile_cls.user_id).where(profile_cls.license_number == cleaned))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="License number is already registered")
    return cleaned

async def _create_verification_token(db: AsyncSession, user_id: UUID) -> str:
    raw_token = create_email_verification_token()
    token_hash = get_token_hash(raw_token)
    
    db_token = EmailVerificationToken(
        user_id=user_id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=24)
    )
    db.add(db_token)
    return raw_token

async def register_patient(db: AsyncSession, user_in: PatientCreate) -> Tuple[User, str]:
    normalized_email = user_in.email.strip().lower()
    existing_user = await get_user_by_email(db, normalized_email)
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    cleaned_mobile = await _normalize_and_check_mobile(db, user_in.mobile)
    hashed_password = get_password_hash(user_in.password)
    
    new_user = User(
        email=normalized_email,
        full_name=user_in.full_name,
        password_hash=hashed_password,
        mobile=cleaned_mobile,
        address=user_in.address,
        dob=user_in.dob,
        gender=user_in.gender,
        role=UserRole.PATIENT,
        is_active=False,
        is_email_verified=False,
        approval_status=ApprovalStatus.N_A
    )
    db.add(new_user)
    await db.flush()

    profile = PatientProfile(
        user_id=new_user.id,
        medical_history=user_in.medical_history,
        emergency_contact=user_in.emergency_contact
    )
    db.add(profile)

    raw_token = await _create_verification_token(db, new_user.id)
    
    await db.commit()
    await db.refresh(new_user)
    return new_user, raw_token

async def register_physio(db: AsyncSession, user_in: PhysioCreate) -> Tuple[User, str]:
    normalized_email = user_in.email.strip().lower()
    existing_user = await get_user_by_email(db, normalized_email)
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    cleaned_mobile = await _normalize_and_check_mobile(db, user_in.mobile)
    cleaned_license = await _check_license_unique(db, PhysiotherapistProfile, user_in.license_number)
    hashed_password = get_password_hash(user_in.password)
    
    new_user = User(
        email=normalized_email,
        full_name=user_in.full_name,
        password_hash=hashed_password,
        mobile=cleaned_mobile,
        address=user_in.address,
        dob=user_in.dob,
        gender=user_in.gender,
        role=UserRole.PHYSIOTHERAPIST,
        is_active=False,
        is_email_verified=False,
        approval_status=ApprovalStatus.PENDING
    )
    db.add(new_user)
    await db.flush()

    profile = PhysiotherapistProfile(
        user_id=new_user.id,
        license_number=cleaned_license,
        specialization=user_in.specialization,
        experience_years=user_in.experience_years
    )
    db.add(profile)

    raw_token = await _create_verification_token(db, new_user.id)
    
    await db.commit()
    await db.refresh(new_user)
    return new_user, raw_token

async def register_doctor(db: AsyncSession, user_in: DoctorCreate) -> Tuple[User, str]:
    normalized_email = user_in.email.strip().lower()
    existing_user = await get_user_by_email(db, normalized_email)
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    cleaned_mobile = await _normalize_and_check_mobile(db, user_in.mobile)
    cleaned_license = await _check_license_unique(db, OrthopedicDoctorProfile, user_in.license_number)
    hashed_password = get_password_hash(user_in.password)
    
    new_user = User(
        email=normalized_email,
        full_name=user_in.full_name,
        password_hash=hashed_password,
        mobile=cleaned_mobile,
        address=user_in.address,
        dob=user_in.dob,
        gender=user_in.gender,
        role=UserRole.ORTHOPEDIC_DOCTOR,
        is_active=False,
        is_email_verified=False,
        approval_status=ApprovalStatus.PENDING
    )
    db.add(new_user)
    await db.flush()

    profile = OrthopedicDoctorProfile(
        user_id=new_user.id,
        license_number=cleaned_license,
        specialization=user_in.specialization,
        hospital_affiliation=user_in.hospital_affiliation
    )
    db.add(profile)

    raw_token = await _create_verification_token(db, new_user.id)
    
    await db.commit()
    await db.refresh(new_user)
    return new_user, raw_token

async def verify_email(db: AsyncSession, token: str) -> User:
    token_hash = get_token_hash(token)
    result = await db.execute(
        select(EmailVerificationToken).where(EmailVerificationToken.token_hash == token_hash)
    )
    db_token = result.scalar_one_or_none()

    if not db_token or db_token.used_at is not None:
        raise HTTPException(status_code=400, detail="Invalid or used token")
    
    if db_token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token expired")

    result = await db.execute(select(User).where(User.id == db_token.user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_email_verified = True
    
    # Patients become active immediately. Professionals wait for Admin approval.
    if user.role == UserRole.PATIENT:
        user.is_active = True
    
    db_token.used_at = datetime.now(timezone.utc)
    await db.commit()
    return user

async def authenticate_user(db: AsyncSession, email: str, password: str) -> User:
    user = await get_user_by_email(db, email)
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    
    if not user.is_email_verified:
        raise HTTPException(status_code=403, detail="Email not verified")
        
    if not user.is_active:
        if user.approval_status == ApprovalStatus.PENDING:
            raise HTTPException(status_code=403, detail="Account pending admin approval")
        elif user.approval_status == ApprovalStatus.REJECTED:
            raise HTTPException(status_code=403, detail=f"Account rejected: {user.rejection_reason}")
        else:
            raise HTTPException(status_code=403, detail="Account inactive")

    user.last_login_at = datetime.now(timezone.utc)
    await db.commit()
    return user

async def create_tokens(db: AsyncSession, user: User, device_info: str = None, ip_address: str = None):
    access_token = create_access_token(subject=user.id)
    refresh_token = create_refresh_token(subject=user.id)
    
    refresh_token_hash = get_token_hash(refresh_token)
    
    session = RefreshSession(
        user_id=user.id,
        token_hash=refresh_token_hash,
        device_info=device_info,
        ip_address=ip_address,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    )
    db.add(session)
    await db.commit()
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }

async def refresh_tokens(
    db: AsyncSession,
    refresh_token: str,
    device_info: str = None,
    ip_address: str = None,
):
    payload = decode_token(refresh_token)

    if not payload:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid token type")

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid refresh token payload")

    token_hash = get_token_hash(refresh_token)

    result = await db.execute(
        select(RefreshSession).where(RefreshSession.token_hash == token_hash)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=401, detail="Refresh session not found")

    # Token reuse detection
    if session.revoked_at is not None:
        await revoke_all_sessions(db, session.user_id)
        raise HTTPException(
            status_code=401,
            detail="Refresh token reuse detected. All sessions revoked.",
        )

    if session.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Refresh token expired")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not active")

    new_access_token = create_access_token(subject=user.id)
    new_refresh_token = create_refresh_token(subject=user.id)
    new_refresh_hash = get_token_hash(new_refresh_token)

    # Revoke old refresh token
    session.revoked_at = datetime.now(timezone.utc)
    session.last_used_at = datetime.now(timezone.utc)
    session.replaced_by_token_hash = new_refresh_hash

    # Create new session
    new_session = RefreshSession(
        user_id=user.id,
        token_hash=new_refresh_hash,
        device_info=device_info or session.device_info,
        ip_address=ip_address or session.ip_address,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )

    db.add(new_session)
    await db.commit()

    return {
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
    }

async def revoke_refresh_token(db: AsyncSession, refresh_token: str) -> Optional[UUID]:
    token_hash = get_token_hash(refresh_token)

    result = await db.execute(
        select(RefreshSession).where(RefreshSession.token_hash == token_hash)
    )
    session = result.scalar_one_or_none()

    if session and session.revoked_at is None:
        session.revoked_at = datetime.now(timezone.utc)
        await db.commit()

    return session.user_id if session else None

async def revoke_all_sessions(db: AsyncSession, user_id):
    result = await db.execute(
        select(RefreshSession).where(
            RefreshSession.user_id == user_id,
            RefreshSession.revoked_at.is_(None),
        )
    )

    sessions = result.scalars().all()

    for session in sessions:
        session.revoked_at = datetime.now(timezone.utc)

    await db.commit()
    return True


async def get_user_profile(db: AsyncSession, user_id: UUID) -> User:
    stmt = (
        select(User)
        .where(User.id == user_id)
        .options(
            selectinload(User.patient_profile),
            selectinload(User.physio_profile),
            selectinload(User.doctor_profile),
        )
    )
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


async def update_user_profile(
    db: AsyncSession,
    user_id: UUID,
    data: UserProfileUpdate,
) -> User:
    user = await get_user_profile(db, user_id)
    fields = data.model_fields_set

    if "full_name" in fields and data.full_name is not None:
        cleaned_name = data.full_name.strip()
        if not cleaned_name:
            raise HTTPException(status_code=400, detail="Full name cannot be empty")
        user.full_name = cleaned_name

    if "mobile" in fields:
        cleaned_mobile = data.mobile.strip() if data.mobile and data.mobile.strip() else None
        if cleaned_mobile and cleaned_mobile != user.mobile:
            existing = await db.execute(
                select(User).where(User.mobile == cleaned_mobile, User.id != user.id)
            )
            if existing.scalar_one_or_none():
                raise HTTPException(status_code=400, detail="Mobile number is already in use")
        user.mobile = cleaned_mobile

    if "address" in fields:
        user.address = data.address.strip() if data.address and data.address.strip() else None

    if "dob" in fields:
        user.dob = data.dob

    if "gender" in fields:
        user.gender = data.gender.strip() if data.gender and data.gender.strip() else None

    # Role-specific profile updates
    if user.role == UserRole.PATIENT and user.patient_profile:
        if "emergency_contact" in fields:
            ec = data.emergency_contact
            user.patient_profile.emergency_contact = ec.strip() if ec and ec.strip() else None
        if "medical_history" in fields and data.medical_history is not None:
            user.patient_profile.medical_history = [
                item.strip() for item in data.medical_history if item and item.strip()
            ]

    elif user.role == UserRole.PHYSIOTHERAPIST and user.physio_profile:
        if "specialization" in fields and data.specialization is not None:
            cleaned_spec = data.specialization.strip()
            if not cleaned_spec:
                raise HTTPException(status_code=400, detail="Specialization cannot be empty")
            user.physio_profile.specialization = cleaned_spec
        if "experience_years" in fields and data.experience_years is not None:
            user.physio_profile.experience_years = data.experience_years
        if "is_accepting_patients" in fields and data.is_accepting_patients is not None:
            user.physio_profile.is_accepting_patients = data.is_accepting_patients

    elif user.role == UserRole.ORTHOPEDIC_DOCTOR and user.doctor_profile:
        if "specialization" in fields and data.specialization is not None:
            cleaned_spec = data.specialization.strip()
            if not cleaned_spec:
                raise HTTPException(status_code=400, detail="Specialization cannot be empty")
            user.doctor_profile.specialization = cleaned_spec
        if "hospital_affiliation" in fields:
            hosp = data.hospital_affiliation
            user.doctor_profile.hospital_affiliation = (
                hosp.strip() if hosp and hosp.strip() else None
            )

    await db.commit()
    return await get_user_profile(db, user_id)


async def change_user_password(
    db: AsyncSession,
    user: User,
    current_password: str,
    new_password: str,
) -> bool:
    if not verify_password(current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if current_password == new_password:
        raise HTTPException(
            status_code=400,
            detail="New password must be different from your current password",
        )

    user.password_hash = get_password_hash(new_password)
    # Revoke all active refresh sessions so stolen/old tokens cannot be reused
    await revoke_all_sessions(db, user.id)
    return True


async def create_resend_verification_token(db: AsyncSession, email: str) -> Optional[Tuple[User, str]]:
    """Create a fresh verification token if user exists and is not yet verified."""
    user = await get_user_by_email(db, email)
    if not user or user.is_email_verified:
        return None
    raw_token = await _create_verification_token(db, user.id)
    await db.commit()
    return user, raw_token


async def create_password_reset_token(db: AsyncSession, email: str) -> Optional[Tuple[User, str]]:
    """Create a 1-hour single-use password reset token if user exists."""
    user = await get_user_by_email(db, email)
    if not user:
        return None
    raw_token = create_email_verification_token()
    token_hash = get_token_hash(raw_token)
    db_token = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    db.add(db_token)
    await db.commit()
    return user, raw_token


async def reset_password_with_token(db: AsyncSession, token: str, new_password: str) -> User:
    """Validate reset token, update password, mark token used, and revoke all refresh sessions."""
    token_hash = get_token_hash(token)
    result = await db.execute(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    )
    db_token = result.scalar_one_or_none()

    if not db_token or db_token.used_at is not None:
        raise HTTPException(status_code=400, detail="Invalid or already used reset token")

    if db_token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Password reset token has expired")

    user_res = await db.execute(select(User).where(User.id == db_token.user_id))
    user = user_res.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.password_hash = get_password_hash(new_password)
    db_token.used_at = datetime.now(timezone.utc)
    # Revoke all active refresh sessions (also commits user + token updates)
    await revoke_all_sessions(db, user.id)
    return user

