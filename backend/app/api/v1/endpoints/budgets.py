from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import List, Optional
from app.models.budget import BudgetCreate, BudgetUpdate, BudgetInDB, BudgetStatusSummary
from app.services.budget_service import budget_service
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.models.user import UserInDB

router = APIRouter()

@router.post("/", response_model=BudgetInDB, status_code=status.HTTP_201_CREATED)
async def create_budget(
    budget_in: BudgetCreate,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Create a new budget.
    """
    budget = await budget_service.create_budget(budget_in, str(current_user.id))
    return budget

@router.get("/", response_model=List[BudgetInDB])
async def read_budgets(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    month: Optional[int] = None,
    year: Optional[int] = None,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Retrieve budgets for the current user with optional filtering.
    """
    budgets = await budget_service.get_budgets_by_user(
        user_id=str(current_user.id),
        skip=skip,
        limit=limit,
        month=month,
        year=year
    )
    return budgets

@router.get("/status", response_model=BudgetStatusSummary)
async def read_budget_status(
    month: Optional[int] = Query(default=None, ge=1, le=12),
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Retrieve budgets for a month/year enriched with actual category spend, remaining balance, and pacing.
    """
    now = datetime.utcnow()
    target_month = month if month is not None else now.month
    target_year = year if year is not None else now.year
    return await budget_service.get_budgets_status(
        user_id=str(current_user.id),
        month=target_month,
        year=target_year,
    )

@router.get("/{budget_id}", response_model=BudgetInDB)
async def read_budget(
    budget_id: str,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Get a specific budget by ID.
    """
    budget = await budget_service.get_budget_by_id(budget_id, str(current_user.id))
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
    return budget

@router.put("/{budget_id}", response_model=BudgetInDB)
async def update_budget(
    budget_id: str,
    budget_in: BudgetUpdate,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Update a budget.
    """
    budget = await budget_service.update_budget(budget_id, str(current_user.id), budget_in)
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
    return budget

@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_budget(
    budget_id: str,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Delete a budget.
    """
    success = await budget_service.delete_budget(budget_id, str(current_user.id))
    if not success:
        raise HTTPException(status_code=404, detail="Budget not found")
    return None