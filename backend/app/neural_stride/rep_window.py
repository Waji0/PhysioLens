"""Rep window tracker - tracks frame boundaries of each repetition."""

ABORT_GRACE_FRAMES = 6

class RepWindowTracker:
    """Tracks rep boundaries and emits rep events."""
    
    def __init__(self, idle_state):
        self.idle_state = idle_state
        self.current_rep = None
        self._next_rep_id = 1
        self._idle_frame_count = 0
    
    def update(self, frame_number, timestamp, result):
        """
        Process one frame's ExerciseResult.
        
        Returns:
            Rep event dict if rep completed/aborted, else None
        """
        if self.current_rep is None:
            if result.state != self.idle_state and result.state != "INVALID":
                self.current_rep = {
                    "rep_id": self._next_rep_id,
                    "start_frame": frame_number,
                    "start_timestamp": timestamp,
                    "side": getattr(result, "active_side", None),
                }
                self._next_rep_id += 1
                self._idle_frame_count = 0
            return None

        active_side = getattr(result, "active_side", None)
        if active_side:
            self.current_rep["side"] = active_side
        
        if result.rep_completed:
            self._idle_frame_count = 0
            return self._close(
                frame_number, timestamp,
                completed=True, aborted=False,
                clean=not result.rep_had_issues,
                issues=list(result.rep_issues),
                avg_angle=result.rep_avg_angle,
                side=getattr(result, "rep_side", None) or self.current_rep.get("side"),
            )
        
        if result.state == self.idle_state:
            self._idle_frame_count += 1
            if self._idle_frame_count >= ABORT_GRACE_FRAMES:
                self._idle_frame_count = 0
                return self._close(
                    frame_number, timestamp,
                    completed=False, aborted=True,
                    clean=None, issues=[], avg_angle=0,
                )
            return None
        
        self._idle_frame_count = 0
        return None
    
    def abort(self, frame_number, timestamp):
        """Force-close any open rep as aborted."""
        if self.current_rep is None:
            return None
        self._idle_frame_count = 0
        return self._close(
            frame_number, timestamp,
            completed=False, aborted=True,
            clean=None, issues=[], avg_angle=0,
        )
    
    def reset(self):
        """Discard open rep and restart numbering."""
        self.current_rep = None
        self._next_rep_id = 1
        self._idle_frame_count = 0
    
    def _close(self, frame_number, timestamp, completed, aborted, clean, issues, avg_angle, side=None):
        rep = self.current_rep
        self.current_rep = None
        return {
            "rep_id": rep["rep_id"],
            "start_frame": rep["start_frame"],
            "end_frame": frame_number,
            "start_timestamp": round(rep["start_timestamp"], 4),
            "end_timestamp": round(timestamp, 4),
            "duration": round(timestamp - rep["start_timestamp"], 4),
            "completed": completed,
            "aborted": aborted,
            "clean": clean,
            "issues": issues,
            "avg_angle": avg_angle,
            "side": side or rep.get("side"),
        }