"""Hidden Skill Discovery Engine (Rule + Evidence Fusion)."""
from typing import Dict, List, Set, Tuple

from app.preprocessing.skill_taxonomy import SKILL_BY_NAME, extract_skills_from_text

IMPLICATION_RULES: List[Dict] = [
    {
        "triggers": {"Python", "Pandas"},
        "keywords": [
            "random forest",
            "scikit-learn",
            "sklearn",
            "classification",
            "regression",
            "xgboost",
        ],
        "inferred": [
            ("Data Preprocessing", "Inferred from Python + Pandas + ML workflow evidence"),
            ("Machine Learning", "Inferred from scikit-learn / predictive modeling project evidence"),
            ("Model Evaluation", "Inferred from supervised ML training pipeline evidence"),
            ("Data Analysis", "Inferred from Pandas tabular manipulation and modeling"),
        ],
    },
    {
        "triggers": {"FastAPI"},
        "keywords": [],
        "inferred": [
            ("Python", "Inferred from FastAPI framework usage"),
            ("REST APIs", "Inferred from FastAPI HTTP endpoint development"),
        ],
    },
    {
        "triggers": {"React"},
        "keywords": [],
        "inferred": [
            ("JavaScript", "Inferred from React component development"),
            ("HTML & CSS", "Inferred from React frontend UI rendering"),
        ],
    },
    {
        "triggers": {"Deep Learning"},
        "keywords": [],
        "inferred": [
            ("Python", "Inferred from Deep Learning framework stack"),
            ("Machine Learning", "Inferred from neural network modeling"),
        ],
    },
    {
        "triggers": {"Natural Language Processing"},
        "keywords": [],
        "inferred": [
            ("Python", "Inferred from NLP pipeline tooling"),
            ("Data Preprocessing", "Inferred from text tokenization & NLP cleaning"),
        ],
    },
]


