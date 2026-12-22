from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ResumeAnalysisResponse(BaseModel):
    resume_id: int
    file_name: str
    file_type: str
    uploaded_at: datetime
    target_role: Optional[str] = None
    estimated_ats_score: float
    skill_relevance_score: float
    structure_score: float
    education_score: float
    project_quality_score: float
    keyword_score: float
    formatting_readability_score: float = 0.0
    extracted_info: Dict = Field(default_factory=dict)
    extracted_skills: List[str] = Field(default_factory=list)
    missing_keywords: List[str] = Field(default_factory=list)
    missing_sections: List[str] = Field(default_factory=list)
    weak_descriptions: List[str] = Field(default_factory=list)
    improvement_suggestions: List[str] = Field(default_factory=list)
    suitable_roles: List[Dict] = Field(default_factory=list)
    scoring_disclaimer: str


class GitHubConnectRequest(BaseModel):
    github_username: str = Field(..., min_length=1, max_length=100)
    access_token: Optional[str] = Field(default=None, max_length=255)


class GitHubRepositoryResponse(BaseModel):
    id: int
    repo_name: str
    full_name: str
    html_url: str
    description: Optional[str] = None
    primary_language: Optional[str] = None
    languages_breakdown: Dict[str, int] = Field(default_factory=dict)
    topics: List[str] = Field(default_factory=list)
    stars_count: int
    forks_count: int
    commits_count: int
    has_tests: bool
    has_readme: bool
    complexity_indicator: str
    repo_pushed_at: Optional[datetime] = None


class GitHubAnalysisResponse(BaseModel):
    github_username: str
    profile_url: str
    avatar_url: Optional[str] = None
    has_token_saved: bool = False
    public_repos_count: int
    followers_count: int
    total_stars: int
    primary_languages: Dict[str, float] = Field(default_factory=dict)
    consistency_score: float
    complexity_score: float
    analysis_summary: Dict = Field(default_factory=dict)
    repositories: List[GitHubRepositoryResponse] = Field(default_factory=list)
    identified_skills: List[str] = Field(default_factory=list)
    limitations_note: str
    last_synced_at: Optional[datetime] = None


class DiscoveredSkillItem(BaseModel):
    student_skill_id: int
    skill_name: str
    category: str
    is_hidden_skill: bool
    validation_status: str
    confidence_score: float
    genome_score: float
    evidence_sources: List[str] = Field(default_factory=list)
    evidence_details: List[str] = Field(default_factory=list)


class HiddenSkillDiscoveryResponse(BaseModel):
    total_skills: int
    hidden_skills_count: int
    verified_count: int
    inferred_count: int
    skills: List[DiscoveredSkillItem] = Field(default_factory=list)
    methodology_note: str


class AssessmentSummary(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    skill_name: Optional[str] = None
    difficulty: str
    duration_minutes: int
    passing_score: float
    question_count: int
    last_attempt_percentage: Optional[float] = None
    last_validated_level: Optional[str] = None


class QuestionPublic(BaseModel):
    id: int
    question_type: str
    difficulty: str
    prompt: str
    options: List[str] = Field(default_factory=list)
    marks: int


class AssessmentDetailResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    skill_name: Optional[str] = None
    difficulty: str
    duration_minutes: int
    passing_score: float
    questions: List[QuestionPublic] = Field(default_factory=list)


class AssessmentSubmissionRequest(BaseModel):
    answers: Dict[int, str]
    time_taken_seconds: Optional[int] = None


class QuestionFeedbackItem(BaseModel):
    question_id: int
    prompt: str
    submitted_answer: Optional[str] = None
    correct_answer: str
    is_correct: bool
    marks_awarded: float
    max_marks: int
    explanation: Optional[str] = None


class AssessmentResultResponse(BaseModel):
    result_id: int
    assessment_id: int
    assessment_title: str
    skill_name: Optional[str] = None
    score_obtained: float
    max_score: float
    percentage: float
    passed: bool
    self_reported_level: str
    validated_level: str
    confidence_level: float
    improvement_suggestions: List[str] = Field(default_factory=list)
    question_feedback: List[QuestionFeedbackItem] = Field(default_factory=list)
    completed_at: datetime
