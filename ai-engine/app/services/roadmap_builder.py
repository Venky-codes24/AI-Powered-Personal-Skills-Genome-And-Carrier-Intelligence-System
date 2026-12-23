"""Personalized Learning Roadmap Milestone Builder."""
import math
from typing import Dict, List

from app.services.career_matcher import evaluate_role_skill_gaps


def build_learning_roadmap(
    student_skills: List[Dict],
    role: Dict,
    requirements: List[Dict],
    weekly_hours: int = 10,
) -> Dict:
    """Construct weekly prioritized milestones from skill gaps and learning resources."""
    gap_report = evaluate_role_skill_gaps(student_skills, role, requirements)

    steps: List[Dict] = []
    cumulative_hours = 0
    step_num = 1

    def week_label(hours_for_step: int) -> str:
        nonlocal cumulative_hours
        start_week = max(1, math.floor(cumulative_hours / max(weekly_hours, 1)) + 1)
        cumulative_hours += hours_for_step
        end_week = max(start_week, math.ceil(cumulative_hours / max(weekly_hours, 1)))
        return f"Week {start_week}" if start_week == end_week else f"Weeks {start_week}–{end_week}"

    for gap in gap_report["gaps"]:
        if gap["gap_status"] == "met":
            continue
        resources = gap.get("recommended_resources") or []
        est_hours = sum(int(r.get("estimated_hours", 8)) for r in resources[:2])
        if est_hours <= 0:
            est_hours = 12 if gap["gap_status"] == "missing" else 8

        verb = "Build Foundations in" if gap["gap_status"] == "missing" else "Level Up"
        steps.append(
            {
                "step_id": step_num,
                "phase_label": f"{week_label(est_hours)} · Core Skill",
                "skill_name": gap["skill_name"],
                "gap_status": gap["gap_status"],
                "priority": gap["priority"],
                "title": f"{verb} {gap['skill_name']}",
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

    verify_hours = 4
    steps.append(
        {
            "step_id": step_num,
            "phase_label": f"{week_label(verify_hours)} · Validation",
            "skill_name": role["title"],
            "gap_status": "verification",
            "priority": "high",
            "title": "Validate Core Skills & Sync Skill Genome",
            "objective": (
                f"Complete skill validation assessments for {role['title']} core competencies and "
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
            "title": f"Complete Role-Specific AI Interview Prep for {role['title']}",
            "objective": (
                f"Practice technical and behavioral interview questions tailored to {role['title']} "
                "and refine weak explanations using AI feedback."
            ),
            "estimated_hours": prep_hours,
            "completed": False,
            "completed_at": None,
            "resources": [],
        }
    )

    return {
        "title": f"{role['title']} Personalized Learning Roadmap",
        "target_role_name": role["title"],
        "job_role_id": role.get("id"),
        "roadmap_steps": steps,
        "total_estimated_hours": sum(int(s["estimated_hours"]) for s in steps),
    }
