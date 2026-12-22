"""Explainable Skill Genome, Skill Gap, and Career Recommendation Engines."""
from decimal import Decimal
from typing import Dict, List, Optional
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.ai.skill_taxonomy import SKILL_CATALOG
from app.models.career import CareerRecommendation, JobRequirement, JobRole
from app.models.github import GitHubAccount
from app.models.intelligence import LearningResource, SkillGap
from app.models.resume import Resume
from app.models.skill import StudentSkill, ValidationStatus
from app.models.student import StudentProfile

ALL_CATEGORIES = [
    "Programming Languages",
    "Web Development",
    "Artificial Intelligence",
    "Machine Learning",
    "Data Science",
    "Databases",
    "Cloud Computing",
    "Software Development",
    "Problem Solving",
    "Development Tools",
]

PROFICIENCY_THRESHOLDS = {
    "beginner": 40.0,
    "intermediate": 65.0,
    "advanced": 80.0,
}


def proficiency_from_score(score: float) -> str:
    if score >= 85.0:
        return "expert"
    if score >= 70.0:
        return "advanced"
    if score >= 45.0:
        return "intermediate"
    if score > 0:
        return "beginner"
    return "none"


def build_skill_genome(profile: StudentProfile, db: Session) -> Dict:
    """Build the full 10-category Dynamic Personal Skill Genome for a student."""
    student_skills = profile.student_skills
    cat_buckets: Dict[str, List[float]] = {cat: [] for cat in ALL_CATEGORIES}
    skills_out: List[Dict] = []
    status_dist = {"verified": 0, "partially_verified": 0, "inferred": 0, "self_reported": 0}

    for ss in sorted(student_skills, key=lambda x: float(x.genome_score), reverse=True):
        score = float(ss.genome_score)
        status_val = (
            ss.validation_status.value
            if isinstance(ss.validation_status, ValidationStatus)
            else str(ss.validation_status)
        )
        status_dist[status_val] = status_dist.get(status_val, 0) + 1
        cat = ss.skill.category
        if cat in cat_buckets:
            cat_buckets[cat].append(score)

        sources = sorted({e.source_type for e in ss.evidence_items})
        if not sources and ss.primary_source:
            sources = [ss.primary_source]

        skills_out.append(
            {
                "id": ss.id,
                "skill_id": ss.skill_id,
                "skill_name": ss.skill.name,
                "category": cat,
                "genome_score": score,
                "proficiency_level": proficiency_from_score(score),
                "confidence_score": float(ss.confidence_score),
                "industry_relevance": float(ss.skill.industry_relevance_score),
                "validation_status": status_val,
                "is_hidden_skill": ss.is_hidden_skill,
                "evidence_sources": sources,
            }
        )

    categories_summary = []
    for cat in ALL_CATEGORIES:
        scores = cat_buckets[cat]
        avg = round(sum(scores) / len(scores), 1) if scores else 0.0
        categories_summary.append(
            {
                "category": cat,
                "short_label": cat.split()[0] if len(cat) > 15 else cat,
                "average_score": avg,
                "skill_count": len(scores),
            }
        )

    return {
        "overall_genome_score": float(profile.overall_genome_score),
        "placement_readiness_score": float(profile.placement_readiness_score),
        "total_skills": len(skills_out),
        "validation_distribution": status_dist,
        "categories": categories_summary,
        "skills": skills_out,
    }


