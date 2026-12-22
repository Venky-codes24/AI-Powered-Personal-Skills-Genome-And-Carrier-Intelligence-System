from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.hidden_skills import run_hidden_skill_discovery
from app.core.deps import get_current_student_profile
from app.db.session import get_db
from app.models.student import StudentProfile
from app.schemas.analysis import HiddenSkillDiscoveryResponse

router = APIRouter(prefix="/skills", tags=["Hidden Skill Discovery"])


@router.post("/discover", response_model=HiddenSkillDiscoveryResponse)
def discover_hidden_skills(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Run the Hidden Skill Discovery Engine across all student evidence sources."""
    return run_hidden_skill_discovery(profile, db)


@router.get("/discovered", response_model=HiddenSkillDiscoveryResponse)
def get_discovered_skills(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Return all declared, inferred, and verified skills with evidence provenance."""
    return run_hidden_skill_discovery(profile, db)
