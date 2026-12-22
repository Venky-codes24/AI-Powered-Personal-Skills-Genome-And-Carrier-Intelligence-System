from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.ai.career_intelligence import (
    compute_industry_demand_intelligence,
    generate_explainable_recommendations,
    resolve_target_role,
    run_skill_gap_analysis,
)
from app.core.deps import get_current_student_profile
from app.db.session import get_db
from app.models.career import JobRole
from app.models.student import StudentProfile
from app.schemas.genome import (
    CareerRecommendationsResponse,
    IndustryDemandResponse,
    JobRoleSummary,
    SkillGapAnalysisResponse,
)

router = APIRouter(prefix="/careers", tags=["Careers & Recommendations"])


@router.get("/roles", response_model=List[JobRoleSummary])
def list_job_roles(db: Session = Depends(get_db)):
    roles = (
        db.query(JobRole)
        .filter(JobRole.is_active.is_(True))
        .order_by(JobRole.avg_demand_index.desc())
        .all()
    )
    return [
        JobRoleSummary(
            id=r.id,
            title=r.title,
            slug=r.slug,
            category=r.category,
            description=r.description,
            experience_level=r.experience_level,
            avg_demand_index=float(r.avg_demand_index),
            salary_range=r.salary_range,
        )
        for r in roles
    ]


@router.get("/skill-gaps", response_model=SkillGapAnalysisResponse)
def get_skill_gaps(
    role_id: Optional[int] = Query(default=None),
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Compare student's Skill Genome against a target job role (defaults to preferred/top role)."""
    role = resolve_target_role(profile, db, role_id=role_id)
    return run_skill_gap_analysis(profile, role, db)


@router.post("/skill-gaps/analyze", response_model=SkillGapAnalysisResponse)
def analyze_skill_gaps_endpoint(
    role_id: Optional[int] = Query(default=None),
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Re-run Skill Gap analysis for the target role and persist updated gaps."""
    role = resolve_target_role(profile, db, role_id=role_id)
    return run_skill_gap_analysis(profile, role, db)


@router.get("/industry-demand", response_model=IndustryDemandResponse)
def get_career_industry_demand(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Compare industry role and skill demand benchmarks against the student's Skill Genome."""
    return compute_industry_demand_intelligence(profile, db)


@router.get("/recommendations", response_model=CareerRecommendationsResponse)
def get_career_recommendations(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Return explainable AI career recommendations from the student's Skill Genome."""
    return generate_explainable_recommendations(profile, db)


@router.post("/recommendations/generate", response_model=CareerRecommendationsResponse)
def regenerate_career_recommendations(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Recalculate and persist explainable AI career recommendations."""
    return generate_explainable_recommendations(profile, db)
