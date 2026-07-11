from fastapi import APIRouter, Depends, HTTPException, status
from typing import Any
from app.models.user import UserInDB
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.services.dashboard_service import dashboard_service

router = APIRouter()

@router.get("/summary")
async def get_dashboard_summary(
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Get dashboard summary data for the current user.
    """
    summary = await dashboard_service.get_dashboard_summary(str(current_user.id))
    return summary