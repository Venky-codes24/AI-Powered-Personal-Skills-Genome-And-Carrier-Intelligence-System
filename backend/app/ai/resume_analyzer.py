"""NLP-based Resume Extraction and Estimated ATS-Style Scoring Engine."""
from io import BytesIO
import re
from typing import Dict, List, Optional
from docx import Document
from pypdf import PdfReader
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.ai.skill_taxonomy import ROLE_PROFILES, extract_skills_from_text

ATS_DISCLAIMER = (
    "Estimated Compatibility Score: This ATS-style score is generated using transparent "
    "NLP heuristics and TF-IDF keyword matching for academic guidance. It is NOT a guaranteed "
    "score from any specific employer's Applicant Tracking System."
)

SECTION_KEYWORDS = {
    "Education": ["education", "academic", "b.tech", "bachelor", "university", "college", "cgpa", "gpa"],
    "Skills": ["skills", "technical skills", "technologies", "tech stack", "competencies"],
    "Projects": ["projects", "personal projects", "academic projects", "key projects"],
    "Experience / Internships": ["experience", "internship", "intern", "work history", "employment"],
    "Certifications": ["certification", "certifications", "certificate", "coursera", "udemy", "aws certified"],
    "Achievements": ["achievement", "achievements", "award", "hackathon", "honors", "publication"],
}

STRONG_ACTION_VERBS = {
    "architected", "automated", "built", "created", "deployed", "designed", "developed",
    "engineered", "evaluated", "implemented", "improved", "integrated", "launched",
    "led", "migrated", "modeled", "optimized", "reduced", "researched", "trained",
}


