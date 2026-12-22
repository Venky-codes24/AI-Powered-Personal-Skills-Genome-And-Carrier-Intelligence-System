"""Skill Gap Analyzer, Industry Demand Intelligence, and Explainable Career Recommendation Engines."""
from decimal import Decimal
from typing import Dict, List, Optional, Tuple
from fastapi import HTTPException, status
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.ai.career_engine import ALL_CATEGORIES, PROFICIENCY_THRESHOLDS, _collect_student_corpus
from app.ai.genome_engine import SHORT_CATEGORY_LABELS
from app.models.career import CareerRecommendation, JobRequirement, JobRole
from app.models.intelligence import LearningResource, SkillGap
from app.models.skill import Skill, StudentSkill, ValidationStatus
from app.models.student import StudentProfile


def resolve_target_role(
    profile: StudentProfile,
    db: Session,
    role_id: Optional[int] = None,
) -> JobRole:
    """Resolve an explicit job_role_id or pick the student's best matching preferred/high-demand role."""
    if role_id is not None:
        role = (
            db.query(JobRole)
            .filter(JobRole.id == role_id, JobRole.is_active.is_(True))
            .first()
        )
        if role is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Job role not found.",
            )
        return role

    active_roles = (
        db.query(JobRole)
        .filter(JobRole.is_active.is_(True))
        .order_by(JobRole.avg_demand_index.desc())
        .all()
    )
    if not active_roles:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active job roles available in catalog.",
        )

    preferred = [r.lower() for r in (profile.preferred_roles or []) + (profile.career_interests or [])]
    for pref in preferred:
        for role in active_roles:
            if pref in role.title.lower() or role.title.lower() in pref:
                return role

    return active_roles[0]


def _serialize_role(role: JobRole) -> Dict:
    return {
        "id": role.id,
        "title": role.title,
        "slug": role.slug,
        "category": role.category,
        "description": role.description,
        "experience_level": role.experience_level,
        "avg_demand_index": float(role.avg_demand_index),
        "salary_range": role.salary_range,
    }


def _evaluate_role_requirements(
    profile: StudentProfile,
    job_role: JobRole,
    db: Session,
    persist_gaps: bool = True,
) -> Tuple[List[Dict], float, int, int, int, int, int]:
    """Evaluate all requirements of a role against the student's Skill Genome."""
    reqs = db.query(JobRequirement).filter(JobRequirement.job_role_id == job_role.id).all()
    student_skill_map: Dict[int, StudentSkill] = {ss.skill_id: ss for ss in profile.student_skills}

    gaps_out: List[Dict] = []
    total_weight = 0.0
    achieved_weight = 0.0
    met_count = 0
    weak_count = 0
    missing_count = 0
    mandatory_total_count = 0
    mandatory_met_count = 0

    for req in reqs:
        skill_obj = db.query(Skill).filter(Skill.id == req.skill_id).first()
        if skill_obj is None:
            continue

        required_score = PROFICIENCY_THRESHOLDS.get(req.minimum_proficiency, 65.0)
        weight = float(req.weight)
        total_weight += weight

        if req.importance == "mandatory":
            mandatory_total_count += 1

        ss = student_skill_map.get(skill_obj.id)
        current_score = float(ss.genome_score) if ss else 0.0
        val_status = (
            ss.validation_status.value
            if ss and isinstance(ss.validation_status, ValidationStatus)
            else (str(ss.validation_status) if ss else "missing")
        )

        if val_status == "verified":
            validation_factor = 1.0
        elif val_status == "partially_verified":
            validation_factor = 0.9
        else:
            validation_factor = 0.85

        effective_score = current_score * validation_factor
        deficit = max(0.0, round(required_score - current_score, 1))

        if current_score == 0.0:
            gap_status = "missing"
            missing_count += 1
            priority = "high" if req.importance == "mandatory" else "medium"
            suggestion = (
                f"Acquire {skill_obj.name} ({req.minimum_proficiency} level, target {required_score:.0f}%) "
                f"by completing a hands-on project and passing its skill assessment."
            )
        elif effective_score < required_score:
            gap_status = "weak"
            weak_count += 1
            priority = "high" if req.importance == "mandatory" else "medium"
            achieved_weight += weight * min(1.0, effective_score / required_score)
            suggestion = (
                f"Strengthen {skill_obj.name} from {current_score:.0f}% toward {required_score:.0f}% "
                f"({req.minimum_proficiency}) and verify it through assessment."
            )
        else:
            gap_status = "met"
            met_count += 1
            if req.importance == "mandatory":
                mandatory_met_count += 1
            priority = "low"
            achieved_weight += weight
            suggestion = (
                f"Target proficiency met for {skill_obj.name} ({current_score:.0f}% vs "
                f"{required_score:.0f}% threshold)."
            )

        resources = (
            db.query(LearningResource)
            .filter(LearningResource.skill_id == skill_obj.id)
            .limit(3)
            .all()
        )
        resources_out = [
            {
                "id": res.id,
                "title": res.title,
                "resource_type": res.resource_type,
                "provider": res.provider,
                "url": res.url,
                "difficulty": res.difficulty,
                "estimated_hours": res.estimated_hours,
                "is_free": res.is_free,
            }
            for res in resources
        ]

        if persist_gaps:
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

        gaps_out.append(
            {
                "skill_id": skill_obj.id,
                "skill_name": skill_obj.name,
                "category": skill_obj.category,
                "importance": req.importance,
                "minimum_proficiency": req.minimum_proficiency,
                "current_score": round(current_score, 1),
                "required_score": round(required_score, 1),
                "deficit": deficit,
                "gap_status": gap_status,
                "priority": priority,
                "actionable_suggestion": suggestion,
                "recommended_resources": resources_out,
                "_validation_status": val_status,
            }
        )

    if persist_gaps:
        db.commit()

    readiness_pct = round((achieved_weight / total_weight) * 100.0, 1) if total_weight > 0 else 0.0
    status_order = {"missing": 0, "weak": 1, "met": 2}
    priority_order = {"high": 0, "medium": 1, "low": 2}
    gaps_out.sort(
        key=lambda g: (status_order[g["gap_status"]], priority_order[g["priority"]], -g["deficit"])
    )

    return (
        gaps_out,
        readiness_pct,
        met_count,
        weak_count,
        missing_count,
        mandatory_total_count,
        mandatory_met_count,
    )


