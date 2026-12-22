import enum
from datetime import datetime
from decimal import Decimal
from typing import Optional
from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class SkillCategory(str, enum.Enum):
    programming_languages = "Programming Languages"
    web_development = "Web Development"
    artificial_intelligence = "Artificial Intelligence"
    machine_learning = "Machine Learning"
    data_science = "Data Science"
    databases = "Databases"
    cloud_computing = "Cloud Computing"
    software_development = "Software Development"
    problem_solving = "Problem Solving"
    development_tools = "Development Tools"


class ValidationStatus(str, enum.Enum):
    self_reported = "self_reported"
    inferred = "inferred"
    partially_verified = "partially_verified"
    verified = "verified"


class Skill(Base):
    __tablename__ = "skills"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    slug: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    industry_relevance_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("50.00")
    )
    aliases: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class StudentSkill(Base):
    __tablename__ = "student_skills"
    __table_args__ = (UniqueConstraint("student_id", "skill_id", name="uq_student_skill"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    self_reported_level: Mapped[str] = mapped_column(String(30), nullable=False, default="none")
    validated_level: Mapped[str] = mapped_column(String(30), nullable=False, default="unverified")
    genome_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    confidence_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    validation_status: Mapped[ValidationStatus] = mapped_column(
        Enum(ValidationStatus, name="validation_status_enum"),
        nullable=False,
        default=ValidationStatus.self_reported,
        index=True,
    )
    is_hidden_skill: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    primary_source: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    last_evaluated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    student = relationship("StudentProfile", back_populates="student_skills")
    skill = relationship("Skill")
    evidence_items = relationship(
        "SkillEvidence", back_populates="student_skill", cascade="all, delete-orphan"
    )


class SkillEvidence(Base):
    __tablename__ = "skill_evidence"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("student_skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    source_reference_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    evidence_detail: Mapped[str] = mapped_column(Text, nullable=False)
    weight_contribution: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    confidence: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    student_skill = relationship("StudentSkill", back_populates="evidence_items")
