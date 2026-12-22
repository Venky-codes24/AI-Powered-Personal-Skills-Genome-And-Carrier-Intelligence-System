from fastapi import APIRouter

from app.api.v1 import (
    admin,
    assessments,
    auth,
    careers,
    genome,
    github,
    industry,
    interview,
    placement,
    resumes,
    roadmap,
    skills,
    students,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(students.router)
api_router.include_router(resumes.router)
api_router.include_router(github.router)
api_router.include_router(skills.router)
api_router.include_router(assessments.router)
api_router.include_router(genome.router)
api_router.include_router(careers.router)
api_router.include_router(industry.router)
api_router.include_router(roadmap.router)
api_router.include_router(interview.router)
api_router.include_router(admin.router)
api_router.include_router(placement.router)
