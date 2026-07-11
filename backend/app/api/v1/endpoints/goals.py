from fastapi import APIRouter, Depends, HTTPException, status
from typing import List
from app.models.user import UserInDB
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.models.goal import GoalCreate, GoalUpdate, GoalInDB
from app.services.goal_service import goal_service

router = APIRouter()

@router.post("/", response_model=GoalInDB, status_code=status.HTTP_201_CREATED)
async def create_goal(
    goal: GoalCreate,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Create a new financial goal.
    """
    return await goal_service.create_goal(goal, str(current_user.id))

@router.get("/", response_model=List[GoalInDB])
async def get_goals(
    skip: int = 0,
    limit: int = 100,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Get all financial goals for the current user.
    """
    return await goal_service.get_goals_by_user(str(current_user.id), skip=skip, limit=limit)

@router.get("/{goal_id}", response_model=GoalInDB)
async def get_goal(
    goal_id: str,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Get a specific financial goal by ID.
    """
    goal = await goal_service.get_goal_by_id(goal_id, str(current_user.id))
    if not goal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found"
        )
    return goal

@router.put("/{goal_id}", response_model=GoalInDB)
async def update_goal(
    goal_id: str,
    goal_update: GoalUpdate,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Update a financial goal.
    """
    goal = await goal_service.update_goal(goal_id, str(current_user.id), goal_update)
    if not goal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found or not modified"
        )
    return goal

@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_goal(
    goal_id: str,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Delete a financial goal.
    """
    deleted = await goal_service.delete_goal(goal_id, str(current_user.id))
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found"
        )
    return None
