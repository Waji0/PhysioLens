# # app/schemas/exercise.py
# from pydantic import BaseModel, UUID4, Field
# from datetime import datetime, time, date
# from typing import Optional, List



# class ExerciseRead(BaseModel):
#     id: UUID4
#     name: str
#     target_joint: str
    
#     class Config:
#         from_attributes = True

# class PlanItemCreate(BaseModel):
#     exercise_id: UUID4
#     target_reps: int = Field(gt=0)
#     target_sets: int = Field(gt=0, default=1)
#     order_index: int

# class PlanItemRead(PlanItemCreate):
#     id: UUID4
#     target_angle_snapshot: Optional[dict] = None
#     exercise: ExerciseRead

#     class Config:
#         from_attributes = True

# class ExercisePlanCreate(BaseModel):
#     title: str
#     scheduled_time: Optional[time] = None
#     items: List[PlanItemCreate]

# class ExercisePlanRead(BaseModel):
#     id: UUID4
#     patient_id: UUID4
#     title: str
#     scheduled_time: Optional[time] = None
#     is_active: bool
#     created_at: datetime
#     items: List[PlanItemRead] = []

#     class Config:
#         from_attributes = True


# class MLSessionPayload(BaseModel):
#     """
#     Strict validation for incoming MediaPipe data.
#     Prevents "data poisoning" of analytics graphs from bad frontend readings.
#     """
#     exercise_id: UUID4
#     plan_item_id: Optional[UUID4] = None
#     reps_completed: int = Field(ge=0, le=500)
#     target_reps: int = Field(ge=0, le=500)
#     avg_joint_angle: float = Field(ge=0.0, le=180.0) # Joints don't bend past 180°
#     min_landmark_visibility: float = Field(ge=0.0, le=1.0, default=1.0) # MediaPipe confidence

# class ExerciseSessionRead(BaseModel):
#     id: UUID4
#     patient_id: UUID4
#     exercise_id: UUID4
#     plan_item_id: Optional[UUID4] = None
#     date: date
#     reps_completed: int
#     target_reps: int
#     avg_joint_angle: Optional[float] = None
#     form_deviation_score: Optional[float] = None
#     daily_score: Optional[float] = None
#     tracking_lost: bool
#     created_at: datetime
    
#     class Config:
#         from_attributes = True





from pydantic import BaseModel, UUID4, Field
from datetime import datetime, time, date
from typing import Optional, List

class ExerciseRead(BaseModel):
    id: UUID4
    name: str
    target_joint: str
    
    class Config:
        from_attributes = True

class PlanItemCreate(BaseModel):
    exercise_id: UUID4
    target_reps: int = Field(gt=0)
    target_sets: int = Field(gt=0, default=1)
    order_index: int

class PlanItemUpdate(BaseModel):
    id: Optional[UUID4] = None
    exercise_id: UUID4
    target_reps: int = Field(gt=0)
    target_sets: int = Field(gt=0, default=1)
    order_index: int

class PlanItemRead(PlanItemCreate):
    id: UUID4
    target_angle_snapshot: Optional[dict] = None
    exercise: ExerciseRead

    class Config:
        from_attributes = True

class ExercisePlanCreate(BaseModel):
    title: str
    scheduled_time: Optional[time] = None
    duration_weeks: Optional[int] = None  # NEW
    items: List[PlanItemCreate]

class ExercisePlanUpdate(BaseModel):
    title: str
    scheduled_time: Optional[time] = None
    duration_weeks: Optional[int] = None
    items: List[PlanItemUpdate]

class ExercisePlanRead(BaseModel):
    id: UUID4
    patient_id: UUID4
    created_by_id: UUID4
    created_by_name: Optional[str] = None
    title: str
    scheduled_time: Optional[time] = None
    duration_weeks: Optional[int] = None  # NEW
    is_active: bool
    created_at: datetime
    items: List[PlanItemRead] = []

    class Config:
        from_attributes = True

class MLSessionPayload(BaseModel):
    exercise_id: UUID4
    plan_item_id: Optional[UUID4] = None
    reps_completed: int = Field(ge=0, le=500)
    target_reps: int = Field(ge=0, le=500)
    avg_joint_angle: float = Field(ge=0.0, le=180.0)
    min_landmark_visibility: float = Field(ge=0.0, le=1.0, default=1.0)

class ExerciseSessionRead(BaseModel):
    id: UUID4
    patient_id: UUID4
    exercise_id: UUID4
    exercise_name: Optional[str] = None
    plan_item_id: Optional[UUID4] = None
    plan_id: Optional[UUID4] = None
    plan_title: Optional[str] = None
    date: date
    reps_completed: int
    target_reps: int
    avg_joint_angle: Optional[float] = None
    form_deviation_score: Optional[float] = None
    daily_score: Optional[float] = None
    tracking_lost: bool
    created_at: datetime
    
    class Config:
        from_attributes = True