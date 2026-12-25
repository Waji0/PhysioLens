"""
Unit tests for plan unique-name enforcement, plan editing, and session history plan enrichment.
Runs standalone with `python tests/test_plans_and_history.py` or via `pytest`.
"""

import asyncio
import sys
import unittest
from datetime import date, datetime, time, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

from fastapi import HTTPException

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.schemas.exercise import (  # noqa: E402
    ExercisePlanUpdate,
    ExerciseSessionRead,
    PlanItemCreate,
    PlanItemUpdate,
)
from app.services import exercise as exercise_service  # noqa: E402
from app.services import session as session_service  # noqa: E402


class _FakeResult:
    def __init__(self, scalar_val=None, scalars_list=None, rows=None):
        self._scalar_val = scalar_val
        self._scalars_list = scalars_list if scalars_list is not None else []
        self._rows = rows if rows is not None else []

    def scalar_one_or_none(self):
        return self._scalar_val

    def scalars(self):
        parent = self

        class _Scalars:
            def first(self):
                return parent._scalars_list[0] if parent._scalars_list else None

            def all(self):
                return list(parent._scalars_list)

        return _Scalars()

    def all(self):
        return list(self._rows)


class TestPlansAndHistory(unittest.TestCase):
    def test_duplicate_plan_name_on_create_raises_409(self):
        db = AsyncMock()
        # First execute: dup_stmt finds an existing plan id
        db.execute = AsyncMock(return_value=_FakeResult(scalars_list=[uuid4()]))

        items = [PlanItemCreate(exercise_id=uuid4(), target_reps=10, target_sets=3, order_index=1)]

        async def run():
            with patch.object(exercise_service, "verify_active_coach", new=AsyncMock()):
                with self.assertRaises(HTTPException) as ctx:
                    await exercise_service.create_exercise_plan(
                        db=db,
                        physio_id=uuid4(),
                        patient_id=uuid4(),
                        title="Morning Rehab",
                        items=items,
                        scheduled_time=time(9, 0),
                        duration_weeks=4,
                    )
                self.assertEqual(ctx.exception.status_code, 409)
                self.assertIn("Morning Rehab", ctx.exception.detail)

        asyncio.run(run())

    def test_update_plan_rejects_duplicate_name_with_409(self):
        physio_id = uuid4()
        patient_id = uuid4()
        plan_id = uuid4()
        fake_plan = SimpleNamespace(
            id=plan_id,
            patient_id=patient_id,
            created_by_id=physio_id,
            title="Old Plan",
            is_active=True,
            scheduled_time=None,
            duration_weeks=4,
            items=[],
        )
        db = AsyncMock()
        # 1st execute: fetch plan; 2nd execute: duplicate title check returns conflict id
        db.execute = AsyncMock(
            side_effect=[
                _FakeResult(scalar_val=fake_plan),
                _FakeResult(scalars_list=[uuid4()]),
            ]
        )

        items = [PlanItemUpdate(exercise_id=uuid4(), target_reps=12, target_sets=3, order_index=1)]

        async def run():
            with patch.object(exercise_service, "verify_active_coach", new=AsyncMock()):
                with self.assertRaises(HTTPException) as ctx:
                    await exercise_service.update_exercise_plan(
                        db=db,
                        plan_id=plan_id,
                        physio_id=physio_id,
                        title="Existing Other Plan",
                        items=items,
                    )
                self.assertEqual(ctx.exception.status_code, 409)

        asyncio.run(run())

    def test_update_plan_rejects_non_creator_with_403(self):
        creator_id = uuid4()
        other_physio_id = uuid4()
        patient_id = uuid4()
        plan_id = uuid4()
        fake_plan = SimpleNamespace(
            id=plan_id,
            patient_id=patient_id,
            created_by_id=creator_id,
            title="Creator Plan",
            is_active=True,
            scheduled_time=None,
            duration_weeks=4,
            items=[],
        )
        db = AsyncMock()
        db.execute = AsyncMock(return_value=_FakeResult(scalar_val=fake_plan))
        items = [PlanItemUpdate(exercise_id=uuid4(), target_reps=12, target_sets=3, order_index=1)]

        async def run():
            with patch.object(exercise_service, "verify_active_coach", new=AsyncMock()):
                with self.assertRaises(HTTPException) as ctx:
                    await exercise_service.update_exercise_plan(
                        db=db,
                        plan_id=plan_id,
                        physio_id=other_physio_id,
                        title="Edited Title",
                        items=items,
                    )
                self.assertEqual(ctx.exception.status_code, 403)

        asyncio.run(run())

    def test_update_plan_reconciles_existing_new_and_removed_items(self):
        physio_id = uuid4()
        patient_id = uuid4()
        plan_id = uuid4()
        ex1_id = uuid4()
        ex2_id = uuid4()
        kept_item_id = uuid4()
        removed_item_id = uuid4()

        kept_item = SimpleNamespace(
            id=kept_item_id,
            exercise_id=ex1_id,
            target_reps=10,
            target_sets=2,
            order_index=1,
            target_angle_snapshot={"min": 45, "max": 90},
        )
        removed_item = SimpleNamespace(
            id=removed_item_id,
            exercise_id=ex2_id,
            target_reps=8,
            target_sets=2,
            order_index=2,
            target_angle_snapshot={"min": 80, "max": 100},
        )
        fake_plan = SimpleNamespace(
            id=plan_id,
            patient_id=patient_id,
            created_by_id=physio_id,
            title="Phase 1",
            is_active=True,
            scheduled_time=time(8, 0),
            duration_weeks=4,
            items=[kept_item, removed_item],
        )
        ex1 = SimpleNamespace(id=ex1_id, ideal_angle_range={"min": 45, "max": 90})
        ex2 = SimpleNamespace(id=ex2_id, ideal_angle_range={"min": 80, "max": 100})

        db = AsyncMock()
        db.add = MagicMock()
        db.delete = AsyncMock()
        db.commit = AsyncMock()
        # Executes: 1) load plan, 2) dup title check (none), 3) fetch ex1, 4) fetch ex2, 5) detach sessions for removed_item
        db.execute = AsyncMock(
            side_effect=[
                _FakeResult(scalar_val=fake_plan),
                _FakeResult(scalars_list=[]),
                _FakeResult(scalar_val=ex1),
                _FakeResult(scalar_val=ex2),
                _FakeResult(),
            ]
        )

        payload = ExercisePlanUpdate(
            title="Phase 1 Updated",
            scheduled_time=time(9, 30),
            duration_weeks=6,
            items=[
                PlanItemUpdate(
                    id=kept_item_id,
                    exercise_id=ex1_id,
                    target_reps=15,
                    target_sets=4,
                    order_index=1,
                ),
                PlanItemUpdate(
                    id=None,
                    exercise_id=ex2_id,
                    target_reps=12,
                    target_sets=3,
                    order_index=2,
                ),
            ],
        )

        async def run():
            with (
                patch.object(exercise_service, "verify_active_coach", new=AsyncMock()),
                patch.object(
                    exercise_service, "get_plan_details", new=AsyncMock(return_value=fake_plan)
                ) as mock_details,
            ):
                res = await exercise_service.update_exercise_plan(
                    db=db,
                    plan_id=plan_id,
                    physio_id=physio_id,
                    title=payload.title,
                    scheduled_time=payload.scheduled_time,
                    duration_weeks=payload.duration_weeks,
                    items=payload.items,
                )
                self.assertEqual(res.title, "Phase 1 Updated")
                self.assertEqual(res.duration_weeks, 6)
                self.assertEqual(kept_item.target_reps, 15)
                self.assertEqual(kept_item.target_sets, 4)
                db.add.assert_called_once()
                db.delete.assert_awaited_once_with(removed_item)
                db.commit.assert_awaited_once()
                mock_details.assert_awaited_once_with(db, plan_id)

        asyncio.run(run())

    def test_get_patient_history_attaches_plan_metadata(self):
        patient_id = uuid4()
        plan_id = uuid4()
        sess = SimpleNamespace(
            id=uuid4(),
            patient_id=patient_id,
            exercise_id=uuid4(),
            plan_item_id=uuid4(),
            date=date(2026, 12, 25),
            reps_completed=12,
            target_reps=12,
            avg_joint_angle=78.5,
            form_deviation_score=92.0,
            daily_score=92.0,
            tracking_lost=False,
            created_at=datetime.now(timezone.utc),
        )
        db = AsyncMock()
        db.execute = AsyncMock(
            return_value=_FakeResult(rows=[(sess, "Leg Raise", plan_id, "Morning Rehab")])
        )

        async def run():
            rows = await session_service.get_patient_history(db, patient_id)
            self.assertEqual(len(rows), 1)
            validated = ExerciseSessionRead.model_validate(rows[0])
            self.assertEqual(validated.exercise_name, "Leg Raise")
            self.assertEqual(validated.plan_id, plan_id)
            self.assertEqual(validated.plan_title, "Morning Rehab")

        asyncio.run(run())


if __name__ == "__main__":
    unittest.main()
