"""
Neural-Stride Integration Module
=================================
Exercise form analysis engine integrated from Neural-Stride project.
Provides real-time pose analysis, rep counting, and form issue detection.

Exercises supported:
- Side Leg Raise (fully integrated)
- (Future: Squat, Push-up, Plank, Lunge)
"""

from .base import BaseExercise, ExerciseResult
from .leg_raise import LegRaiseExercise
from .squat import SquatExercise
from .bicep_curl import BicepCurlExercise
from .registry import ExerciseSpec, EXERCISE_REGISTRY, resolve_exercise_spec
from .rep_window import RepWindowTracker
from .session_tracker import SessionTracker
from .angle_utils import calculate_angle, SingleSmoother

__all__ = [
    "BaseExercise",
    "ExerciseResult",
    "LegRaiseExercise",
    "SquatExercise",
    "BicepCurlExercise",
    "ExerciseSpec",
    "EXERCISE_REGISTRY",
    "resolve_exercise_spec",
    "RepWindowTracker",
    "SessionTracker",
    "calculate_angle",
    "SingleSmoother",
]