def extract_text_from_resume_bytes(file_bytes: bytes, file_type: str) -> str:
    """Extract plain text from uploaded PDF or DOCX bytes."""
    if file_type == "pdf":
        reader = PdfReader(BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages).strip()
    if file_type == "docx":
        doc = Document(BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    paragraphs.append(row_text)
        return "\n".join(paragraphs).strip()
    raise ValueError(f"Unsupported resume file type: {file_type}")


def extract_structured_entities(text: str) -> Dict:
    """Extract personal contact links, education markers, and detected sections from resume text."""
    email_match = re.search(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", text)
    phone_match = re.search(r"(\+?\d{1,3}[\s-]?)?\(?\d{3,5}\)?[\s-]?\d{3,5}[\s-]?\d{4}", text)
    github_match = re.search(r"https?://(?:www\.)?github\.com/[A-Za-z0-9_.-]+", text, re.I)
    linkedin_match = re.search(r"https?://(?:www\.)?linkedin\.com/in/[A-Za-z0-9_.-]+", text, re.I)
    cgpa_match = re.search(r"(?:cgpa|gpa)\s*[:\-]?\s*(\d+(?:\.\d+)?)", text, re.I)

    lowered = text.lower()
    detected_sections = []
    missing_sections = []
    for section_name, markers in SECTION_KEYWORDS.items():
        if any(m in lowered for m in markers):
            detected_sections.append(section_name)
        else:
            missing_sections.append(section_name)

    return {
        "email": email_match.group(0) if email_match else None,
        "phone": phone_match.group(0).strip() if phone_match else None,
        "github_url": github_match.group(0) if github_match else None,
        "linkedin_url": linkedin_match.group(0) if linkedin_match else None,
        "cgpa_detected": cgpa_match.group(1) if cgpa_match else None,
        "detected_sections": detected_sections,
        "missing_sections": missing_sections,
        "word_count": len(re.findall(r"\b\w+\b", text)),
    }


def _evaluate_project_lines(text: str) -> Dict:
    lines = [line.strip("•-* \t") for line in text.splitlines() if len(line.strip()) > 20]
    action_hits = 0
    metric_hits = 0
    weak_lines: List[str] = []

    for line in lines:
        words = re.findall(r"[a-zA-Z]+", line.lower())
        if not words:
            continue
        has_action = words[0] in STRONG_ACTION_VERBS or any(w in STRONG_ACTION_VERBS for w in words[:4])
        has_metric = bool(re.search(r"\b\d+(?:\.\d+)?%|\b\d+x\b|\b\d+\s*(?:ms|s|users|records|rows|models|apis)", line.lower()))

        if has_action:
            action_hits += 1
        if has_metric:
            metric_hits += 1

        if len(words) >= 6 and not has_action and len(weak_lines) < 5:
            if any(k in line.lower() for k in ["worked on", "responsible for", "helped", "did", "made", "project"]):
                weak_lines.append(line[:180])

    total = max(len(lines), 1)
    action_ratio = min(1.0, action_hits / max(min(total, 8), 1))
    metric_bonus = min(30.0, metric_hits * 10.0)
    quality_score = round(min(100.0, (action_ratio * 70.0) + metric_bonus), 2)

    return {"score": quality_score, "weak_descriptions": weak_lines}


def _compute_role_similarity(text: str) -> List[Dict]:
    """Compute TF-IDF cosine similarity between resume text and target role corpora."""
    role_names = list(ROLE_PROFILES.keys())
    corpora = [ROLE_PROFILES[r]["corpus"] for r in role_names]
    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    matrix = vectorizer.fit_transform([text] + corpora)
    sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()

    extracted_skills = set(extract_skills_from_text(text))
    results = []
    for idx, role_name in enumerate(role_names):
        req = ROLE_PROFILES[role_name]["required"]
        matched = [s for s in req if s in extracted_skills]
        skill_overlap = (len(matched) / len(req)) * 100.0 if req else 0.0
        tfidf_pct = float(sims[idx]) * 100.0
        blended = round(min(100.0, (skill_overlap * 0.65) + (tfidf_pct * 0.35 * 1.4)), 1)
        results.append(
            {
                "role": role_name,
                "compatibility_score": blended,
                "matched_skills": matched,
                "missing_skills": [s for s in req if s not in extracted_skills],
            }
        )
    results.sort(key=lambda x: x["compatibility_score"], reverse=True)
    return results


def analyze_resume_text(raw_text: str, target_role: Optional[str] = None) -> Dict:
    """Run full NLP extraction, TF-IDF matching, and estimated ATS scoring on resume text."""
    entities = extract_structured_entities(raw_text)
    extracted_skills = extract_skills_from_text(raw_text)
    suitable_roles = _compute_role_similarity(raw_text)

    selected_role_name = target_role if target_role in ROLE_PROFILES else suitable_roles[0]["role"]
    selected_role_req = ROLE_PROFILES[selected_role_name]["required"]
    missing_keywords = [s for s in selected_role_req if s not in extracted_skills]

    # 1. Skill relevance (0-100)
    skill_relevance_score = round(min(100.0, (len(extracted_skills) / 10.0) * 100.0), 2)

    # 2. Keyword match against selected/best role (0-100)
    matched_for_role = len(selected_role_req) - len(missing_keywords)
    keyword_score = round(
        (matched_for_role / len(selected_role_req)) * 100.0 if selected_role_req else 50.0, 2
    )

    # 3. Structure score (0-100)
    total_sections = len(SECTION_KEYWORDS)
    structure_score = round((len(entities["detected_sections"]) / total_sections) * 100.0, 2)

    # 4. Education score (0-100)
    edu_points = 0.0
    if "Education" in entities["detected_sections"]:
        edu_points += 60.0
    if entities["cgpa_detected"]:
        edu_points += 25.0
    if any(k in raw_text.lower() for k in ["b.tech", "b.e", "b.sc", "m.tech", "mca", "bachelor", "master"]):
        edu_points += 15.0
    education_score = round(min(100.0, edu_points), 2)

    # 5. Project & impact quality (0-100)
    project_eval = _evaluate_project_lines(raw_text)
    project_quality_score = project_eval["score"]

    # 6. Formatting & readability (0-100)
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

    # Transparent weighted formula out of 100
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
            "Start project bullet points with strong action verbs (e.g., Built, Engineered, Optimized) and include measurable outcomes (latency, accuracy, dataset size)."
        )
    if not entities["github_url"]:
        suggestions.append("Include your GitHub profile link so recruiters can verify code quality.")
    if wc < 180:
        suggestions.append("Your resume is very brief; expand project architecture and internship impact.")

    return {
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
        "missing_keywords": missing_keywords,
        "missing_sections": entities["missing_sections"],
        "weak_descriptions": project_eval["weak_descriptions"],
        "improvement_suggestions": suggestions,
        "suitable_roles": suitable_roles,
        "scoring_disclaimer": ATS_DISCLAIMER,
    }
