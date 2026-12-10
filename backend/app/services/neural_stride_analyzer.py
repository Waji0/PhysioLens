# """
# Neural-Stride Integration Service
# ==================================
# Wraps Neural-Stride exercise analysis for use in FastAPI endpoints.
# Processes landmark data and returns detailed session analysis.
# """

# import time
# from typing import List, Dict, Any
# from dataclasses import dataclass
# import mediapipe as mp

# from app.neural_stride import (
#     LegRaiseExercise,
#     RepWindowTracker,
#     SessionTracker,
#     calculate_angle,
# )

# @dataclass
# class MediaPipeLandmark:
#     """MediaPipe-compatible landmark structure."""
#     x: float
#     y: float
#     z: float = 0.0
#     visibility: float = 1.0

# class NeuralStrideAnalyzer:
#     """
#     Analyzes exercise sessions using Neural-Stride logic.
    
#     Usage:
#         analyzer = NeuralStrideAnalyzer(exercise="Side Leg Raise")
#         result = analyzer.analyze_session(landmarks_list, timestamps)
#     """
    
#     def __init__(self, exercise_name: str = "Side Leg Raise"):
#         self.exercise_name = exercise_name
        
#         # Initialize exercise detector
#         if exercise_name == "Side Leg Raise":
#             self.exercise = LegRaiseExercise()
#         else:
#             raise ValueError(f"Exercise '{exercise_name}' not supported")
        
#         # MediaPipe pose solution for landmark indices
#         self.mp_pose = mp.solutions.pose
    
#     def analyze_session(
#         self,
#         landmarks_list: List[List[Dict[str, float]]],
#         timestamps: List[float]
#     ) -> Dict[str, Any]:
#         """
#         Analyze a complete exercise session.
        
#         Args:
#             landmarks_list: List of frames, each frame is a list of 33 landmarks
#                            Each landmark: {"x": float, "y": float, "z": float, "visibility": float}
#             timestamps: List of timestamps (seconds from session start) for each frame
        
#         Returns:
#             Dictionary with:
#             - total_reps: int
#             - clean_reps: int
#             - form_issue_reps: int
#             - clean_percentage: float
#             - duration_seconds: float
#             - form_issues: str (summary)
#             - rep_details: List of rep dicts with issues, angles, timestamps
#             - form_accuracy: float (0-100)
#         """
#         if len(landmarks_list) != len(timestamps):
#             raise ValueError("landmarks_list and timestamps must have same length")
        
#         # Initialize trackers
#         rep_tracker = RepWindowTracker(idle_state=self.exercise.get_idle_state())
#         session_tracker = SessionTracker(exercise_name=self.exercise_name)
        
#         # Reset exercise state
#         self.exercise.reset()
        
#         # Process each frame
#         frame_events = []
#         for frame_idx, (frame_landmarks, timestamp) in enumerate(zip(landmarks_list, timestamps)):
#             # Convert dict landmarks to MediaPipe-compatible objects
#             landmarks = [MediaPipeLandmark(**lm) for lm in frame_landmarks]
            
#             # Check if person is ready
#             try:
#                 ready, not_ready_msg = self.exercise.check_ready(landmarks, self.mp_pose)
                
#                 if ready or self.exercise.is_tracking():
#                     # Process frame
#                     result = self.exercise.update(
#                         landmarks,
#                         self.mp_pose,
#                         w=640, h=480,
#                         now=time.time()
#                     )
                    
#                     # Log rep if completed
#                     if result.rep_completed:
#                         session_tracker.log_rep(
#                             rep_number=result.rep_count,
#                             had_form_issues=result.rep_had_issues,
#                             issues=result.rep_issues,
#                             avg_knee_angle=result.rep_avg_angle
#                         )
                    
#                     # Track rep window
#                     rep_event = rep_tracker.update(
#                         frame_number=frame_idx,
#                         timestamp=timestamp,
#                         result=result
#                     )
                    
#                     if rep_event:
#                         frame_events.append(rep_event)
                
#                 else:
#                     # Not ready - abort any open rep
#                     rep_event = rep_tracker.abort(frame_idx, timestamp)
#                     if rep_event:
#                         frame_events.append(rep_event)
            
