"""
NeuralStride AI - Exercise Registry
===================================
Maps ExerciseLibrary names (e.g. "Leg Raise", "Side Leg Raise", "Squat", "Bicep Curl")
to their biomechanical rule-engine detector and optional ONNX ML classifier.
"""

from dataclasses import dataclass
from typing import Callable, Dict

from .base import BaseExercise
from .leg_raise import LegRaiseExercise
from .squat import SquatExercise
from .bicep_curl import BicepCurlExercise


@dataclass(frozen=True)
class ExerciseSpec:
    key: str
    display_name: str
    detector_factory: Callable[[], BaseExercise]
    has_ml_classifier: bool


EXERCISE_REGISTRY: Dict[str, ExerciseSpec] = {
    "leg_raise": ExerciseSpec(
        key="leg_raise",
        display_name="Side Leg Raise",
        detector_factory=LegRaiseExercise,
        has_ml_classifier=True,
    ),
    "squat": ExerciseSpec(
        key="squat",
        display_name="Squat",
        detector_factory=SquatExercise,
        has_ml_classifier=False,
    ),
    "bicep_curl": ExerciseSpec(
        key="bicep_curl",
        display_name="Bicep Curl",
        detector_factory=BicepCurlExercise,
        has_ml_classifier=False,
    ),
}

_ALIASES: Dict[str, str] = {
    "leg raise": "leg_raise",
    "side leg raise": "leg_raise",
    "leg_raise": "leg_raise",
    "squat": "squat",
    "squats": "squat",
    "bicep curl": "bicep_curl",
    "bicep curls": "bicep_curl",
    "bicep_curl": "bicep_curl",
}


def resolve_exercise_spec(exercise_name: str) -> ExerciseSpec:
    """Resolve any display name or alias to its ExerciseSpec."""
    normalized = (exercise_name or "").strip().lower()
    key = _ALIASES.get(normalized)
    if key and key in EXERCISE_REGISTRY:
        return EXERCISE_REGISTRY[key]
    raise ValueError(
        f"Exercise '{exercise_name}' is not supported. "
        f"Supported exercises: {[s.display_name for s in EXERCISE_REGISTRY.values()]}"
    )
