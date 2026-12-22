from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class SkillEvidenceItem(BaseModel):
    id: int
    source_type: str
    evidence_detail: str
    weight_contribution: float
    confidence: float
    recorded_at: Optional[datetime] = None


class GenomeSkillNode(BaseModel):
    student_skill_id: int
    skill_id: int
    skill_name: str
    category: str
    self_reported_level: str
    validated_level: str
    genome_score: float
    confidence_score: float
    industry_relevance_score: float
    validation_status: str
    is_hidden_skill: bool
    evidence_sources: List[str] = Field(default_factory=list)
    evidence_items: List[SkillEvidenceItem] = Field(default_factory=list)


class GenomeCategoryItem(BaseModel):
    category: str
    short_label: str
    average_score: float
    verified_score: float
    skill_count: int


class GenomeSourceDistributionItem(BaseModel):
    source_type: str
    label: str
    evidence_count: int
    unique_skills: int
    avg_confidence: float


class GenomeProgressItem(BaseModel):
    id: int
    snapshot_date: date
    overall_genome_score: float
    validated_skills_count: int
    hidden_skills_count: int
    assessments_completed: int
    event_note: Optional[str] = None


class SkillGenomeResponse(BaseModel):
    overall_genome_score: float
    placement_readiness_score: float
    average_confidence: float
    total_skills: int
    verified_count: int
    partially_verified_count: int
    inferred_count: int
    self_reported_count: int
    hidden_skills_count: int
    total_evidence_points: int
    methodology_note: str
    categories: List[GenomeCategoryItem] = Field(default_factory=list)
    source_distribution: List[GenomeSourceDistributionItem] = Field(default_factory=list)
    progress_history: List[GenomeProgressItem] = Field(default_factory=list)
    skills: List[GenomeSkillNode] = Field(default_factory=list)


class JobRoleSummary(BaseModel):
    id: int
    title: str
    slug: str
    category: Optional[str] = None
    description: Optional[str] = None
    experience_level: str = "entry"
    avg_demand_index: float
    salary_range: Optional[str] = None


class LearningResourceItem(BaseModel):
    id: int
    title: str
    resource_type: str
    provider: Optional[str] = None
    url: Optional[str] = None
    difficulty: str
    estimated_hours: int
    is_free: bool


class SkillGapChartPoint(BaseModel):
    skill: str
    yours: float
    required: float


class SkillGapItem(BaseModel):
    skill_id: int
    skill_name: str
    category: str
    importance: str
    minimum_proficiency: str
    current_score: float
    required_score: float
    deficit: float
    gap_status: str
    priority: str
    actionable_suggestion: str
    recommended_resources: List[LearningResourceItem] = Field(default_factory=list)


class SkillGapAnalysisResponse(BaseModel):
    role: JobRoleSummary
    overall_readiness_pct: float
    total_required_skills: int
    met_count: int
    weak_count: int
    missing_count: int
    mandatory_total_count: int
    mandatory_met_count: int
    comparison_chart: List[SkillGapChartPoint] = Field(default_factory=list)
    gaps: List[SkillGapItem] = Field(default_factory=list)


class CategoryDemandComparison(BaseModel):
    category: str
    short_label: str
    market_demand_score: float
    student_score: float


class TopDemandRoleItem(BaseModel):
    role_id: int
    title: str
    slug: str
    avg_demand_index: float
    salary_range: Optional[str] = None
    student_match_pct: float


class TopDemandSkillItem(BaseModel):
    skill_id: int
    skill_name: str
    category: str
    role_frequency: int
    industry_relevance_score: float
    student_score: float
    status_label: str


class IndustryDemandResponse(BaseModel):
    market_coverage_pct: float
    dataset_note: str
    category_comparison: List[CategoryDemandComparison] = Field(default_factory=list)
    top_roles: List[TopDemandRoleItem] = Field(default_factory=list)
    top_skills: List[TopDemandSkillItem] = Field(default_factory=list)


class RecommendationStrengthItem(BaseModel):
    skill_name: str
    current_score: float
    validation_status: str


class RecommendationGapItem(BaseModel):
    skill_name: str
    current_score: float
    required_score: float
    gap_status: str


class CareerRecommendationItem(BaseModel):
    job_role_id: int
    role_title: str
    category: Optional[str] = None
    salary_range: Optional[str] = None
    avg_demand_index: float
    match_percentage: float
    requirement_fit_score: float
    semantic_alignment_score: float
    eligibility_status: str
    explanation: str
    evidence_sources: List[str] = Field(default_factory=list)
    matching_skills: List[RecommendationStrengthItem] = Field(default_factory=list)
    missing_skills: List[RecommendationGapItem] = Field(default_factory=list)
    improvement_actions: List[str] = Field(default_factory=list)


class CareerRecommendationsResponse(BaseModel):
    explainability_note: str
    total_roles_evaluated: int
    overall_genome_score: float
    ready_count: int
    near_ready_count: int
    developing_count: int
    recommendations: List[CareerRecommendationItem] = Field(default_factory=list)
