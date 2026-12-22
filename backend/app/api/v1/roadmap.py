from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.ai.roadmap_engine import (
    generate_learning_roadmap,
    get_student_roadmaps,
    toggle_roadmap_step,
)
from app.core.deps import get_current_student_profile
from app.db.session import get_db
from app.models.intelligence import LearningRoadmap
from app.models.student import StudentProfile
from app.schemas.accelerator import (
    GenerateRoadmapRequest,
    LearningRoadmapResponse,
    RoadmapOverviewResponse,
    ToggleRoadmapStepRequest,
)

router = APIRouter(prefix="/roadmap", tags=["Learning Roadmap"])


@router.get("/me", response_model=RoadmapOverviewResponse)
def read_my_roadmaps(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Return the student's personalized learning roadmaps (auto-generating one if none exists)."""
    return get_student_roadmaps(profile, db)


@router.post("/generate", response_model=LearningRoadmapResponse)
def create_or_regenerate_roadmap(
    payload: GenerateRoadmapRequest,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Generate or refresh a role-specific personalized learning roadmap from skill gaps."""
    return generate_learning_roadmap(
        profile=profile,
        db=db,
        role_id=payload.role_id,
        weekly_hours=payload.weekly_hours,
    )


@router.patch("/{roadmap_id}/steps/{step_id}", response_model=LearningRoadmapResponse)
def update_roadmap_step_status(
    roadmap_id: int,
    step_id: int,
    payload: ToggleRoadmapStepRequest,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Mark a learning roadmap milestone as completed or pending."""
    return toggle_roadmap_step(
        profile=profile,
        db=db,
        roadmap_id=roadmap_id,
        step_id=step_id,
        completed=payload.completed,
    )


@router.delete("/{roadmap_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_roadmap(
    roadmap_id: int,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Delete a saved learning roadmap owned by the current student."""
    rm = (
        db.query(LearningRoadmap)
        .filter(
            LearningRoadmap.id == roadmap_id,
            LearningRoadmap.student_id == profile.id,
        )
        .first()
    )
    if rm is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Learning roadmap not found.",
        )
    db.delete(rm)
    db.commit()