#             except Exception as e:
#                 # Skip frames that cause errors
#                 continue
        
#         # End session
#         session_tracker.end_session()
        
#         # Get summary
#         summary = session_tracker.get_summary()
        
#         return {
#             "exercise_name": self.exercise_name,
#             "total_reps": summary["total_reps"],
#             "clean_reps": summary["clean_reps"],
#             "form_issue_reps": summary["form_issue_reps"],
#             "clean_percentage": summary["clean_percentage"],
#             "duration_seconds": summary["duration_seconds"],
#             "form_issues": summary["form_issues"],
#             "form_accuracy": summary["clean_percentage"],
#             "rep_details": summary["rep_details"],
#             "frame_events": frame_events,  # Detailed per-rep boundaries
#         }


# """
# Neural-Stride Integration Service
# ==================================
# Wraps Neural-Stride exercise analysis for use in FastAPI endpoints.
# Processes landmark data and returns detailed session analysis.
# """

# import time
# from typing import List, Dict, Any
# from dataclasses import dataclass

# from app.neural_stride import (
#     LegRaiseExercise,
#     RepWindowTracker,
#     SessionTracker,
#     calculate_angle,
# )

# # MediaPipe Pose landmark indices (from https://google.github.io/mediapipe/solutions/pose)
# class PoseLandmarkIndex:
#     NOSE = 0
#     LEFT_EYE_INNER = 1
#     LEFT_EYE = 2
#     LEFT_EYE_OUTER = 3
#     RIGHT_EYE_INNER = 4
#     RIGHT_EYE = 5
#     RIGHT_EYE_OUTER = 6
#     LEFT_EAR = 7
#     RIGHT_EAR = 8
#     MOUTH_LEFT = 9
#     MOUTH_RIGHT = 10
#     LEFT_SHOULDER = 11
#     RIGHT_SHOULDER = 12
#     LEFT_ELBOW = 13
#     RIGHT_ELBOW = 14
#     LEFT_WRIST = 15
#     RIGHT_WRIST = 16
#     LEFT_PINKY = 17
#     RIGHT_PINKY = 18
#     LEFT_INDEX = 19
#     RIGHT_INDEX = 20
#     LEFT_THUMB = 21
#     RIGHT_THUMB = 22
#     LEFT_HIP = 23
#     RIGHT_HIP = 24
#     LEFT_KNEE = 25
#     RIGHT_KNEE = 26
#     LEFT_ANKLE = 27
#     RIGHT_ANKLE = 28
#     LEFT_HEEL = 29
#     RIGHT_HEEL = 30
#     LEFT_FOOT_INDEX = 31
#     RIGHT_FOOT_INDEX = 32

# @dataclass
# class MediaPipeLandmark:
#     """MediaPipe-compatible landmark structure."""
#     x: float
#     y: float
#     z: float = 0.0
#     visibility: float = 1.0

# class PoseLandmarkAccessor:
#     """Provides .value property for landmark indices."""
#     def __init__(self):
#         self.LEFT_SHOULDER = type('obj', (object,), {'value': PoseLandmarkIndex.LEFT_SHOULDER})()
#         self.RIGHT_SHOULDER = type('obj', (object,), {'value': PoseLandmarkIndex.RIGHT_SHOULDER})()
#         self.LEFT_ELBOW = type('obj', (object,), {'value': PoseLandmarkIndex.LEFT_ELBOW})()
#         self.RIGHT_ELBOW = type('obj', (object,), {'value': PoseLandmarkIndex.RIGHT_ELBOW})()
#         self.LEFT_WRIST = type('obj', (object,), {'value': PoseLandmarkIndex.LEFT_WRIST})()
#         self.RIGHT_WRIST = type('obj', (object,), {'value': PoseLandmarkIndex.RIGHT_WRIST})()
#         self.LEFT_HIP = type('obj', (object,), {'value': PoseLandmarkIndex.LEFT_HIP})()
#         self.RIGHT_HIP = type('obj', (object,), {'value': PoseLandmarkIndex.RIGHT_HIP})()
#         self.LEFT_KNEE = type('obj', (object,), {'value': PoseLandmarkIndex.LEFT_KNEE})()
#         self.RIGHT_KNEE = type('obj', (object,), {'value': PoseLandmarkIndex.RIGHT_KNEE})()
#         self.LEFT_ANKLE = type('obj', (object,), {'value': PoseLandmarkIndex.LEFT_ANKLE})()
#         self.RIGHT_ANKLE = type('obj', (object,), {'value': PoseLandmarkIndex.RIGHT_ANKLE})()

