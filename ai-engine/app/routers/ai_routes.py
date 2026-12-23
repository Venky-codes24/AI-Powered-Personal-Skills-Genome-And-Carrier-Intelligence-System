from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile, status
from pydantic import BaseModel, Field

from app.core.config import ai_settings
from app.preprocessing.skill_taxonomy import extract_skills_from_text
from app.services.assessment_engine import (
    evaluate_assessment_submission,
    generate_skill_assessment,
)
from app.services.career_matcher import (
    compute_industry_demand,
    evaluate_role_skill_gaps,
    generate_career_recommendations,
)
from app.services.genome_scorer import build_skill_genome_payload
from app.services.hidden_skills import discover_skills_from_portfolio
from app.services.interview_evaluator import (
    INTERVIEW_TOPICS,
    evaluate_interview_answer,
    select_interview_questions,
)
from app.services.resume_nlp import analyze_resume_text, extract_text_from_resume_bytes
from app.services.roadmap_builder import build_learning_roadmap
from app.training.train_role_matcher import load_role_matcher_bundle


def verify_service_key(x_ai_engine_key: Optional[str] = Header(default=None)):
    """Require shared service key for internal AI microservice endpoints."""
    if ai_settings.AI_ENGINE_SECRET and x_ai_engine_key != ai_settings.AI_ENGINE_SECRET:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid AI engine service key.",
        )


router = APIRouter(dependencies=[Depends(verify_service_key)], tags=["AI/ML Engine"])


class TextExtractRequest(BaseModel):
    text: str = ""


class GitHubSignalsRequest(BaseModel):
    corpus_parts: List[str] = Field(default_factory=list)


class HiddenSkillsRequest(BaseModel):
    projects: List[Dict[str, Any]] = Field(default_factory=list)
    internships: List[Dict[str, Any]] = Field(default_factory=list)
    certifications: List[Dict[str, Any]] = Field(default_factory=list)
    resumes: List[Dict[str, Any]] = Field(default_factory=list)
    github_repositories: List[Dict[str, Any]] = Field(default_factory=list)
    existing_skills: List[Dict[str, Any]] = Field(default_factory=list)
    passed_assessments: List[Dict[str, Any]] = Field(default_factory=list)


class GenerateAssessmentRequest(BaseModel):
    skill_name: str
    difficulty: str = "intermediate"
    count: int = Field(default=3, ge=1, le=10)


class EvaluateAssessmentRequest(BaseModel):
    questions: List[Dict[str, Any]]
    answers: Dict[str, str]
    passing_score: float = 60.0


class GenomeScoreRequest(BaseModel):
    skills: List[Dict[str, Any]] = Field(default_factory=list)
    projects_count: int = 0
    internships_count: int = 0
    certifications_count: int = 0
    progress_history: List[Dict[str, Any]] = Field(default_factory=list)


class SkillGapsRequest(BaseModel):
    student_skills: List[Dict[str, Any]] = Field(default_factory=list)
    role: Dict[str, Any]
    requirements: List[Dict[str, Any]] = Field(default_factory=list)


class IndustryDemandRequest(BaseModel):
    student_skills: List[Dict[str, Any]] = Field(default_factory=list)
    catalog_skills: List[Dict[str, Any]] = Field(default_factory=list)
    roles_with_requirements: List[Dict[str, Any]] = Field(default_factory=list)


class CareerRecommendRequest(BaseModel):
    student_corpus: str = ""
    evidence_sources: List[str] = Field(default_factory=list)
    student_skills: List[Dict[str, Any]] = Field(default_factory=list)
    roles_with_requirements: List[Dict[str, Any]] = Field(default_factory=list)
    career_interests: List[str] = Field(default_factory=list)
    preferred_roles: List[str] = Field(default_factory=list)
    cgpa: Optional[float] = None
    overall_genome_score: float = 0.0


class RoadmapGenerateRequest(BaseModel):
    student_skills: List[Dict[str, Any]] = Field(default_factory=list)
    role: Dict[str, Any]
    requirements: List[Dict[str, Any]] = Field(default_factory=list)
    weekly_hours: int = 10


class InterviewQuestionsRequest(BaseModel):
    topic: str
    difficulty: str = "intermediate"
    count: int = 5
    role_skills: List[str] = Field(default_factory=list)
    company_questions: List[Dict[str, Any]] = Field(default_factory=list)


