from typing import Any, Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    """Base SQLAlchemy declarative class for all ORM models."""


def normalize_database_url(db_url: str) -> str:
    """Ensure generic mysql:// URIs (e.g., from Railway) use the PyMySQL driver."""
    cleaned = db_url.strip()
    if cleaned.startswith("mysql://"):
        return f"mysql+pymysql://{cleaned[len('mysql://'):]}"
    return cleaned


def build_mysql_ssl_connect_args(ssl_mode: str = "", ssl_ca: str = "") -> dict[str, Any]:
    """Translate DB_SSL_MODE and DB_SSL_CA settings into PyMySQL connect_args."""
    mode = ssl_mode.strip().upper()
    ca_path = ssl_ca.strip()

    if mode in {"DISABLED", "OFF", "FALSE"}:
        return {"ssl_disabled": True}

    if mode == "REQUIRED":
        if ca_path:
            return {"ssl_ca": ca_path, "ssl_verify_cert": True}
        return {"ssl": {"check_hostname": False}}

    if mode == "VERIFY_CA":
        args: dict[str, Any] = {"ssl_verify_cert": True}
        if ca_path:
            args["ssl_ca"] = ca_path
        return args

    if mode == "VERIFY_IDENTITY":
        args = {"ssl_verify_cert": True, "ssl_verify_identity": True}
        if ca_path:
            args["ssl_ca"] = ca_path
        return args

    # Default / PREFERRED: validate CA if supplied, otherwise allow PyMySQL graceful TLS negotiation.
    if ca_path:
        return {"ssl_ca": ca_path, "ssl_verify_cert": True}
    return {}


def _build_engine():
    db_url = normalize_database_url(settings.DATABASE_URL)
    connect_args: dict[str, Any] = {}
    engine_kwargs: dict[str, Any] = {"pool_pre_ping": True}

    if db_url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}
    else:
        engine_kwargs["pool_recycle"] = 1800
        if db_url.startswith("mysql"):
            connect_args = build_mysql_ssl_connect_args(
                ssl_mode=settings.DB_SSL_MODE,
                ssl_ca=settings.DB_SSL_CA,
            )

    return create_engine(db_url, connect_args=connect_args, **engine_kwargs)


engine = _build_engine()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and ensure cleanup."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
