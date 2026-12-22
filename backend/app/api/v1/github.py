from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.ai.hidden_skills import run_hidden_skill_discovery
from app.db.session import get_db
from app.core.deps import get_current_student_profile
from app.models.github import GitHubAccount, GitHubRepository
from app.models.student import StudentProfile
from app.schemas.analysis import (
    GitHubAnalysisResponse,
    GitHubConnectRequest,
    GitHubRepositoryResponse,
)
from app.services.github_analyzer import (
    GITHUB_LIMITATIONS_NOTE,
    analyze_github_profile,
    decrypt_github_token,
    encrypt_github_token,
)

router = APIRouter(prefix="/github", tags=["GitHub Analyzer"])


def _serialize_github(account: GitHubAccount, identified_skills: list[str] | None = None) -> GitHubAnalysisResponse:
    summary = account.analysis_summary or {}
    return GitHubAnalysisResponse(
        github_username=account.github_username,
        profile_url=account.profile_url or f"https://github.com/{account.github_username}",
        avatar_url=account.avatar_url,
        has_token_saved=bool(account.encrypted_access_token),
        public_repos_count=account.public_repos_count,
        followers_count=account.followers_count,
        total_stars=account.total_stars,
        primary_languages=account.primary_languages or {},
        consistency_score=float(account.consistency_score),
        complexity_score=float(account.complexity_score),
        analysis_summary=summary,
        repositories=[
            GitHubRepositoryResponse(
                id=r.id,
                repo_name=r.repo_name,
                full_name=r.full_name,
                html_url=r.html_url,
                description=r.description,
                primary_language=r.primary_language,
                languages_breakdown=r.languages_breakdown or {},
                topics=r.topics or [],
                stars_count=r.stars_count,
                forks_count=r.forks_count,
                commits_count=r.commits_count,
                has_tests=r.has_tests,
                has_readme=r.has_readme,
                complexity_indicator=r.complexity_indicator,
                repo_pushed_at=r.repo_pushed_at,
            )
            for r in account.repositories
        ],
        identified_skills=identified_skills if identified_skills is not None else summary.get("identified_skills", []),
        limitations_note=GITHUB_LIMITATIONS_NOTE,
        last_synced_at=account.last_synced_at,
    )


@router.post("/connect", response_model=GitHubAnalysisResponse)
def connect_and_analyze_github(
    payload: GitHubConnectRequest,
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    """Connect a GitHub account, analyze public repositories, and feed discovered skills."""
    account = db.query(GitHubAccount).filter(GitHubAccount.student_id == profile.id).first()

    token_to_use = payload.access_token.strip() if payload.access_token else None
    if not token_to_use and account and account.encrypted_access_token:
        token_to_use = decrypt_github_token(account.encrypted_access_token)

    try:
        report = analyze_github_profile(payload.github_username, access_token=token_to_use)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"GitHub sync failed: {exc}") from exc

    now = datetime.now(timezone.utc)
    if account is None:
        account = GitHubAccount(student_id=profile.id, github_username=report["github_username"])
        db.add(account)

    account.github_username = report["github_username"]
    account.profile_url = report["profile_url"]
    account.avatar_url = report["avatar_url"]
    if payload.access_token:
        account.encrypted_access_token = encrypt_github_token(payload.access_token.strip())
    account.public_repos_count = report["public_repos_count"]
    account.followers_count = report["followers_count"]
    account.total_stars = report["total_stars"]
    account.primary_languages = report["primary_languages"]
    account.consistency_score = Decimal(str(report["consistency_score"]))
    account.complexity_score = Decimal(str(report["complexity_score"]))
    summary = dict(report["analysis_summary"])
    summary["identified_skills"] = report["identified_skills"]
    account.analysis_summary = summary
    account.last_synced_at = now
    profile.github_url = report["profile_url"]

    db.flush()

    db.query(GitHubRepository).filter(GitHubRepository.github_account_id == account.id).delete()
    for repo in report["repositories"]:
        db.add(GitHubRepository(github_account_id=account.id, **repo))

    db.commit()
    db.refresh(account)

    # Refresh Hidden Skill Discovery with new GitHub repository signals
    run_hidden_skill_discovery(profile, db)

    return _serialize_github(account, report["identified_skills"])


@router.get("/me", response_model=Optional[GitHubAnalysisResponse])
def get_my_github_analysis(
    profile: StudentProfile = Depends(get_current_student_profile),
    db: Session = Depends(get_db),
):
    account = db.query(GitHubAccount).filter(GitHubAccount.student_id == profile.id).first()
    if account is None:
        return None
    return _serialize_github(account)
