# seed_exercises.py
import asyncio
from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.models.domain import ExerciseLibrary

EXERCISES = [
    {"name": "Knee Extension", "target_joint": "KNEE", "ideal_angle_range": {"min": 90, "max": 110}},
    {"name": "Shoulder Flexion", "target_joint": "SHOULDER", "ideal_angle_range": {"min": 150, "max": 180}},
    {"name": "Squat", "target_joint": "KNEE", "ideal_angle_range": {"min": 80, "max": 100}},
    {"name": "Elbow Curl", "target_joint": "ELBOW", "ideal_angle_range": {"min": 120, "max": 150}},
]

async def seed():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(ExerciseLibrary))
        if result.scalars().first():
            print("Exercises already seeded.")
            return

        for ex in EXERCISES:
            db.add(ExerciseLibrary(**ex))
            
        await db.commit()
        print("✅ Exercise library seeded successfully.")

if __name__ == "__main__":
    asyncio.run(seed())