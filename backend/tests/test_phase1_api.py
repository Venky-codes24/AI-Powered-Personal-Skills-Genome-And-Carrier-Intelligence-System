import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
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

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    # Seed admin and placement officer accounts for RBAC verification
    db = TestingSessionLocal()
    db.add_all(
        [
            User(
                email="admin@test.edu",
                password_hash=hash_password("Admin@123"),
                full_name="Test Admin",
                role=UserRole.admin,
                is_active=True,
            ),
            User(
                email="officer@test.edu",
                password_hash=hash_password("Officer@123"),
                full_name="Test Officer",
                role=UserRole.placement_officer,
                is_active=True,
            ),
        ]
    )
    db.commit()
    db.close()

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_health_endpoint(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_student_registration_login_and_profile_flow(client: TestClient):
    # 1. Register student
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Ananya Verma",
            "email": "ananya@college.edu",
            "password": "StrongPassword123",
            "college_name": "NIT Trichy",
            "department": "CSE AIML",
            "graduation_year": 2027,
        },
    )
    assert reg_res.status_code == 201
    token = reg_res.json()["access_token"]
    assert reg_res.json()["user"]["role"] == "student"

    # 2. Duplicate registration returns 409
    dup_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Ananya Duplicate",
            "email": "ananya@college.edu",
            "password": "StrongPassword123",
        },
    )
    assert dup_res.status_code == 409

    headers = {"Authorization": f"Bearer {token}"}

    # 3. Verify /me and update profile
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "ananya@college.edu"

    upd_res = client.put(
        "/api/v1/students/me/profile",
        headers=headers,
        json={
            "phone_number": "+91 9876501234",
            "cgpa": 8.95,
            "headline": "AIML Engineer in Training",
            "career_interests": ["AI/ML Engineer", "Python Developer"],
            "github_url": "https://github.com/ananya-dev",
        },
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["cgpa"] == 8.95

    # 4. Add skill and project and verify dashboard updates
    skill_res = client.post(
        "/api/v1/students/me/skills",
        headers=headers,
        json={
            "skill_name": "Python",
            "category": "Programming Languages",
            "self_reported_level": "advanced",
        },
    )
    assert skill_res.status_code == 201
    assert skill_res.json()["validation_status"] == "self_reported"

    proj_res = client.post(
        "/api/v1/students/me/projects",
        headers=headers,
        json={
            "title": "Resume NLP Parser",
            "description": "Built a FastAPI and spaCy service to extract skills from resumes.",
            "tech_stack": ["Python", "FastAPI", "spaCy"],
        },
    )
    assert proj_res.status_code == 201

    dash_res = client.get("/api/v1/students/me/dashboard", headers=headers)
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert dash["total_identified_skills"] == 1
    assert dash["projects_count"] == 1
    assert dash["overall_genome_score"] > 0


def test_role_based_access_control(client: TestClient):
    # Register student
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Rahul Singh",
            "email": "rahul@college.edu",
            "password": "StrongPassword123",
        },
    )
    student_headers = {"Authorization": f"Bearer {reg_res.json()['access_token']}"}

    # Student blocked from admin & placement endpoints
    assert client.get("/api/v1/admin/overview", headers=student_headers).status_code == 403
    assert client.get("/api/v1/placement/students", headers=student_headers).status_code == 403

    # Placement officer login
    off_login = client.post(
        "/api/v1/auth/login",
        json={"email": "officer@test.edu", "password": "Officer@123"},
    )
    assert off_login.status_code == 200
    officer_headers = {"Authorization": f"Bearer {off_login.json()['access_token']}"}

    assert client.get("/api/v1/placement/students", headers=officer_headers).status_code == 200
    assert client.get("/api/v1/admin/overview", headers=officer_headers).status_code == 403

    # Admin login
    adm_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@test.edu", "password": "Admin@123"},
    )
    assert adm_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {adm_login.json()['access_token']}"}
    assert client.get("/api/v1/admin/overview", headers=admin_headers).status_code == 200
    assert client.get("/api/v1/placement/students", headers=admin_headers).status_code == 200
