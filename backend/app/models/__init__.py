from app.db.session import Base
from app.models.assessment import Assessment, AssessmentResult, Question
from app.models.career import (
    CareerRecommendation,
    JobRequirement,
    JobRole,
    Notification,
    ProgressTracking,
)
from app.models.github import GitHubAccount, GitHubRepository
from app.models.intelligence import (
    CompanyRequirement,
    InterviewFeedback,
    InterviewSession,
    LearningResource,
    LearningRoadmap,
    PlacementReport,
    SkillGap,
)
from app.models.resume import Resume, ResumeAnalysis
from app.models.skill import Skill, SkillCategory, SkillEvidence, StudentSkill, ValidationStatus
from app.models.student import (
    AcademicDetail,
    Certification,
    Internship,
    Project,
    StudentProfile,
)
from app.models.user import PasswordResetToken, User, UserRole

__all__ = [
    "Base",
    "User",
    "UserRole",
    "PasswordResetToken",
    "StudentProfile",
    "AcademicDetail",
    "Project",
    "Internship",
    "Certification",
    "Skill",
    "SkillCategory",
    "StudentSkill",
    "SkillEvidence",
    "ValidationStatus",
    "JobRole",
    "JobRequirement",
    "CareerRecommendation",
    "Notification",
    "ProgressTracking",
    "GitHubAccount",
    "GitHubRepository",
    "Resume",
    "ResumeAnalysis",
    "Assessment",
    "Question",
    "AssessmentResult",
    "SkillGap",
    "LearningRoadmap",
    "LearningResource",
    "InterviewSession",
    "InterviewFeedback",
    "CompanyRequirement",
    "PlacementReport",
]
