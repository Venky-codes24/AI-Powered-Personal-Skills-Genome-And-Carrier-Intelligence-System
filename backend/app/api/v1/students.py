import re
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_student_profile, require_roles
from app.db.session import get_db
from app.models.resume import Resume
from app.models.skill import Skill, SkillEvidence, StudentSkill, ValidationStatus
from app.models.student import (
    AcademicDetail,
    Certification,
    Internship,
    Project,
    StudentProfile,
)
from app.models.user import User, UserRole
from app.schemas.student import (
    AcademicDetailCreate,
    AcademicDetailResponse,
    CertificationCreate,
    CertificationResponse,
    InternshipCreate,
    InternshipResponse,
    ProjectCreate,
    ProjectResponse,
    StudentDashboardResponse,
    StudentProfileResponse,
    StudentProfileUpdate,
    StudentSkillInput,
    StudentSkillResponse,
)

router = APIRouter(prefix="/students", tags=["Students"])

SELF_REPORTED_WEIGHTS = {
    "beginner": 30.0,
    "intermediate": 55.0,
    "advanced": 75.0,
    "expert": 85.0,
}

SKILL_CATEGORIES = [
    "Programming Languages",
    "Web Development",
    "Artificial Intelligence",
    "Machine Learning",
    "Data Science",
    "Databases",
    "Cloud Computing",
    "Software Development",
    "Problem Solving",
    "Development Tools",
]


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")


def _compute_profile_completion(profile: StudentProfile) -> int:
    checks = [
        bool(profile.phone_number),
        bool(profile.college_name),
        bool(profile.department),
        bool(profile.graduation_year),
        profile.cgpa is not None,
        bool(profile.headline),
        bool(profile.github_url or profile.linkedin_url),
        len(profile.career_interests or []) > 0,
        len(profile.projects) > 0,
        len(profile.student_skills) > 0,
    ]
    return int(round((sum(checks) / len(checks)) * 100))


def _serialize_profile(profile: StudentProfile, user: User) -> StudentProfileResponse:
    skills_out = [
        StudentSkillResponse(
            id=ss.id,
            skill_id=ss.skill_id,
            skill_name=ss.skill.name,
            category=ss.skill.category,
            self_reported_level=ss.self_reported_level,
            validated_level=ss.validated_level,
            genome_score=float(ss.genome_score),
            confidence_score=float(ss.confidence_score),
            validation_status=ss.validation_status.value
            if isinstance(ss.validation_status, ValidationStatus)
            else str(ss.validation_status),
            is_hidden_skill=ss.is_hidden_skill,
            primary_source=ss.primary_source,
        )
        for ss in profile.student_skills
    ]
    return StudentProfileResponse(
        id=profile.id,
        user_id=profile.user_id,
        full_name=user.full_name,
        email=user.email,
        phone_number=profile.phone_number,
        college_name=profile.college_name,
        department=profile.department,
        graduation_year=profile.graduation_year,
        cgpa=float(profile.cgpa) if profile.cgpa is not None else None,
        headline=profile.headline,
        bio=profile.bio,
        career_interests=profile.career_interests or [],
        preferred_roles=profile.preferred_roles or [],
        github_url=profile.github_url,
        linkedin_url=profile.linkedin_url,
        portfolio_url=profile.portfolio_url,
        overall_genome_score=float(profile.overall_genome_score),
        placement_readiness_score=float(profile.placement_readiness_score),
        profile_completion_percentage=_compute_profile_completion(profile),
        academics=[AcademicDetailResponse.model_validate(a) for a in profile.academic_details],
        projects=[ProjectResponse.model_validate(p) for p in profile.projects],
        internships=[InternshipResponse.model_validate(i) for i in profile.internships],
        certifications=[CertificationResponse.model_validate(c) for c in profile.certifications],
        skills=skills_out,
    )


def _recalculate_profile_scores(profile: StudentProfile, db: Session) -> None:
    """Deterministic foundation scoring based on verified/declared profile evidence."""
    db.flush()
    skills = profile.student_skills
    if skills:
        avg_skill_score = sum(float(s.genome_score) for s in skills) / len(skills)
    else:
        avg_skill_score = 0.0

    completion = _compute_profile_completion(profile)
    project_factor = min(len(profile.projects) * 15.0, 30.0)
    internship_factor = min(len(profile.internships) * 20.0, 20.0)
    cert_factor = min(len(profile.certifications) * 10.0, 15.0)
    skill_factor = min(avg_skill_score * 0.35, 35.0)

    readiness = min(100.0, round(project_factor + internship_factor + cert_factor + skill_factor, 2))
    genome_score = min(100.0, round((avg_skill_score * 0.75) + (completion * 0.25), 2)) if skills else round(completion * 0.2, 2)

    profile.overall_genome_score = Decimal(f"{genome_score:.2f}")
    profile.placement_readiness_score = Decimal(f"{readiness:.2f}")