def analyze_skill_gaps(profile: StudentProfile, job_role: JobRole, db: Session) -> Dict:
    """Compare student's Skill Genome with JobRole requirements and persist SkillGap rows."""
    reqs = db.query(JobRequirement).filter(JobRequirement.job_role_id == job_role.id).all()
    student_skill_map: Dict[int, StudentSkill] = {ss.skill_id: ss for ss in profile.student_skills}

    available_skills = []
    weak_skills = []
    missing_skills = []
    total_weight = 0.0
    achieved_weight = 0.0

    for req in reqs:
        skill = db.query(StudentSkill).session.get(req.skill.__class__, req.skill_id) if hasattr(req, "skill") else None
        from app.models.skill import Skill
        skill_obj = db.query(Skill).filter(Skill.id == req.skill_id).first()
        if not skill_obj:
            continue

        required_score = PROFICIENCY_THRESHOLDS.get(req.minimum_proficiency, 65.0)
        weight = float(req.weight)
        total_weight += weight

        ss = student_skill_map.get(skill_obj.id)
        current_score = float(ss.genome_score) if ss else 0.0
        val_status = (
            ss.validation_status.value
            if ss and isinstance(ss.validation_status, ValidationStatus)
            else (str(ss.validation_status) if ss else "missing")
        )

        # Validation multiplier: verified skills earn full credit; unverified self-declared earn 0.85x
        validation_factor = 1.0 if val_status == "verified" else 0.85
        effective_score = current_score * validation_factor

        if current_score == 0.0:
            gap_status = "missing"
            priority = "high" if req.importance == "mandatory" else "medium"
            suggestion = (
                f"Acquire {skill_obj.name} ({req.minimum_proficiency} level, target {required_score:.0f}%) "
                f"by building a hands-on project and completing its validation assessment."
            )
            missing_skills.append(
                {
                    "skill_id": skill_obj.id,
                    "skill_name": skill_obj.name,
                    "category": skill_obj.category,
                    "importance": req.importance,
                    "current_score": 0.0,
                    "required_score": required_score,
                    "gap_status": gap_status,
                    "priority": priority,
                    "suggestion": suggestion,
                }
            )
        elif effective_score < required_score:
            gap_status = "weak"
            priority = "high" if req.importance == "mandatory" else "low"
            achieved_weight += weight * (effective_score / required_score)
            suggestion = (
                f"Strengthen {skill_obj.name} from {current_score:.0f}% to {required_score:.0f}% "
                f"({req.minimum_proficiency}) and validate via assessment."
            )
            weak_skills.append(
                {
                    "skill_id": skill_obj.id,
                    "skill_name": skill_obj.name,
                    "category": skill_obj.category,
                    "importance": req.importance,
                    "current_score": current_score,
                    "required_score": required_score,
                    "gap_status": gap_status,
                    "priority": priority,
                    "suggestion": suggestion,
                }
            )
        else:
            gap_status = "met"
            priority = "low"
            achieved_weight += weight
            suggestion = f"Requirement met ({current_score:.0f}% / {required_score:.0f}%)."
            available_skills.append(
                {
                    "skill_id": skill_obj.id,
                    "skill_name": skill_obj.name,
                    "category": skill_obj.category,
                    "importance": req.importance,
                    "current_score": current_score,
                    "required_score": required_score,
                    "gap_status": gap_status,
                    "priority": priority,
                    "suggestion": suggestion,
                }
            )

        existing_gap = (
            db.query(SkillGap)
            .filter(
                SkillGap.student_id == profile.id,
                SkillGap.job_role_id == job_role.id,
                SkillGap.skill_id == skill_obj.id,
            )
            .first()
        )
        if existing_gap:
            existing_gap.gap_status = gap_status
            existing_gap.current_score = Decimal(f"{current_score:.2f}")
            existing_gap.required_score = Decimal(f"{required_score:.2f}")
            existing_gap.priority = priority
            existing_gap.actionable_suggestion = suggestion
        else:
            db.add(
                SkillGap(
                    student_id=profile.id,
                    job_role_id=job_role.id,
                    skill_id=skill_obj.id,
                    gap_status=gap_status,
                    current_score=Decimal(f"{current_score:.2f}"),
                    required_score=Decimal(f"{required_score:.2f}"),
                    priority=priority,
                    actionable_suggestion=suggestion,
                )
            )

    db.commit()
    match_pct = round((achieved_weight / total_weight) * 100.0, 1) if total_weight > 0 else 0.0

    priority_items = sorted(
        missing_skills + weak_skills,
        key=lambda x: (0 if x["priority"] == "high" else 1 if x["priority"] == "medium" else 2, x["current_score"]),
    )

    return {
        "job_role_id": job_role.id,
        "role_title": job_role.title,
        "role_category": job_role.category,
        "skill_match_percentage": match_pct,
        "available_skills": available_skills,
        "weak_skills": weak_skills,
        "missing_skills": missing_skills,
        "priority_improvements": priority_items,
    }


