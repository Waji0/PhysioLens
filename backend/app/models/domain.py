# # app/models/domain.py
# import uuid
# from datetime import datetime, date as date_type, time as time_type
# from sqlalchemy import String, Boolean, DateTime, Enum, Text, ForeignKey, Date, Time, JSON, Integer, Float, Index
# from sqlalchemy.orm import Mapped, mapped_column, relationship
# from app.core.database import Base
# import enum


# class AssignmentStatus(str, enum.Enum):
#     REQUESTED = "REQUESTED"
#     ACTIVE = "ACTIVE"
#     CANCELLED = "CANCELLED"
#     EXPIRED = "EXPIRED"

# class CoachAssignment(Base):
#     __tablename__ = "coach_assignments"
#     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
#     patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
#     physio_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
#     status: Mapped[AssignmentStatus] = mapped_column(Enum(AssignmentStatus), default=AssignmentStatus.REQUESTED)
#     requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
#     responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

# class ExerciseLibrary(Base):
#     __tablename__ = "exercises"
#     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
#     name: Mapped[str] = mapped_column(String(100))
#     target_joint: Mapped[str] = mapped_column(String(50))
#     ideal_angle_range: Mapped[dict] = mapped_column(JSON) # {"min": 90, "max": 110}

# # class ExercisePlan(Base):
# #     __tablename__ = "exercise_plans"
# #     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
# #     patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
# #     created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
# #     title: Mapped[str] = mapped_column(String(100))
# #     # scheduled_time: Mapped[time | None] = mapped_column(Time, nullable=True)
# #     scheduled_time: Mapped[time_type | None] = mapped_column(Time, nullable=True)
# #     is_active: Mapped[bool] = mapped_column(Boolean, default=True)
# #     created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
#     # NEW: Plan duration in weeks
#     duration_weeks: Mapped[int | None] = mapped_column(Integer, nullable=True)

# # class PlanItem(Base):
# #     __tablename__ = "plan_items"
# #     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
# #     plan_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercise_plans.id", ondelete="CASCADE"))
# #     exercise_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercises.id"))
    
# #     target_reps: Mapped[int] = mapped_column(Integer)
# #     target_sets: Mapped[int] = mapped_column(Integer, default=1)
# #     order_index: Mapped[int] = mapped_column(Integer)
    
# #     # BOSS-LEVEL: Snapshotting to prevent retroactive score changes
# #     target_angle_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True) 



# class ExercisePlan(Base):
#     __tablename__ = "exercise_plans"
#     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
#     patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
#     created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
#     title: Mapped[str] = mapped_column(String(100))
#     scheduled_time: Mapped[time_type | None] = mapped_column(Time, nullable=True)
#     is_active: Mapped[bool] = mapped_column(Boolean, default=True)
#     created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
#     # NEW: Plan duration in weeks
#     duration_weeks: Mapped[int | None] = mapped_column(Integer, nullable=True)

#     # NEW: Define the one-to-many relationship
#     items: Mapped[list["PlanItem"]] = relationship(
#         back_populates="plan", 
#         cascade="all, delete-orphan"
#     )


# class PlanItem(Base):
#     __tablename__ = "plan_items"
#     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
#     plan_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercise_plans.id", ondelete="CASCADE"))
#     exercise_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercises.id"))
    
#     target_reps: Mapped[int] = mapped_column(Integer)
#     target_sets: Mapped[int] = mapped_column(Integer, default=1)
#     order_index: Mapped[int] = mapped_column(Integer)
    
#     target_angle_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True) 

#     # NEW: Define the many-to-one relationships
#     plan: Mapped["ExercisePlan"] = relationship(back_populates="items")
#     exercise: Mapped["ExerciseLibrary"] = relationship()

# class ExerciseSession(Base):
#     __tablename__ = "exercise_sessions"
    
#     # BOSS-LEVEL: Composite Indexes for lightning-fast dashboard analytics
#     __table_args__ = (
#         Index('ix_session_patient_date', 'patient_id', 'date'),
#         Index('ix_session_exercise_date', 'exercise_id', 'date'),
#     )

#     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
#     patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
#     exercise_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercises.id"))
#     plan_item_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("plan_items.id"), nullable=True)
    
#     # date: Mapped[date] = mapped_column(Date)
#     date: Mapped[date_type] = mapped_column(Date)
#     reps_completed: Mapped[int] = mapped_column(Integer)
#     target_reps: Mapped[int] = mapped_column(Integer)
    
