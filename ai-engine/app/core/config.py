from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class AISettings(BaseSettings):
    AI_APP_NAME: str = "SkillGenome AI/ML Microservice"
    AI_ENV: str = "development"
    AI_PORT: int = 8001
    AI_ENGINE_SECRET: str = "dev-ai-engine-shared-secret-2026"
    MODEL_ARTIFACT_DIR: str = "models"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache
def get_ai_settings() -> AISettings:
    return AISettings()


ai_settings = get_ai_settings()