# class NeuralStrideAnalyzer:
#     """
#     Analyzes exercise sessions using Neural-Stride logic.
    
#     Usage:
#         analyzer = NeuralStrideAnalyzer(exercise="Side Leg Raise")
#         result = analyzer.analyze_session(landmarks_list, timestamps)
#     """
    
#     def __init__(self, exercise_name: str = "Side Leg Raise"):
#         self.exercise_name = exercise_name
        
#         # Initialize exercise detector
#         if exercise_name == "Side Leg Raise":
#             self.exercise = LegRaiseExercise()
#         else:
#             raise ValueError(f"Exercise '{exercise_name}' not supported")
        
#         # Use our custom pose landmark accessor instead of mp.solutions.pose
#         self.mp_pose = PoseLandmarkAccessor()
    
#     def analyze_session(
#         self,
#         landmarks_list: List[List[Dict[str, float]]],
#         timestamps: List[float]
#     ) -> Dict[str, Any]:
#         """
#         Analyze a complete exercise session.
        
#         Args:
#             landmarks_list: List of frames, each frame is a list of 33 landmarks
#                            Each landmark: {"x": float, "y": float, "z": float, "visibility": float}
#             timestamps: List of timestamps (seconds from session start) for each frame
        
#         Returns:
#             Dictionary with:
#             - total_reps: int
#             - clean_reps: int
#             - form_issue_reps: int
#             - clean_percentage: float
#             - duration_seconds: float
#             - form_issues: str (summary)
#             - rep_details: List of rep dicts with issues, angles, timestamps
#             - form_accuracy: float (0-100)
#         """
#         if len(landmarks_list) != len(timestamps):
#             raise ValueError("landmarks_list and timestamps must have same length")
        
#         # Initialize trackers
#         rep_tracker = RepWindowTracker(idle_state=self.exercise.get_idle_state())
#         session_tracker = SessionTracker(exercise_name=self.exercise_name)
        
#         # Reset exercise state
#         self.exercise.reset()
        
#         # Process each frame
#         frame_events = []
#         for frame_idx, (frame_landmarks, timestamp) in enumerate(zip(landmarks_list, timestamps)):
#             # Convert dict landmarks to MediaPipe-compatible objects
#             landmarks = [MediaPipeLandmark(**lm) for lm in frame_landmarks]
            
#             # Check if person is ready
#             try:
#                 ready, not_ready_msg = self.exercise.check_ready(landmarks, self.mp_pose)
                
#                 if ready or self.exercise.is_tracking():
#                     # Process frame
#                     result = self.exercise.update(
#                         landmarks,
#                         self.mp_pose,
#                         w=640, h=480,
#                         now=time.time()
#                     )
                    
#                     # Log rep if completed
#                     if result.rep_completed:
#                         session_tracker.log_rep(
#                             rep_number=result.rep_count,
#                             had_form_issues=result.rep_had_issues,
#                             issues=result.rep_issues,
#                             avg_knee_angle=result.rep_avg_angle
#                         )
                    
#                     # Track rep window
#                     rep_event = rep_tracker.update(
#                         frame_number=frame_idx,
#                         timestamp=timestamp,
#                         result=result
#                     )
                    
#                     if rep_event:
#                         frame_events.append(rep_event)
                
#                 else:
#                     # Not ready - abort any open rep
#                     rep_event = rep_tracker.abort(frame_idx, timestamp)
#                     if rep_event:
#                         frame_events.append(rep_event)
            
#             except Exception as e:
#                 # Skip frames that cause errors
#                 continue
        
#         # End session
#         session_tracker.end_session()
        
#         # Get summary
#         summary = session_tracker.get_summary()
        