def discover_skills_from_portfolio(payload: Dict) -> Dict:
    """
    Analyze student evidence signals (projects, internships, certifications, resumes, GitHub,
    existing self-declared skills, assessments) and return structured skill discoveries.
    Inferred skills are explicitly kept unverified unless confirmed by passing assessment.
    """
    evidence_map: Dict[str, List[Tuple[str, int | None, str, float, float]]] = {}
    corpus_chunks: List[str] = []

    def add_ev(
        skill_name: str,
        source_type: str,
        ref_id: int | None,
        detail: str,
        weight: float,
        conf: float,
    ):
        evidence_map.setdefault(skill_name, []).append((source_type, ref_id, detail, weight, conf))

    for proj in payload.get("projects") or []:
        text = f"{proj.get('title', '')} {proj.get('description', '')} {' '.join(proj.get('tech_stack') or [])}"
        corpus_chunks.append(text)
        for sk in extract_skills_from_text(text):
            add_ev(sk, "project", proj.get("id"), f"Used in project '{proj.get('title')}'", 22.0, 55.0)

    for intern in payload.get("internships") or []:
        text = f"{intern.get('role_title', '')} {intern.get('description', '')} {' '.join(intern.get('technologies_used') or [])}"
        corpus_chunks.append(text)
        for sk in extract_skills_from_text(text):
            add_ev(
                sk,
                "internship",
                intern.get("id"),
                f"Applied during internship at {intern.get('company_name')}",
                28.0,
                65.0,
            )

    for cert in payload.get("certifications") or []:
        text = f"{cert.get('title', '')} {' '.join(cert.get('related_skills') or [])}"
        corpus_chunks.append(text)
        for sk in extract_skills_from_text(text):
            add_ev(
                sk,
                "certification",
                cert.get("id"),
                f"Referenced in certification '{cert.get('title')}'",
                18.0,
                50.0,
            )

    for res in payload.get("resumes") or []:
        raw_text = res.get("raw_text") or ""
        if raw_text:
            corpus_chunks.append(raw_text)
            for sk in extract_skills_from_text(raw_text):
                add_ev(
                    sk,
                    "resume",
                    res.get("id"),
                    f"Extracted from resume '{res.get('file_name')}'",
                    18.0,
                    50.0,
                )

    for repo in payload.get("github_repositories") or []:
        langs = " ".join((repo.get("languages_breakdown") or {}).keys())
        topics = " ".join(repo.get("topics") or [])
        text = f"{repo.get('repo_name', '')} {repo.get('description') or ''} {langs} {topics}"
        corpus_chunks.append(text)
        for sk in extract_skills_from_text(text):
            add_ev(
                sk,
                "github",
                repo.get("id"),
                f"Detected in GitHub repository '{repo.get('repo_name')}'",
                24.0,
                62.0,
            )

    direct_skills: Set[str] = set(evidence_map.keys())
    combined_corpus = " ".join(corpus_chunks).lower()

    for rule in IMPLICATION_RULES:
        triggers_met = rule["triggers"].issubset(direct_skills)
        keyword_met = not rule["keywords"] or any(kw in combined_corpus for kw in rule["keywords"])
        if triggers_met and keyword_met:
            for inferred_skill, reason in rule["inferred"]:
                if inferred_skill not in direct_skills:
                    add_ev(inferred_skill, "project", None, reason, 16.0, 48.0)

    assessed_by_skill = {
        a["skill_name"]: a
        for a in (payload.get("passed_assessments") or [])
        if a.get("skill_name")
    }
    existing_by_skill = {
        s["skill_name"]: s
        for s in (payload.get("existing_skills") or [])
        if s.get("skill_name")
    }

    discovered: List[Dict] = []
    seen_skills: Set[str] = set()

    for skill_name, ev_list in evidence_map.items():
        seen_skills.add(skill_name)
        meta = SKILL_BY_NAME.get(skill_name, {})
        existing = existing_by_skill.get(skill_name)
        assessed = assessed_by_skill.get(skill_name)

        unique_sources = sorted({item[0] for item in ev_list})
        best_conf = max(item[4] for item in ev_list)
        computed_conf = round(min(78.0, best_conf + (len(unique_sources) - 1) * 9.0), 2)
        computed_score = round(
            min(78.0, 32.0 + sum(min(item[3], 22.0) for item in ev_list[:3])), 2
        )

        is_hidden = existing is None or existing.get("self_reported_level") == "none"
        if assessed:
            status_val = "verified"
            computed_score = max(computed_score, float(assessed.get("percentage", computed_score)))
            computed_conf = max(computed_conf, float(assessed.get("confidence", 85.0)))
        elif existing and existing.get("validation_status") == "verified":
            status_val = "verified"
            computed_score = max(computed_score, float(existing.get("genome_score", 0)))
            computed_conf = max(computed_conf, float(existing.get("confidence_score", 0)))
        elif len(unique_sources) >= 2:
            status_val = "partially_verified"
        else:
            status_val = "inferred"

        discovered.append(
            {
                "skill_name": skill_name,
                "slug": meta.get("slug", skill_name.lower().replace(" ", "-")),
                "category": meta.get("category", "Software Development"),
                "industry_relevance": float(meta.get("relevance", 65.0)),
                "is_hidden_skill": is_hidden,
                "validation_status": status_val,
                "confidence_score": computed_conf,
                "genome_score": computed_score,
                "primary_source": unique_sources[0],
                "evidence_items": [
                    {
                        "source_type": src,
                        "source_reference_id": ref_id,
                        "evidence_detail": detail,
                        "weight_contribution": wt,
                        "confidence": conf,
                    }
                    for src, ref_id, detail, wt, conf in ev_list
                ],
            }
        )

    return {
        "discovered_skills": sorted(discovered, key=lambda x: x["genome_score"], reverse=True),
        "methodology_note": (
            "Hidden skills are inferred from project descriptions, GitHub repositories, resumes, "
            "internships, and certifications. Inferred skills remain unverified until validated "
            "through a technical assessment."
        ),
    }
