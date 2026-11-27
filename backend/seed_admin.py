# seed_admin.py
import asyncio
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.config import settings
from app.core.security import get_password_hash
from app.models.user import User, UserRole, ApprovalStatus


async def seed():
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(User).where(User.email == settings.FIRST_ADMIN_EMAIL)
        )
        if result.scalar_one_or_none():
            print("Admin already exists. Nothing to do.")
            return

        admin = User(
            full_name="Platform Admin",
            email=settings.FIRST_ADMIN_EMAIL,
            password_hash=get_password_hash(settings.FIRST_ADMIN_PASSWORD),
            role=UserRole.ADMIN,
            is_active=True,
            is_email_verified=True,
            approval_status=ApprovalStatus.N_A,
        )
        db.add(admin)
        await db.commit()
        print(f"✅ Admin created: {settings.FIRST_ADMIN_EMAIL}")


if __name__ == "__main__":
    asyncio.run(seed())