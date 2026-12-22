"""Dynamic Personal Skill Genome aggregation, scoring, and provenance engine."""
from datetime import date
from decimal import Decimal
from typing import Dict, List
from sqlalchemy.orm import Session

from app.ai.career_engine import ALL_CATEGORIES
from app.ai.hidden_skills import run_hidden_skill_discovery
from app.models.assessment import AssessmentResult
from app.models.career import ProgressTracking
from app.models.skill import StudentSkill, ValidationStatus
from app.models.student import StudentProfile

SOURCE_LABELS = {
    "assessment": "Assessments",
    "github": "GitHub Repos",
    "project": "Projects",
    "resume": "Resume NLP",
    "internship": "Internships",
    "certification": "Certifications",
    "self_declared": "Self-Declared",
}

SHORT_CATEGORY_LABELS = {
    "Programming Languages": "Languages",
    "Web Development": "Web Dev",
    "Artificial Intelligence": "AI",
    "Machine Learning": "ML",
    "Data Science": "Data Sci",
    "Databases": "Databases",
    "Cloud Computing": "Cloud",
    "Software Development": "Software",
    "Problem Solving": "DSA/Logic",
    "Development Tools": "Dev Tools",
}


def _record_progress_snapshot(profile: StudentProfile, db: Session, note: str) -> None:
    """Create or update today's Skill Genome snapshot for longitudinal progress tracking."""
    skills = profile.student_skills
    validated_count = sum(1 for s in skills if s.validation_status == ValidationStatus.verified)
    hidden_count = sum(1 for s in skills if s.is_hidden_skill)
    assessments_completed = (
        db.query(AssessmentResult).filter(AssessmentResult.student_id == profile.id).count()
    )

    today = date.today()
    snapshot = (
        db.query(ProgressTracking)
        .filter(
            ProgressTracking.student_id == profile.id,
            ProgressTracking.snapshot_date == today,
        )
        .order_by(ProgressTracking.id.desc())
        .first()
    )

    if snapshot is None:
        snapshot = ProgressTracking(
            student_id=profile.id,
            snapshot_date=today,
            overall_genome_score=profile.overall_genome_score,
            validated_skills_count=validated_count,
            hidden_skills_count=hidden_count,
            assessments_completed=assessments_completed,
            event_note=note,
        )
        db.add(snapshot)
    else:
        snapshot.overall_genome_score = profile.overall_genome_score
        snapshot.validated_skills_count = validated_count
        snapshot.hidden_skills_count = hidden_count
        snapshot.assessments_completed = assessments_completed
        snapshot.event_note = note

    db.commit()


def _recompute_profile_readiness(profile: StudentProfile, db: Session) -> None:
    """Update overall_genome_score and placement_readiness_score from all verified and portfolio signals."""
    db.flush()
    db.refresh(profile)
    skills = profile.student_skills
    avg_skill = sum(float(s.genome_score) for s in skills) / len(skills) if skills else 0.0
    verified_bonus = min(
        15.0, sum(1 for s in skills if s.validation_status == ValidationStatus.verified) * 3.0
    )

    overall_genome = min(100.0, round(avg_skill + verified_bonus, 2)) if skills else 0.0
    project_factor = min(len(profile.projects) * 15.0, 30.0)
    internship_factor = min(len(profile.internships) * 20.0, 20.0)
    cert_factor = min(len(profile.certifications) * 10.0, 15.0)
    skill_factor = min(overall_genome * 0.35, 35.0)
    readiness = min(100.0, round(project_factor + internship_factor + cert_factor + skill_factor, 2))

    profile.overall_genome_score = Decimal(f"{overall_genome:.2f}")
    profile.placement_readiness_score = Decimal(f"{readiness:.2f}")
    db.commit()
    db.refresh(profile)


