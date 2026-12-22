from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.student import StudentProfile
from app.models.user import User, UserRole

router = APIRouter(prefix="/placement", tags=["Placement Officer"])


@router.get("/students")
def list_students_for_placement(
    _: User = Depends(require_roles(UserRole.placement_officer, UserRole.admin)),
    db: Session = Depends(get_db),
):
    """Placement Officer / Admin endpoint to inspect registered student readiness."""
    rows = (
        db.query(StudentProfile, User)
        .join(User, StudentProfile.user_id == User.id)
        .filter(User.role == UserRole.student)
        .order_by(StudentProfile.placement_readiness_score.desc())
        .all()
    )
    return {
        "count": len(rows),
        "students": [
            {
                "student_id": profile.id,
                "full_name": user.full_name,
                "email": user.email,
                "college_name": profile.college_name,
                "department": profile.department,
                "graduation_year": profile.graduation_year,
                "cgpa": float(profile.cgpa) if profile.cgpa is not None else None,
                "overall_genome_score": float(profile.overall_genome_score),
                "placement_readiness_score": float(profile.placement_readiness_score),
            }
            for profile, user in rows
        ],
    }
