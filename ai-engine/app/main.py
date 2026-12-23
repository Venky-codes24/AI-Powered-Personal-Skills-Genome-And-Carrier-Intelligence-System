from fastapi import FastAPI

from app.core.config import ai_settings
from app.routers.ai_routes import router as ai_router

app = FastAPI(
    title=ai_settings.AI_APP_NAME,
    version="0.2.0",
    description="Dedicated Python FastAPI AI/ML & NLP Microservice for SkillGenome AI",
)


@app.get("/health", tags=["Health"])
def health():
    return {
        "status": "ok",
        "service": ai_settings.AI_APP_NAME,
        "environment": ai_settings.AI_ENV,
        "port": ai_settings.AI_PORT,
    }


app.include_router(ai_router, prefix="/ai")
