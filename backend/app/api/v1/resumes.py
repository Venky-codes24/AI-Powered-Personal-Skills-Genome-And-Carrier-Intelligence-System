from decimal import Decimal
from pathlib import Path
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.ai.hidden_skills import run_hidden_skill_discovery
from app.ai.resume_analyzer import analyze_resume_text, extract_text_from_resume_bytes
from app.core.config import settings
from app.core.deps import get_current_student_profile
from app.db.session import get_db
from app.models.resume import Resume, ResumeAnalysis
from app.models.student import StudentProfile
from app.schemas.analysis import ResumeAnalysisResponse

router = APIRouter(prefix="/resumes", tags=["Resumes"])

ALLOWED_EXTENSIONS = {".pdf", ".docx"}


def _serialize_resume(resume: Resume, analysis: ResumeAnalysis, full_eval: dict | None = None) -> ResumeAnalysisResponse:
    parsed = resume.parsed_sections or {}
    return ResumeAnalysisResponse(
        resume_id=resume.id,
        file_name=resume.file_name,
        file_type=resume.file_type,
        uploaded_at=resume.uploaded_at,
        target_role=parsed.get("target_role"),
        estimated_ats_score=float(analysis.estimated_ats_score),
        skill_relevance_score=float(analysis.skill_relevance_score),
        structure_score=float(analysis.structure_score),
        education_score=float(analysis.education_score),
        project_quality_score=float(analysis.project_quality_score),
        keyword_score=float(analysis.keyword_score),
        formatting_readability_score=float(parsed.get("formatting_readability_score", 0.0)),
        extracted_info=parsed.get("extracted_info", {}),
        extracted_skills=analysis.extracted_skills or [],
        missing_keywords=analysis.missing_keywords or [],
        missing_sections=analysis.missing_sections or [],
        weak_descriptions=analysis.weak_descriptions or [],
        improvement_suggestions=analysis.improvement_suggestions or [],
        suitable_roles=parsed.get("suitable_roles", []),
        scoring_disclaimer=analysis.scoring_disclaimer or "",
    )


@router.post("/upload", response_model=ResumeAnalysisResponse, status_code=status.HTTP_201_CREATED)
async def upload_and_analyze_resume(
    file: UploadFile = File(...),
    target_role: Optional[str] = Form(default=None),
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Upload a PDF or DOCX resume, extract entities/skills, and compute estimated ATS score."""
    filename = file.filename or "resume"
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF (.pdf) and Word (.docx) resumes are supported.",
        )

    raw_bytes = await file.read()
    max_bytes = settings.MAX_RESUME_SIZE_MB * 1024 * 1024
    if not raw_bytes or len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Resume file must be non-empty and under {settings.MAX_RESUME_SIZE_MB} MB.",
        )

    file_type = ext.lstrip(".")
    try:
        extracted_text = extract_text_from_resume_bytes(raw_bytes, file_type)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unable to parse resume text: {exc}",
        ) from exc

    if len(extracted_text.strip()) < 30:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file contained too little readable text (scanned image PDFs are not supported without OCR).",
        )

    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"student_{profile.id}_{uuid.uuid4().hex[:10]}{ext}"
    saved_path = upload_dir / safe_name
    saved_path.write_bytes(raw_bytes)

    eval_result = analyze_resume_text(extracted_text, target_role=target_role)

    # Mark older resumes non-primary
    db.query(Resume).filter(Resume.student_id == profile.id).update({"is_primary": False})

    resume = Resume(
        student_id=profile.id,
        file_name=filename,
        file_path=str(saved_path),
        file_type=file_type,
        file_size_bytes=len(raw_bytes),
        raw_text=extracted_text,
        parsed_sections={
            "target_role": eval_result["target_role"],
            "formatting_readability_score": eval_result["formatting_readability_score"],
            "extracted_info": eval_result["extracted_info"],
            "suitable_roles": eval_result["suitable_roles"],
        },
        is_primary=True,
    )
    db.add(resume)
    db.flush()

    analysis = ResumeAnalysis(
        resume_id=resume.id,
        estimated_ats_score=Decimal(str(eval_result["estimated_ats_score"])),
        skill_relevance_score=Decimal(str(eval_result["skill_relevance_score"])),
        structure_score=Decimal(str(eval_result["structure_score"])),
        education_score=Decimal(str(eval_result["education_score"])),
        project_quality_score=Decimal(str(eval_result["project_quality_score"])),
        keyword_score=Decimal(str(eval_result["keyword_score"])),
        extracted_skills=eval_result["extracted_skills"],
        missing_keywords=eval_result["missing_keywords"],
        missing_sections=eval_result["missing_sections"],
        weak_descriptions=eval_result["weak_descriptions"],
        improvement_suggestions=eval_result["improvement_suggestions"],
        scoring_disclaimer=eval_result["scoring_disclaimer"],
    )
    db.add(analysis)
    db.commit()
    db.refresh(resume)
    db.refresh(analysis)

    # Trigger Hidden Skill Discovery so resume skills immediately feed the genome
    run_hidden_skill_discovery(profile, db)

    return _serialize_resume(resume, analysis, eval_result)


@router.get("/latest", response_model=Optional[ResumeAnalysisResponse])
def get_latest_resume_analysis(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    resume = (
        db.query(Resume)
        .filter(Resume.student_id == profile.id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )
    if resume is None or resume.analysis is None:
        return None
    return _serialize_resume(resume, resume.analysis)


@router.get("/{resume_id}/report", response_class=PlainTextResponse)
def download_resume_improvement_report(
    resume_id: int,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    resume = (
        db.query(Resume)
        .filter(Resume.id == resume_id, Resume.student_id == profile.id)
        .first()
    )
    if resume is None or resume.analysis is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume analysis not found.")

    a = resume.analysis
    parsed = resume.parsed_sections or {}
    lines = [
        "# AI Resume Improvement Report",
        f"File: {resume.file_name}",
        f"Target Role Evaluated: {parsed.get('target_role', 'General')}",
        f"Estimated ATS-Style Score: {float(a.estimated_ats_score):.1f} / 100",
        "",
        f"NOTE: {a.scoring_disclaimer}",
        "",
        "## Score Breakdown",
        f"- Skill Relevance: {float(a.skill_relevance_score):.1f}%",
        f"- Role Keyword Alignment: {float(a.keyword_score):.1f}%",
        f"- Project Impact Quality: {float(a.project_quality_score):.1f}%",
        f"- Section Structure: {float(a.structure_score):.1f}%",
        f"- Education Details: {float(a.education_score):.1f}%",
        "",
        "## Extracted Skills",
        ", ".join(a.extracted_skills or []) or "None detected",
        "",
        "## Missing Keywords for Target Role",
        ", ".join(a.missing_keywords or []) or "None",
        "",
        "## Missing Resume Sections",
        ", ".join(a.missing_sections or []) or "All core sections detected",
        "",
        "## Actionable Improvement Suggestions",
        *[f"- {s}" for s in (a.improvement_suggestions or [])],
    ]
    return PlainTextResponse(
        content="\n".join(lines),
        headers={"Content-Disposition": f'attachment; filename="resume_report_{resume.id}.md"'},
    )
