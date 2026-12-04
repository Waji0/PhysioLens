"""
NeuralStride AI - Side Leg Raise Exercise Detector (Front View)
================================================================
Ported from Neural-Stride project.
"""

import time
import math
from dataclasses import dataclass
from typing import List, Optional

from .base import BaseExercise, ExerciseResult
from .angle_utils import calculate_angle, SingleSmoother

RAISE_ANGLE_THRESHOLD = 45
SHALLOW_RAISE_THRESHOLD = 25
KNEE_STRAIGHT_THRESHOLD = 168
MIN_DOWN_FRAMES = 5
MIN_UP_FRAMES = 5
FAST_REP_THRESHOLD = 1.3
SLOW_REP_THRESHOLD = 5.0
GENERAL_COOLDOWN = 1.0
POSTURE_COOLDOWN = 1.5

def calculate_abduction_angle(hip_lm, ankle_lm):
    """Calculate hip abduction angle (leg raise angle from vertical)."""
    dx = ankle_lm.x - hip_lm.x
    dy = ankle_lm.y - hip_lm.y
    if dy < 1e-6:
        return 90.0
    return abs(math.degrees(math.atan2(abs(dx), dy)))

def detect_active_side(left_hip, right_hip, left_ankle, right_ankle):
    """Detect which leg is being raised."""
    left_angle = calculate_abduction_angle(left_hip, left_ankle)
    right_angle = calculate_abduction_angle(right_hip, right_ankle)
    
    diff = abs(left_angle - right_angle)
    if diff < 5:
        return None
    return "LEFT" if left_angle > right_angle else "RIGHT"

def landmark_in_frame(lm, min_visibility=0.5):
    """Check if landmark is trustworthy."""
    return lm.visibility >= min_visibility and 0.0 <= lm.y <= 1.0

def check_knee_straight(hip_lm, knee_lm, ankle_lm):
    """Check if knee is straight."""
    hip = (hip_lm.x * 640, hip_lm.y * 480)
    knee = (knee_lm.x * 640, knee_lm.y * 480)
    ankle = (ankle_lm.x * 640, ankle_lm.y * 480)
    angle = calculate_angle(hip, knee, ankle)
    return angle >= KNEE_STRAIGHT_THRESHOLD, angle

class StateDebouncer:
    """Prevents state flickering."""
    
    def __init__(self, frames=3):
        self.count = 0
        self.required = frames
        self.last_state = "UP"
    
    def update(self, raw_state):
        if raw_state == self.last_state:
            self.count = 0
            return self.last_state
        self.count += 1
        if self.count >= self.required:
            self.last_state = raw_state
            self.count = 0
        return self.last_state
    
    def reset(self):
        self.count = 0
        self.last_state = "UP"

@dataclass
class Landmark:
    """Simplified landmark structure for JSON input."""
    x: float
    y: float
    z: float = 0.0
    visibility: float = 1.0