#     # ML / MediaPipe Outputs
#     avg_joint_angle: Mapped[float | None] = mapped_column(Float, nullable=True)
#     form_deviation_score: Mapped[float | None] = mapped_column(Float, nullable=True) # 0.0 - 100.0
#     daily_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    
#     # BOSS-LEVEL: ML Visibility Guard
#     tracking_lost: Mapped[bool] = mapped_column(Boolean, default=False)
#     min_landmark_visibility: Mapped[float | None] = mapped_column(Float, nullable=True)

#     # In the ExerciseSession class, add this field (after neural-stride integration):
#     neural_stride_analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)

#     created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
#     # NEW: Plan duration in weeks
#     duration_weeks: Mapped[int | None] = mapped_column(Integer, nullable=True)


#     # class ExercisePlan(Base):
#         __tablename__ = "exercise_plans"
#         id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
#         patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
#         created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
#         title: Mapped[str] = mapped_column(String(100))
#         scheduled_time: Mapped[time_type | None] = mapped_column(Time, nullable=True)
#         is_active: Mapped[bool] = mapped_column(Boolean, default=True)
#         created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
#     # NEW: Plan duration in weeks
#     duration_weeks: Mapped[int | None] = mapped_column(Integer, nullable=True)
    
#         # NEW: Plan duration
#         duration_weeks: Mapped[int | None] = mapped_column(Integer, nullable=True)

#         items: Mapped[list["PlanItem"]] = relationship(
#             back_populates="plan", 
#             cascade="all, delete-orphan"
#         )

# app/models/domain.py
import uuid
from datetime import datetime, date as date_type, time as time_type
from sqlalchemy import (
    String, Boolean, DateTime, Enum, Text, ForeignKey,
    Date, Time, JSON, Integer, Float, Index,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
import enum


class AssignmentStatus(str, enum.Enum):
    REQUESTED = "REQUESTED"
    ACTIVE = "ACTIVE"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"


class CoachAssignment(Base):
    __tablename__ = "coach_assignments"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    physio_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    status: Mapped[AssignmentStatus] = mapped_column(Enum(AssignmentStatus), default=AssignmentStatus.REQUESTED)
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ExerciseLibrary(Base):
    __tablename__ = "exercises"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100))
    target_joint: Mapped[str] = mapped_column(String(50))
    ideal_angle_range: Mapped[dict] = mapped_column(JSON)  # {"min": 90, "max": 110}
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


class ExercisePlan(Base):
    __tablename__ = "exercise_plans"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    title: Mapped[str] = mapped_column(String(100))
    scheduled_time: Mapped[time_type | None] = mapped_column(Time, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)
    duration_weeks: Mapped[int | None] = mapped_column(Integer, nullable=True)

    items: Mapped[list["PlanItem"]] = relationship(
        back_populates="plan",
        cascade="all, delete-orphan",
    )


class PlanItem(Base):
    __tablename__ = "plan_items"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    plan_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercise_plans.id", ondelete="CASCADE"))
    exercise_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercises.id"))

    target_reps: Mapped[int] = mapped_column(Integer)
    target_sets: Mapped[int] = mapped_column(Integer, default=1)
    order_index: Mapped[int] = mapped_column(Integer)

    target_angle_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    plan: Mapped["ExercisePlan"] = relationship(back_populates="items")
    exercise: Mapped["ExerciseLibrary"] = relationship()


class ExerciseSession(Base):
    __tablename__ = "exercise_sessions"

    __table_args__ = (
        Index('ix_session_patient_date', 'patient_id', 'date'),
        Index('ix_session_exercise_date', 'exercise_id', 'date'),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    exercise_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exercises.id"))
    plan_item_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("plan_items.id"), nullable=True)

    date: Mapped[date_type] = mapped_column(Date)
    reps_completed: Mapped[int] = mapped_column(Integer)
    target_reps: Mapped[int] = mapped_column(Integer)

    avg_joint_angle: Mapped[float | None] = mapped_column(Float, nullable=True)
    form_deviation_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    daily_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    tracking_lost: Mapped[bool] = mapped_column(Boolean, default=False)
    min_landmark_visibility: Mapped[float | None] = mapped_column(Float, nullable=True)

    neural_stride_analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow)