"""Personalized Learning Roadmap generator & milestone tracker."""
from datetime import date, datetime, timezone
from decimal import Decimal
import math
from typing import Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ai.career_intelligence import resolve_target_role, run_skill_gap_analysis
from app.models.career import JobRole, ProgressTracking
from app.models.intelligence import LearningRoadmap
from app.models.skill import ValidationStatus
from app.models.student import StudentProfile


def _serialize_roadmap(rm: LearningRoadmap) -> Dict:
    steps = rm.roadmap_steps or []
    completed_steps = sum(1 for s in steps if s.get("completed"))
    total_hours = sum(int(s.get("estimated_hours", 0)) for s in steps)
    return {
        "id": rm.id,
        "job_role_id": rm.job_role_id,
        "title": rm.title,
        "target_role_name": rm.target_role_name,
        "completion_percentage": float(rm.completion_percentage),
        "total_steps": len(steps),
        "completed_steps": completed_steps,
        "total_estimated_hours": total_hours,
        "roadmap_steps": steps,
        "created_at": rm.created_at,
        "updated_at": rm.updated_at,
    }


def _sync_progress_roadmap_pct(profile: StudentProfile, db: Session, pct: float) -> None:
    """Update today's ProgressTracking snapshot with the latest roadmap completion percentage."""
    today = date.today()
    snapshot = (
        db.query(ProgressTracking)
        .filter(
            ProgressTracking.student_id == profile.id,
            ProgressTracking.snapshot_date == today,
        )
        .order_by(ProgressTracking.id.desc())
        .first()
    )
    skills = profile.student_skills
    validated_count = sum(1 for s in skills if s.validation_status == ValidationStatus.verified)
    hidden_count = sum(1 for s in skills if s.is_hidden_skill)

    if snapshot is None:
        db.add(
            ProgressTracking(
                student_id=profile.id,
                snapshot_date=today,
                overall_genome_score=profile.overall_genome_score,
                validated_skills_count=validated_count,
                hidden_skills_count=hidden_count,
                assessments_completed=0,
                roadmap_progress_pct=Decimal(f"{pct:.2f}"),
                event_note="Learning Roadmap updated",
            )
        )
    else:
        snapshot.roadmap_progress_pct = Decimal(f"{pct:.2f}")
        snapshot.event_note = "Learning Roadmap updated"


def generate_learning_roadmap(
    profile: StudentProfile,
    db: Session,
    role_id: Optional[int] = None,
    weekly_hours: int = 10,
) -> Dict:
    """Generate a structured, week-by-week learning roadmap from the student's skill gaps."""
    role: JobRole = resolve_target_role(profile, db, role_id=role_id)
    gap_report = run_skill_gap_analysis(profile, role, db)

    steps: List[Dict] = []
    cumulative_hours = 0
    step_num = 1

    def week_label(hours_for_step: int) -> str:
        nonlocal cumulative_hours
        start_week = max(1, math.floor(cumulative_hours / max(weekly_hours, 1)) + 1)
        cumulative_hours += hours_for_step
        end_week = max(start_week, math.ceil(cumulative_hours / max(weekly_hours, 1)))
        return f"Week {start_week}" if start_week == end_week else f"Weeks {start_week}–{end_week}"

    # 1. Missing and weak skill milestones (already prioritized missing -> weak, high -> medium)
    for gap in gap_report["gaps"]:
        if gap["gap_status"] == "met":
            continue

        resources = gap.get("recommended_resources") or []
        est_hours = sum(int(r.get("estimated_hours", 8)) for r in resources[:2])
        if est_hours <= 0:
            est_hours = 12 if gap["gap_status"] == "missing" else 8

        action_verb = "Build Foundations in" if gap["gap_status"] == "missing" else "Level Up"
        steps.append(
            {
                "step_id": step_num,
                "phase_label": f"{week_label(est_hours)} · Core Skill",
                "skill_name": gap["skill_name"],
                "gap_status": gap["gap_status"],
                "priority": gap["priority"],
                "title": f"{action_verb} {gap['skill_name']}",
                "objective": (
                    f"{gap['actionable_suggestion']} "
                    f"(Current: {gap['current_score']:.0f}% → Target: {gap['required_score']:.0f}%)"
                ),
                "estimated_hours": est_hours,
                "completed": False,
                "completed_at": None,
                "resources": resources,
            }
        )
        step_num += 1

    # 2. Assessment verification & capstone milestones for target role
    verify_hours = 4
    steps.append(
        {
            "step_id": step_num,
            "phase_label": f"{week_label(verify_hours)} · Validation",
            "skill_name": role.title,
            "gap_status": "verification",
            "priority": "high",
            "title": f"Validate Core Skills & Sync Skill Genome",
            "objective": (
                f"Complete skill validation assessments for {role.title} core competencies and "
                "recalculate your Skill Genome to convert inferred skills into verified signals."
            ),
            "estimated_hours": verify_hours,
            "completed": False,
            "completed_at": None,
            "resources": [],
        }
    )
    step_num += 1

    prep_hours = 6
    steps.append(
        {
            "step_id": step_num,
            "phase_label": f"{week_label(prep_hours)} · Interview Ready",
            "skill_name": "Mock Interview",
            "gap_status": "verification",
            "priority": "medium",
            "title": f"Complete Role-Specific AI Interview Prep for {role.title}",
            "objective": (
                f"Practice technical and behavioral interview questions tailored to {role.title} "
                "and refine weak explanations using AI feedback."
            ),
            "estimated_hours": prep_hours,
            "completed": False,
            "completed_at": None,
            "resources": [],
        }
    )

    existing = (
        db.query(LearningRoadmap)
        .filter(
            LearningRoadmap.student_id == profile.id,
            LearningRoadmap.job_role_id == role.id,
        )
        .first()
    )
    title = f"{role.title} Personalized Learning Roadmap"

    if existing is not None:
        existing.title = title
        existing.target_role_name = role.title
        existing.roadmap_steps = steps
        existing.completion_percentage = Decimal("0.00")
        roadmap = existing
    else:
        roadmap = LearningRoadmap(
            student_id=profile.id,
            job_role_id=role.id,
            title=title,
            target_role_name=role.title,
            roadmap_steps=steps,
            completion_percentage=Decimal("0.00"),
        )
        db.add(roadmap)

    _sync_progress_roadmap_pct(profile, db, 0.0)
    db.commit()
    db.refresh(roadmap)
    return _serialize_roadmap(roadmap)


def get_student_roadmaps(profile: StudentProfile, db: Session) -> Dict:
    """Return all saved roadmaps for the student, auto-generating one on first visit."""
    roadmaps = (
        db.query(LearningRoadmap)
        .filter(LearningRoadmap.student_id == profile.id)
        .order_by(LearningRoadmap.updated_at.desc(), LearningRoadmap.id.desc())
        .all()
    )
    if not roadmaps:
        created = generate_learning_roadmap(profile, db)
        return {"active_roadmap": created, "roadmaps": [created]}

    serialized = [_serialize_roadmap(rm) for rm in roadmaps]
    return {"active_roadmap": serialized[0], "roadmaps": serialized}


def toggle_roadmap_step(
    profile: StudentProfile,
    db: Session,
    roadmap_id: int,
    step_id: int,
    completed: bool,
) -> Dict:
    """Mark a milestone step completed or pending and recalculate completion percentage."""
    roadmap = (
        db.query(LearningRoadmap)
        .filter(
            LearningRoadmap.id == roadmap_id,
            LearningRoadmap.student_id == profile.id,
        )
        .first()
    )
    if roadmap is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Learning roadmap not found.",
        )

    steps = [dict(step) for step in (roadmap.roadmap_steps or [])]
    found = False
    now_iso = datetime.now(timezone.utc).isoformat()
    for step in steps:
        if int(step.get("step_id", -1)) == step_id:
            step["completed"] = completed
            step["completed_at"] = now_iso if completed else None
            found = True
            break

    if not found:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Roadmap milestone step not found.",
        )

    total = len(steps)
    done = sum(1 for s in steps if s.get("completed"))
    pct = round((done / total) * 100.0, 1) if total > 0 else 0.0

    roadmap.roadmap_steps = steps
    roadmap.completion_percentage = Decimal(f"{pct:.2f}")
    _sync_progress_roadmap_pct(profile, db, pct)
    db.commit()
    db.refresh(roadmap)
    return _serialize_roadmap(roadmap)
