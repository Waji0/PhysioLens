"""Session tracker - logs reps and builds summary."""

import time
from typing import Dict, List, Any

ISSUE_NAMES = {
    "BACK_LEAN": "Back lean",
    "SEVERE_LEAN": "Severe back lean",
    "KNEE_FORWARD": "Front knee over toe",
    "HIP_DROP": "Hip drop",
    "SHALLOW": "Shallow squat",
    "HIP_SAG": "Hip sag",
    "PIKE": "Pike",
    "HANDS_NARROW": "Hands too narrow",
    "HANDS_WIDE": "Hands too wide",
    "ELBOW_FLARE": "Elbow flare",
    "KNEE_BENT": "Knee bent during leg raise",
    "TOO_FAST": "Rep too fast",
    "TOO_SLOW": "Rep too slow",
}

EXERCISE_ISSUE_NAMES = {
    "Side Leg Raise": {
        "SHALLOW": "Shallow raise",
        "KNEE_BENT": "Knee bent during leg raise",
    },
}

def issue_display_name(code, exercise_name=None):
    """Resolve issue code to display string."""
    if exercise_name and exercise_name in EXERCISE_ISSUE_NAMES:
        override = EXERCISE_ISSUE_NAMES[exercise_name].get(code)
        if override:
            return override
    return ISSUE_NAMES.get(code, code)

class SessionTracker:
    """Records workout session data."""
    
    def __init__(self, exercise_name=None, start_time=None):
        self.exercise_name = exercise_name
        self.start_time = start_time if start_time is not None else time.time()
        self.end_time = None
        self.reps = []
        self.total_reps = 0
        self.clean_reps = 0
        self.form_issue_reps = 0
        self.form_issue_breakdown = {}
    
    def log_rep(self, rep_number, had_form_issues, issues, avg_knee_angle, side=None, timestamp=None):
        """Log a completed rep."""
        self.total_reps += 1
        rep_time = timestamp if timestamp is not None else time.time()
        
        rep_data = {
            "rep": rep_number,
            "timestamp": max(0.0, rep_time - self.start_time),
            "clean": not had_form_issues,
            "issues": issues.copy() if issues else [],
            "avg_knee_angle": round(avg_knee_angle, 1),
            "side": side,
        }
        self.reps.append(rep_data)
        
        if had_form_issues:
            self.form_issue_reps += 1
            for issue in issues:
                if issue not in self.form_issue_breakdown:
                    self.form_issue_breakdown[issue] = 0
                self.form_issue_breakdown[issue] += 1
        else:
            self.clean_reps += 1
    
    def end_session(self, end_time=None):
        """Record session end time."""
        self.end_time = end_time if end_time is not None else time.time()
    
    def get_summary(self):
        """Build summary dictionary."""
        elapsed = max(0.0, (self.end_time if self.end_time is not None else time.time()) - self.start_time)
        minutes = int(elapsed) // 60
        seconds = int(elapsed) % 60
        
        form_issues_str = ""
        if self.form_issue_breakdown:
            parts = []
            for issue, count in self.form_issue_breakdown.items():
                name = issue_display_name(issue, self.exercise_name)
                parts.append(f"{name}: {count}")
            form_issues_str = ", ".join(parts)
        else:
            form_issues_str = "None"
        
        clean_pct = 0
        if self.total_reps > 0:
            clean_pct = round((self.clean_reps / self.total_reps) * 100, 1)

        left_reps = sum(1 for r in self.reps if r.get("side") == "LEFT")
        right_reps = sum(1 for r in self.reps if r.get("side") == "RIGHT")
        left_clean_reps = sum(1 for r in self.reps if r.get("side") == "LEFT" and r.get("clean"))
        right_clean_reps = sum(1 for r in self.reps if r.get("side") == "RIGHT" and r.get("clean"))
        sides_used = [s for s, cnt in (("LEFT", left_reps), ("RIGHT", right_reps)) if cnt > 0]
        
        return {
            "total_reps": self.total_reps,
            "clean_reps": self.clean_reps,
            "form_issue_reps": self.form_issue_reps,
            "clean_percentage": clean_pct,
            "duration": f"{minutes:02d}:{seconds:02d}",
            "duration_seconds": round(elapsed, 1),
            "form_issues": form_issues_str,
            "rep_details": self.reps,
            "leg_breakdown": {
                "left_reps": left_reps,
                "right_reps": right_reps,
                "left_clean_reps": left_clean_reps,
                "right_clean_reps": right_clean_reps,
                "sides_used": sides_used,
            },
        }