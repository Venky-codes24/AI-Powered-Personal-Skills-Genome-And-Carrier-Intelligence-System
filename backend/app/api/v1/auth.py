from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import logging
import smtplib
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user
from app.core.security import (
    create_access_token,
    generate_password_reset_token,
    hash_password,
    hash_reset_token,
    verify_password,
)
from app.db.session import get_db
from app.models.student import StudentProfile
from app.models.user import PasswordResetToken, User, UserRole
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    ResetPasswordResponse,
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
    VerifyResetTokenResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Authentication"])


def _as_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g., from SQLite) to UTC."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _mask_email(email: str) -> str:
    """Mask the local part of an email address for safe UI feedback."""
    local, _, domain = email.partition("@")
    if len(local) <= 2:
        masked_local = local[0] + "*" * max(1, len(local) - 1)
    else:
        masked_local = local[:2] + "*" * min(5, len(local) - 2)
    return f"{masked_local}@{domain}"


def _send_reset_email(
    recipient_email: str,
    full_name: str,
    reset_url: str,
    expires_minutes: int,
) -> bool:
    """Send a password reset email via SMTP when configured; returns True if delivered."""
    if not settings.SMTP_HOST.strip():
        return False

    msg = EmailMessage()
    msg["Subject"] = f"{settings.APP_NAME} — Password Reset Request"
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = recipient_email
    msg.set_content(
        f"Hello {full_name},\n\n"
        f"We received a request to reset your password for {settings.APP_NAME}.\n\n"
        f"Open the link below to choose a new password (valid for {expires_minutes} minutes):\n"
        f"{reset_url}\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n"
    )

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Failed to send password reset email to %s: %s", recipient_email, exc)
        return False


def _validate_reset_token_record(
    db: Session, raw_token: str
) -> tuple[PasswordResetToken, User]:
    """Look up and validate an active, unexpired, single-use password reset token."""
    cleaned = raw_token.strip()
    token_hash = hash_reset_token(cleaned)
    record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash)
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset link or token. Please request a new reset.",
        )
    if record.used_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset token has already been used. Please request a new reset.",
        )
    if _as_utc(record.expires_at) <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset token has expired. Please request a new reset.",
        )

    user = db.query(User).filter(User.id == record.user_id).first()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account is unavailable or deactivated. Contact an administrator.",
        )
    return record, user


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_student(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    """Register a new student account and initialize their StudentProfile."""
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=UserRole.student,
        is_active=True,
    )
    db.add(user)
    db.flush()

    profile = StudentProfile(
        user_id=user.id,
        college_name=payload.college_name,
        department=payload.department,
        graduation_year=payload.graduation_year,
        career_interests=[],
        preferred_roles=[],
    )
    db.add(profile)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role.value)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    """Authenticate any role (student, admin, placement_officer) and return a JWT."""
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is deactivated. Contact an administrator.",
        )

    token = create_access_token(subject=user.id, role=user.role.value)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)):
    """Return the authenticated user's identity and role."""
    return UserResponse.model_validate(current_user)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Initiate a password reset flow for an existing active user without leaking account presence."""
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    expires_minutes = settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES

    generic_message = (
        "If an account with that email exists, password reset instructions have been prepared."
    )

    if user is None or not user.is_active:
        return ForgotPasswordResponse(
            message=generic_message,
            expires_in_minutes=expires_minutes,
            email_sent=False,
        )

    now = datetime.now(timezone.utc)
    # Invalidate prior unused tokens for this user so only the newest token works.
    (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
        .update({"used_at": now}, synchronize_session=False)
    )

    raw_token = generate_password_reset_token()
    reset_record = PasswordResetToken(
        user_id=user.id,
        token_hash=hash_reset_token(raw_token),
        expires_at=now + timedelta(minutes=expires_minutes),
    )
    db.add(reset_record)
    db.commit()

    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
    email_sent = _send_reset_email(
        recipient_email=user.email,
        full_name=user.full_name,
        reset_url=reset_url,
        expires_minutes=expires_minutes,
    )

    is_dev_preview = settings.APP_ENV == "development" and settings.DEBUG and not email_sent
    if is_dev_preview:
        logger.info("Development password reset link for %s: %s", user.email, reset_url)

    return ForgotPasswordResponse(
        message=generic_message,
        expires_in_minutes=expires_minutes,
        email_sent=email_sent,
        dev_reset_token=raw_token if is_dev_preview else None,
        dev_reset_url=reset_url if is_dev_preview else None,
    )


@router.get("/reset-password/verify", response_model=VerifyResetTokenResponse)
def verify_reset_token(
    token: str = Query(..., min_length=16, max_length=256),
    db: Session = Depends(get_db),
):
    """Validate a password reset token before rendering the new-password form."""
    try:
        _, user = _validate_reset_token_record(db, token)
    except HTTPException as exc:
        return VerifyResetTokenResponse(
            valid=False,
            masked_email=None,
            message=str(exc.detail),
        )

    return VerifyResetTokenResponse(
        valid=True,
        masked_email=_mask_email(user.email),
        message="Reset token verified. Enter your new password below.",
    )


@router.post("/reset-password", response_model=ResetPasswordResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Complete a password reset using a valid single-use reset token."""
    record, user = _validate_reset_token_record(db, payload.token)

    user.password_hash = hash_password(payload.new_password)
    record.used_at = datetime.now(timezone.utc)
    db.commit()

    return ResetPasswordResponse(
        message="Your password has been reset successfully. You can now sign in with your new password."
    )
