from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class RoadmapResourceItem(BaseModel):
    id: int
    title: str
    resource_type: str
    provider: Optional[str] = None
    url: Optional[str] = None
    difficulty: str
    estimated_hours: int
    is_free: bool


class RoadmapStepItem(BaseModel):
    step_id: int
    phase_label: str
    skill_name: str
    gap_status: str
    priority: str
    title: str
    objective: str
    estimated_hours: int
    completed: bool = False
    completed_at: Optional[str] = None
    resources: List[RoadmapResourceItem] = Field(default_factory=list)


class LearningRoadmapResponse(BaseModel):
    id: int
    job_role_id: Optional[int] = None
    title: str
    target_role_name: str
    completion_percentage: float
    total_steps: int
    completed_steps: int
    total_estimated_hours: int
    roadmap_steps: List[RoadmapStepItem] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class RoadmapOverviewResponse(BaseModel):
    active_roadmap: Optional[LearningRoadmapResponse] = None
    roadmaps: List[LearningRoadmapResponse] = Field(default_factory=list)


class GenerateRoadmapRequest(BaseModel):
    role_id: Optional[int] = None
    weekly_hours: int = Field(default=10, ge=2, le=60)


class ToggleRoadmapStepRequest(BaseModel):
    completed: bool


class InterviewStartRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=120)
    difficulty: str = Field(default="intermediate", pattern="^(beginner|intermediate|advanced)$")
    job_role_id: Optional[int] = None
    questions_count: int = Field(default=5, ge=1, le=10)


class InterviewAnswerRequest(BaseModel):
    question_id: int
    student_answer: str = Field(..., min_length=3, max_length=4000)


class InterviewQuestionItem(BaseModel):
    id: int
    question_number: int
    question_text: str
    student_answer: Optional[str] = None
    ai_feedback: Optional[str] = None
    ideal_answer_summary: Optional[str] = None
    score: Optional[float] = None
    is_answered: bool = False


class InterviewSessionSummary(BaseModel):
    id: int
    job_role_id: Optional[int] = None
    topic: str
    difficulty: str
    questions_count: int
    answered_count: int
    overall_score: float
    status: str
    started_at: datetime
    completed_at: Optional[datetime] = None


class InterviewSessionDetailResponse(BaseModel):
    id: int
    job_role_id: Optional[int] = None
    topic: str
    difficulty: str
    questions_count: int
    answered_count: int
    overall_score: float
    status: str
    started_at: datetime
    completed_at: Optional[datetime] = None
    questions: List[InterviewQuestionItem] = Field(default_factory=list)


class InterviewAnswerResponse(BaseModel):
    question: InterviewQuestionItem
    session_overall_score: float
    session_status: str
    answered_count: int
    questions_count: int


class InterviewTopicsResponse(BaseModel):
    topics: List[str] = Field(default_factory=list)
    difficulties: List[str] = Field(default_factory=list)
    sessions: List[InterviewSessionSummary] = Field(default_factory=list)
