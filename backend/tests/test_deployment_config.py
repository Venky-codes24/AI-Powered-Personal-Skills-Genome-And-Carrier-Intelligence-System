from app.core.config import Settings
from app.db.session import build_mysql_ssl_connect_args, normalize_database_url


def test_normalize_database_url():
    assert (
        normalize_database_url("mysql://root:secret@tramway.proxy.rlwy.net:12345/railway")
        == "mysql+pymysql://root:secret@tramway.proxy.rlwy.net:12345/railway"
    )
    assert (
        normalize_database_url("mysql+pymysql://root:secret@localhost:3306/skill_genome_db")
        == "mysql+pymysql://root:secret@localhost:3306/skill_genome_db"
    )
    assert (
        normalize_database_url("sqlite:///./skill_genome_dev.db")
        == "sqlite:///./skill_genome_dev.db"
    )


def test_build_mysql_ssl_connect_args():
    assert build_mysql_ssl_connect_args("", "") == {}
    assert build_mysql_ssl_connect_args("PREFERRED", "") == {}
    assert build_mysql_ssl_connect_args("DISABLED", "") == {"ssl_disabled": True}
    assert build_mysql_ssl_connect_args("REQUIRED", "") == {"ssl": {"check_hostname": False}}
    assert build_mysql_ssl_connect_args("REQUIRED", "/etc/secrets/ca.pem") == {
        "ssl_ca": "/etc/secrets/ca.pem",
        "ssl_verify_cert": True,
    }
    assert build_mysql_ssl_connect_args("VERIFY_CA", "/etc/secrets/ca.pem") == {
        "ssl_verify_cert": True,
        "ssl_ca": "/etc/secrets/ca.pem",
    }
    assert build_mysql_ssl_connect_args("VERIFY_IDENTITY", "/etc/secrets/ca.pem") == {
        "ssl_verify_cert": True,
        "ssl_verify_identity": True,
        "ssl_ca": "/etc/secrets/ca.pem",
    }


def test_cors_settings_support_vercel_origins_and_regex():
    cfg = Settings(
        BACKEND_CORS_ORIGINS="https://skillgenome.vercel.app,http://localhost:5173",
        BACKEND_CORS_ORIGIN_REGEX=r"https://.*\.vercel\.app",
    )
    assert cfg.cors_origins == ["https://skillgenome.vercel.app", "http://localhost:5173"]
    assert cfg.BACKEND_CORS_ORIGIN_REGEX == r"https://.*\.vercel\.app"
