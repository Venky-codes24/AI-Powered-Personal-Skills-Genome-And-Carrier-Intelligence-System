from io import BytesIO
from docx import Document
from fastapi.testclient import TestClient

from app.core.config import ai_settings
from app.main import app

client = TestClient(app)
HEADERS = {"X-AI-Engine-Key": ai_settings.AI_ENGINE_SECRET}


def _sample_docx_bytes() -> bytes:
    doc = Document()
    doc.add_paragraph("Riya Nair | riya@college.edu | https://github.com/riyanair")
    doc.add_paragraph("Education: B.Tech CSE, CGPA: 8.8")
    doc.add_paragraph("Technical Skills: Python, Pandas, NumPy, Scikit-learn, FastAPI, SQL, Git")
    doc.add_paragraph(
        "Projects: Built an end-to-end churn classifier using Python, Pandas, and Random Forest achieving 91% F1 score."
    )
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_health_and_service_key_protection():
    assert client.get("/health").status_code == 200
    assert client.get("/ai/info").status_code == 401
    info_res = client.get("/ai/info", headers=HEADERS)
    assert info_res.status_code == 200
    assert "AI/ML Engineer" in info_res.json()["loaded_roles"]


def test_resume_nlp_analysis_and_soft_skills():
    docx_bytes = _sample_docx_bytes()
    res = client.post(
        "/ai/resume/analyze",
        headers=HEADERS,
        data={"target_role": "AI/ML Engineer"},
        files={
            "file": (
                "riya_resume.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert 0 < body["estimated_ats_score"] <= 100
    assert "Python" in body["extracted_skills"]
    assert "not a guaranteed score" in body["scoring_disclaimer"].lower()


def test_hidden_skills_and_genome_scoring():
    disc = client.post(
        "/ai/skills/discover",
        headers=HEADERS,
        json={
            "projects": [
                {
                    "id": 1,
                    "title": "Fraud Classifier",
                    "description": "Trained Random Forest with Python, Pandas, and Scikit-learn.",
                    "tech_stack": ["Python", "Pandas", "Scikit-learn"],
                }
            ]
        },
    )
    assert disc.status_code == 200
    skills = disc.json()["discovered_skills"]
    by_name = {s["skill_name"]: s for s in skills}
    assert "Data Preprocessing" in by_name
    assert by_name["Data Preprocessing"]["validation_status"] in {"inferred", "partially_verified"}

    genome = client.post(
        "/ai/genome/score",
        headers=HEADERS,
        json={"skills": skills, "projects_count": 1},
    )
    assert genome.status_code == 200
    assert len(genome.json()["categories"]) == 10
    assert genome.json()["overall_genome_score"] > 0


def test_assessment_generation_and_evaluation():
    gen = client.post(
        "/ai/assessments/generate",
        headers=HEADERS,
        json={"skill_name": "Python", "difficulty": "intermediate", "count": 2},
    )
    assert gen.status_code == 200
    qs = gen.json()["questions"]
    assert len(qs) == 2

    numbered = [{"id": q["index"], **q} for q in qs]
    answers = {str(q["id"]): q["correct_answer"] for q in numbered}
    ev = client.post(
        "/ai/assessments/evaluate",
        headers=HEADERS,
        json={"questions": numbered, "answers": answers, "passing_score": 60.0},
    )
    assert ev.status_code == 200
    assert ev.json()["percentage"] == 100.0
    assert ev.json()["passed"] is True


def test_skill_gaps_careers_roadmap_and_interview():
    role = {
        "id": 1,
        "title": "AI/ML Engineer",
        "slug": "ai-ml-engineer",
        "category": "Artificial Intelligence",
        "description": "Builds ML & NLP systems",
        "experience_level": "entry",
        "avg_demand_index": 93.5,
        "salary_range": "6 - 14 LPA",
    }
    reqs = [
        {"skill_id": 1, "skill_name": "Python", "category": "Programming Languages", "importance": "mandatory", "minimum_proficiency": "advanced", "weight": 1.5},
        {"skill_id": 2, "skill_name": "Machine Learning", "category": "Machine Learning", "importance": "mandatory", "minimum_proficiency": "intermediate", "weight": 1.5},
    ]
    stu_skills = [
        {"skill_id": 1, "skill_name": "Python", "category": "Programming Languages", "genome_score": 82.0, "validation_status": "verified"},
    ]

    gaps = client.post(
        "/ai/careers/skill-gaps",
        headers=HEADERS,
        json={"student_skills": stu_skills, "role": role, "requirements": reqs},
    )
    assert gaps.status_code == 200
    assert gaps.json()["met_count"] == 1
    assert gaps.json()["missing_count"] == 1

    recs = client.post(
        "/ai/careers/recommend",
        headers=HEADERS,
        json={
            "student_corpus": "Python Machine Learning FastAPI scikit-learn",
            "evidence_sources": ["Skill Genome"],
            "student_skills": stu_skills,
            "roles_with_requirements": [{"role": role, "requirements": reqs}],
            "career_interests": ["AI/ML Engineer"],
            "overall_genome_score": 82.0,
        },
    )
    assert recs.status_code == 200
    assert recs.json()["total_roles_evaluated"] == 1
    assert recs.json()["recommendations"][0]["match_percentage"] > 0

    rm = client.post(
        "/ai/roadmap/generate",
        headers=HEADERS,
        json={"student_skills": stu_skills, "role": role, "requirements": reqs, "weekly_hours": 10},
    )
    assert rm.status_code == 200
    assert len(rm.json()["roadmap_steps"]) >= 3

    iq = client.post(
        "/ai/interview/questions",
        headers=HEADERS,
        json={"topic": "Python", "difficulty": "intermediate", "count": 2},
    )
    assert iq.status_code == 200
    q = iq.json()["questions"][0]

    iev = client.post(
        "/ai/interview/evaluate",
        headers=HEADERS,
        json={
            "question_text": q["question_text"],
            "student_answer": "The GIL is a mutex for Python bytecode; I/O-bound workloads use threading or asyncio while CPU-bound tasks use multiprocessing.",
            "ideal_answer_summary": q["ideal_answer_summary"],
        },
    )
    assert iev.status_code == 200
    assert iev.json()["score"] >= 50.0
