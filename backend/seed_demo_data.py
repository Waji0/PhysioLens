# seed_demo_data.py
import asyncio
import random
from datetime import datetime, timedelta, timezone, date
from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.core.security import get_password_hash
from app.models.user import User, UserRole, ApprovalStatus, PatientProfile, PhysiotherapistProfile, OrthopedicDoctorProfile
from app.models.domain import CoachAssignment, AssignmentStatus, ExerciseLibrary, ExercisePlan, PlanItem, ExerciseSession

# Realistic names and data
DOCTORS = [
    {"full_name": "Dr. Sarah Chen", "email": "sarah.chen@hospital.com", "specialization": "Sports Medicine", "hospital": "City General Hospital"},
    {"full_name": "Dr. Michael Rodriguez", "email": "m.rodriguez@ortho.com", "specialization": "Joint Replacement", "hospital": "Ortho Specialists Clinic"},
]

PHYSIOS = [
    {"full_name": "Emma Thompson", "email": "emma.t@physio.com", "specialization": "Sports Rehabilitation", "experience": 5},
    {"full_name": "James Wilson", "email": "james.w@physio.com", "specialization": "Neurological Rehab", "experience": 8},
]

PATIENTS = [
    {"full_name": "Alex Johnson", "email": "alex.j@email.com", "dob": "1985-03-15", "condition": "ACL Recovery"},
    {"full_name": "Maria Garcia", "email": "maria.g@email.com", "dob": "1992-07-22", "condition": "Shoulder Injury"},
    {"full_name": "David Kim", "email": "david.k@email.com", "dob": "1978-11-08", "condition": "Knee Replacement"},
    {"full_name": "Sophie Laurent", "email": "sophie.l@email.com", "dob": "1995-01-30", "condition": "Rotator Cuff"},
    {"full_name": "Ryan O'Connor", "email": "ryan.o@email.com", "dob": "1988-09-12", "condition": "Lower Back Pain"},
    {"full_name": "Aisha Patel", "email": "aisha.p@email.com", "dob": "1990-05-18", "condition": "Post-Surgery Rehab"},
    {"full_name": "Marcus Brown", "email": "marcus.b@email.com", "dob": "1982-12-03", "condition": "Sports Injury"},
    {"full_name": "Linda Nguyen", "email": "linda.n@email.com", "dob": "1975-08-25", "condition": "Arthritis Management"},
    {"full_name": "Carlos Mendez", "email": "carlos.m@email.com", "dob": "1998-04-07", "condition": "Ankle Sprain"},
    {"full_name": "Emily Watson", "email": "emily.w@email.com", "dob": "1993-06-14", "condition": "Tennis Elbow"},
    {"full_name": "Omar Hassan", "email": "omar.h@email.com", "dob": "1980-02-28", "condition": "Hip Replacement"},
    {"full_name": "Jessica Taylor", "email": "jessica.t@email.com", "dob": "1987-10-19", "condition": "Frozen Shoulder"},
]

