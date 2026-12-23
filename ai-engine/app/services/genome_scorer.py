"""Personal Skill Genome Aggregator & Domain Matrix Scorer."""
from typing import Dict, List

import numpy as np

from app.preprocessing.skill_taxonomy import ALL_CATEGORIES, SHORT_CATEGORY_LABELS

SOURCE_LABELS = {
    "assessment": "Assessments",
    "github": "GitHub Repos",
    "project": "Projects",
    "resume": "Resume NLP",
    "internship": "Internships",
    "certification": "Certifications",
    "self_declared": "Self-Declared",
}


def build_skill_genome_payload(
    skills: List[Dict],
    projects_count: int = 0,
    internships_count: int = 0,
    certifications_count: int = 0,
    progress_history: List[Dict] | None = None,
) -> Dict:
    """Aggregate student skills and evidence into the 10-domain Skill Genome response."""
    sorted_skills = sorted(skills, key=lambda x: float(x.get("genome_score", 0)), reverse=True)

    cat_all: Dict[str, List[float]] = {cat: [] for cat in ALL_CATEGORIES}
    cat_verified: Dict[str, List[float]] = {cat: [] for cat in ALL_CATEGORIES}
    source_stats: Dict[str, Dict] = {
        src: {"evidence_count": 0, "skill_ids": set(), "confidences": []}
        for src in SOURCE_LABELS
    }

    verified_count = 0
    partially_verified_count = 0
    inferred_count = 0
    self_reported_count = 0
    hidden_skills_count = 0
    total_evidence_points = 0
    conf_values: List[float] = []
    genome_values: List[float] = []

    for sk in sorted_skills:
        score = float(sk.get("genome_score", 0))
        conf = float(sk.get("confidence_score", 0))
        genome_values.append(score)
        conf_values.append(conf)

        status_val = sk.get("validation_status", "self_reported")
        if status_val == "verified":
            verified_count += 1
        elif status_val == "partially_verified":
            partially_verified_count += 1
        elif status_val == "inferred":
            inferred_count += 1
        else:
            self_reported_count += 1

        if sk.get("is_hidden_skill"):
            hidden_skills_count += 1

        cat = sk.get("category", "")
        if cat in cat_all:
            cat_all[cat].append(score)
            if status_val == "verified":
                cat_verified[cat].append(score)

        for ev in sk.get("evidence_items") or []:
            total_evidence_points += 1
            src = ev.get("source_type", "self_declared")
            bucket = source_stats.setdefault(
                src, {"evidence_count": 0, "skill_ids": set(), "confidences": []}
            )
            bucket["evidence_count"] += 1
            bucket["skill_ids"].add(sk.get("skill_id", sk.get("skill_name")))
            bucket["confidences"].append(float(ev.get("confidence", 0)))

    avg_skill = float(np.mean(genome_values)) if genome_values else 0.0
    verified_bonus = min(15.0, verified_count * 3.0)
    overall_genome = min(100.0, round(avg_skill + verified_bonus, 2)) if genome_values else 0.0

    project_factor = min(projects_count * 15.0, 30.0)
    internship_factor = min(internships_count * 20.0, 20.0)
    cert_factor = min(certifications_count * 10.0, 15.0)
    skill_factor = min(overall_genome * 0.35, 35.0)
    placement_readiness = min(
        100.0, round(project_factor + internship_factor + cert_factor + skill_factor, 2)
    )

    categories_out = [
        {
            "category": cat,
            "short_label": SHORT_CATEGORY_LABELS.get(cat, cat.split()[0]),
            "average_score": round(float(np.mean(cat_all[cat])), 1) if cat_all[cat] else 0.0,
            "verified_score": (
                round(float(np.mean(cat_verified[cat])), 1) if cat_verified[cat] else 0.0
            ),
            "skill_count": len(cat_all[cat]),
        }
        for cat in ALL_CATEGORIES
    ]

    source_distribution = [
        {
            "source_type": src,
            "label": SOURCE_LABELS.get(src, src.replace("_", " ").title()),
            "evidence_count": st["evidence_count"],
            "unique_skills": len(st["skill_ids"]),
            "avg_confidence": (
                round(float(np.mean(st["confidences"])), 1) if st["confidences"] else 0.0
            ),
        }
        for src, st in source_stats.items()
    ]

    avg_confidence = round(float(np.mean(conf_values)), 1) if conf_values else 0.0

    return {
        "overall_genome_score": overall_genome,
        "placement_readiness_score": placement_readiness,
        "average_confidence": avg_confidence,
        "total_skills": len(sorted_skills),
        "verified_count": verified_count,
        "partially_verified_count": partially_verified_count,
        "inferred_count": inferred_count,
        "self_reported_count": self_reported_count,
        "hidden_skills_count": hidden_skills_count,
        "total_evidence_points": total_evidence_points,
        "methodology_note": (
            "Your Personal Skill Genome fuses self-declared skills, projects, internships, "
            "certifications, resume NLP, GitHub repositories, and assessments. Inferred skills "
            "stay unverified until confirmed through technical assessments."
        ),
        "categories": categories_out,
        "source_distribution": source_distribution,
        "progress_history": progress_history or [],
        "skills": sorted_skills,
    }
