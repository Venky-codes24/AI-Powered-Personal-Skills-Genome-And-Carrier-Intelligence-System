from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.skill import Skill
from app.models.student import StudentProfile
from app.models.user import User, UserRole

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/overview")
def get_admin_overview(
    _: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
):
    """Admin-only platform summary (foundation for Phase 5 Admin Dashboard)."""
    total_students = db.query(func.count(User.id)).filter(User.role == UserRole.student).scalar() or 0
    total_skills = db.query(func.count(Skill.id)).scalar() or 0
    avg_genome = db.query(func.avg(StudentProfile.overall_genome_score)).scalar() or 0.0

    return {
        "total_students": int(total_students),
        "total_catalog_skills": int(total_skills),
        "average_genome_score": round(float(avg_genome), 2),
        "status": "Phase 1 Admin RBAC active; full analytics arrive in Phase 5.",
    }
