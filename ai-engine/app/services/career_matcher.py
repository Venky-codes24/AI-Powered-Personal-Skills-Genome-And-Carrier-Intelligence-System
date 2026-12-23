"""Skill Gap Analyzer, Industry Demand Benchmarking, and Explainable Career Matcher."""
from typing import Dict, List

import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity

from app.preprocessing.skill_taxonomy import ALL_CATEGORIES, SHORT_CATEGORY_LABELS
from app.training.train_role_matcher import load_role_matcher_bundle

PROFICIENCY_THRESHOLDS = {
    "beginner": 40.0,
    "intermediate": 65.0,
    "advanced": 80.0,
}


def evaluate_role_skill_gaps(
    student_skills: List[Dict],
    role: Dict,
    requirements: List[Dict],
) -> Dict:
    """Compare student's Skill Genome entries against a target job role's requirements."""
    skill_map = {s["skill_name"].lower(): s for s in student_skills}
    gaps_out: List[Dict] = []

    total_weight = 0.0
    achieved_weight = 0.0
    met_count = 0
    weak_count = 0
    missing_count = 0
    mandatory_total_count = 0
    mandatory_met_count = 0

    for req in requirements:
        skill_name = req["skill_name"]
        min_prof = req.get("minimum_proficiency", "intermediate")
        required_score = PROFICIENCY_THRESHOLDS.get(min_prof, 65.0)
        importance = req.get("importance", "mandatory")
        weight = float(req.get("weight", 1.0))
        total_weight += weight
        if importance == "mandatory":
            mandatory_total_count += 1

        ss = skill_map.get(skill_name.lower())
        current_score = float(ss.get("genome_score", 0.0)) if ss else 0.0
        val_status = ss.get("validation_status", "missing") if ss else "missing"

        if val_status == "verified":
            val_factor = 1.0
        elif val_status == "partially_verified":
            val_factor = 0.9
        else:
            val_factor = 0.85

        effective_score = current_score * val_factor
        deficit = max(0.0, round(required_score - current_score, 1))

        if current_score == 0.0:
            gap_status = "missing"
            missing_count += 1
            priority = "high" if importance == "mandatory" else "medium"
            suggestion = (
                f"Acquire {skill_name} ({min_prof} level, target {required_score:.0f}%) "
                "by completing a hands-on project and passing its skill assessment."
            )
        elif effective_score < required_score:
            gap_status = "weak"
            weak_count += 1
            priority = "high" if importance == "mandatory" else "medium"
            achieved_weight += weight * min(1.0, effective_score / required_score)
            suggestion = (
                f"Strengthen {skill_name} from {current_score:.0f}% toward {required_score:.0f}% "
                f"({min_prof}) and verify it through assessment."
            )
        else:
            gap_status = "met"
            met_count += 1
            if importance == "mandatory":
                mandatory_met_count += 1
            priority = "low"
            achieved_weight += weight
            suggestion = (
                f"Target proficiency met for {skill_name} ({current_score:.0f}% vs "
                f"{required_score:.0f}% threshold)."
            )

        gaps_out.append(
            {
                "skill_id": req.get("skill_id"),
                "skill_name": skill_name,
                "category": req.get("category", "Software Development"),
                "importance": importance,
                "minimum_proficiency": min_prof,
                "current_score": round(current_score, 1),
                "required_score": round(required_score, 1),
                "deficit": deficit,
                "gap_status": gap_status,
                "priority": priority,
                "actionable_suggestion": suggestion,
                "recommended_resources": req.get("recommended_resources") or [],
                "_validation_status": val_status,
            }
        )

    readiness_pct = round((achieved_weight / total_weight) * 100.0, 1) if total_weight > 0 else 0.0
    status_order = {"missing": 0, "weak": 1, "met": 2}
    priority_order = {"high": 0, "medium": 1, "low": 2}
    gaps_out.sort(
        key=lambda g: (status_order[g["gap_status"]], priority_order[g["priority"]], -g["deficit"])
    )

    comparison_chart = [
        {"skill": g["skill_name"], "yours": g["current_score"], "required": g["required_score"]}
        for g in gaps_out
    ]

    return {
        "role": role,
        "overall_readiness_pct": readiness_pct,
        "total_required_skills": len(gaps_out),
        "met_count": met_count,
        "weak_count": weak_count,
        "missing_count": missing_count,
        "mandatory_total_count": mandatory_total_count,
        "mandatory_met_count": mandatory_met_count,
        "comparison_chart": comparison_chart,
        "gaps": [{k: v for k, v in g.items() if k != "_validation_status"} for g in gaps_out],
        "_gaps_internal": gaps_out,
    }