class InterviewEvaluateRequest(BaseModel):
    question_text: str
    student_answer: str
    ideal_answer_summary: str = ""


@router.get("/info")
def engine_info():
    bundle = load_role_matcher_bundle()
    return {
        "service": ai_settings.AI_APP_NAME,
        "loaded_roles": bundle["role_names"],
        "vocabulary_size": len(bundle["vectorizer"].vocabulary_),
        "interview_topics": INTERVIEW_TOPICS,
    }


@router.post("/resume/analyze")
async def analyze_resume(
    file: UploadFile = File(...),
    target_role: Optional[str] = Form(default=None),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in {".pdf", ".docx"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Only PDF and DOCX files are allowed.",
        )

    content = await file.read()
    try:
        raw_text = extract_text_from_resume_bytes(content, ext.lstrip("."))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not extract text from resume: {exc}",
        ) from exc

    if len(raw_text.strip()) < 30:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded resume contains insufficient readable text.",
        )

    return analyze_resume_text(raw_text, target_role=target_role)


@router.post("/github/extract-signals")
def extract_github_signals(payload: GitHubSignalsRequest):
    skills = extract_skills_from_text(" ".join(payload.corpus_parts))
    return {"identified_skills": skills}


@router.post("/skills/discover")
def discover_skills(payload: HiddenSkillsRequest):
    return discover_skills_from_portfolio(payload.model_dump())


@router.post("/assessments/generate")
def generate_assessment(payload: GenerateAssessmentRequest):
    return generate_skill_assessment(
        skill_name=payload.skill_name,
        difficulty=payload.difficulty,
        count=payload.count,
    )


@router.post("/assessments/evaluate")
def evaluate_assessment(payload: EvaluateAssessmentRequest):
    return evaluate_assessment_submission(
        questions=payload.questions,
        answers=payload.answers,
        passing_score=payload.passing_score,
    )


@router.post("/genome/score")
def score_genome(payload: GenomeScoreRequest):
    return build_skill_genome_payload(
        skills=payload.skills,
        projects_count=payload.projects_count,
        internships_count=payload.internships_count,
        certifications_count=payload.certifications_count,
        progress_history=payload.progress_history,
    )


@router.post("/careers/skill-gaps")
def analyze_skill_gaps(payload: SkillGapsRequest):
    res = evaluate_role_skill_gaps(
        student_skills=payload.student_skills,
        role=payload.role,
        requirements=payload.requirements,
    )
    res.pop("_gaps_internal", None)
    return res


@router.post("/careers/industry-demand")
def analyze_industry_demand(payload: IndustryDemandRequest):
    return compute_industry_demand(
        student_skills=payload.student_skills,
        catalog_skills=payload.catalog_skills,
        roles_with_requirements=payload.roles_with_requirements,
    )


@router.post("/careers/recommend")
def recommend_careers(payload: CareerRecommendRequest):
    return generate_career_recommendations(
        student_corpus=payload.student_corpus,
        evidence_sources=payload.evidence_sources,
        student_skills=payload.student_skills,
        roles_with_requirements=payload.roles_with_requirements,
        career_interests=payload.career_interests,
        preferred_roles=payload.preferred_roles,
        cgpa=payload.cgpa,
        overall_genome_score=payload.overall_genome_score,
    )


@router.post("/roadmap/generate")
def generate_roadmap(payload: RoadmapGenerateRequest):
    return build_learning_roadmap(
        student_skills=payload.student_skills,
        role=payload.role,
        requirements=payload.requirements,
        weekly_hours=payload.weekly_hours,
    )


@router.post("/interview/questions")
def interview_questions(payload: InterviewQuestionsRequest):
    return {
        "topics": INTERVIEW_TOPICS,
        "questions": select_interview_questions(
            topic=payload.topic,
            difficulty=payload.difficulty,
            count=payload.count,
            role_skills=payload.role_skills,
            company_questions=payload.company_questions,
        ),
    }


@router.post("/interview/evaluate")
def interview_evaluate(payload: InterviewEvaluateRequest):
    return evaluate_interview_answer(
        question_text=payload.question_text,
        student_answer=payload.student_answer,
        ideal_answer_summary=payload.ideal_answer_summary,
    )