@router.get("/me/profile", response_model=StudentProfileResponse)
def get_my_profile(
    current_user: User = Depends(require_roles(UserRole.student)),
    profile: StudentProfile = Depends(get_current_student_profile),
):
    return _serialize_profile(profile, current_user)


@router.put("/me/profile", response_model=StudentProfileResponse)
def update_my_profile(
    payload: StudentProfileUpdate,
    current_user: User = Depends(require_roles(UserRole.student)),
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    data = payload.model_dump(exclude_unset=True)
    if "full_name" in data and data["full_name"]:
        current_user.full_name = data.pop("full_name").strip()

    for field, value in data.items():
        setattr(profile, field, value)

    _recalculate_profile_scores(profile, db)
    db.commit()
    db.refresh(profile)
    db.refresh(current_user)
    return _serialize_profile(profile, current_user)


@router.post("/me/skills", response_model=StudentSkillResponse, status_code=status.HTTP_201_CREATED)
def add_or_update_self_reported_skill(
    payload: StudentSkillInput,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    clean_name = payload.skill_name.strip()
    slug = _slugify(clean_name)
    skill = db.query(Skill).filter((Skill.slug == slug) | (Skill.name == clean_name)).first()
    if skill is None:
        category = payload.category if payload.category in SKILL_CATEGORIES else "Programming Languages"
        skill = Skill(name=clean_name, slug=slug, category=category)
        db.add(skill)
        db.flush()

    level = payload.self_reported_level.lower()
    if level not in SELF_REPORTED_WEIGHTS:
        level = "intermediate"

    student_skill = (
        db.query(StudentSkill)
        .filter(StudentSkill.student_id == profile.id, StudentSkill.skill_id == skill.id)
        .first()
    )
    score = SELF_REPORTED_WEIGHTS[level]

    if student_skill is None:
        student_skill = StudentSkill(
            student_id=profile.id,
            skill_id=skill.id,
            self_reported_level=level,
            validated_level="unverified",
            genome_score=Decimal(f"{score:.2f}"),
            confidence_score=Decimal("35.00"),
            validation_status=ValidationStatus.self_reported,
            is_hidden_skill=False,
            primary_source="self_declared",
        )
        db.add(student_skill)
        db.flush()
        db.add(
            SkillEvidence(
                student_skill_id=student_skill.id,
                source_type="self_declared",
                evidence_detail=f"Self-reported {level} proficiency in {skill.name}",
                weight_contribution=Decimal(f"{score:.2f}"),
                confidence=Decimal("35.00"),
            )
        )
    else:
        student_skill.self_reported_level = level
        if student_skill.validation_status == ValidationStatus.self_reported:
            student_skill.genome_score = Decimal(f"{score:.2f}")

    _recalculate_profile_scores(profile, db)
    db.commit()
    db.refresh(student_skill)

    return StudentSkillResponse(
        id=student_skill.id,
        skill_id=student_skill.skill_id,
        skill_name=skill.name,
        category=skill.category,
        self_reported_level=student_skill.self_reported_level,
        validated_level=student_skill.validated_level,
        genome_score=float(student_skill.genome_score),
        confidence_score=float(student_skill.confidence_score),
        validation_status=student_skill.validation_status.value,
        is_hidden_skill=student_skill.is_hidden_skill,
        primary_source=student_skill.primary_source,
    )


@router.delete("/me/skills/{student_skill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_skill(
    student_skill_id: int,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    item = (
        db.query(StudentSkill)
        .filter(StudentSkill.id == student_skill_id, StudentSkill.student_id == profile.id)
        .first()
    )
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill entry not found.")
    db.delete(item)
    _recalculate_profile_scores(profile, db)
    db.commit()


@router.post("/me/academics", response_model=AcademicDetailResponse, status_code=status.HTTP_201_CREATED)
def add_academic_detail(
    payload: AcademicDetailCreate,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    record = AcademicDetail(student_id=profile.id, **payload.model_dump())
    db.add(record)
    _recalculate_profile_scores(profile, db)
    db.commit()
    db.refresh(record)
    return AcademicDetailResponse.model_validate(record)


@router.post("/me/projects", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def add_project(
    payload: ProjectCreate,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    record = Project(student_id=profile.id, **payload.model_dump())
    db.add(record)
    _recalculate_profile_scores(profile, db)
    db.commit()
    db.refresh(record)
    return ProjectResponse.model_validate(record)


@router.post("/me/internships", response_model=InternshipResponse, status_code=status.HTTP_201_CREATED)
def add_internship(
    payload: InternshipCreate,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    record = Internship(student_id=profile.id, **payload.model_dump())
    db.add(record)
    _recalculate_profile_scores(profile, db)
    db.commit()
    db.refresh(record)
    return InternshipResponse.model_validate(record)


@router.post("/me/certifications", response_model=CertificationResponse, status_code=status.HTTP_201_CREATED)
def add_certification(
    payload: CertificationCreate,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    record = Certification(student_id=profile.id, **payload.model_dump())
    db.add(record)
    _recalculate_profile_scores(profile, db)
    db.commit()
    db.refresh(record)
    return CertificationResponse.model_validate(record)


@router.get("/me/dashboard", response_model=StudentDashboardResponse)
def get_student_dashboard(
    current_user: User = Depends(require_roles(UserRole.student)),
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Return real database-backed summary metrics for the student dashboard."""
    skills = profile.student_skills
    validated_count = sum(
        1 for s in skills if s.validation_status == ValidationStatus.verified
    )
    hidden_count = sum(1 for s in skills if s.is_hidden_skill)

    category_map = {cat: [] for cat in SKILL_CATEGORIES}
    for ss in skills:
        cat = ss.skill.category
        if cat in category_map:
            category_map[cat].append(float(ss.genome_score))

    category_breakdown = [
        {
            "category": cat,
            "short_label": cat.split()[0] if len(cat) > 14 else cat,
            "score": round(sum(scores) / len(scores), 1) if scores else 0.0,
            "skill_count": len(scores),
        }
        for cat, scores in category_map.items()
    ]

    completion = _compute_profile_completion(profile)

    recent_activities = []
    for p in sorted(profile.projects, key=lambda x: x.created_at, reverse=True)[:3]:
        recent_activities.append(
            {"type": "project", "title": f"Added project: {p.title}", "timestamp": p.created_at.isoformat()}
        )
    for i in sorted(profile.internships, key=lambda x: x.created_at, reverse=True)[:2]:
        recent_activities.append(
            {
                "type": "internship",
                "title": f"Added internship at {i.company_name}",
                "timestamp": i.created_at.isoformat(),
            }
        )
    if not recent_activities:
        recent_activities.append(
            {
                "type": "system",
                "title": "Account initialized — complete your profile to build your Skill Genome",
                "timestamp": profile.created_at.isoformat(),
            }
        )

    readiness_breakdown = [
        {"dimension": "Profile Completeness", "score": completion},
        {"dimension": "Technical Skills", "score": min(100, len(skills) * 15)},
        {"dimension": "Projects Portfolio", "score": min(100, len(profile.projects) * 35)},
        {"dimension": "Internships & Certs", "score": min(100, (len(profile.internships) * 50) + (len(profile.certifications) * 25))},
    ]

    next_steps = []
    if completion < 80:
        next_steps.append(
            {"title": "Complete your student profile", "detail": "Add college, CGPA, GitHub URL, and career interests.", "action_path": "/student/profile"}
        )
    if len(profile.projects) == 0:
        next_steps.append(
            {"title": "Add at least 1 technical project", "detail": "Projects feed the Hidden Skill Discovery Engine.", "action_path": "/student/profile"}
        )
    if not skills:
        next_steps.append(
            {"title": "Upload Resume or Sync GitHub", "detail": "Extract skills via NLP and repository analysis to populate your Skill Genome.", "action_path": "/student/resume"}
        )
    next_steps.append(
        {"title": "Explore Your Skill Genome", "detail": "Inspect multi-source skill evidence, confidence scores, and domain strengths.", "action_path": "/student/genome"}
    )
    next_steps.append(
        {"title": "Run Skill Gap & Career Matching", "detail": "Compare your Skill Genome against industry roles and view explainable matches.", "action_path": "/student/careers"}
    )

    latest_resume = (
        db.query(Resume)
        .filter(Resume.student_id == profile.id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )
    resume_ats_score = (
        float(latest_resume.analysis.estimated_ats_score)
        if latest_resume and latest_resume.analysis
        else None
    )

    return StudentDashboardResponse(
        student_name=current_user.full_name,
        headline=profile.headline,
        department=profile.department,
        graduation_year=profile.graduation_year,
        profile_completion_percentage=completion,
        overall_genome_score=float(profile.overall_genome_score),
        placement_readiness_score=float(profile.placement_readiness_score),
        resume_ats_score=resume_ats_score,
        total_identified_skills=len(skills),
        validated_skills_count=validated_count,
        hidden_skills_count=hidden_count,
        projects_count=len(profile.projects),
        internships_count=len(profile.internships),
        certifications_count=len(profile.certifications),
        category_breakdown=category_breakdown,
        recent_activities=recent_activities,
        readiness_breakdown=readiness_breakdown,
        next_steps=next_steps,
    )
