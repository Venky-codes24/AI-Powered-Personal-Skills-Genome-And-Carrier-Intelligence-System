from io import BytesIO
from docx import Document
import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.seed import seed_database
from app.db.session import Base, get_db
from app.main import app
from app.services.github_analyzer import (
    analyze_github_profile,
    decrypt_github_token,
    encrypt_github_token,
)


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_database(db, include_demo_users=False)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def _register_and_get_headers(client: TestClient, email: str = "phase2@college.edu") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Kavya Menon",
            "email": email,
            "password": "StrongPassword123",
            "department": "CSE AIML",
            "graduation_year": 2027,
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _make_sample_docx() -> bytes:
    doc = Document()
    doc.add_paragraph("Kavya Menon | kavya@college.edu | https://github.com/kavyamenon")
    doc.add_paragraph("Education: B.Tech CSE (AIML), CGPA: 8.9")
    doc.add_paragraph("Technical Skills: Python, Pandas, NumPy, Scikit-learn, FastAPI, SQL, Git")
    doc.add_paragraph("Projects:")
    doc.add_paragraph(
        "• Built an end-to-end churn prediction model using Python, Pandas, and Random Forest achieving 91% F1 score."
    )
    doc.add_paragraph("• Engineered REST APIs with FastAPI and MySQL serving 500 records per request.")
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_resume_upload_analysis_and_report(client: TestClient):
    headers = _register_and_get_headers(client)

    # Reject unsupported file extension
    bad_res = client.post(
        "/api/v1/resumes/upload",
        headers=headers,
        files={"file": ("resume.txt", b"plain text", "text/plain")},
    )
    assert bad_res.status_code == 400

    # Valid DOCX resume upload
    docx_bytes = _make_sample_docx()
    res = client.post(
        "/api/v1/resumes/upload",
        headers=headers,
        data={"target_role": "AI/ML Engineer"},
        files={
            "file": (
                "kavya_resume.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert 0 < body["estimated_ats_score"] <= 100
    assert "Python" in body["extracted_skills"]
    assert "Machine Learning" in body["extracted_skills"]
    assert "not a guaranteed score" in body["scoring_disclaimer"].lower()

    # Download report
    rep_res = client.get(f"/api/v1/resumes/{body['resume_id']}/report", headers=headers)
    assert rep_res.status_code == 200
    assert "AI Resume Improvement Report" in rep_res.text


def test_hidden_skill_discovery_keeps_inferred_unverified(client: TestClient):
    headers = _register_and_get_headers(client, email="hidden@college.edu")

    # Add project using Python + Pandas + Random Forest without explicitly declaring ML/Data Preprocessing
    proj_res = client.post(
        "/api/v1/students/me/projects",
        headers=headers,
        json={
            "title": "Fraud Detection Classifier",
            "description": "Implemented fraud detection using Python, Pandas, Scikit-learn, and Random Forest.",
            "tech_stack": ["Python", "Pandas", "Scikit-learn"],
        },
    )
    assert proj_res.status_code == 201

    disc_res = client.post("/api/v1/skills/discover", headers=headers)
    assert disc_res.status_code == 200
    data = disc_res.json()
    assert data["hidden_skills_count"] >= 4

    by_name = {s["skill_name"]: s for s in data["skills"]}
    assert "Data Preprocessing" in by_name
    assert "Model Evaluation" in by_name
    assert "Data Analysis" in by_name
    # Critical: inferred skills must NOT be marked verified without assessment
    assert by_name["Data Preprocessing"]["validation_status"] in {"inferred", "partially_verified"}
    assert by_name["Data Preprocessing"]["is_hidden_skill"] is True


def test_assessment_listing_submission_and_skill_verification(client: TestClient):
    headers = _register_and_get_headers(client, email="assess@college.edu")

    # Self-declare Python at beginner first
    client.post(
        "/api/v1/students/me/skills",
        headers=headers,
        json={"skill_name": "Python", "category": "Programming Languages", "self_reported_level": "beginner"},
    )

    list_res = client.get("/api/v1/assessments", headers=headers)
    assert list_res.status_code == 200
    assessments = list_res.json()
    python_assess = next(a for a in assessments if a["skill_name"] == "Python")

    detail_res = client.get(f"/api/v1/assessments/{python_assess['id']}", headers=headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    # Ensure answers are not leaked in GET
    for q in detail["questions"]:
        assert "correct_answer" not in q

    # Answer all Python assessment questions correctly
    answer_map = {}
    for q in detail["questions"]:
        if "O(1)" in q["options"]:
            answer_map[q["id"]] = "O(1)"
        elif "[2, 6]" in q["options"]:
            answer_map[q["id"]] = "[2, 6]"
        elif "yield" in q["options"]:
            answer_map[q["id"]] = "yield"
        else:
            answer_map[q["id"]] = "Default mutable arguments are evaluated once at function definition time"

    sub_res = client.post(
        f"/api/v1/assessments/{python_assess['id']}/submit",
        headers=headers,
        json={"answers": answer_map, "time_taken_seconds": 95},
    )
    assert sub_res.status_code == 200
    sub_body = sub_res.json()
    assert sub_body["percentage"] == 100.0
    assert sub_body["passed"] is True
    assert sub_body["self_reported_level"] == "beginner"
    assert sub_body["validated_level"] == "expert"

    # Confirm StudentSkill is now verified
    disc_res = client.get("/api/v1/skills/discovered", headers=headers)
    python_skill = next(s for s in disc_res.json()["skills"] if s["skill_name"] == "Python")
    assert python_skill["validation_status"] == "verified"


def test_github_analyzer_mock_and_token_encryption():
    # Token encryption round-trip
    raw_token = "ghp_example_secret_token_123"
    encrypted = encrypt_github_token(raw_token)
    assert encrypted != raw_token
    assert decrypt_github_token(encrypted) == raw_token

    # Mock GitHub REST API transport
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/users/demo-dev":
            return httpx.Response(
                200,
                json={
                    "login": "demo-dev",
                    "html_url": "https://github.com/demo-dev",
                    "avatar_url": "https://avatars.githubusercontent.com/u/1",
                    "public_repos": 2,
                    "followers": 15,
                },
            )
        if path == "/users/demo-dev/repos":
            return httpx.Response(
                200,
                json=[
                    {
                        "name": "ml-skill-engine",
                        "full_name": "demo-dev/ml-skill-engine",
                        "html_url": "https://github.com/demo-dev/ml-skill-engine",
                        "description": "FastAPI and scikit-learn NLP skill classification API",
                        "language": "Python",
                        "topics": ["machine-learning", "fastapi", "nlp"],
                        "stargazers_count": 5,
                        "forks_count": 2,
                        "size": 450,
                        "fork": False,
                        "pushed_at": "2026-11-10T10:00:00Z",
                    }
                ],
            )
        if path == "/repos/demo-dev/ml-skill-engine/languages":
            return httpx.Response(200, json={"Python": 12000, "SQL": 2000})
        if path == "/repos/demo-dev/ml-skill-engine/contents":
            return httpx.Response(200, json=[{"name": "README.md"}, {"name": "tests"}])
        if path == "/repos/demo-dev/ml-skill-engine/commits":
            return httpx.Response(200, json=[{"sha": "abc"}, {"sha": "def"}])
        return httpx.Response(404)

    report = analyze_github_profile("demo-dev", transport=httpx.MockTransport(handler))
    assert report["github_username"] == "demo-dev"
    assert report["complexity_score"] > 50
    assert "Python" in report["identified_skills"]
    assert "FastAPI" in report["identified_skills"]
    assert "do not directly measure programming ability" in report["limitations_note"].lower()