def compute_industry_demand(
    student_skills: List[Dict],
    catalog_skills: List[Dict],
    roles_with_requirements: List[Dict],
) -> Dict:
    """Aggregate domain demand vs student genome using pandas and role requirement frequencies."""
    student_by_name = {s["skill_name"].lower(): s for s in student_skills}

    catalog_df = pd.DataFrame(catalog_skills or [{"name": "Python", "category": "Programming Languages", "industry_relevance_score": 90.0}])
    stu_df = pd.DataFrame(student_skills or [])

    category_comparison: List[Dict] = []
    for cat in ALL_CATEGORIES:
        cat_rows = catalog_df[catalog_df["category"] == cat] if "category" in catalog_df else pd.DataFrame()
        mkt_score = (
            round(float(cat_rows["industry_relevance_score"].astype(float).mean()), 1)
            if not cat_rows.empty
            else 65.0
        )
        stu_rows = stu_df[stu_df["category"] == cat] if (not stu_df.empty and "category" in stu_df) else pd.DataFrame()
        stu_score = (
            round(float(stu_rows["genome_score"].astype(float).mean()), 1)
            if not stu_rows.empty
            else 0.0
        )
        category_comparison.append(
            {
                "category": cat,
                "short_label": SHORT_CATEGORY_LABELS.get(cat, cat.split()[0]),
                "market_demand_score": mkt_score,
                "student_score": stu_score,
            }
        )

    freq_map: Dict[str, int] = {}
    top_roles: List[Dict] = []
    for entry in sorted(
        roles_with_requirements,
        key=lambda x: float(x["role"].get("avg_demand_index", 0)),
        reverse=True,
    ):
        role = entry["role"]
        reqs = entry.get("requirements") or []
        for req in reqs:
            key = req["skill_name"].lower()
            freq_map[key] = freq_map.get(key, 0) + 1
        gap_eval = evaluate_role_skill_gaps(student_skills, role, reqs)
        top_roles.append(
            {
                "role_id": role["id"],
                "title": role["title"],
                "slug": role["slug"],
                "avg_demand_index": float(role.get("avg_demand_index", 75.0)),
                "salary_range": role.get("salary_range"),
                "student_match_pct": gap_eval["overall_readiness_pct"],
            }
        )

    top_skills: List[Dict] = []
    for sk in catalog_skills:
        name = sk["name"]
        freq = freq_map.get(name.lower(), 0)
        rel = float(sk.get("industry_relevance_score", 50.0))
        if freq == 0 and rel < 75.0:
            continue
        ss = student_by_name.get(name.lower())
        stu_score = round(float(ss.get("genome_score", 0.0)), 1) if ss else 0.0
        status_label = "strong" if stu_score >= 65.0 else ("developing" if stu_score > 0 else "missing")
        top_skills.append(
            {
                "skill_id": sk["id"],
                "skill_name": name,
                "category": sk["category"],
                "role_frequency": freq,
                "industry_relevance_score": rel,
                "student_score": stu_score,
                "status_label": status_label,
            }
        )

    top_skills.sort(
        key=lambda item: (item["role_frequency"], item["industry_relevance_score"]),
        reverse=True,
    )
    top_skills = top_skills[:12]

    covered = sum(1 for item in top_skills if item["student_score"] >= 45.0)
    coverage_pct = round((covered / len(top_skills)) * 100.0, 1) if top_skills else 0.0

    return {
        "market_coverage_pct": coverage_pct,
        "dataset_note": (
            "Computed from the active SkillGenome role catalog and configurable industry demand "
            "benchmarks (demonstration dataset)."
        ),
        "category_comparison": category_comparison,
        "top_roles": top_roles,
        "top_skills": top_skills,
    }


