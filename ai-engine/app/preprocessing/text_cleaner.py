"""NLP text preprocessing, entity extraction, and action-verb tokenization utilities."""
import re
from typing import Dict, List

SECTION_KEYWORDS: Dict[str, List[str]] = {
    "Education": [
        "education",
        "academic",
        "b.tech",
        "bachelor",
        "university",
        "college",
        "cgpa",
        "gpa",
    ],
    "Skills": ["skills", "technical skills", "technologies", "tech stack", "competencies"],
    "Projects": ["projects", "personal projects", "academic projects", "key projects"],
    "Experience / Internships": [
        "experience",
        "internship",
        "intern",
        "work history",
        "employment",
    ],
    "Certifications": [
        "certification",
        "certifications",
        "certificate",
        "coursera",
        "udemy",
        "aws certified",
    ],
    "Achievements": [
        "achievement",
        "achievements",
        "award",
        "hackathon",
        "honors",
        "publication",
    ],
}

STRONG_ACTION_VERBS = {
    "architected",
    "automated",
    "built",
    "created",
    "deployed",
    "designed",
    "developed",
    "engineered",
    "evaluated",
    "implemented",
    "improved",
    "integrated",
    "launched",
    "led",
    "migrated",
    "modeled",
    "optimized",
    "reduced",
    "researched",
    "trained",
}


def normalize_whitespace(text: str) -> str:
    """Collapse excessive whitespace while preserving line breaks for bullet parsing."""
    if not text:
        return ""
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.splitlines()]
    return "\n".join(ln for ln in lines if ln)


def tokenize_words(text: str) -> List[str]:
    """Tokenize alphanumeric/tech tokens safely without requiring external corpus downloads."""
    return re.findall(r"[a-zA-Z0-9_+#.-]+", (text or "").lower())


def extract_structured_entities(text: str) -> Dict:
    """Extract personal contact links, academic markers, and detected resume sections."""
    email_match = re.search(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", text)
    phone_match = re.search(r"(\+?\d{1,3}[\s-]?)?\(?\d{3,5}\)?[\s-]?\d{3,5}[\s-]?\d{4}", text)
    github_match = re.search(r"https?://(?:www\.)?github\.com/[A-Za-z0-9_.-]+", text, re.I)
    linkedin_match = re.search(r"https?://(?:www\.)?linkedin\.com/in/[A-Za-z0-9_.-]+", text, re.I)
    cgpa_match = re.search(r"(?:cgpa|gpa)\s*[:\-]?\s*(\d+(?:\.\d+)?)", text, re.I)

    lowered = text.lower()
    detected_sections: List[str] = []
    missing_sections: List[str] = []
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
