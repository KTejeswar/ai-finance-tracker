from fastapi import APIRouter, Depends
from app.models.user import UserInDB
from app.api.v1.endpoints.dependencies import get_current_active_user

router = APIRouter()

@router.get("/me")
async def get_user_me(current_user: UserInDB = Depends(get_current_active_user)):
    """
    Get details of the current logged-in user.
    """
    return current_user

from pydantic import BaseModel
from app.core.security import get_password_hash, verify_password
from fastapi import HTTPException, status
from app.db.mongodb import mongodb
from datetime import datetime
from bson import ObjectId

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@router.post("/change-password")
async def change_password(
    request: ChangePasswordRequest,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Change the logged-in user's password.
    """
    user_db = await mongodb.db.users.find_one({"_id": ObjectId(current_user.id)})
    if not user_db:
        raise HTTPException(status_code=404, detail="User not found")
        
    if not verify_password(request.current_password, user_db["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect current password"
        )
        
    hashed_password = get_password_hash(request.new_password)
    
    await mongodb.db.users.update_one(
        {"_id": ObjectId(current_user.id)},
        {"$set": {"hashed_password": hashed_password, "updated_at": datetime.utcnow()}}
    )
    
    return {"msg": "Password changed successfully"}