def _serialize_genome(profile: StudentProfile, db: Session) -> Dict:
    """Assemble the complete SkillGenomeResponse payload from persisted StudentSkill and ProgressTracking rows."""
    student_skills: List[StudentSkill] = sorted(
        profile.student_skills,
        key=lambda x: float(x.genome_score),
        reverse=True,
    )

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
    conf_sum = 0.0

    skills_out: List[Dict] = []

    for ss in student_skills:
        score = float(ss.genome_score)
        conf = float(ss.confidence_score)
        conf_sum += conf

        status_val = (
            ss.validation_status.value
            if isinstance(ss.validation_status, ValidationStatus)
            else str(ss.validation_status)
        )
        if status_val == "verified":
            verified_count += 1
        elif status_val == "partially_verified":
            partially_verified_count += 1
        elif status_val == "inferred":
            inferred_count += 1
        else:
            self_reported_count += 1

        if ss.is_hidden_skill:
            hidden_skills_count += 1

        cat = ss.skill.category
        if cat in cat_all:
            cat_all[cat].append(score)
            if status_val == "verified":
                cat_verified[cat].append(score)

        ev_items = sorted(ss.evidence_items, key=lambda e: e.id)
        ev_sources = sorted({e.source_type for e in ev_items})
        if not ev_sources and ss.primary_source:
            ev_sources = [ss.primary_source]

        for ev in ev_items:
            total_evidence_points += 1
            bucket = source_stats.setdefault(
                ev.source_type, {"evidence_count": 0, "skill_ids": set(), "confidences": []}
            )
            bucket["evidence_count"] += 1
            bucket["skill_ids"].add(ss.skill_id)
            bucket["confidences"].append(float(ev.confidence))

        skills_out.append(
            {
                "student_skill_id": ss.id,
                "skill_id": ss.skill_id,
                "skill_name": ss.skill.name,
                "category": cat,
                "self_reported_level": ss.self_reported_level,
                "validated_level": ss.validated_level,
                "genome_score": score,
                "confidence_score": conf,
                "industry_relevance_score": float(ss.skill.industry_relevance_score),
                "validation_status": status_val,
                "is_hidden_skill": ss.is_hidden_skill,
                "evidence_sources": ev_sources,
                "evidence_items": [
                    {
                        "id": ev.id,
                        "source_type": ev.source_type,
                        "evidence_detail": ev.evidence_detail,
                        "weight_contribution": float(ev.weight_contribution),
                        "confidence": float(ev.confidence),
                        "recorded_at": ev.recorded_at,
                    }
                    for ev in ev_items
                ],
            }
        )

    categories_out = []
    for cat in ALL_CATEGORIES:
        all_scores = cat_all[cat]
        ver_scores = cat_verified[cat]
        categories_out.append(
            {
                "category": cat,
                "short_label": SHORT_CATEGORY_LABELS.get(cat, cat.split()[0]),
                "average_score": round(sum(all_scores) / len(all_scores), 1) if all_scores else 0.0,
                "verified_score": round(sum(ver_scores) / len(ver_scores), 1) if ver_scores else 0.0,
                "skill_count": len(all_scores),
            }
        )

    source_distribution = []
    for src, stats in source_stats.items():
        confs = stats["confidences"]
        source_distribution.append(
            {
                "source_type": src,
                "label": SOURCE_LABELS.get(src, src.replace("_", " ").title()),
                "evidence_count": stats["evidence_count"],
                "unique_skills": len(stats["skill_ids"]),
                "avg_confidence": round(sum(confs) / len(confs), 1) if confs else 0.0,
            }
        )

    snapshots = (
        db.query(ProgressTracking)
        .filter(ProgressTracking.student_id == profile.id)
        .order_by(ProgressTracking.snapshot_date.asc(), ProgressTracking.id.asc())
        .all()
    )
    progress_history = [
        {
            "id": snap.id,
            "snapshot_date": snap.snapshot_date,
            "overall_genome_score": float(snap.overall_genome_score),
            "validated_skills_count": snap.validated_skills_count,
            "hidden_skills_count": snap.hidden_skills_count,
            "assessments_completed": snap.assessments_completed,
            "event_note": snap.event_note,
        }
        for snap in snapshots
    ]

    total_skills = len(skills_out)
    avg_confidence = round(conf_sum / total_skills, 1) if total_skills else 0.0

    return {
        "overall_genome_score": float(profile.overall_genome_score),
        "placement_readiness_score": float(profile.placement_readiness_score),
        "average_confidence": avg_confidence,
        "total_skills": total_skills,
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
        "progress_history": progress_history,
        "skills": skills_out,
    }


def recalculate_skill_genome(profile: StudentProfile, db: Session) -> Dict:
    """Sync all portfolio/evidence sources, recalculate scores, and record a progress snapshot."""
    run_hidden_skill_discovery(profile, db)
    _recompute_profile_readiness(profile, db)
    _record_progress_snapshot(profile, db, "Skill Genome synchronized & recalculated")
    return _serialize_genome(profile, db)


def get_skill_genome(profile: StudentProfile, db: Session) -> Dict:
    """Return the student's Skill Genome, initializing from portfolio evidence on first visit."""
    has_snapshot = (
        db.query(ProgressTracking.id)
        .filter(ProgressTracking.student_id == profile.id)
        .first()
        is not None
    )
    has_evidence = bool(
        profile.projects
        or profile.internships
        or profile.certifications
        or profile.resumes
        or profile.github_account
    )
    if not has_snapshot and (has_evidence or not profile.student_skills):
        return recalculate_skill_genome(profile, db)
    return _serialize_genome(profile, db)

