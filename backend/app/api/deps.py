# app/api/deps.py
from dataclasses import dataclass
import time
from typing import Union
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User, UserRole

# Simple Bearer token scheme (paste raw JWT in Swagger Authorize box)
bearer_scheme = HTTPBearer()


@dataclass(frozen=True)
class UserSnapshot:
    id: UUID
    role: UserRole
    is_active: bool
    is_email_verified: bool


_SNAPSHOT_TTL_SECONDS = 30.0
_snapshot_cache: dict[str, tuple[UserSnapshot, float]] = {}


def invalidate_user_snapshot(user_id: Union[UUID, str]) -> None:
    """Evict a user's cached auth snapshot so status/credential changes take effect immediately."""
    _snapshot_cache.pop(str(user_id), None)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    payload = decode_token(credentials.credentials)

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
        )

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
        )

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    if not user.is_email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account inactive",
        )

    return user


def require_role(*allowed_roles: UserRole):
    async def dependency(
        current_user: User = Depends(get_current_user),
    ) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role",
            )
        return current_user

    return dependency


async def get_current_patient(
    current_user: User = Depends(require_role(UserRole.PATIENT)),
) -> User:
    return current_user


async def get_current_physio(
    current_user: User = Depends(require_role(UserRole.PHYSIOTHERAPIST)),
) -> User:
    return current_user


async def get_current_doctor(
    current_user: User = Depends(require_role(UserRole.ORTHOPEDIC_DOCTOR)),
) -> User:
    return current_user


async def get_current_patient_snapshot(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> UserSnapshot:
    payload = decode_token(credentials.credentials)

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
        )

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
        )

    cache_key = str(user_id)
    now = time.monotonic()
    cached = _snapshot_cache.get(cache_key)
    if cached is not None and cached[1] > now:
        snapshot = cached[0]
    else:
        result = await db.execute(
            select(User.id, User.role, User.is_active, User.is_email_verified).where(
                User.id == user_id
            )
        )
        row = result.one_or_none()
        if not row:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
            )
        snapshot = UserSnapshot(
            id=row.id,
            role=row.role,
            is_active=row.is_active,
            is_email_verified=row.is_email_verified,
        )
        _snapshot_cache[cache_key] = (snapshot, now + _SNAPSHOT_TTL_SECONDS)

    if not snapshot.is_email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified",
        )

    if not snapshot.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account inactive",
        )

    if snapshot.role != UserRole.PATIENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient role",
        )

    return snapshot


async def get_current_admin(
    current_user: User = Depends(require_role(UserRole.ADMIN)),
) -> User:
    return current_user