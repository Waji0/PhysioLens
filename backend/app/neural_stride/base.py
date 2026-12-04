"""Base class for all exercise detectors."""

from dataclasses import dataclass, field
from typing import List, Optional

@dataclass
class ExerciseResult:
    """Result from one frame of exercise analysis."""
    state: str
    feedback: str
    form_labels: List[str] = field(default_factory=list)
    form_issue_codes: List[str] = field(default_factory=list)
    voice_message: Optional[str] = None
    rep_count: int = 0
    rep_completed: bool = False
    rep_had_issues: bool = False
    rep_issues: List[str] = field(default_factory=list)
    rep_avg_angle: float = 0.0
    back_angle: float = 0.0
    left_angle: float = 0.0
    right_angle: float = 0.0
    avg_angle: float = 0.0
    is_walking: bool = False
    active_side: Optional[str] = None
    rep_side: Optional[str] = None

class BaseExercise:
    """Base class for exercise detectors."""
    
    def __init__(self):
        self.rep_count = 0
    
    def get_name(self) -> str:
        return "Base Exercise"
    
    def check_ready(self, landmarks, mp_pose) -> tuple[bool, str]:
        """Check if person is in correct starting position."""
        return True, ""
    
    def reset(self):
        """Reset exercise state."""
        self.rep_count = 0
    
    def is_tracking(self) -> bool:
        """Whether exercise is currently tracking."""
        return False
    
    def get_idle_state(self) -> str:
        """State string meaning 'between reps'."""
        return "UP"
    
    def update(self, landmarks, mp_pose, w, h, now) -> ExerciseResult:
        """Process one frame and return analysis result."""
        raise NotImplementedError