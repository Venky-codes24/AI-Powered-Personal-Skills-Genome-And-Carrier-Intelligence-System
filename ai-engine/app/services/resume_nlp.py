"""NLP-based Resume Extraction and Estimated ATS-Style Scoring Service."""
from io import BytesIO
import re
from typing import Dict, List, Optional

from docx import Document
from pypdf import PdfReader

from app.preprocessing.skill_taxonomy import (
    ROLE_PROFILES,
    extract_skills_from_text,
    extract_soft_skills_from_text,
)
from app.preprocessing.text_cleaner import (
    SECTION_KEYWORDS,
    STRONG_ACTION_VERBS,
    extract_structured_entities,
    normalize_whitespace,
)
from app.training.train_role_matcher import score_text_against_roles

ATS_DISCLAIMER = (
    "Estimated Compatibility Score: This ATS-style score is generated using transparent "
    "NLP heuristics and TF-IDF keyword matching for academic guidance. It is NOT a guaranteed "
    "score from any specific employer's Applicant Tracking System."
)


def extract_text_from_resume_bytes(file_bytes: bytes, file_type: str) -> str:
    """Extract plain text from uploaded PDF or DOCX bytes."""
    ft = file_type.lower().lstrip(".")
    if ft == "pdf":
        reader = PdfReader(BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return normalize_whitespace("\n".join(pages))
    if ft == "docx":
        doc = Document(BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    paragraphs.append(row_text)
        return normalize_whitespace("\n".join(paragraphs))
    raise ValueError(f"Unsupported resume file type: {file_type}")


def _evaluate_project_lines(text: str) -> Dict:
    lines = [line.strip("•-* \t") for line in text.splitlines() if len(line.strip()) > 20]
    action_hits = 0
    metric_hits = 0
    weak_lines: List[str] = []

    for line in lines:
        words = re.findall(r"[a-zA-Z]+", line.lower())
        if not words:
            continue
        has_action = words[0] in STRONG_ACTION_VERBS or any(
            w in STRONG_ACTION_VERBS for w in words[:4]
        )
        has_metric = bool(
            re.search(
                r"\b\d+(?:\.\d+)?%|\b\d+x\b|\b\d+\s*(?:ms|s|users|records|rows|models|apis)",
                line.lower(),
            )
        )
        if has_action:
            action_hits += 1
        if has_metric:
            metric_hits += 1
        if len(words) >= 6 and not has_action and len(weak_lines) < 5:
            if any(
                k in line.lower()
                for k in ["worked on", "responsible for", "helped", "did", "made", "project"]
            ):
                weak_lines.append(line[:180])

    total = max(len(lines), 1)
    action_ratio = min(1.0, action_hits / max(min(total, 8), 1))
    metric_bonus = min(30.0, metric_hits * 10.0)
    quality_score = round(min(100.0, (action_ratio * 70.0) + metric_bonus), 2)
    return {"score": quality_score, "weak_descriptions": weak_lines}


def _compute_role_similarity(text: str, extracted_skills: List[str]) -> List[Dict]:
    tfidf_scores = score_text_against_roles(text)
    extracted_set = set(extracted_skills)
    results: List[Dict] = []

    for role_name, profile in ROLE_PROFILES.items():
        req = profile["required"]
        matched = [s for s in req if s in extracted_set]
        skill_overlap = (len(matched) / len(req)) * 100.0 if req else 0.0
        tfidf_pct = tfidf_scores.get(role_name, 0.0)
        blended = round(min(100.0, (skill_overlap * 0.65) + (tfidf_pct * 0.35 * 1.4)), 1)
        results.append(
            {
                "role": role_name,
                "compatibility_score": blended,
                "matched_skills": matched,
                "missing_skills": [s for s in req if s not in extracted_set],
            }
        )

    results.sort(key=lambda x: x["compatibility_score"], reverse=True)
    return results


def analyze_resume_text(raw_text: str, target_role: Optional[str] = None) -> Dict:
    """Run full NLP extraction, persisted TF-IDF matching, and estimated ATS scoring."""
    entities = extract_structured_entities(raw_text)
    extracted_skills = extract_skills_from_text(raw_text)
    soft_skills = extract_soft_skills_from_text(raw_text)
    entities["soft_skills"] = soft_skills

    suitable_roles = _compute_role_similarity(raw_text, extracted_skills)

    selected_role_name = (
        target_role if target_role in ROLE_PROFILES else suitable_roles[0]["role"]
    )
    selected_role_req = ROLE_PROFILES[selected_role_name]["required"]
    missing_keywords = [s for s in selected_role_req if s not in extracted_skills]

    skill_relevance_score = round(min(100.0, (len(extracted_skills) / 10.0) * 100.0), 2)
    matched_for_role = len(selected_role_req) - len(missing_keywords)
    keyword_score = round(
        (matched_for_role / len(selected_role_req)) * 100.0 if selected_role_req else 50.0,
        2,
    )
    structure_score = round(
        (len(entities["detected_sections"]) / len(SECTION_KEYWORDS)) * 100.0, 2
    )

    edu_points = 0.0
    if "Education" in entities["detected_sections"]:
        edu_points += 60.0
    if entities["cgpa_detected"]:
        edu_points += 25.0
    if any(
        k in raw_text.lower()
        for k in ["b.tech", "b.e", "b.sc", "m.tech", "mca", "bachelor", "master"]
    ):
        edu_points += 15.0
    education_score = round(min(100.0, edu_points), 2)

    project_eval = _evaluate_project_lines(raw_text)
    project_quality_score = project_eval["score"]

    wc = entities["word_count"]
    readability_score = 45.0
    if 200 <= wc <= 1000:
        readability_score += 35.0
    elif wc >= 100:
        readability_score += 20.0
    if entities["email"]:
        readability_score += 10.0
    if entities["github_url"] or entities["linkedin_url"]:
        readability_score += 10.0
    readability_score = round(min(100.0, readability_score), 2)

    estimated_ats_score = round(
        (0.25 * skill_relevance_score)
        + (0.20 * keyword_score)
        + (0.20 * project_quality_score)
        + (0.15 * structure_score)
        + (0.10 * education_score)
        + (0.10 * readability_score),
        2,
    )

    suggestions: List[str] = []
    if entities["missing_sections"]:
        suggestions.append(
            f"Add clearly labeled section(s): {', '.join(entities['missing_sections'][:3])}."
        )
    if missing_keywords:
        suggestions.append(
            f"For {selected_role_name}, consider gaining and highlighting: {', '.join(missing_keywords[:5])}."
        )
    if project_quality_score < 65:
        suggestions.append(
            "Start project bullet points with strong action verbs (e.g., Built, Engineered, Optimized) and include measurable outcomes."
        )
    if not entities["github_url"]:
        suggestions.append("Include your GitHub profile link so recruiters can verify code quality.")
    if wc < 180:
        suggestions.append("Your resume is brief; expand project architecture and internship impact.")

    return {
        "raw_text": raw_text,
        "target_role": selected_role_name,
        "estimated_ats_score": estimated_ats_score,
        "skill_relevance_score": skill_relevance_score,
        "structure_score": structure_score,
        "education_score": education_score,
        "project_quality_score": project_quality_score,
        "keyword_score": keyword_score,
        "formatting_readability_score": readability_score,
        "extracted_info": entities,
        "extracted_skills": extracted_skills,
        "soft_skills": soft_skills,
        "missing_keywords": missing_keywords,
        "missing_sections": entities["missing_sections"],
        "weak_descriptions": project_eval["weak_descriptions"],
        "improvement_suggestions": suggestions,
        "suitable_roles": suitable_roles,
        "scoring_disclaimer": ATS_DISCLAIMER,
    }
