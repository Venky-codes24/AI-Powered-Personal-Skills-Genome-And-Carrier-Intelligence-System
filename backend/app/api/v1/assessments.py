from datetime import datetime, timezone
from decimal import Decimal
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_student_profile
from app.db.session import get_db
from app.models.assessment import Assessment, AssessmentResult
from app.models.skill import SkillEvidence, StudentSkill, ValidationStatus
from app.models.student import StudentProfile
from app.schemas.analysis import (
    AssessmentDetailResponse,
    AssessmentResultResponse,
    AssessmentSubmissionRequest,
    AssessmentSummary,
    QuestionFeedbackItem,
    QuestionPublic,
)

router = APIRouter(prefix="/assessments", tags=["Skill Validation Assessments"])


def _level_from_percentage(pct: float) -> str:
    if pct >= 85.0:
        return "expert"
    if pct >= 70.0:
        return "advanced"
    if pct >= 50.0:
        return "intermediate"
    return "beginner"


@router.get("", response_model=List[AssessmentSummary])
def list_assessments(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    assessments = db.query(Assessment).filter(Assessment.is_active.is_(True)).all()
    results = (
        db.query(AssessmentResult)
        .filter(AssessmentResult.student_id == profile.id)
        .order_by(AssessmentResult.completed_at.desc())
        .all()
    )
    latest_by_assessment = {}
    for res in results:
        if res.assessment_id not in latest_by_assessment:
            latest_by_assessment[res.assessment_id] = res

    output = []
    for a in assessments:
        last = latest_by_assessment.get(a.id)
        output.append(
            AssessmentSummary(
                id=a.id,
                title=a.title,
                description=a.description,
                skill_name=a.skill.name if a.skill else None,
                difficulty=a.difficulty,
                duration_minutes=a.duration_minutes,
                passing_score=float(a.passing_score),
                question_count=len(a.questions),
                last_attempt_percentage=float(last.percentage) if last else None,
                last_validated_level=last.validated_level if last else None,
            )
        )
    return output


@router.get("/{assessment_id}", response_model=AssessmentDetailResponse)
def get_assessment_questions(
    assessment_id: int,
    _: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    assessment = (
        db.query(Assessment)
        .filter(Assessment.id == assessment_id, Assessment.is_active.is_(True))
        .first()
    )
    if assessment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found.")

    return AssessmentDetailResponse(
        id=assessment.id,
        title=assessment.title,
        description=assessment.description,
        skill_name=assessment.skill.name if assessment.skill else None,
        difficulty=assessment.difficulty,
        duration_minutes=assessment.duration_minutes,
        passing_score=float(assessment.passing_score),
        questions=[
            QuestionPublic(
                id=q.id,
                question_type=q.question_type,
                difficulty=q.difficulty,
                prompt=q.prompt,
                options=q.options or [],
                marks=q.marks,
            )
            for q in assessment.questions
        ],
    )


@router.post("/{assessment_id}/submit", response_model=AssessmentResultResponse)
def submit_assessment(
    assessment_id: int,
    payload: AssessmentSubmissionRequest,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    assessment = (
        db.query(Assessment)
        .filter(Assessment.id == assessment_id, Assessment.is_active.is_(True))
        .first()
    )
    if assessment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found.")
    if not assessment.questions:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Assessment has no questions.")

    score_obtained = 0.0
    max_score = 0.0
    feedback_items: List[QuestionFeedbackItem] = []
    weak_topics: List[str] = []

    for q in assessment.questions:
        max_score += q.marks
        submitted = payload.answers.get(q.id)
        is_correct = (
            submitted is not None
            and submitted.strip().lower() == q.correct_answer.strip().lower()
        )
        awarded = float(q.marks) if is_correct else 0.0
        score_obtained += awarded
        if not is_correct and q.explanation:
            weak_topics.append(q.explanation)

        feedback_items.append(
            QuestionFeedbackItem(
                question_id=q.id,
                prompt=q.prompt,
                submitted_answer=submitted,
                correct_answer=q.correct_answer,
                is_correct=is_correct,
                marks_awarded=awarded,
                max_marks=q.marks,
                explanation=q.explanation,
            )
        )

    percentage = round((score_obtained / max_score) * 100.0, 2) if max_score > 0 else 0.0
    validated_level = _level_from_percentage(percentage)
    passed = percentage >= float(assessment.passing_score)
    confidence_level = round(min(98.0, 60.0 + (percentage * 0.35)), 2)

    result = AssessmentResult(
        student_id=profile.id,
        assessment_id=assessment.id,
        score_obtained=Decimal(f"{score_obtained:.2f}"),
        max_score=Decimal(f"{max_score:.2f}"),
        percentage=Decimal(f"{percentage:.2f}"),
        validated_level=validated_level,
        answers_submitted={str(k): v for k, v in payload.answers.items()},
        feedback_summary={"weak_topics": weak_topics},
        time_taken_seconds=payload.time_taken_seconds,
    )
    db.add(result)

    self_reported_level = "none"
    if assessment.skill_id:
        student_skill = (
            db.query(StudentSkill)
            .filter(
                StudentSkill.student_id == profile.id,
                StudentSkill.skill_id == assessment.skill_id,
            )
            .first()
        )
        if student_skill is None:
            student_skill = StudentSkill(
                student_id=profile.id,
                skill_id=assessment.skill_id,
                self_reported_level="none",
                validated_level=validated_level,
                genome_score=Decimal(f"{percentage:.2f}"),
                confidence_score=Decimal(f"{confidence_level:.2f}"),
                validation_status=(
                    ValidationStatus.verified if passed else ValidationStatus.partially_verified
                ),
                is_hidden_skill=False,
                primary_source="assessment",
                last_evaluated_at=datetime.now(timezone.utc),
            )
            db.add(student_skill)
            db.flush()
        else:
            self_reported_level = student_skill.self_reported_level
            student_skill.validated_level = validated_level
            student_skill.genome_score = Decimal(f"{percentage:.2f}")
            student_skill.confidence_score = Decimal(f"{confidence_level:.2f}")
            student_skill.validation_status = (
                ValidationStatus.verified if passed else ValidationStatus.partially_verified
            )
            student_skill.primary_source = "assessment"
            student_skill.last_evaluated_at = datetime.now(timezone.utc)

        db.add(
            SkillEvidence(
                student_skill_id=student_skill.id,
                source_type="assessment",
                source_reference_id=assessment.id,
                evidence_detail=(
                    f"Scored {percentage:.1f}% ({validated_level}) on '{assessment.title}'"
                ),
                weight_contribution=Decimal(f"{percentage:.2f}"),
                confidence=Decimal(f"{confidence_level:.2f}"),
            )
        )

    db.flush()
    db.refresh(profile)
    all_skills = profile.student_skills
    if all_skills:
        avg_skill = sum(float(s.genome_score) for s in all_skills) / len(all_skills)
        profile.overall_genome_score = Decimal(f"{min(100.0, round(avg_skill, 2)):.2f}")

    suggestions = []
    if not passed:
        suggestions.append(
            f"Score was {percentage:.1f}% (passing threshold {float(assessment.passing_score):.0f}%). Review missed explanations and retake after practice."
        )
    elif self_reported_level in {"advanced", "expert"} and validated_level in {"beginner", "intermediate"}:
        suggestions.append(
            f"Self-reported level ({self_reported_level}) exceeded assessment level ({validated_level}). Focus on deeper problem-solving scenarios."
        )
    else:
        suggestions.append(
            f"Validated at {validated_level} level! Consider tackling a real-world project or higher-difficulty assessment."
        )
    for note in weak_topics[:3]:
        suggestions.append(f"Review concept: {note}")

    db.commit()
    db.refresh(result)

    return AssessmentResultResponse(
        result_id=result.id,
        assessment_id=assessment.id,
        assessment_title=assessment.title,
        skill_name=assessment.skill.name if assessment.skill else None,
        score_obtained=score_obtained,
        max_score=max_score,
        percentage=percentage,
        passed=passed,
        self_reported_level=self_reported_level,
        validated_level=validated_level,
        confidence_level=confidence_level,
        improvement_suggestions=suggestions,
        question_feedback=feedback_items,
        completed_at=result.completed_at,
    )