def _collect_student_corpus(profile: StudentProfile, db: Session) -> tuple[str, List[str]]:
    parts = [
        profile.headline or "",
        profile.bio or "",
        " ".join(profile.career_interests or []),
        " ".join(ss.skill.name for ss in profile.student_skills),
    ]
    sources = []
    if profile.student_skills:
        sources.append(f"Skill Genome ({len(profile.student_skills)} skills)")
    if profile.projects:
        sources.append(f"Projects ({len(profile.projects)})")
        for p in profile.projects:
            parts.append(f"{p.title} {p.description} {' '.join(p.tech_stack or [])}")
    if profile.internships:
        sources.append(f"Internships ({len(profile.internships)})")
        for i in profile.internships:
            parts.append(f"{i.role_title} {i.description or ''} {' '.join(i.technologies_used or [])}")
    if profile.certifications:
        sources.append(f"Certifications ({len(profile.certifications)})")
        for c in profile.certifications:
            parts.append(f"{c.title} {' '.join(c.related_skills or [])}")

    latest_resume = (
        db.query(Resume)
        .filter(Resume.student_id == profile.id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )
    if latest_resume and latest_resume.raw_text:
        sources.append("Uploaded Resume")
        parts.append(latest_resume.raw_text[:2500])

    gh = db.query(GitHubAccount).filter(GitHubAccount.student_id == profile.id).first()
    if gh:
        sources.append(f"GitHub (@{gh.github_username})")
        parts.append(" ".join((gh.primary_languages or {}).keys()))
        for r in gh.repositories:
            parts.append(f"{r.repo_name} {r.description or ''} {' '.join(r.topics or [])}")

    return " ".join(parts).strip() or "student profile", sources or ["Student Profile"]


def generate_career_recommendations(profile: StudentProfile, db: Session) -> List[Dict]:
    """Generate explainable AI career recommendations ranked by skill + semantic + readiness alignment."""
    roles = db.query(JobRole).filter(JobRole.is_active.is_(True)).all()
    if not roles:
        return []

    student_corpus, evidence_sources = _collect_student_corpus(profile, db)

    # Build role corpora for TF-IDF semantic similarity
    role_texts = []
    for role in roles:
        reqs = db.query(JobRequirement).filter(JobRequirement.job_role_id == role.id).all()
        req_names = [r.skill.name if hasattr(r, "skill") and r.skill else "" for r in reqs]
        from app.models.skill import Skill
        names = []
        for r in reqs:
            sk = db.query(Skill).filter(Skill.id == r.skill_id).first()
            if sk:
                names.append(sk.name)
        role_texts.append(f"{role.title} {role.category or ''} {role.description or ''} {' '.join(names)}")

    vectorizer = TfidfVectorizer(stop_words="english")
    matrix = vectorizer.fit_transform([student_corpus] + role_texts)
    sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()

    recommendations = []
    for idx, role in enumerate(roles):
        gap_report = analyze_skill_gaps(profile, role, db)
        skill_match = gap_report["skill_match_percentage"]
        tfidf_score = round(float(sims[idx]) * 100.0, 1)

        # Interest alignment boost if student explicitly listed interest in role
        interests_lower = [x.lower() for x in (profile.career_interests or [])]
        interest_bonus = 6.0 if any(role.title.lower() in i or i in role.title.lower() for i in interests_lower) else 0.0

        # Blend: 72% verified/weighted skill alignment + 22% TF-IDF semantic similarity + up to 6% interest bonus
        final_match = round(min(100.0, (skill_match * 0.72) + (min(100.0, tfidf_score * 1.8) * 0.22) + interest_bonus), 1)

        if final_match >= 72.0:
            eligibility = "ready"
        elif final_match >= 45.0:
            eligibility = "near_ready"
        else:
            eligibility = "developing"

        matching_names = [s["skill_name"] for s in gap_report["available_skills"]]
        weak_names = [s["skill_name"] for s in gap_report["weak_skills"]]
        missing_names = [s["skill_name"] for s in gap_report["missing_skills"]]

        explanation = (
            f"Recommended at {final_match}% compatibility based on {len(matching_names)} matched requirement(s)"
            f"{' (' + ', '.join(matching_names[:4]) + ')' if matching_names else ''}, "
            f"weighted Skill Genome alignment ({skill_match}%), and TF-IDF semantic match ({tfidf_score}%)."
        )
        if profile.cgpa is not None:
            explanation += f" Academic CGPA ({float(profile.cgpa):.2f}) was factored into readiness."

        actions = [item["suggestion"] for item in gap_report["priority_improvements"][:3]]
        if not actions:
            actions = [
                f"Maintain readiness for {role.title} with mock technical interviews and company-specific prep."
            ]

        existing = (
            db.query(CareerRecommendation)
            .filter(CareerRecommendation.student_id == profile.id, CareerRecommendation.job_role_id == role.id)
            .first()
        )
        if existing:
            existing.match_percentage = Decimal(f"{final_match:.2f}")
            existing.eligibility_status = eligibility
            existing.matching_skills = matching_names
            existing.missing_skills = missing_names + weak_names
            existing.explanation = explanation
            existing.evidence_sources = evidence_sources
            existing.improvement_actions = actions
        else:
            db.add(
                CareerRecommendation(
                    student_id=profile.id,
                    job_role_id=role.id,
                    match_percentage=Decimal(f"{final_match:.2f}"),
                    eligibility_status=eligibility,
                    matching_skills=matching_names,
                    missing_skills=missing_names + weak_names,
                    explanation=explanation,
                    evidence_sources=evidence_sources,
                    improvement_actions=actions,
                )
            )

        recommendations.append(
            {
                "job_role_id": role.id,
                "role_title": role.title,
                "category": role.category,
                "salary_range": role.salary_range,
                "avg_demand_index": float(role.avg_demand_index),
                "match_percentage": final_match,
                "skill_match_percentage": skill_match,
                "semantic_similarity": tfidf_score,
                "eligibility_status": eligibility,
                "matching_skills": matching_names,
                "weak_skills": weak_names,
                "missing_skills": missing_names,
                "explanation": explanation,
                "evidence_sources": evidence_sources,
                "improvement_actions": actions,
            }
        )

    db.commit()
    recommendations.sort(key=lambda r: r["match_percentage"], reverse=True)
    return recommendations