def generate_career_recommendations(
    student_corpus: str,
    evidence_sources: List[str],
    student_skills: List[Dict],
    roles_with_requirements: List[Dict],
    career_interests: List[str] | None = None,
    preferred_roles: List[str] | None = None,
    cgpa: float | None = None,
    overall_genome_score: float = 0.0,
) -> Dict:
    """Rank career roles using persisted TF-IDF vectorizer + weighted requirement coverage."""
    if not roles_with_requirements:
        return {
            "explainability_note": (
                "Career matches combine weighted Job Requirement coverage (72%), TF-IDF portfolio "
                "semantic similarity (22%), and career interest alignment (up to 6%)."
            ),
            "total_roles_evaluated": 0,
            "overall_genome_score": overall_genome_score,
            "ready_count": 0,
            "near_ready_count": 0,
            "developing_count": 0,
            "recommendations": [],
        }

    bundle = load_role_matcher_bundle()
    vectorizer = bundle["vectorizer"]

    role_texts = []
    for entry in roles_with_requirements:
        role = entry["role"]
        reqs = entry.get("requirements") or []
        names = " ".join(r["skill_name"] for r in reqs)
        role_texts.append(
            f"{role.get('title', '')} {role.get('category', '')} {role.get('description', '')} {names}"
        )

    matrix = vectorizer.transform([student_corpus or "student profile"] + role_texts)
    sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()

    interests_lower = [
        item.lower() for item in ((career_interests or []) + (preferred_roles or []))
    ]

    recommendations_out: List[Dict] = []
    ready_count = 0
    near_ready_count = 0
    developing_count = 0

    for idx, entry in enumerate(roles_with_requirements):
        role = entry["role"]
        reqs = entry.get("requirements") or []
        gap_eval = evaluate_role_skill_gaps(student_skills, role, reqs)
        gaps_internal = gap_eval["_gaps_internal"]
        req_fit_score = gap_eval["overall_readiness_pct"]
        semantic_score = round(min(100.0, float(sims[idx]) * 180.0), 1)

        title_lower = role["title"].lower()
        interest_bonus = (
            6.0
            if any(title_lower in i or i in title_lower for i in interests_lower)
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
            for g in gaps_internal
            if g["gap_status"] == "met"
        ]
        gap_items = [
            {
                "skill_name": g["skill_name"],
                "current_score": g["current_score"],
                "required_score": g["required_score"],
                "gap_status": g["gap_status"],
            }
            for g in gaps_internal
            if g["gap_status"] in {"weak", "missing"}
        ]

        matched_names = [m["skill_name"] for m in matching_items]
        explanation = (
            f"Recommended at {final_match}% compatibility based on {len(matched_names)} met "
            f"requirement(s){' (' + ', '.join(matched_names[:4]) + ')' if matched_names else ''}, "
            f"weighted requirement fit ({req_fit_score}%), and TF-IDF portfolio alignment ({semantic_score}%)."
        )
        if cgpa is not None:
            explanation += f" Academic CGPA ({float(cgpa):.2f}) is included in readiness context."

        actions = [
            g["actionable_suggestion"]
            for g in gaps_internal
            if g["gap_status"] in {"missing", "weak"}
        ][:3]
        if not actions:
            actions = [
                f"Maintain readiness for {role['title']} through mock interviews and advanced project work."
            ]

        recommendations_out.append(
            {
                "job_role_id": role["id"],
                "role_title": role["title"],
                "category": role.get("category"),
                "salary_range": role.get("salary_range"),
                "avg_demand_index": float(role.get("avg_demand_index", 75.0)),
                "match_percentage": final_match,
                "requirement_fit_score": req_fit_score,
                "semantic_alignment_score": semantic_score,
                "eligibility_status": eligibility,
                "explanation": explanation,
                "evidence_sources": evidence_sources or ["Student Profile"],
                "matching_skills": matching_items,
                "missing_skills": gap_items,
                "improvement_actions": actions,
            }
        )

    recommendations_out.sort(key=lambda r: r["match_percentage"], reverse=True)
    return {
        "explainability_note": (
            "Career matches combine weighted Job Requirement coverage (72%), TF-IDF portfolio "
            "semantic similarity (22%), and career interest alignment (up to 6%) using persisted model artifacts."
        ),
        "total_roles_evaluated": len(recommendations_out),
        "overall_genome_score": overall_genome_score,
        "ready_count": ready_count,
        "near_ready_count": near_ready_count,
        "developing_count": developing_count,
        "recommendations": recommendations_out,
    }
