"""GitHub REST API Integration & Multi-Indicator Programming Behavior Analyzer."""
import base64
from datetime import datetime, timezone
import hashlib
from typing import Dict, List, Optional
from cryptography.fernet import Fernet, InvalidToken
import httpx

from app.ai.skill_taxonomy import extract_skills_from_text
from app.core.config import settings

GITHUB_LIMITATIONS_NOTE = (
    "Analysis Limitations: Public GitHub metrics do not directly measure programming ability. "
    "Commit counts can be skewed by commit squashing, boilerplate uploads, or private academic/internship "
    "repositories. This report combines documentation, test presence, language diversity, and activity spread."
)


def _get_fernet() -> Fernet:
    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_github_token(token: str) -> str:
    return _get_fernet().encrypt(token.encode("utf-8")).decode("utf-8")


def decrypt_github_token(encrypted: Optional[str]) -> Optional[str]:
    if not encrypted:
        return None
    try:
        return _get_fernet().decrypt(encrypted.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return None


def _parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def analyze_github_profile(
    username: str,
    access_token: Optional[str] = None,
    transport: Optional[httpx.BaseTransport] = None,
) -> Dict:
    """Fetch public GitHub profile and repositories and compute multi-indicator metrics."""
    clean_username = username.strip().lstrip("@")
    if "github.com/" in clean_username:
        clean_username = clean_username.rstrip("/").split("/")[-1]
    if "@" in clean_username:
        raise ValueError(
            "Please enter your GitHub username (e.g., 'Venky-codes24') or profile URL, not an email address."
        )

    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "SkillGenome-AI-Analyzer/1.0",
    }
    if access_token:
        headers["Authorization"] = f"Bearer {access_token.strip()}"

    client_kwargs = {"base_url": "https://api.github.com", "headers": headers, "timeout": 15.0}
    if transport is not None:
        client_kwargs["transport"] = transport

    with httpx.Client(**client_kwargs) as client:
        user_resp = client.get(f"/users/{clean_username}")
        if user_resp.status_code == 401:
            raise ValueError(
                "Invalid GitHub Personal Access Token. Leave the token blank for public profiles or provide a valid token."
            )
        if user_resp.status_code == 404:
            raise ValueError(f"GitHub user '{clean_username}' was not found.")
        if user_resp.status_code == 403:
            raise PermissionError(
                "GitHub API rate limit reached. Provide a personal access token or retry later."
            )
        if user_resp.status_code >= 400:
            raise RuntimeError(f"GitHub API returned status {user_resp.status_code}.")

        user_data = user_resp.json()

        repos_resp = client.get(
            f"/users/{clean_username}/repos",
            params={"sort": "pushed", "direction": "desc", "per_page": 25, "type": "owner"},
        )
        repos_raw = repos_resp.json() if repos_resp.status_code == 200 else []
        if not isinstance(repos_raw, list):
            repos_raw = []

        original_repos = [r for r in repos_raw if not r.get("fork")]
        analyzed_repos: List[Dict] = []
        language_bytes: Dict[str, int] = {}
        active_months = set()
        total_stars = 0
        skill_corpus_parts: List[str] = []

        for idx, repo in enumerate(original_repos[:12]):
            full_name = repo.get("full_name", "")
            repo_name = repo.get("name", "")
            stars = int(repo.get("stargazers_count", 0) or 0)
            forks = int(repo.get("forks_count", 0) or 0)
            total_stars += stars

            pushed_dt = _parse_iso_dt(repo.get("pushed_at"))
            if pushed_dt:
                active_months.add((pushed_dt.year, pushed_dt.month))

            lang_breakdown: Dict[str, int] = {}
            has_readme = False
            has_tests = False
            commits_sample = 0

            # Inspect deeper signals for top 6 recently pushed repositories to conserve rate limit
            if idx < 6 and full_name:
                lang_resp = client.get(f"/repos/{full_name}/languages")
                if lang_resp.status_code == 200 and isinstance(lang_resp.json(), dict):
                    lang_breakdown = {k: int(v) for k, v in lang_resp.json().items()}

                contents_resp = client.get(f"/repos/{full_name}/contents")
                if contents_resp.status_code == 200 and isinstance(contents_resp.json(), list):
                    names = {str(item.get("name", "")).lower() for item in contents_resp.json()}
                    has_readme = any(n.startswith("readme") for n in names)
                    has_tests = any(
                        n in {"tests", "test", "__tests__", "spec"} or n.startswith("test_")
                        for n in names
                    )

                commits_resp = client.get(
                    f"/repos/{full_name}/commits", params={"per_page": 10}
                )
                if commits_resp.status_code == 200 and isinstance(commits_resp.json(), list):
                    commits_sample = len(commits_resp.json())

            if not lang_breakdown and repo.get("language"):
                lang_breakdown = {repo["language"]: max(1000, int(repo.get("size", 1) or 1) * 100)}

            for lang, byte_count in lang_breakdown.items():
                language_bytes[lang] = language_bytes.get(lang, 0) + byte_count

            topics = repo.get("topics") or []
            desc = repo.get("description") or ""
            skill_corpus_parts.extend([repo_name, desc, " ".join(topics), " ".join(lang_breakdown.keys())])

            # Complexity indicator derived from multiple structural signals (not commit count alone)
            complexity_points = 0
            if len(lang_breakdown) >= 2:
                complexity_points += 2
            if has_readme:
                complexity_points += 1
            if has_tests:
                complexity_points += 2
            if len(topics) >= 2 or len(desc) >= 40:
                complexity_points += 1
            if int(repo.get("size", 0) or 0) >= 200:
                complexity_points += 1
            if stars >= 2 or forks >= 1:
                complexity_points += 1

            if complexity_points >= 5:
                complexity_indicator = "high"
            elif complexity_points >= 3:
                complexity_indicator = "moderate"
            else:
                complexity_indicator = "low"

            analyzed_repos.append(
                {
                    "repo_name": repo_name,
                    "full_name": full_name,
                    "html_url": repo.get("html_url", ""),
                    "description": desc,
                    "primary_language": repo.get("language"),
                    "languages_breakdown": lang_breakdown,
                    "topics": topics,
                    "stars_count": stars,
                    "forks_count": forks,
                    "commits_count": commits_sample,
                    "has_tests": has_tests,
                    "has_readme": has_readme,
                    "complexity_indicator": complexity_indicator,
                    "repo_pushed_at": pushed_dt,
                }
            )

        total_bytes = sum(language_bytes.values()) or 1
        primary_languages_pct = {
            lang: round((b / total_bytes) * 100.0, 1)
            for lang, b in sorted(language_bytes.items(), key=lambda x: x[1], reverse=True)[:8]
        }

        repos_count = len(analyzed_repos)
        readme_ratio = (
            sum(1 for r in analyzed_repos if r["has_readme"]) / repos_count if repos_count else 0.0
        )
        test_ratio = (
            sum(1 for r in analyzed_repos if r["has_tests"]) / repos_count if repos_count else 0.0
        )
        high_or_mod = (
            sum(1 for r in analyzed_repos if r["complexity_indicator"] in {"moderate", "high"})
            / repos_count
            if repos_count
            else 0.0
        )

        # Consistency score: active months spread + non-fork repository portfolio
        consistency_score = round(
            min(100.0, (len(active_months) * 12.0) + min(repos_count, 8) * 5.0), 2
        )
        # Complexity score: documentation + tests + language diversity + project depth
        complexity_score = round(
            min(
                100.0,
                (readme_ratio * 25.0)
                + (test_ratio * 30.0)
                + (high_or_mod * 30.0)
                + min(len(primary_languages_pct) * 5.0, 15.0),
            ),
            2,
        )

        identified_skills = extract_skills_from_text(" ".join(skill_corpus_parts))

        return {
            "github_username": user_data.get("login", clean_username),
            "profile_url": user_data.get("html_url", f"https://github.com/{clean_username}"),
            "avatar_url": user_data.get("avatar_url"),
            "public_repos_count": int(user_data.get("public_repos", len(repos_raw)) or 0),
            "followers_count": int(user_data.get("followers", 0) or 0),
            "total_stars": total_stars,
            "primary_languages": primary_languages_pct,
            "consistency_score": consistency_score,
            "complexity_score": complexity_score,
            "analysis_summary": {
                "original_repos_analyzed": repos_count,
                "forked_repos_excluded": len(repos_raw) - len(original_repos),
                "active_months_observed": len(active_months),
                "repos_with_readme": sum(1 for r in analyzed_repos if r["has_readme"]),
                "repos_with_tests": sum(1 for r in analyzed_repos if r["has_tests"]),
                "last_synced_utc": datetime.now(timezone.utc).isoformat(),
            },
            "repositories": analyzed_repos,
            "identified_skills": identified_skills,
            "limitations_note": GITHUB_LIMITATIONS_NOTE,
        }
