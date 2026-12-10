"""
NeuralStride AI - Squat Exercise Detector
=========================================
Rule-based biomechanical detector for bilateral bodyweight squats.
Tracks knee flexion (hip-knee-ankle) and torso lean.
"""

import math
from typing import List

from .base import BaseExercise, ExerciseResult
from .angle_utils import calculate_angle, SingleSmoother
from .leg_raise import StateDebouncer, landmark_in_frame

SQUAT_DOWN_THRESHOLD = 105.0     # Knee angle <= 105 deg = full depth
SQUAT_SHALLOW_START = 140.0      # Must bend past 140 deg to count as a rep attempt
SQUAT_UP_THRESHOLD = 155.0       # Standing upright
BACK_LEAN_THRESHOLD = 35.0       # Excess lateral/forward trunk lean
MIN_UP_FRAMES = 5


class SquatExercise(BaseExercise):
    """Bilateral Squat detector."""

    def __init__(self, target_depth_angle: float = SQUAT_DOWN_THRESHOLD):
        super().__init__()
        self.target_depth_angle = target_depth_angle
        self.state_debouncer = StateDebouncer(frames=3)
        self.angle_smoother = SingleSmoother(buffer_size=7)
        self.tracking_active = False
        self.rep_started = False
        self.min_knee_angle = 180.0
        self.rep_back_lean = False
        self.up_frame_count = 0

    def get_name(self) -> str:
        return "Squat"

    def is_tracking(self) -> bool:
        return self.tracking_active

    def get_idle_state(self) -> str:
        return "UP"

    def reset(self):
        super().reset()
        self.state_debouncer.reset()
        self.angle_smoother.reset()
        self.tracking_active = False
        self.rep_started = False
        self.min_knee_angle = 180.0
        self.rep_back_lean = False
        self.up_frame_count = 0

    def check_ready(self, landmarks, mp_pose) -> tuple[bool, str]:
        lh = landmarks[mp_pose.PoseLandmark.LEFT_HIP.value]
        rh = landmarks[mp_pose.PoseLandmark.RIGHT_HIP.value]
        lk = landmarks[mp_pose.PoseLandmark.LEFT_KNEE.value]
        rk = landmarks[mp_pose.PoseLandmark.RIGHT_KNEE.value]
        la = landmarks[mp_pose.PoseLandmark.LEFT_ANKLE.value]
        ra = landmarks[mp_pose.PoseLandmark.RIGHT_ANKLE.value]

        if not all(landmark_in_frame(lm) for lm in (lh, rh, lk, rk, la, ra)):
            return False, "Step back — get your full legs in frame"
        return True, ""

    def update(self, landmarks, mp_pose, w, h, now) -> ExerciseResult:
        ls = landmarks[mp_pose.PoseLandmark.LEFT_SHOULDER.value]
        rs = landmarks[mp_pose.PoseLandmark.RIGHT_SHOULDER.value]
        lh = landmarks[mp_pose.PoseLandmark.LEFT_HIP.value]
        rh = landmarks[mp_pose.PoseLandmark.RIGHT_HIP.value]
        lk = landmarks[mp_pose.PoseLandmark.LEFT_KNEE.value]
        rk = landmarks[mp_pose.PoseLandmark.RIGHT_KNEE.value]
        la = landmarks[mp_pose.PoseLandmark.LEFT_ANKLE.value]
        ra = landmarks[mp_pose.PoseLandmark.RIGHT_ANKLE.value]

        self.tracking_active = True

        left_knee = calculate_angle((lh.x * w, lh.y * h), (lk.x * w, lk.y * h), (la.x * w, la.y * h))
        right_knee = calculate_angle((rh.x * w, rh.y * h), (rk.x * w, rk.y * h), (ra.x * w, ra.y * h))
        avg_knee = (left_knee + right_knee) / 2.0
        self.angle_smoother.update(avg_knee)
        smooth_knee = self.angle_smoother.get_smoothed()

        # Trunk lean from vertical
        mid_sh_x, mid_sh_y = (ls.x + rs.x) / 2.0, (ls.y + rs.y) / 2.0
        mid_hp_x, mid_hp_y = (lh.x + rh.x) / 2.0, (lh.y + rh.y) / 2.0
        dx = mid_sh_x - mid_hp_x
        dy = mid_hp_y - mid_sh_y
        back_angle = abs(math.degrees(math.atan2(abs(dx), dy))) if dy > 1e-6 else 0.0

        raw_state = (
            "DOWN"
            if smooth_knee <= self.target_depth_angle
            else "MID"
            if smooth_knee < SQUAT_UP_THRESHOLD
            else "UP"
        )
        state = self.state_debouncer.update(raw_state)

        issue_codes: List[str] = []
        feedback = "Lower into squat"

        if state in ("MID", "DOWN") and not self.rep_started:
            self.rep_started = True
            self.min_knee_angle = smooth_knee
            self.rep_back_lean = False

        if self.rep_started:
            self.min_knee_angle = min(self.min_knee_angle, smooth_knee)
            if back_angle > BACK_LEAN_THRESHOLD:
                self.rep_back_lean = True
                issue_codes.append("BACK_LEAN")
                feedback = "Keep your chest up"
            elif smooth_knee <= self.target_depth_angle:
                feedback = "Good depth — stand back up"
            else:
                feedback = "Squat a bit deeper"

        rep_completed = False
        rep_had_issues = False
        rep_issues: List[str] = []
        rep_avg_angle = 0.0

        if state == "UP":
            self.up_frame_count += 1
            if self.rep_started and self.up_frame_count >= MIN_UP_FRAMES:
                if self.min_knee_angle <= SQUAT_SHALLOW_START:
                    self.rep_count += 1
                    rep_completed = True
                    rep_avg_angle = round(self.min_knee_angle, 1)
                    if self.min_knee_angle > self.target_depth_angle:
                        rep_issues.append("SHALLOW")
                    if self.rep_back_lean:
                        rep_issues.append("BACK_LEAN")
                    rep_had_issues = len(rep_issues) > 0
                    feedback = "Clean squat!" if not rep_had_issues else "Form issue detected"
                self.rep_started = False
                self.min_knee_angle = 180.0
                self.rep_back_lean = False
        else:
            self.up_frame_count = 0

        return ExerciseResult(
            state=state,
            feedback=feedback,
            form_issue_codes=issue_codes,
            rep_count=self.rep_count,
            rep_completed=rep_completed,
            rep_had_issues=rep_had_issues,
            rep_issues=rep_issues,
            rep_avg_angle=rep_avg_angle,
            back_angle=round(back_angle, 1),
            left_angle=round(left_knee, 1),
            right_angle=round(right_knee, 1),
            avg_angle=round(smooth_knee, 1),
        )
