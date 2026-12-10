"""
NeuralStride AI - Bicep Curl Exercise Detector
==============================================
Rule-based biomechanical detector for standing bicep curls (left, right, or bilateral).
Tracks elbow flexion (shoulder-elbow-wrist) and elbow flare.
"""

from typing import List, Optional

from .base import BaseExercise, ExerciseResult
from .angle_utils import calculate_angle, SingleSmoother
from .leg_raise import StateDebouncer, landmark_in_frame

CURL_PEAK_THRESHOLD = 60.0        # Elbow flexed <= 60 deg = full curl
CURL_SHALLOW_START = 120.0        # Must curl past 120 deg to count as a rep attempt
CURL_EXTENDED_THRESHOLD = 145.0   # Arm extended (idle UP state)
ELBOW_FLARE_RATIO = 0.22          # Horizontal drift of elbow relative to shoulder width
MIN_UP_FRAMES = 5


class BicepCurlExercise(BaseExercise):
    """Standing Bicep Curl detector."""

    def __init__(self, target_curl_angle: float = CURL_PEAK_THRESHOLD):
        super().__init__()
        self.target_curl_angle = target_curl_angle
        self.state_debouncer = StateDebouncer(frames=3)
        self.angle_smoother = SingleSmoother(buffer_size=5)
        self.tracking_active = False
        self.rep_started = False
        self.min_elbow_angle = 180.0
        self.rep_elbow_flare = False
        self.active_side: Optional[str] = None
        self.rep_left_frames = 0
        self.rep_right_frames = 0
        self.up_frame_count = 0

    def get_name(self) -> str:
        return "Bicep Curl"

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
        self.min_elbow_angle = 180.0
        self.rep_elbow_flare = False
        self.active_side = None
        self.rep_left_frames = 0
        self.rep_right_frames = 0
        self.up_frame_count = 0

    def check_ready(self, landmarks, mp_pose) -> tuple[bool, str]:
        ls = landmarks[mp_pose.PoseLandmark.LEFT_SHOULDER.value]
        rs = landmarks[mp_pose.PoseLandmark.RIGHT_SHOULDER.value]
        le = landmarks[mp_pose.PoseLandmark.LEFT_ELBOW.value]
        re = landmarks[mp_pose.PoseLandmark.RIGHT_ELBOW.value]
        lw = landmarks[mp_pose.PoseLandmark.LEFT_WRIST.value]
        rw = landmarks[mp_pose.PoseLandmark.RIGHT_WRIST.value]

        left_ok = all(landmark_in_frame(lm) for lm in (ls, le, lw))
        right_ok = all(landmark_in_frame(lm) for lm in (rs, re, rw))
        if not (left_ok or right_ok):
            return False, "Keep your upper body and arms visible in frame"
        return True, ""

    def update(self, landmarks, mp_pose, w, h, now) -> ExerciseResult:
        ls = landmarks[mp_pose.PoseLandmark.LEFT_SHOULDER.value]
        rs = landmarks[mp_pose.PoseLandmark.RIGHT_SHOULDER.value]
        le = landmarks[mp_pose.PoseLandmark.LEFT_ELBOW.value]
        re = landmarks[mp_pose.PoseLandmark.RIGHT_ELBOW.value]
        lw = landmarks[mp_pose.PoseLandmark.LEFT_WRIST.value]
        rw = landmarks[mp_pose.PoseLandmark.RIGHT_WRIST.value]

        self.tracking_active = True

        left_ang = calculate_angle((ls.x * w, ls.y * h), (le.x * w, le.y * h), (lw.x * w, lw.y * h))
        right_ang = calculate_angle((rs.x * w, rs.y * h), (re.x * w, re.y * h), (rw.x * w, rw.y * h))

        # Active arm is the one with greater flexion (smaller angle)
        if abs(left_ang - right_ang) >= 10:
            self.active_side = "LEFT" if left_ang < right_ang else "RIGHT"
            active_angle = min(left_ang, right_ang)
        else:
            active_angle = (left_ang + right_ang) / 2.0

        self.angle_smoother.update(active_angle)
        smooth_ang = self.angle_smoother.get_smoothed()

        # Check elbow flare relative to shoulder
        elbow_flared = False
        if self.active_side == "LEFT":
            elbow_flared = abs(le.x - ls.x) > ELBOW_FLARE_RATIO
        elif self.active_side == "RIGHT":
            elbow_flared = abs(re.x - rs.x) > ELBOW_FLARE_RATIO
        else:
            elbow_flared = abs(le.x - ls.x) > ELBOW_FLARE_RATIO or abs(re.x - rs.x) > ELBOW_FLARE_RATIO

        raw_state = (
            "DOWN"
            if smooth_ang <= self.target_curl_angle
            else "MID"
            if smooth_ang < CURL_EXTENDED_THRESHOLD
            else "UP"
        )
        state = self.state_debouncer.update(raw_state)

        issue_codes: List[str] = []
        feedback = "Curl your arm upward"

        if state in ("MID", "DOWN") and not self.rep_started:
            self.rep_started = True
            self.min_elbow_angle = smooth_ang
            self.rep_elbow_flare = False
            self.rep_left_frames = 0
            self.rep_right_frames = 0

        if self.rep_started:
            self.min_elbow_angle = min(self.min_elbow_angle, smooth_ang)
            if self.active_side == "LEFT":
                self.rep_left_frames += 1
            elif self.active_side == "RIGHT":
                self.rep_right_frames += 1

            if elbow_flared:
                self.rep_elbow_flare = True
                issue_codes.append("ELBOW_FLARE")
                feedback = "Keep your elbow tucked to your side"
            elif smooth_ang <= self.target_curl_angle:
                feedback = "Good peak curl — lower slowly"
            else:
                feedback = "Curl higher toward shoulder"

        rep_completed = False
        rep_had_issues = False
        rep_issues: List[str] = []
        rep_avg_angle = 0.0
        rep_side: Optional[str] = None

        if state == "UP":
            self.up_frame_count += 1
            if self.rep_started and self.up_frame_count >= MIN_UP_FRAMES:
                if self.min_elbow_angle <= CURL_SHALLOW_START:
                    self.rep_count += 1
                    rep_completed = True
                    rep_avg_angle = round(self.min_elbow_angle, 1)
                    if self.rep_left_frames > self.rep_right_frames:
                        rep_side = "LEFT"
                    elif self.rep_right_frames > self.rep_left_frames:
                        rep_side = "RIGHT"
                    if self.min_elbow_angle > self.target_curl_angle:
                        rep_issues.append("SHALLOW")
                    if self.rep_elbow_flare:
                        rep_issues.append("ELBOW_FLARE")
                    rep_had_issues = len(rep_issues) > 0
                    feedback = "Clean bicep curl!" if not rep_had_issues else "Form issue detected"
                self.rep_started = False
                self.min_elbow_angle = 180.0
                self.rep_elbow_flare = False
                self.rep_left_frames = 0
                self.rep_right_frames = 0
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
            left_angle=round(left_ang, 1),
            right_angle=round(right_ang, 1),
            avg_angle=round(smooth_ang, 1),
            active_side=self.active_side,
            rep_side=rep_side,
        )