#         return {
#             "exercise_name": self.exercise_name,
#             "total_reps": summary["total_reps"],
#             "clean_reps": summary["clean_reps"],
#             "form_issue_reps": summary["form_issue_reps"],
#             "clean_percentage": summary["clean_percentage"],
#             "duration_seconds": summary["duration_seconds"],
#             "form_issues": summary["form_issues"],
#             "form_accuracy": summary["clean_percentage"],
#             "rep_details": summary["rep_details"],
#             "frame_events": frame_events,
#         }











"""
Neural-Stride Integration Service
==================================
Uses:
1. Neural-Stride rule engine for rep counting + deterministic issues
2. Neural-Stride legraise_classifier CNN-LSTM for per-rep ML quality/probabilities

The classifier folder is copied as-is from:
https://github.com/MMujtabaX/Neural-Stride/tree/main/legraise_classifier
"""

import threading
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Sequence, Union

from app.neural_stride import (
    RepWindowTracker,
    SessionTracker,
    resolve_exercise_spec,
)


class PoseLandmarkIndex:
    LEFT_SHOULDER = 11
    RIGHT_SHOULDER = 12
    LEFT_ELBOW = 13
    RIGHT_ELBOW = 14
    LEFT_WRIST = 15
    RIGHT_WRIST = 16
    LEFT_HIP = 23
    RIGHT_HIP = 24
    LEFT_KNEE = 25
    RIGHT_KNEE = 26
    LEFT_ANKLE = 27
    RIGHT_ANKLE = 28


@dataclass
class MediaPipeLandmark:
    x: float
    y: float
    z: float = 0.0
    visibility: float = 1.0


# class PoseLandmarkAccessor:
#     """
#     Small compatibility adapter because Neural-Stride's detector expects:
#         mp_pose.PoseLandmark.LEFT_HIP.value

#     But our backend should not depend on deprecated mp.solutions.pose.
#     """

#     class _Landmark:
#         def __init__(self, value: int):
#             self.value = value

#     class PoseLandmark:
#         LEFT_SHOULDER = _Landmark(PoseLandmarkIndex.LEFT_SHOULDER)
#         RIGHT_SHOULDER = _Landmark(PoseLandmarkIndex.RIGHT_SHOULDER)
#         LEFT_HIP = _Landmark(PoseLandmarkIndex.LEFT_HIP)
#         RIGHT_HIP = _Landmark(PoseLandmarkIndex.RIGHT_HIP)
#         LEFT_KNEE = _Landmark(PoseLandmarkIndex.LEFT_KNEE)
#         RIGHT_KNEE = _Landmark(PoseLandmarkIndex.RIGHT_KNEE)
#         LEFT_ANKLE = _Landmark(PoseLandmarkIndex.LEFT_ANKLE)
#         RIGHT_ANKLE = _Landmark(PoseLandmarkIndex.RIGHT_ANKLE)

class _Landmark:
    """Simple landmark wrapper for pose indices."""
    def __init__(self, value: int):
        self.value = value


class PoseLandmarkAccessor:
    """
    Compatibility adapter for Neural-Stride's detector.
    
    Neural-Stride expects: mp_pose.PoseLandmark.LEFT_HIP.value
    We provide the same interface without depending on deprecated mp.solutions.pose.
    """
    
    class PoseLandmark:
        LEFT_SHOULDER = _Landmark(PoseLandmarkIndex.LEFT_SHOULDER)
        RIGHT_SHOULDER = _Landmark(PoseLandmarkIndex.RIGHT_SHOULDER)
        LEFT_ELBOW = _Landmark(PoseLandmarkIndex.LEFT_ELBOW)
        RIGHT_ELBOW = _Landmark(PoseLandmarkIndex.RIGHT_ELBOW)
        LEFT_WRIST = _Landmark(PoseLandmarkIndex.LEFT_WRIST)
        RIGHT_WRIST = _Landmark(PoseLandmarkIndex.RIGHT_WRIST)
        LEFT_HIP = _Landmark(PoseLandmarkIndex.LEFT_HIP)
        RIGHT_HIP = _Landmark(PoseLandmarkIndex.RIGHT_HIP)
        LEFT_KNEE = _Landmark(PoseLandmarkIndex.LEFT_KNEE)
        RIGHT_KNEE = _Landmark(PoseLandmarkIndex.RIGHT_KNEE)
        LEFT_ANKLE = _Landmark(PoseLandmarkIndex.LEFT_ANKLE)
        RIGHT_ANKLE = _Landmark(PoseLandmarkIndex.RIGHT_ANKLE)

