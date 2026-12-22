from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class StudentProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    phone_number: Optional[str] = Field(default=None, max_length=30)
    college_name: Optional[str] = Field(default=None, max_length=200)
    department: Optional[str] = Field(default=None, max_length=120)
    graduation_year: Optional[int] = Field(default=None, ge=2000, le=2035)
    cgpa: Optional[Decimal] = Field(default=None, ge=Decimal("0.00"), le=Decimal("10.00"))
    headline: Optional[str] = Field(default=None, max_length=255)
    bio: Optional[str] = Field(default=None, max_length=2000)
    career_interests: Optional[List[str]] = None
    preferred_roles: Optional[List[str]] = None
    github_url: Optional[str] = Field(default=None, max_length=255)
    linkedin_url: Optional[str] = Field(default=None, max_length=255)
    portfolio_url: Optional[str] = Field(default=None, max_length=255)


class AcademicDetailCreate(BaseModel):
    degree: str = Field(..., min_length=2, max_length=120)
    institution: str = Field(..., min_length=2, max_length=200)
    field_of_study: Optional[str] = Field(default=None, max_length=150)
    start_year: Optional[int] = Field(default=None, ge=1990, le=2035)
    end_year: Optional[int] = Field(default=None, ge=1990, le=2040)
    grade_or_cgpa: Optional[str] = Field(default=None, max_length=30)
    is_current: bool = False


class AcademicDetailResponse(AcademicDetailCreate):
    id: int
    student_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProjectCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=10, max_length=3000)
    tech_stack: List[str] = Field(default_factory=list)
    role_played: Optional[str] = Field(default=None, max_length=120)
    project_url: Optional[str] = Field(default=None, max_length=255)
    repo_url: Optional[str] = Field(default=None, max_length=255)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_ongoing: bool = False


class ProjectResponse(ProjectCreate):
    id: int
    student_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InternshipCreate(BaseModel):
    company_name: str = Field(..., min_length=2, max_length=200)
    role_title: str = Field(..., min_length=2, max_length=150)
    description: Optional[str] = Field(default=None, max_length=3000)
    technologies_used: List[str] = Field(default_factory=list)
    location: Optional[str] = Field(default=None, max_length=120)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_current: bool = False


class InternshipResponse(InternshipCreate):
    id: int
    student_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CertificationCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    issuing_organization: str = Field(..., min_length=2, max_length=200)
    credential_id: Optional[str] = Field(default=None, max_length=120)
    credential_url: Optional[str] = Field(default=None, max_length=255)
    issue_date: Optional[date] = None
    expiry_date: Optional[date] = None
    related_skills: List[str] = Field(default_factory=list)


class CertificationResponse(CertificationCreate):
    id: int
    student_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StudentSkillInput(BaseModel):
    skill_name: str = Field(..., min_length=1, max_length=100)
    category: str = Field(default="Programming Languages", max_length=80)
    self_reported_level: str = Field(default="intermediate", max_length=30)


class StudentSkillResponse(BaseModel):
    id: int
    skill_id: int
    skill_name: str
    category: str
    self_reported_level: str
    validated_level: str
    genome_score: float
    confidence_score: float
    validation_status: str
    is_hidden_skill: bool
    primary_source: Optional[str] = None


class StudentProfileResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    phone_number: Optional[str] = None
    college_name: Optional[str] = None
    department: Optional[str] = None
    graduation_year: Optional[int] = None
    cgpa: Optional[float] = None
    headline: Optional[str] = None
    bio: Optional[str] = None
    career_interests: List[str] = Field(default_factory=list)
    preferred_roles: List[str] = Field(default_factory=list)
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    overall_genome_score: float = 0.0
    placement_readiness_score: float = 0.0
    profile_completion_percentage: int = 0
    academics: List[AcademicDetailResponse] = Field(default_factory=list)
    projects: List[ProjectResponse] = Field(default_factory=list)
    internships: List[InternshipResponse] = Field(default_factory=list)
    certifications: List[CertificationResponse] = Field(default_factory=list)
    skills: List[StudentSkillResponse] = Field(default_factory=list)


class DashboardMetricCard(BaseModel):
    label: str
    value: str
    subtext: str
    status: str = "neutral"


class StudentDashboardResponse(BaseModel):
    student_name: str
    headline: Optional[str] = None
    department: Optional[str] = None
    graduation_year: Optional[int] = None
    profile_completion_percentage: int
    overall_genome_score: float
    placement_readiness_score: float
    resume_ats_score: Optional[float] = None
    total_identified_skills: int
    validated_skills_count: int
    hidden_skills_count: int
    projects_count: int
    internships_count: int
    certifications_count: int
    category_breakdown: List[dict]
    recent_activities: List[dict]
    readiness_breakdown: List[dict]
    next_steps: List[dict]
