from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.interview_engine import (
    get_interview_session_detail,
    get_interview_topics_and_history,
    start_interview_session,
    submit_interview_answer,
)
from app.core.deps import get_current_student_profile
from app.db.session import get_db
from app.models.student import StudentProfile
from app.schemas.accelerator import (
    InterviewAnswerRequest,
    InterviewAnswerResponse,
    InterviewSessionDetailResponse,
    InterviewStartRequest,
    InterviewTopicsResponse,
)

router = APIRouter(prefix="/interview", tags=["AI Interview Prep"])


@router.get("/topics", response_model=InterviewTopicsResponse)
def read_interview_topics_and_sessions(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Return available interview topics, difficulty levels, and past session history."""
    return get_interview_topics_and_history(profile, db)


@router.post("/sessions/start", response_model=InterviewSessionDetailResponse)
def begin_interview_session(
    payload: InterviewStartRequest,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Start a new AI mock interview session with curated questions."""
    return start_interview_session(
        profile=profile,
        db=db,
        topic=payload.topic,
        difficulty=payload.difficulty,
        job_role_id=payload.job_role_id,
        questions_count=payload.questions_count,
    )


@router.get("/sessions/{session_id}", response_model=InterviewSessionDetailResponse)
def read_interview_session(
    session_id: int,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Fetch questions and submitted AI feedback for an interview session."""
    return get_interview_session_detail(profile, db, session_id=session_id)


@router.post("/sessions/{session_id}/answer", response_model=InterviewAnswerResponse)
def answer_interview_question(
    session_id: int,
    payload: InterviewAnswerRequest,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Submit an interview answer and receive immediate AI evaluation and model benchmark."""
    return submit_interview_answer(
        profile=profile,
        db=db,
        session_id=session_id,
        question_id=payload.question_id,
        student_answer=payload.student_answer,
    )
