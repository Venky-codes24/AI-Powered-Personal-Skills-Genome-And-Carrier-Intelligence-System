import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
from app.db.seed import seed_database
from app.db.session import Base, get_db
from app.main import app
from app.models.user import User, UserRole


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
    db.add(
        User(
            email="officer_p3@test.edu",
            password_hash=hash_password("Officer@123"),
            full_name="Phase3 Officer",
            role=UserRole.placement_officer,
            is_active=True,
        )
    )
    db.commit()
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


def _register_student_with_portfolio(client: TestClient, email: str = "phase3@college.edu") -> dict:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Riya Kulkarni",
            "email": email,
            "password": "StrongPassword123",
            "college_name": "NIT Surathkal",
            "department": "CSE AIML",
            "graduation_year": 2027,
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    client.put(
        "/api/v1/students/me/profile",
        headers=headers,
        json={
            "headline": "AI/ML & Python Backend Builder",
            "career_interests": ["AI/ML Engineer", "Python Developer"],
            "preferred_roles": ["AI/ML Engineer"],
        },
    )
    client.post(
        "/api/v1/students/me/skills",
        headers=headers,
        json={
            "skill_name": "Python",
            "category": "Programming Languages",
            "self_reported_level": "advanced",
        },
    )
    client.post(
        "/api/v1/students/me/projects",
        headers=headers,
        json={
            "title": "Churn Prediction ML API",
            "description": "Trained a Random Forest classifier with Python, Pandas, Scikit-learn, and served predictions via FastAPI.",
            "tech_stack": ["Python", "Pandas", "Scikit-learn", "FastAPI"],
        },
    )
    return headers


def test_skill_genome_aggregation_and_recalculation(client: TestClient):
    headers = _register_student_with_portfolio(client)

    recalc = client.post("/api/v1/genome/recalculate", headers=headers)
    assert recalc.status_code == 200
    genome = recalc.json()

    assert genome["total_skills"] >= 4
    assert genome["hidden_skills_count"] >= 2
    assert genome["verified_count"] == 0
    assert genome["overall_genome_score"] > 0
    assert len(genome["categories"]) == 10
    assert len(genome["progress_history"]) >= 1

    skills_by_name = {s["skill_name"]: s for s in genome["skills"]}
    assert "Python" in skills_by_name
    assert "FastAPI" in skills_by_name
    assert len(skills_by_name["Python"]["evidence_items"]) >= 1

    # Verify GET /genome/me matches
    get_res = client.get("/api/v1/genome/me", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["total_skills"] == genome["total_skills"]


def test_skill_gap_and_industry_demand_analyzer(client: TestClient):
    headers = _register_student_with_portfolio(client, email="gaps@college.edu")
    client.post("/api/v1/genome/recalculate", headers=headers)

    roles_res = client.get("/api/v1/careers/roles", headers=headers)
    assert roles_res.status_code == 200
    roles = roles_res.json()
    assert len(roles) >= 5

    ai_role = next(r for r in roles if r["slug"] == "ai-ml-engineer")
    gap_res = client.get(f"/api/v1/careers/skill-gaps?role_id={ai_role['id']}", headers=headers)
    assert gap_res.status_code == 200
    gap_body = gap_res.json()

    assert gap_body["role"]["id"] == ai_role["id"]
    assert gap_body["total_required_skills"] == len(gap_body["gaps"])
    assert gap_body["met_count"] + gap_body["weak_count"] + gap_body["missing_count"] == gap_body["total_required_skills"]
    assert 0 <= gap_body["overall_readiness_pct"] <= 100

    # Ensure missing/weak skills carry actionable suggestions
    for item in gap_body["gaps"]:
        assert item["gap_status"] in {"met", "weak", "missing"}
        assert len(item["actionable_suggestion"]) > 10

    # Industry demand analyzer
    demand_res = client.get("/api/v1/careers/industry-demand", headers=headers)
    assert demand_res.status_code == 200
    demand = demand_res.json()
    assert len(demand["top_roles"]) >= 5
    assert len(demand["top_skills"]) >= 5
    assert len(demand["category_comparison"]) == 10
    assert 0 <= demand["market_coverage_pct"] <= 100


def test_explainable_career_recommendations_and_rbac(client: TestClient):
    headers = _register_student_with_portfolio(client, email="careers@college.edu")
    client.post("/api/v1/genome/recalculate", headers=headers)

    rec_res = client.post("/api/v1/careers/recommendations/generate", headers=headers)
    assert rec_res.status_code == 200
    body = rec_res.json()

    assert body["total_roles_evaluated"] >= 5
    assert len(body["recommendations"]) == body["total_roles_evaluated"]

    top_rec = body["recommendations"][0]
    assert 0 <= top_rec["match_percentage"] <= 100
    assert top_rec["eligibility_status"] in {"ready", "near_ready", "developing"}
    assert len(top_rec["explanation"]) > 20
    assert len(top_rec["improvement_actions"]) >= 1
    assert isinstance(top_rec["evidence_sources"], list)

    # Confirm GET /careers/recommendations returns sorted recommendations
    get_rec = client.get("/api/v1/careers/recommendations", headers=headers)
    assert get_rec.status_code == 200
    assert get_rec.json()["recommendations"][0]["role_title"] == top_rec["role_title"]

    # Non-student role cannot call student-scoped genome/careers endpoints
    off_login = client.post(
        "/api/v1/auth/login",
        json={"email": "officer_p3@test.edu", "password": "Officer@123"},
    )
    officer_headers = {"Authorization": f"Bearer {off_login.json()['access_token']}"}
    assert client.get("/api/v1/genome/me", headers=officer_headers).status_code == 403
    assert client.get("/api/v1/careers/recommendations", headers=officer_headers).status_code == 403