_classifier_lock = threading.Lock()
_classifier_initialized = False
_classifier_cache = None


def get_legraise_classifier():
    """
    Thread-safe lazy loader for the CNN-LSTM classifier.

    If TensorFlow or model loading fails, we return None so the app still works
    with the deterministic rule engine.
    """
    global _classifier_initialized, _classifier_cache
    if _classifier_initialized:
        return _classifier_cache
    with _classifier_lock:
        if _classifier_initialized:
            return _classifier_cache
        try:
            from app.neural_stride.legraise_classifier import (
                LegRaiseClassifier,
                aggregate_session,
            )

            clf = LegRaiseClassifier(
                threshold_knee=0.3,      # from HANDOFF: better recall for KNEE_BENT
                threshold_shallow=0.5,
            )
            _classifier_cache = (clf, aggregate_session)
        except Exception as e:
            print(f"[NeuralStride] legraise_classifier unavailable: {e}", flush=True)
            _classifier_cache = None
        _classifier_initialized = True
        return _classifier_cache


def _to_landmark(lm: Union[Dict[str, float], Sequence[float]]) -> MediaPipeLandmark:
    if isinstance(lm, dict):
        return MediaPipeLandmark(**lm)
    return MediaPipeLandmark(x=lm[0], y=lm[1], z=lm[2], visibility=lm[3])


