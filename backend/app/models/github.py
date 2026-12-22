from datetime import datetime
from decimal import Decimal
from typing import Optional
from sqlalchemy import (
    Boolean,
    DateTime,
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


class GitHubAccount(Base):
    __tablename__ = "github_accounts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    github_username: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    profile_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    encrypted_access_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    public_repos_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    followers_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_stars: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    primary_languages: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    consistency_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    complexity_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    analysis_summary: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    last_synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    repositories = relationship(
        "GitHubRepository", back_populates="github_account", cascade="all, delete-orphan"
    )


class GitHubRepository(Base):
    __tablename__ = "github_repositories"
    __table_args__ = (UniqueConstraint("github_account_id", "full_name", name="uq_account_repo"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    github_account_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("github_accounts.id", ondelete="CASCADE"), nullable=False
    )
    repo_name: Mapped[str] = mapped_column(String(150), nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    html_url: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    primary_language: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    languages_breakdown: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    topics: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    stars_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    forks_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    commits_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    has_tests: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    has_readme: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    complexity_indicator: Mapped[str] = mapped_column(String(20), nullable=False, default="low")
    repo_pushed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    github_account = relationship("GitHubAccount", back_populates="repositories")