class LegRaiseExercise(BaseExercise):
    """Side Leg Raise exercise detector."""
    
    def __init__(self):
        super().__init__()
        self.get_name = lambda: "Side Leg Raise"
        
        self.state_debouncer = StateDebouncer(frames=3)
        self.active_side = None
        
        self.left_knee_smoother = SingleSmoother()
        self.right_knee_smoother = SingleSmoother()
        self.angle_smoother = SingleSmoother(buffer_size=7)
        
        self.tracking_active = False
        self.rep_started = False
        self.rep_knee_bent = False
        self.rep_peak_angle = 0
        self.rep_left_frames = 0
        self.rep_right_frames = 0
        self.down_frame_count = 0
        self.up_frame_count = 0
        self.rep_start_time = None
        
        self.last_voice_time = 0
        self.last_posture_voice = None
        self.last_posture_voice_time = 0
        self.good_rep_spoken = False
        
        self.current_abduction_angle = 0
        self.current_knee_angle = 0
    
    def check_ready(self, landmarks, mp_pose):
        ls = landmarks[mp_pose.PoseLandmark.LEFT_SHOULDER.value]
        rs = landmarks[mp_pose.PoseLandmark.RIGHT_SHOULDER.value]
        lh = landmarks[mp_pose.PoseLandmark.LEFT_HIP.value]
        rh = landmarks[mp_pose.PoseLandmark.RIGHT_HIP.value]
        la = landmarks[mp_pose.PoseLandmark.LEFT_ANKLE.value]
        ra = landmarks[mp_pose.PoseLandmark.RIGHT_ANKLE.value]
        
        shoulder_y_diff = abs(ls.y - rs.y)
        hip_y_diff = abs(lh.y - rh.y)
        
        upright = shoulder_y_diff < 0.06 and hip_y_diff < 0.06
        if upright:
            return True, ""
        return False, "Stand facing the camera with feet together"
    
    def reset(self):
        super().reset()
        self.state_debouncer.reset()
        self.active_side = None
        self.left_knee_smoother.reset()
        self.right_knee_smoother.reset()
        self.angle_smoother.reset()
        self.tracking_active = False
        self.rep_started = False
        self.rep_knee_bent = False
        self.rep_peak_angle = 0
        self.rep_left_frames = 0
        self.rep_right_frames = 0
        self.down_frame_count = 0
        self.up_frame_count = 0
        self.rep_start_time = None
        self.last_voice_time = 0
        self.last_posture_voice = None
        self.last_posture_voice_time = 0
        self.good_rep_spoken = False
        self.current_abduction_angle = 0
        self.current_knee_angle = 0
    
    def is_tracking(self):
        return self.tracking_active
    
    def get_idle_state(self):
        return "UP"
    
    def update(self, landmarks, mp_pose, w, h, now):
        """
        Process one frame.
        
        Args:
            landmarks: List of 33 MediaPipe landmarks (as Landmark objects)
            mp_pose: MediaPipe pose solution (for landmark indices)
            w, h: Frame dimensions
            now: Current timestamp
        
        Returns:
            ExerciseResult with analysis
        """
        ls = landmarks[mp_pose.PoseLandmark.LEFT_SHOULDER.value]
        rs = landmarks[mp_pose.PoseLandmark.RIGHT_SHOULDER.value]
        lh = landmarks[mp_pose.PoseLandmark.LEFT_HIP.value]
        rh = landmarks[mp_pose.PoseLandmark.RIGHT_HIP.value]
        lk = landmarks[mp_pose.PoseLandmark.LEFT_KNEE.value]
        rk = landmarks[mp_pose.PoseLandmark.RIGHT_KNEE.value]
        la = landmarks[mp_pose.PoseLandmark.LEFT_ANKLE.value]
        ra = landmarks[mp_pose.PoseLandmark.RIGHT_ANKLE.value]
        
        if not (landmark_in_frame(lh) and landmark_in_frame(rh) and
                landmark_in_frame(la) and landmark_in_frame(ra)):
            return ExerciseResult(
                state="INVALID",
                feedback="Get fully in frame",
                rep_count=self.rep_count,
                back_angle=0,
                left_angle=self.current_abduction_angle,
                right_angle=self.current_abduction_angle,
                avg_angle=self.current_abduction_angle,
            )
        
        left_abd = calculate_abduction_angle(lh, la)
        right_abd = calculate_abduction_angle(rh, ra)
        
        self.active_side = detect_active_side(lh, rh, la, ra)
        if self.active_side is None:
            active_abd = (left_abd + right_abd) / 2
        elif self.active_side == "LEFT":
            active_abd = left_abd
        else:
            active_abd = right_abd
        
        self.angle_smoother.update(active_abd)
        smoothed_angle = self.angle_smoother.get_smoothed()
        self.current_abduction_angle = smoothed_angle
        
        if self.active_side:
            side_label = self.active_side.capitalize()
            angle_display = f"{side_label} leg: {smoothed_angle:.0f} deg"
        else:
            angle_display = f"{smoothed_angle:.0f} deg"
        
        feedback = angle_display
        
        if smoothed_angle >= RAISE_ANGLE_THRESHOLD:
            raw_state = "DOWN"
        elif smoothed_angle >= 15:
            raw_state = "MID"
        else:
            raw_state = "UP"
        
        state = self.state_debouncer.update(raw_state)
        self.tracking_active = True
        
        posture_issues = []
        voice_msg = None
        rep_completed = False
        rep_had_issues = False
        rep_issues = []
        completed_rep_side = None
        
        if self.active_side == "LEFT":
            knee_straight, knee_angle = check_knee_straight(lh, lk, la)
        elif self.active_side == "RIGHT":
            knee_straight, knee_angle = check_knee_straight(rh, rk, ra)
        else:
            knee_straight = True
            knee_angle = 180.0
        
        self.current_knee_angle = knee_angle
        
        if not knee_straight and smoothed_angle >= 15:
            posture_issues.append("KNEE_BENT")
            if self.rep_started:
                self.rep_knee_bent = True
        
        if not self.rep_started and state in ["MID", "DOWN"]:
            self.rep_started = True
            self.rep_start_time = now
            self.rep_knee_bent = False
            self.rep_peak_angle = 0
            self.rep_left_frames = 0
            self.rep_right_frames = 0
        
        if self.rep_started:
            self.rep_peak_angle = max(self.rep_peak_angle, smoothed_angle)
            if self.active_side == "LEFT":
                self.rep_left_frames += 1
            elif self.active_side == "RIGHT":
                self.rep_right_frames += 1
            if self.rep_peak_angle < RAISE_ANGLE_THRESHOLD:
                posture_issues.append("SHALLOW")
        
        if state == "DOWN":
            self.down_frame_count += 1
            self.up_frame_count = 0
            
            if self.down_frame_count == MIN_DOWN_FRAMES and not self.good_rep_spoken:
                self.good_rep_spoken = True
        else:
            self.down_frame_count = 0
        
        if state == "UP":
            self.up_frame_count += 1
            
            if self.rep_started and self.up_frame_count >= MIN_UP_FRAMES and self.rep_peak_angle >= SHALLOW_RAISE_THRESHOLD:
                rep_completed = True
                self.rep_count += 1
                self.rep_started = False
                self.good_rep_spoken = False

                if self.rep_left_frames == 0 and self.rep_right_frames == 0:
                    completed_rep_side = None
                else:
                    completed_rep_side = "LEFT" if self.rep_left_frames >= self.rep_right_frames else "RIGHT"
                self.rep_left_frames = 0
                self.rep_right_frames = 0
                
                if self.rep_peak_angle < RAISE_ANGLE_THRESHOLD:
                    rep_had_issues = True
                    rep_issues.append("SHALLOW")
                if self.rep_knee_bent:
                    rep_had_issues = True
                    rep_issues.append("KNEE_BENT")
                
                if "KNEE_BENT" in rep_issues and "SHALLOW" in rep_issues:
                    voice_msg = "Rep counted, straighten your knee and raise higher"
                elif "KNEE_BENT" in rep_issues:
                    voice_msg = "Rep counted, straighten your knee"
                elif "SHALLOW" in rep_issues:
                    voice_msg = "Rep counted, raise your leg higher"
                else:
                    voice_msg = "Good leg raise"
                
                self.rep_start_time = None
        else:
            self.up_frame_count = 0
        
        if not rep_completed:
            if posture_issues:
                if "KNEE_BENT" in posture_issues:
                    feedback = "Keep your knee straight"
                    posture_voice = "Straighten your knee"
                else:
                    feedback = "Fix your form"
                    posture_voice = None
                
                if posture_voice and posture_voice != self.last_posture_voice:
                    if now - self.last_posture_voice_time >= POSTURE_COOLDOWN:
                        voice_msg = posture_voice
                        self.last_voice_time = now
                        self.last_posture_voice = posture_voice
                        self.last_posture_voice_time = now
        else:
            self.last_posture_voice = None
        
        if self.rep_started and self.rep_peak_angle < SHALLOW_RAISE_THRESHOLD and state == "UP":
            if now - self.last_posture_voice_time >= GENERAL_COOLDOWN:
                voice_msg = "Raise your leg higher"
                self.last_voice_time = now
                self.last_posture_voice_time = now
                self.rep_started = False
                self.rep_start_time = None
                self.rep_left_frames = 0
                self.rep_right_frames = 0
        
        return ExerciseResult(
            state=state,
            feedback=feedback if posture_issues else angle_display,
            form_labels=posture_issues,
            form_issue_codes=posture_issues,
            voice_message=voice_msg,
            rep_count=self.rep_count,
            back_angle=0,
            rep_completed=rep_completed,
            rep_had_issues=rep_had_issues,
            rep_issues=rep_issues,
            rep_avg_angle=self.rep_peak_angle,
            left_angle=left_abd,
            right_angle=right_abd,
            avg_angle=smoothed_angle,
            active_side=self.active_side,
            rep_side=completed_rep_side,
        )