def run_skill_gap_analysis(
    profile: StudentProfile,
    job_role: JobRole,
    db: Session,
) -> Dict:
    """Analyze skill gaps for a target role, persist SkillGap rows, and return chart + resource data."""
    (
        gaps_out,
        readiness_pct,
        met_count,
        weak_count,
        missing_count,
        mandatory_total_count,
        mandatory_met_count,
    ) = _evaluate_role_requirements(profile, job_role, db, persist_gaps=True)

    comparison_chart = [
        {
            "skill": g["skill_name"],
            "yours": g["current_score"],
            "required": g["required_score"],
        }
        for g in gaps_out
    ]

    clean_gaps = [
        {k: v for k, v in g.items() if k != "_validation_status"}
        for g in gaps_out
    ]

    return {
        "role": _serialize_role(job_role),
        "overall_readiness_pct": readiness_pct,
        "total_required_skills": len(clean_gaps),
        "met_count": met_count,
        "weak_count": weak_count,
        "missing_count": missing_count,
        "mandatory_total_count": mandatory_total_count,
        "mandatory_met_count": mandatory_met_count,
        "comparison_chart": comparison_chart,
        "gaps": clean_gaps,
    }


def compute_industry_demand_intelligence(profile: StudentProfile, db: Session) -> Dict:
    """Compare industry role/skill demand against the student's Skill Genome."""
    student_skill_map: Dict[int, StudentSkill] = {ss.skill_id: ss for ss in profile.student_skills}

    # 1. Category-level market demand vs student average score across all 10 domains
    all_catalog_skills = db.query(Skill).all()
    market_cat_buckets: Dict[str, List[float]] = {cat: [] for cat in ALL_CATEGORIES}
    for sk in all_catalog_skills:
        if sk.category in market_cat_buckets:
            market_cat_buckets[sk.category].append(float(sk.industry_relevance_score))

    student_cat_buckets: Dict[str, List[float]] = {cat: [] for cat in ALL_CATEGORIES}
    for ss in profile.student_skills:
        if ss.skill and ss.skill.category in student_cat_buckets:
            student_cat_buckets[ss.skill.category].append(float(ss.genome_score))

    category_comparison = []
    for cat in ALL_CATEGORIES:
        mkt_scores = market_cat_buckets[cat]
        stu_scores = student_cat_buckets[cat]
        category_comparison.append(
            {
                "category": cat,
                "short_label": SHORT_CATEGORY_LABELS.get(cat, cat.split()[0]),
                "market_demand_score": round(sum(mkt_scores) / len(mkt_scores), 1)
                if mkt_scores
                else 65.0,
                "student_score": round(sum(stu_scores) / len(stu_scores), 1)
                if stu_scores
                else 0.0,
            }
        )

    # 2. Top demanded roles with student match percentage
    roles = (
        db.query(JobRole)
        .filter(JobRole.is_active.is_(True))
        .order_by(JobRole.avg_demand_index.desc())
        .all()
    )
    top_roles = []
    for role in roles:
        _, match_pct, *_ = _evaluate_role_requirements(profile, role, db, persist_gaps=False)
        top_roles.append(
            {
                "role_id": role.id,
                "title": role.title,
                "slug": role.slug,
                "avg_demand_index": float(role.avg_demand_index),
                "salary_range": role.salary_range,
                "student_match_pct": match_pct,
            }
        )

    # 3. Most requested skills across active job requirements
    reqs = db.query(JobRequirement).all()
    freq_map: Dict[int, int] = {}
    for req in reqs:
        freq_map[req.skill_id] = freq_map.get(req.skill_id, 0) + 1

    top_skills = []
    for sk in all_catalog_skills:
        freq = freq_map.get(sk.id, 0)
        if freq == 0 and float(sk.industry_relevance_score) < 75.0:
            continue
        ss = student_skill_map.get(sk.id)
        stu_score = round(float(ss.genome_score), 1) if ss else 0.0
        if stu_score >= 65.0:
            status_label = "strong"
        elif stu_score > 0.0:
            status_label = "developing"
        else:
            status_label = "missing"

        top_skills.append(
            {
                "skill_id": sk.id,
                "skill_name": sk.name,
                "category": sk.category,
                "role_frequency": freq,
                "industry_relevance_score": float(sk.industry_relevance_score),
                "student_score": stu_score,
                "status_label": status_label,
            }
        )

    top_skills.sort(
        key=lambda item: (item["role_frequency"], item["industry_relevance_score"]),
        reverse=True,
    )
    top_skills = top_skills[:12]

    covered_count = sum(1 for sk in top_skills if sk["student_score"] >= 45.0)
    market_coverage_pct = (
        round((covered_count / len(top_skills)) * 100.0, 1) if top_skills else 0.0
    )

    return {
        "market_coverage_pct": market_coverage_pct,
        "dataset_note": (
            "Computed from the active SkillGenome role catalog and configurable industry demand "
            "benchmarks (demonstration dataset)."
        ),
        "category_comparison": category_comparison,
        "top_roles": top_roles,
        "top_skills": top_skills,
    }