class NeuralStrideAnalyzer:
    def __init__(self, exercise_name: str = "Side Leg Raise"):
        self.spec = resolve_exercise_spec(exercise_name)
        self.exercise_name = self.spec.display_name
        self.exercise = self.spec.detector_factory()
        self.mp_pose = PoseLandmarkAccessor()

    def analyze_session(
        self,
        landmarks_list: List[List[Union[Dict[str, float], Sequence[float]]]],
        timestamps: List[float],
    ) -> Dict[str, Any]:

        if len(landmarks_list) != len(timestamps):
            raise ValueError("landmarks_list and timestamps must have same length")

        rep_tracker = RepWindowTracker(idle_state=self.exercise.get_idle_state())
        start_ts = timestamps[0] if timestamps else time.time()
        session_tracker = SessionTracker(exercise_name=self.exercise_name, start_time=start_ts)

        self.exercise.reset()

        frame_events: List[Dict[str, Any]] = []
        completed_rep_windows: List[Dict[str, Any]] = []

        # Convert all frames to landmark objects once (supports dict or compact [x, y, z, v])
        object_frames: List[List[MediaPipeLandmark]] = [
            [_to_landmark(lm) for lm in frame]
            for frame in landmarks_list
        ]

        for frame_idx, landmarks in enumerate(object_frames):
            timestamp = timestamps[frame_idx]

            try:
                ready, _not_ready_msg = self.exercise.check_ready(
                    landmarks,
                    self.mp_pose,
                )

                if ready or self.exercise.is_tracking():
                    result = self.exercise.update(
                        landmarks,
                        self.mp_pose,
                        w=640,
                        h=480,
                        now=timestamp,
                    )

                    if result.rep_completed:
                        session_tracker.log_rep(
                            rep_number=result.rep_count,
                            had_form_issues=result.rep_had_issues,
                            issues=result.rep_issues,
                            avg_knee_angle=result.rep_avg_angle,
                            side=result.rep_side,
                            timestamp=timestamp,
                        )

                    rep_event = rep_tracker.update(
                        frame_number=frame_idx,
                        timestamp=timestamp,
                        result=result,
                    )

                    if rep_event:
                        frame_events.append(rep_event)
                        if rep_event.get("completed"):
                            completed_rep_windows.append(rep_event)

                else:
                    rep_event = rep_tracker.abort(frame_idx, timestamp)
                    if rep_event:
                        frame_events.append(rep_event)

            except Exception as e:
                print(f"[NeuralStride] frame skipped: {e}", flush=True)
                continue

        end_ts = timestamps[-1] if timestamps else time.time()
        session_tracker.end_session(end_time=end_ts)
        rule_summary = session_tracker.get_summary()

        # -------------------------------------------------------
        # CNN-LSTM classifier pass
        # -------------------------------------------------------
        classifier_available = False
        classifier_rep_results: List[Dict[str, Any]] = []
        classifier_session_summary: Optional[Dict[str, Any]] = None

        clf_pack = get_legraise_classifier() if self.spec.has_ml_classifier else None

        if clf_pack is not None:
            classifier_available = True
            clf, aggregate_session = clf_pack

            if completed_rep_windows:
                rep_windows_frames = []
                rep_bounds = []
                for rep_event in completed_rep_windows:
                    start = int(rep_event["start_frame"])
                    end = int(rep_event["end_frame"])
                    rep_bounds.append((rep_event, start, end))
                    # Inclusive window
                    rep_windows_frames.append(landmarks_list[start : end + 1])

                try:
                    batch_preds = clf.predict_reps_batch(rep_windows_frames)
                except Exception as e:
                    print(f"[NeuralStride] classifier batch failed: {e}", flush=True)
                    batch_preds = []

                for (rep_event, start, end), pred in zip(rep_bounds, batch_preds):
                    if isinstance(pred, Exception):
                        print(
                            f"[NeuralStride] classifier failed on rep {rep_event.get('rep_id')}: {pred}",
                            flush=True,
                        )
                        continue
                    pred["rep_id"] = rep_event["rep_id"]
                    pred["start_frame"] = start
                    pred["end_frame"] = end
                    pred["side"] = rep_event.get("side")
                    pred["rule_issues"] = rep_event.get("issues", [])
                    pred["rule_clean"] = rep_event.get("clean")
                    pred["rule_avg_angle"] = rep_event.get("avg_angle")
                    classifier_rep_results.append(pred)

            if classifier_rep_results:
                try:
                    classifier_session_summary = aggregate_session(
                        classifier_rep_results
                    )
                except Exception as e:
                    print(f"[NeuralStride] aggregate_session failed: {e}", flush=True)

        # -------------------------------------------------------
        # Final scoring
        # -------------------------------------------------------
        rule_accuracy = rule_summary["clean_percentage"]

        # If classifier is available, use average quality as ML score.
        # Otherwise fallback to deterministic rule accuracy.
        ml_quality_score = None
        if classifier_session_summary:
            ml_quality_score = classifier_session_summary.get(
                "avg_rep_quality_percent"
            )

        recommended_score = (
            round(float(ml_quality_score), 1)
            if ml_quality_score is not None
            else rule_accuracy
        )

        return {
            "exercise_name": self.exercise_name,

            # Rule engine summary
            "rule_engine": {
                "total_reps": rule_summary["total_reps"],
                "clean_reps": rule_summary["clean_reps"],
                "form_issue_reps": rule_summary["form_issue_reps"],
                "clean_percentage": rule_summary["clean_percentage"],
                "duration_seconds": rule_summary["duration_seconds"],
                "form_issues": rule_summary["form_issues"],
                "rep_details": rule_summary["rep_details"],
                "leg_breakdown": rule_summary["leg_breakdown"],
                "frame_events": frame_events,
            },

            # Backward-compatible top-level fields
            "total_reps": rule_summary["total_reps"],
            "clean_reps": rule_summary["clean_reps"],
            "form_issue_reps": rule_summary["form_issue_reps"],
            "clean_percentage": rule_summary["clean_percentage"],
            "duration_seconds": rule_summary["duration_seconds"],
            "form_issues": rule_summary["form_issues"],
            "form_accuracy": rule_summary["clean_percentage"],
            "rep_details": rule_summary["rep_details"],
            "leg_breakdown": rule_summary["leg_breakdown"],
            "frame_events": frame_events,

            # CNN-LSTM classifier results
            "classifier_available": classifier_available,
            "classifier": {
                "available": classifier_available,
                "rep_results": classifier_rep_results,
                "session_summary": classifier_session_summary,
                "note": (
                    "Classifier probabilities are fault presence probabilities, "
                    "not severity percentages."
                ),
            },

            # Recommended final score for app storage
            "recommended_score": recommended_score,
        }