async def seed_demo_data():
    async with AsyncSessionLocal() as db:
        print("🔍 Checking if demo data already exists...")
        result = await db.execute(select(User).where(User.email == "alex.j@email.com"))
        if result.scalar_one_or_none():
            print("⚠️ Demo data already exists. Skipping.")
            return

        print("👨‍⚕️ Creating Doctors...")
        doctors = []
        for d in DOCTORS:
            user = User(
                full_name=d["full_name"],
                email=d["email"],
                password_hash=get_password_hash("password123"),
                role=UserRole.ORTHOPEDIC_DOCTOR,
                is_active=True,
                is_email_verified=True,
                approval_status=ApprovalStatus.APPROVED,
                dob=datetime.fromisoformat("1970-01-01").date(),
            )
            db.add(user)
            await db.flush()
            
            profile = OrthopedicDoctorProfile(
                user_id=user.id,
                license_number=f"MD{random.randint(10000, 99999)}",
                specialization=d["specialization"],
                hospital_affiliation=d["hospital"],
            )
            db.add(profile)
            doctors.append(user)
        
        print("💪 Creating Physiotherapists...")
        physios = []
        for p in PHYSIOS:
            user = User(
                full_name=p["full_name"],
                email=p["email"],
                password_hash=get_password_hash("password123"),
                role=UserRole.PHYSIOTHERAPIST,
                is_active=True,
                is_email_verified=True,
                approval_status=ApprovalStatus.APPROVED,
                dob=datetime.fromisoformat("1985-01-01").date(),
            )
            db.add(user)
            await db.flush()
            
            profile = PhysiotherapistProfile(
                user_id=user.id,
                license_number=f"PT{random.randint(10000, 99999)}",
                specialization=p["specialization"],
                experience_years=p["experience"],
                is_accepting_patients=True,
            )
            db.add(profile)
            physios.append(user)
        
        print("🏃 Creating Patients...")
        patients = []
        for p in PATIENTS:
            user = User(
                full_name=p["full_name"],
                email=p["email"],
                password_hash=get_password_hash("password123"),
                role=UserRole.PATIENT,
                is_active=True,
                is_email_verified=True,
                approval_status=ApprovalStatus.N_A,
                dob=datetime.fromisoformat(p["dob"]).date(),
            )
            db.add(user)
            await db.flush()
            
            profile = PatientProfile(
                user_id=user.id,
                medical_history=[p["condition"]],
                emergency_contact=f"+1-555-{random.randint(1000, 9999)}",
                consent_given_at=datetime.now(timezone.utc),
                consent_policy_version="v1.0",
                current_streak=0,
                longest_streak=0,
            )
            db.add(profile)
            patients.append((user, profile))
        
        print("🔗 Creating Coach Assignments...")
        # Assign patients to physios (distribute evenly)
        for i, (patient, _) in enumerate(patients):
            physio = physios[i % len(physios)]
            assignment = CoachAssignment(
                patient_id=patient.id,
                physio_id=physio.id,
                status=AssignmentStatus.ACTIVE,
                requested_at=datetime.now(timezone.utc) - timedelta(days=60),
                responded_at=datetime.now(timezone.utc) - timedelta(days=59),
            )
            db.add(assignment)
        
        print("📋 Fetching Exercise Library...")
        result = await db.execute(select(ExerciseLibrary))
        exercises = result.scalars().all()
        
        if not exercises:
            print("⚠️ No exercises found. Please run seed_exercises.py first!")
            return
        
        print("📝 Creating Exercise Plans & Historical Sessions...")
        today = date.today()
        
        for patient, profile in patients:
            # Create a plan for each patient
            physio = physios[patients.index((patient, profile)) % len(physios)]
            plan = ExercisePlan(
                patient_id=patient.id,
                created_by_id=physio.id,
                title=f"Recovery Plan - {patient.full_name}",
                scheduled_time=None,
                is_active=True,
                created_at=datetime.now(timezone.utc) - timedelta(days=60),
            )
            db.add(plan)
            await db.flush()
            
            # Add 2-3 exercises to the plan
            selected_exercises = random.sample(exercises, min(3, len(exercises)))
            plan_items = []
            for idx, exercise in enumerate(selected_exercises):
                plan_item = PlanItem(
                    plan_id=plan.id,
                    exercise_id=exercise.id,
                    target_reps=random.choice([10, 12, 15]),
                    target_sets=random.choice([2, 3]),
                    order_index=idx + 1,
                    target_angle_snapshot=exercise.ideal_angle_range,
                )
                db.add(plan_item)
                plan_items.append((plan_item, exercise))
            
            await db.flush()
            
            # Generate 60 days of historical session data
            streak = 0
            longest_streak = 0
            last_session_date = None
            
            for days_ago in range(60, -1, -1):
                session_date = today - timedelta(days=days_ago)
                
                # 80% chance of working out on any given day
                if random.random() > 0.2:
                    for plan_item, exercise in plan_items:
                        # 90% chance of successful tracking
                        tracking_lost = random.random() > 0.9
                        
                        if not tracking_lost:
                            # Generate realistic angle data with some variance
                            base_angle = (exercise.ideal_angle_range["min"] + exercise.ideal_angle_range["max"]) / 2
                            angle_variance = random.gauss(0, 5)  # ±5 degrees
                            avg_angle = max(0, min(180, base_angle + angle_variance))
                            
                            # Reps completed (usually close to target, sometimes less)
                            reps = max(0, plan_item.target_reps - random.randint(0, 3))
                            
                            # Calculate score based on completion and form
                            completion_rate = (reps / plan_item.target_reps) * 100
                            min_angle = exercise.ideal_angle_range["min"]
                            max_angle = exercise.ideal_angle_range["max"]
                            
                            if min_angle <= avg_angle <= max_angle:
                                form_score = 100.0
                            else:
                                deviation = min(abs(avg_angle - min_angle), abs(avg_angle - max_angle))
                                form_score = max(0, 100 - (deviation * 2))
                            
                            daily_score = (completion_rate * 0.4) + (form_score * 0.6)
                            
                            # Update streak
                            if last_session_date and (session_date - last_session_date).days == 1:
                                streak += 1
                            else:
                                streak = 1
                            
                            longest_streak = max(longest_streak, streak)
                            last_session_date = session_date
                        else:
                            # Tracking lost session
                            avg_angle = None
                            reps = 0
                            daily_score = None
                        
                        session = ExerciseSession(
                            patient_id=patient.id,
                            exercise_id=exercise.id,
                            plan_item_id=plan_item.id,
                            date=session_date,
                            reps_completed=reps if not tracking_lost else 0,
                            target_reps=plan_item.target_reps,
                            avg_joint_angle=avg_angle,
                            form_deviation_score=daily_score,
                            daily_score=daily_score,
                            tracking_lost=tracking_lost,
                            min_landmark_visibility=0.5 if tracking_lost else random.uniform(0.7, 0.99),
                            created_at=datetime.combine(session_date, datetime.min.time()).replace(tzinfo=timezone.utc),
                        )
                        db.add(session)
            
            # Update patient profile with final streak
            profile.current_streak = streak
            profile.longest_streak = longest_streak
        
        await db.commit()
        
        print("\n✅ Demo data created successfully!")
        print(f"   - {len(doctors)} Doctors")
        print(f"   - {len(physios)} Physiotherapists")
        print(f"   - {len(patients)} Patients")
        print(f"   - ~{len(patients) * 60 * 3} Exercise Sessions (60 days × 3 exercises)")
        print("\n🔐 All accounts use password: password123")
        print("\n📊 You can now log in as any user and see populated dashboards!")

if __name__ == "__main__":
    asyncio.run(seed_demo_data())