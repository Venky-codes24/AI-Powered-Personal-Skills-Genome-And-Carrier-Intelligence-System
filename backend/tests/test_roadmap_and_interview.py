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
            email="officer_p4@test.edu",
            password_hash=hash_password("Officer@123"),
            full_name="Phase4 Officer",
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


def _register_student(client: TestClient, email: str = "phase4@college.edu") -> dict:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Arjun Mehta",
            "email": email,
            "password": "StrongPassword123",
            "college_name": "NIT Warangal",
            "department": "CSE",
            "graduation_year": 2027,
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    client.post(
        "/api/v1/students/me/skills",
        headers=headers,
        json={
            "skill_name": "Python",
            "category": "Programming Languages",
            "self_reported_level": "intermediate",
        },
    )
    return headers


def test_learning_roadmap_generation_and_progress_tracking(client: TestClient):
    headers = _register_student(client)

    # 1. GET /roadmap/me auto-generates an initial roadmap
    me_res = client.get("/api/v1/roadmap/me", headers=headers)
    assert me_res.status_code == 200
    overview = me_res.json()
    assert overview["active_roadmap"] is not None
    rm = overview["active_roadmap"]
    assert rm["total_steps"] >= 3
    assert rm["completion_percentage"] == 0.0

    # 2. Generate a roadmap for a specific role
    roles_res = client.get("/api/v1/careers/roles", headers=headers)
    target_role = next(r for r in roles_res.json() if r["slug"] == "python-developer")

    gen_res = client.post(
        "/api/v1/roadmap/generate",
        headers=headers,
        json={"role_id": target_role["id"], "weekly_hours": 15},
    )
    assert gen_res.status_code == 200
    py_rm = gen_res.json()
    assert py_rm["job_role_id"] == target_role["id"]
    assert py_rm["total_estimated_hours"] > 0

    # 3. Toggle milestone completion and verify percentage updates
    first_step_id = py_rm["roadmap_steps"][0]["step_id"]
    toggle_res = client.patch(
        f"/api/v1/roadmap/{py_rm['id']}/steps/{first_step_id}",
        headers=headers,
        json={"completed": True},
    )
    assert toggle_res.status_code == 200
    updated_rm = toggle_res.json()
    assert updated_rm["completed_steps"] == 1
    assert updated_rm["completion_percentage"] > 0.0
    assert updated_rm["roadmap_steps"][0]["completed"] is True

    # 4. Delete secondary roadmap
    del_res = client.delete(f"/api/v1/roadmap/{rm['id']}", headers=headers)
    assert del_res.status_code == 204


def test_ai_interview_prep_session_and_feedback(client: TestClient):
    headers = _register_student(client, email="interview@college.edu")

    # 1. Fetch topics & history
    topics_res = client.get("/api/v1/interview/topics", headers=headers)
    assert topics_res.status_code == 200
    assert "Python" in topics_res.json()["topics"]
    assert "Role-Targeted Mix" in topics_res.json()["topics"]

    # 2. Start a 2-question Python intermediate session
    start_res = client.post(
        "/api/v1/interview/sessions/start",
        headers=headers,
        json={"topic": "Python", "difficulty": "intermediate", "questions_count": 2},
    )
    assert start_res.status_code == 200
    session = start_res.json()
    assert session["status"] == "in_progress"
    assert len(session["questions"]) == 2
    # Ideal answer must stay hidden until answered
    assert session["questions"][0]["ideal_answer_summary"] is None

    # 3. Submit a strong technical answer for Q1 and a brief answer for Q2
    q1_id = session["questions"][0]["id"]
    q2_id = session["questions"][1]["id"]

    ans1 = client.post(
        f"/api/v1/interview/sessions/{session['id']}/answer",
        headers=headers,
        json={
            "question_id": q1_id,
            "student_answer": (
                "The GIL is a mutex in CPython allowing one thread to execute Python bytecode at a time. "
                "For I/O-bound tasks, threading and asyncio work well because threads release the GIL while waiting, "
                "whereas CPU-bound workloads should use multiprocessing for true parallelism."
            ),
        },
    )
    assert ans1.status_code == 200
    a1_body = ans1.json()
    assert a1_body["question"]["is_answered"] is True
    assert a1_body["question"]["score"] >= 50.0
    assert a1_body["question"]["ideal_answer_summary"] is not None
    assert a1_body["session_status"] == "in_progress"

    ans2 = client.post(
        f"/api/v1/interview/sessions/{session['id']}/answer",
        headers=headers,
        json={"question_id": q2_id, "student_answer": "idk"},
    )
    assert ans2.status_code == 200
    a2_body = ans2.json()
    assert a2_body["question"]["score"] < 30.0
    assert a2_body["session_status"] == "completed"
    assert a2_body["answered_count"] == 2

    # 4. Verify GET session detail reflects completed status & persisted feedback
    detail_res = client.get(f"/api/v1/interview/sessions/{session['id']}", headers=headers)
    assert detail_res.status_code == 200
    assert detail_res.json()["status"] == "completed"
    assert detail_res.json()["overall_score"] > 0

    # 5. Non-student blocked from student interview & roadmap routes
    off_login = client.post(
        "/api/v1/auth/login",
        json={"email": "officer_p4@test.edu", "password": "Officer@123"},
    )
    officer_headers = {"Authorization": f"Bearer {off_login.json()['access_token']}"}
    assert client.get("/api/v1/roadmap/me", headers=officer_headers).status_code == 403
    assert client.get("/api/v1/interview/topics", headers=officer_headers).status_code == 403