def generate_explainable_recommendations(
    profile: StudentProfile,
    db: Session,
) -> Dict:
    """Generate and persist explainable AI career recommendations for all active job roles."""
    roles = db.query(JobRole).filter(JobRole.is_active.is_(True)).all()
    if not roles:
        return {
            "explainability_note": (
                "Career matches combine weighted Job Requirement coverage with TF-IDF portfolio "
                "similarity and explain exact supporting evidence."
            ),
            "total_roles_evaluated": 0,
            "overall_genome_score": float(profile.overall_genome_score),
            "ready_count": 0,
            "near_ready_count": 0,
            "developing_count": 0,
            "recommendations": [],
        }

    student_corpus, evidence_sources = _collect_student_corpus(profile, db)

    role_texts = []
    for role in roles:
        reqs = db.query(JobRequirement).filter(JobRequirement.job_role_id == role.id).all()
        skill_names = []
        for req in reqs:
            sk = db.query(Skill).filter(Skill.id == req.skill_id).first()
            if sk:
                skill_names.append(sk.name)
        role_texts.append(
            f"{role.title} {role.category or ''} {role.description or ''} {' '.join(skill_names)}"
        )

    vectorizer = TfidfVectorizer(stop_words="english")
    matrix = vectorizer.fit_transform([student_corpus] + role_texts)
    sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()

    interests_lower = [
        item.lower()
        for item in (profile.career_interests or []) + (profile.preferred_roles or [])
    ]

    recommendations_out: List[Dict] = []
    ready_count = 0
    near_ready_count = 0
    developing_count = 0

    for idx, role in enumerate(roles):
        gaps_out, req_fit_score, *_ = _evaluate_role_requirements(
            profile, role, db, persist_gaps=True
        )
        semantic_score = round(min(100.0, float(sims[idx]) * 180.0), 1)
        interest_bonus = (
            6.0
            if any(role.title.lower() in i or i in role.title.lower() for i in interests_lower)
            else 0.0
        )

        final_match = round(
            min(100.0, (req_fit_score * 0.72) + (semantic_score * 0.22) + interest_bonus),
            1,
        )

        if final_match >= 72.0:
            eligibility = "ready"
            ready_count += 1
        elif final_match >= 45.0:
            eligibility = "near_ready"
            near_ready_count += 1
        else:
            eligibility = "developing"
            developing_count += 1

        matching_items = [
            {
                "skill_name": g["skill_name"],
                "current_score": g["current_score"],
                "validation_status": g["_validation_status"],
            }
            for g in gaps_out
            if g["gap_status"] == "met"
        ]
        gap_items = [
            {
                "skill_name": g["skill_name"],
                "current_score": g["current_score"],
                "required_score": g["required_score"],
                "gap_status": g["gap_status"],
            }
            for g in gaps_out
            if g["gap_status"] in {"weak", "missing"}
        ]

        matched_names = [m["skill_name"] for m in matching_items]
        explanation = (
            f"Recommended at {final_match}% compatibility based on {len(matched_names)} met "
            f"requirement(s){' (' + ', '.join(matched_names[:4]) + ')' if matched_names else ''}, "
            f"weighted requirement fit ({req_fit_score}%), and TF-IDF portfolio alignment ({semantic_score}%)."
        )
        if profile.cgpa is not None:
            explanation += f" Academic CGPA ({float(profile.cgpa):.2f}) is included in readiness context."

        actions = [
            g["actionable_suggestion"]
            for g in gaps_out
            if g["gap_status"] in {"missing", "weak"}
        ][:3]
        if not actions:
            actions = [
                f"Maintain readiness for {role.title} through mock interviews and advanced project work."
            ]

        existing = (
            db.query(CareerRecommendation)
            .filter(
                CareerRecommendation.student_id == profile.id,
                CareerRecommendation.job_role_id == role.id,
            )
            .first()
        )
        if existing:
            existing.match_percentage = Decimal(f"{final_match:.2f}")
            existing.eligibility_status = eligibility
            existing.matching_skills = matched_names
            existing.missing_skills = [g["skill_name"] for g in gap_items]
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
                    matching_skills=matched_names,
                    missing_skills=[g["skill_name"] for g in gap_items],
                    explanation=explanation,
                    evidence_sources=evidence_sources,
                    improvement_actions=actions,
                )
            )

        recommendations_out.append(
            {
                "job_role_id": role.id,
                "role_title": role.title,
                "category": role.category,
                "salary_range": role.salary_range,
                "avg_demand_index": float(role.avg_demand_index),
                "match_percentage": final_match,
                "requirement_fit_score": req_fit_score,
                "semantic_alignment_score": semantic_score,
                "eligibility_status": eligibility,
                "explanation": explanation,
                "evidence_sources": evidence_sources,
                "matching_skills": matching_items,
                "missing_skills": gap_items,
                "improvement_actions": actions,
            }
        )

    db.commit()
    recommendations_out.sort(key=lambda r: r["match_percentage"], reverse=True)

    return {
        "explainability_note": (
            "Career matches combine weighted Job Requirement coverage (72%), TF-IDF portfolio "
            "semantic similarity (22%), and career interest alignment (up to 6%) with exact evidence provenance."
        ),
        "total_roles_evaluated": len(recommendations_out),
        "overall_genome_score": float(profile.overall_genome_score),
        "ready_count": ready_count,
        "near_ready_count": near_ready_count,
        "developing_count": developing_count,
        "recommendations": recommendations_out,
    }

