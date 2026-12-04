# seed_exercises.py
import asyncio
from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.models.domain import ExerciseLibrary

EXERCISES = [
    {"name": "Leg Raise", "target_joint": "HIP", "ideal_angle_range": {"min": 45, "max": 90}, "description": "Side leg raise with straight knee and controlled hip abduction."},
    {"name": "Squat", "target_joint": "KNEE", "ideal_angle_range": {"min": 80, "max": 100}, "description": "Controlled bilateral knee flexion squat."},
    {"name": "Bicep Curl", "target_joint": "ELBOW", "ideal_angle_range": {"min": 30, "max": 150}, "description": "Controlled elbow flexion and extension curl."},
]

async def seed():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(ExerciseLibrary))
        existing_names = {ex.name for ex in result.scalars().all()}

        added = 0
        for ex in EXERCISES:
            if ex["name"] not in existing_names:
                db.add(ExerciseLibrary(**ex))
                added += 1

        if added == 0:
            print("Core exercises already seeded.")
            return

        await db.commit()
        print(f"Exercise library updated successfully ({added} added).")

if __name__ == "__main__":
    asyncio.run(seed())