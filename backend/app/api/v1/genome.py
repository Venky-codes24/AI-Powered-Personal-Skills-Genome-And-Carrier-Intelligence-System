from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.career_intelligence import resolve_target_role, run_skill_gap_analysis
from app.ai.genome_engine import get_skill_genome, recalculate_skill_genome
from app.core.deps import get_current_student_profile
from app.db.session import get_db
from app.models.student import StudentProfile
from app.schemas.phase3 import SkillGapAnalysisResponse, SkillGenomeResponse

router = APIRouter(tags=["Skill Genome & Gaps"])


@router.get("/genome/me", response_model=SkillGenomeResponse)
@router.get("/genome", response_model=SkillGenomeResponse, include_in_schema=False)
def read_my_skill_genome(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Return the student's dynamic 10-category Skill Genome with evidence provenance."""
    return get_skill_genome(profile, db)


@router.post("/genome/recalculate", response_model=SkillGenomeResponse)
def sync_and_recalculate_skill_genome(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Sync all evidence sources, recalculate Skill Genome scores, and record a snapshot."""
    return recalculate_skill_genome(profile, db)


@router.get("/skill-gaps/{job_role_id}", response_model=SkillGapAnalysisResponse, include_in_schema=False)
def get_skill_gaps_for_role_legacy(
    job_role_id: int,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Compare student's Skill Genome against a target job role's requirements."""
    role = resolve_target_role(profile, db, role_id=job_role_id)
    return run_skill_gap_analysis(profile, role, db)
