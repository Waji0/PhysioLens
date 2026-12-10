"""
Automated Backend Core Test Suite (Phase 1 & Phase 2)
=====================================================
Runs with either `pytest` or standalone `python tests/test_phase2_core.py`.
Covers:
  - Multi-exercise registry & alias resolution
  - Squat & Bicep Curl synthetic session analysis (rep counting, duration, no ML crash)
  - Session landmark payload validation (33-landmark guard & length matching)
  - Email service console fallback
  - Auth password-reset schema validation
"""

import asyncio
import math
import sys
import unittest
from pathlib import Path
from uuid import uuid4

from pydantic import ValidationError

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.neural_stride.registry import resolve_exercise_spec  # noqa: E402
from app.services.neural_stride_analyzer import NeuralStrideAnalyzer  # noqa: E402
from app.services import email as email_service  # noqa: E402
from app.api.v1.endpoints.sessions import (  # noqa: E402
    LiveRepScorePayload,
    MLSessionPayloadWithLandmarks,
)
from app.schemas.auth import ResetPasswordRequest  # noqa: E402


def _base_33_frame():
    return [[0.5, 0.2, 0.0, 0.95] for _ in range(33)]


def _make_squat_frame(knee_angle_deg: float):
    """Synthesize a 33-landmark frame where hip-knee-ankle angle equals knee_angle_deg."""
    pts = _base_33_frame()
    # Shoulders & hips upright
    pts[11] = [0.42, 0.20, 0.0, 0.96]
    pts[12] = [0.58, 0.20, 0.0, 0.96]
    pts[23] = [0.45, 0.45, 0.0, 0.96]
    pts[24] = [0.55, 0.45, 0.0, 0.96]

    # Place knee at (x, 0.65) and bend shin backward/forward to produce knee_angle_deg
    # Vector knee->hip is (0, -0.20). We rotate knee->ankle by knee_angle_deg from knee->hip.
    rad = math.radians(knee_angle_deg)
    for hip_idx, knee_idx, ankle_idx, hx in ((23, 25, 27, 0.45), (24, 26, 28, 0.55)):
        kx, ky = hx, 0.65
        ax = kx + 0.20 * math.sin(rad)
        ay = ky - 0.20 * math.cos(rad)
        pts[knee_idx] = [kx, ky, 0.0, 0.96]
        pts[ankle_idx] = [ax, ay, 0.0, 0.96]
    return pts


def _make_bicep_curl_frame(elbow_angle_deg: float):
    """Synthesize a 33-landmark frame where right shoulder-elbow-wrist equals elbow_angle_deg."""
    pts = _base_33_frame()
    # Left arm resting extended
    pts[11] = [0.40, 0.25, 0.0, 0.96]
    pts[13] = [0.40, 0.45, 0.0, 0.96]
    pts[15] = [0.40, 0.65, 0.0, 0.96]

    # Right arm curling
    sx, sy = 0.60, 0.25
    ex, ey = 0.60, 0.45
    rad = math.radians(elbow_angle_deg)
    wx = ex + 0.20 * math.sin(rad)
    wy = ey - 0.20 * math.cos(rad)
    pts[12] = [sx, sy, 0.0, 0.96]
    pts[14] = [ex, ey, 0.0, 0.96]
    pts[16] = [wx, wy, 0.0, 0.96]
    return pts


class TestPhase2Core(unittest.TestCase):
    def test_exercise_registry_resolution(self):
        self.assertEqual(resolve_exercise_spec("Leg Raise").key, "leg_raise")
        self.assertEqual(resolve_exercise_spec("Side Leg Raise").key, "leg_raise")
        self.assertTrue(resolve_exercise_spec("Leg Raise").has_ml_classifier)

        self.assertEqual(resolve_exercise_spec("Squat").key, "squat")
        self.assertFalse(resolve_exercise_spec("Squat").has_ml_classifier)

        self.assertEqual(resolve_exercise_spec("Bicep Curl").key, "bicep_curl")
        self.assertFalse(resolve_exercise_spec("Bicep Curl").has_ml_classifier)

        with self.assertRaises(ValueError):
            resolve_exercise_spec("Unknown Exercise")

    def test_squat_analyzer_counts_reps_and_duration(self):
        frames = []
        timestamps = []
        t = 0.0
        dt = 1.0 / 30.0
        # 2 full squats (175 -> 90 -> 175)
        for _ in range(10):
            frames.append(_make_squat_frame(175.0))
            timestamps.append(round(t, 5))
            t += dt
        for _ in range(2):
            for i in range(40):
                ang = 175.0 - 85.0 * math.sin(math.pi * i / 39.0)
                frames.append(_make_squat_frame(ang))
                timestamps.append(round(t, 5))
                t += dt
            for _ in range(15):
                frames.append(_make_squat_frame(175.0))
                timestamps.append(round(t, 5))
                t += dt

        res = NeuralStrideAnalyzer("Squat").analyze_session(frames, timestamps)
        self.assertEqual(res["exercise_name"], "Squat")
        self.assertEqual(res["total_reps"], 2)
        self.assertEqual(res["clean_reps"], 2)
        self.assertFalse(res["classifier_available"])
        self.assertGreater(res["duration_seconds"], 3.0)

    def test_bicep_curl_analyzer_counts_reps(self):
        frames = []
        timestamps = []
        t = 0.0
        dt = 1.0 / 30.0
        for _ in range(10):
            frames.append(_make_bicep_curl_frame(165.0))
            timestamps.append(round(t, 5))
            t += dt
        for _ in range(2):
            for i in range(36):
                ang = 165.0 - 115.0 * math.sin(math.pi * i / 35.0)
                frames.append(_make_bicep_curl_frame(ang))
                timestamps.append(round(t, 5))
                t += dt
            for _ in range(15):
                frames.append(_make_bicep_curl_frame(165.0))
                timestamps.append(round(t, 5))
                t += dt

        res = NeuralStrideAnalyzer("Bicep Curl").analyze_session(frames, timestamps)
        self.assertEqual(res["exercise_name"], "Bicep Curl")
        self.assertEqual(res["total_reps"], 2)
        self.assertFalse(res["classifier_available"])

    def test_landmark_payload_validation_blocks_bad_frames(self):
        # LiveRepScorePayload must reject frames without 33 landmarks
        with self.assertRaises(ValidationError):
            LiveRepScorePayload(rep_number=1, frames=[[[0.1, 0.2, 0.0, 0.9]] * 5])

        # MLSessionPayloadWithLandmarks must reject mismatched timestamps
        with self.assertRaises(ValidationError):
            MLSessionPayloadWithLandmarks(
                exercise_id=uuid4(),
                reps_completed=1,
                target_reps=5,
                avg_joint_angle=50.0,
                landmarks_list=[_base_33_frame()],
                timestamps=[],
            )

        # Valid 33-landmark frame passes
        ok = LiveRepScorePayload(rep_number=1, frames=[_base_33_frame()])
        self.assertEqual(len(ok.frames), 1)

    def test_reset_password_schema_min_length(self):
        with self.assertRaises(ValidationError):
            ResetPasswordRequest(token="abc", new_password="short")
        ok = ResetPasswordRequest(token="abc", new_password="ValidPassword123")
        self.assertEqual(ok.token, "abc")

    def test_email_console_fallback(self):
        coro = email_service.send_password_reset_email(
            "patient@example.com", "Test Patient", "sample-token-123"
        )
        try:
            coro.send(None)
            self.fail("Expected console email fallback to complete without awaiting I/O")
        except StopIteration as stop:
            self.assertEqual(stop.value, "console")


if __name__ == "__main__":
    unittest.main(verbosity=2)
