from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.security import hash_password, hash_reset_token
from app.db.session import Base, get_db
from app.main import app
from app.models.user import PasswordResetToken, User, UserRole


@pytest.fixture()
def test_env():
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

    db = TestingSessionLocal()
    db.add_all(
        [
            User(
                email="student@test.edu",
                password_hash=hash_password("OldPassword123"),
                full_name="Test Student",
                role=UserRole.student,
                is_active=True,
            ),
            User(
                email="inactive@test.edu",
                password_hash=hash_password("OldPassword123"),
                full_name="Inactive Student",
                role=UserRole.student,
                is_active=False,
            ),
        ]
    )
    db.commit()
    db.close()

    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_forgot_and_reset_password_full_flow(test_env, monkeypatch):
    client, _ = test_env
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "DEBUG", True)
    monkeypatch.setattr(settings, "SMTP_HOST", "")

    # 1. Request password reset for existing user (case-insensitive email)
    forgot_res = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "  Student@Test.edu "},
    )
    assert forgot_res.status_code == 200
    body = forgot_res.json()
    assert body["dev_reset_token"]
    assert "/reset-password?token=" in body["dev_reset_url"]
    token = body["dev_reset_token"]

    # 2. Verify token endpoint confirms validity and masks email
    verify_res = client.get("/api/v1/auth/reset-password/verify", params={"token": token})
    assert verify_res.status_code == 200
    verify_data = verify_res.json()
    assert verify_data["valid"] is True
    assert verify_data["masked_email"] == "st*****@test.edu"

    # 3. Complete password reset
    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "NewStrongPassword456"},
    )
    assert reset_res.status_code == 200

    # 4. Old password no longer works
    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@test.edu", "password": "OldPassword123"},
    )
    assert old_login.status_code == 401

    # 5. New password works
    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@test.edu", "password": "NewStrongPassword456"},
    )
    assert new_login.status_code == 200
    assert new_login.json()["user"]["email"] == "student@test.edu"

    # 6. Token is single-use and cannot be replayed
    reuse_verify = client.get("/api/v1/auth/reset-password/verify", params={"token": token})
    assert reuse_verify.status_code == 200
    assert reuse_verify.json()["valid"] is False

    reuse_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "AnotherPassword789"},
    )
    assert reuse_res.status_code == 400


def test_forgot_password_hides_nonexistent_and_inactive_accounts(test_env, monkeypatch):
    client, _ = test_env
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "DEBUG", True)

    missing_res = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "nobody@test.edu"},
    )
    assert missing_res.status_code == 200
    assert missing_res.json()["dev_reset_token"] is None
    assert missing_res.json()["dev_reset_url"] is None

    inactive_res = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "inactive@test.edu"},
    )
    assert inactive_res.status_code == 200
    assert inactive_res.json()["dev_reset_token"] is None


def test_forgot_password_omits_dev_token_in_production(test_env, monkeypatch):
    client, _ = test_env
    monkeypatch.setattr(settings, "APP_ENV", "production")
    monkeypatch.setattr(settings, "DEBUG", False)

    res = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "student@test.edu"},
    )
    assert res.status_code == 200
    assert res.json()["dev_reset_token"] is None
    assert res.json()["dev_reset_url"] is None


def test_second_reset_request_invalidates_previous_token(test_env, monkeypatch):
    client, _ = test_env
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "DEBUG", True)
    monkeypatch.setattr(settings, "SMTP_HOST", "")

    first_res = client.post("/api/v1/auth/forgot-password", json={"email": "student@test.edu"})
    first_token = first_res.json()["dev_reset_token"]

    second_res = client.post("/api/v1/auth/forgot-password", json={"email": "student@test.edu"})
    second_token = second_res.json()["dev_reset_token"]

    assert first_token != second_token

    # First token should now fail
    first_attempt = client.post(
        "/api/v1/auth/reset-password",
        json={"token": first_token, "new_password": "UpdatedPassword123"},
    )
    assert first_attempt.status_code == 400

    # Second token should succeed
    second_attempt = client.post(
        "/api/v1/auth/reset-password",
        json={"token": second_token, "new_password": "UpdatedPassword123"},
    )
    assert second_attempt.status_code == 200


def test_expired_token_and_short_password_rejected(test_env, monkeypatch):
    client, SessionLocal = test_env
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "DEBUG", True)
    monkeypatch.setattr(settings, "SMTP_HOST", "")

    res = client.post("/api/v1/auth/forgot-password", json={"email": "student@test.edu"})
    token = res.json()["dev_reset_token"]

    # Force expiration in DB
    db = SessionLocal()
    record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == hash_reset_token(token))
        .first()
    )
    record.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    db.close()

    verify_res = client.get("/api/v1/auth/reset-password/verify", params={"token": token})
    assert verify_res.status_code == 200
    assert verify_res.json()["valid"] is False
    assert "expired" in verify_res.json()["message"].lower()

    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "NewStrongPassword456"},
    )
    assert reset_res.status_code == 400

    # Short password rejected by schema validation
    short_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "short"},
    )
    assert short_res.status_code == 422
