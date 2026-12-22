from typing import Optional
from fastapi import APIRouter, Depends, Query

from app.core.deps import get_current_user
from app.models.user import User
from app.services.industry_demand import analyze_industry_demand

router = APIRouter(prefix="/industry", tags=["Industry Demand"])


@router.get("/demand")
def get_industry_demand(
    role: Optional[str] = Query(default=None),
    company: Optional[str] = Query(default=None),
    industry: Optional[str] = Query(default=None),
    location: Optional[str] = Query(default=None),
    experience_level: Optional[str] = Query(default=None),
    _: User = Depends(get_current_user),
):
    """Analyze skill demand across configurable job market dataset with filters."""
    return analyze_industry_demand(
        role=role,
        company=company,
        industry=industry,
        location=location,
        experience_level=experience_level,
    )
