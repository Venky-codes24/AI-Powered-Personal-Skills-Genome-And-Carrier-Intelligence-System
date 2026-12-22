"""Hidden Skill Discovery Engine (Rule + ML Evidence Aggregation)."""
from decimal import Decimal
import re
from typing import Dict, List, Set, Tuple
from sqlalchemy.orm import Session

from app.ai.skill_taxonomy import SKILL_BY_NAME, SKILL_CATALOG, extract_skills_from_text
from app.models.assessment import AssessmentResult
from app.models.github import GitHubAccount
from app.models.resume import Resume
from app.models.skill import Skill, SkillEvidence, StudentSkill, ValidationStatus
from app.models.student import StudentProfile

# Co-occurrence / implicit skill inference rules:
# If a student demonstrates trigger technologies/phrases, infer latent skills with conservative confidence.
IMPLICATION_RULES: List[Dict] = [
    {
        "triggers": {"Python", "Pandas"},
        "keywords": ["random forest", "scikit-learn", "sklearn", "classification", "regression", "xgboost"],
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


def _get_or_create_skill(db: Session, skill_name: str) -> Skill:
    meta = SKILL_BY_NAME.get(skill_name)
    slug = meta["slug"] if meta else re.sub(r"[^a-z0-9]+", "-", skill_name.lower()).strip("-")
    skill = db.query(Skill).filter((Skill.slug == slug) | (Skill.name == skill_name)).first()
    if skill is None:
        skill = Skill(
            name=skill_name,
            slug=slug,
            category=meta["category"] if meta else "Software Development",
            industry_relevance_score=Decimal(str(meta["relevance"] if meta else 65.0)),
            aliases=meta["aliases"] if meta else [],
        )
        db.add(skill)
        db.flush()
    return skill


def run_hidden_skill_discovery(profile: StudentProfile, db: Session) -> Dict:
    """
    Analyze all student evidence (projects, internships, certifications, resumes, GitHub, assessments)
    to discover hidden/implicit skills without marking inferred skills as verified.
    """
    # Map skill_name -> list of (source_type, ref_id, detail, weight, confidence)
    evidence_map: Dict[str, List[Tuple[str, int | None, str, float, float]]] = {}
    corpus_chunks: List[str] = []

    def add_evidence(skill_name: str, source: str, ref_id: int | None, detail: str, weight: float, conf: float):
        evidence_map.setdefault(skill_name, []).append((source, ref_id, detail, weight, conf))

    # 1. Projects
    for proj in profile.projects:
        text = f"{proj.title} {proj.description} {' '.join(proj.tech_stack or [])}"
        corpus_chunks.append(text)
        for sk in extract_skills_from_text(text):
            add_evidence(sk, "project", proj.id, f"Used in project '{proj.title}'", 22.0, 55.0)

    # 2. Internships
    for intern in profile.internships:
        text = f"{intern.role_title} {intern.description or ''} {' '.join(intern.technologies_used or [])}"
        corpus_chunks.append(text)
        for sk in extract_skills_from_text(text):
            add_evidence(
                sk,
                "internship",
                intern.id,
                f"Applied during internship at {intern.company_name}",
                28.0,
                65.0,
            )

    # 3. Certifications
    for cert in profile.certifications:
        text = f"{cert.title} {' '.join(cert.related_skills or [])}"
        corpus_chunks.append(text)
        for sk in extract_skills_from_text(text):
            add_evidence(
                sk,
                "certification",
                cert.id,
                f"Referenced in certification '{cert.title}'",
                18.0,
                50.0,
            )

    # 4. Resumes
    resumes = db.query(Resume).filter(Resume.student_id == profile.id).all()
    for res in resumes:
        if res.raw_text:
            corpus_chunks.append(res.raw_text)
            for sk in extract_skills_from_text(res.raw_text):
                add_evidence(sk, "resume", res.id, f"Extracted from resume '{res.file_name}'", 18.0, 50.0)

    # 5. GitHub Repositories
    gh_account = db.query(GitHubAccount).filter(GitHubAccount.student_id == profile.id).first()
    if gh_account:
        for repo in gh_account.repositories:
            langs = " ".join((repo.languages_breakdown or {}).keys())
            topics = " ".join(repo.topics or [])
            text = f"{repo.repo_name} {repo.description or ''} {langs} {topics}"
            corpus_chunks.append(text)
            for sk in extract_skills_from_text(text):
                add_evidence(
                    sk,
                    "github",
                    repo.id,
                    f"Detected in GitHub repository '{repo.repo_name}'",
                    24.0,
                    62.0,
                )

    # 6. Implicit / Hidden Skill Inference Rules
    direct_skills: Set[str] = set(evidence_map.keys())
    combined_corpus = " ".join(corpus_chunks).lower()

    for rule in IMPLICATION_RULES:
        triggers_met = rule["triggers"].issubset(direct_skills)
        keyword_met = not rule["keywords"] or any(kw in combined_corpus for kw in rule["keywords"])
        if triggers_met and keyword_met:
            for inferred_skill, reason in rule["inferred"]:
                if inferred_skill not in direct_skills:
                    add_evidence(inferred_skill, "project", None, reason, 16.0, 48.0)

    # 7. Check validated assessments
    results = db.query(AssessmentResult).filter(AssessmentResult.student_id == profile.id).all()
    assessed_skill_scores: Dict[int, AssessmentResult] = {}
    for res in results:
        if res.assessment and res.assessment.skill_id:
            prev = assessed_skill_scores.get(res.assessment.skill_id)
            if prev is None or float(res.percentage) > float(prev.percentage):
                assessed_skill_scores[res.assessment.skill_id] = res

    # Persist discoveries into student_skills and skill_evidence
    for skill_name, ev_list in evidence_map.items():
        skill = _get_or_create_skill(db, skill_name)
        student_skill = (
            db.query(StudentSkill)
            .filter(StudentSkill.student_id == profile.id, StudentSkill.skill_id == skill.id)
            .first()
        )

        unique_sources = {item[0] for item in ev_list}
        best_conf = max(item[4] for item in ev_list)
        # Multi-source corroboration boosts confidence conservatively (still < 80 without assessment)
        computed_conf = min(78.0, best_conf + (len(unique_sources) - 1) * 9.0)
        computed_score = min(78.0, 32.0 + sum(min(item[3], 22.0) for item in ev_list[:3]))

        assessed = assessed_skill_scores.get(skill.id)

        if student_skill is None:
            status = (
                ValidationStatus.partially_verified
                if len(unique_sources) >= 2
                else ValidationStatus.inferred
            )
            student_skill = StudentSkill(
                student_id=profile.id,
                skill_id=skill.id,
                self_reported_level="none",
                validated_level="unverified",
                genome_score=Decimal(f"{computed_score:.2f}"),
                confidence_score=Decimal(f"{computed_conf:.2f}"),
                validation_status=status,
                is_hidden_skill=True,
                primary_source=sorted(unique_sources)[0],
            )
            db.add(student_skill)
            db.flush()
        else:
            # Never downgrade an assessment-verified skill; upgrade inferred status conservatively
            if student_skill.validation_status != ValidationStatus.verified:
                if student_skill.self_reported_level == "none":
                    student_skill.is_hidden_skill = True
                if len(unique_sources) >= 2:
                    student_skill.validation_status = ValidationStatus.partially_verified
                elif student_skill.self_reported_level == "none":
                    student_skill.validation_status = ValidationStatus.inferred
                student_skill.confidence_score = Decimal(
                    f"{max(float(student_skill.confidence_score), computed_conf):.2f}"
                )
                student_skill.genome_score = Decimal(
                    f"{max(float(student_skill.genome_score), computed_score):.2f}"
                )
                if not student_skill.primary_source:
                    student_skill.primary_source = sorted(unique_sources)[0]

        if assessed and float(assessed.percentage) >= float(assessed.assessment.passing_score):
            student_skill.validation_status = ValidationStatus.verified

        # Replace non-self-declared, non-assessment evidence cleanly to remain idempotent
        db.query(SkillEvidence).filter(
            SkillEvidence.student_skill_id == student_skill.id,
            SkillEvidence.source_type.notin_(["self_declared", "assessment"]),
        ).delete(synchronize_session=False)

        for src, ref_id, detail, wt, conf in ev_list:
            db.add(
                SkillEvidence(
                    student_skill_id=student_skill.id,
                    source_type=src,
                    source_reference_id=ref_id,
                    evidence_detail=detail,
                    weight_contribution=Decimal(f"{wt:.2f}"),
                    confidence=Decimal(f"{conf:.2f}"),
                )
            )

    db.flush()
    db.refresh(profile)

    # Recalculate overall profile scores
    all_skills = profile.student_skills
    avg_skill = sum(float(s.genome_score) for s in all_skills) / len(all_skills) if all_skills else 0.0
    verified_bonus = sum(1 for s in all_skills if s.validation_status == ValidationStatus.verified) * 3.0
    profile.overall_genome_score = Decimal(f"{min(100.0, round(avg_skill + verified_bonus, 2)):.2f}")

    # Build response payload
    items = []
    hidden_count = 0
    verified_count = 0
    inferred_count = 0

    for ss in sorted(all_skills, key=lambda x: float(x.genome_score), reverse=True):
        status_val = ss.validation_status.value if hasattr(ss.validation_status, "value") else str(ss.validation_status)
        if ss.is_hidden_skill:
            hidden_count += 1
        if status_val == "verified":
            verified_count += 1
        elif status_val in {"inferred", "partially_verified"}:
            inferred_count += 1

        ev_sources = sorted({e.source_type for e in ss.evidence_items})
        ev_details = [e.evidence_detail for e in ss.evidence_items[:5]]
        items.append(
            {
                "student_skill_id": ss.id,
                "skill_name": ss.skill.name,
                "category": ss.skill.category,
                "is_hidden_skill": ss.is_hidden_skill,
                "validation_status": status_val,
                "confidence_score": float(ss.confidence_score),
                "genome_score": float(ss.genome_score),
                "evidence_sources": ev_sources,
                "evidence_details": ev_details,
            }
        )

    db.commit()

    return {
        "total_skills": len(items),
        "hidden_skills_count": hidden_count,
        "verified_count": verified_count,
        "inferred_count": inferred_count,
        "skills": items,
        "methodology_note": (
            "Hidden skills are inferred from project descriptions, GitHub repositories, resumes, "
            "internships, and certifications. Inferred skills remain unverified until validated "
            "through a technical assessment."
        ),
    }
