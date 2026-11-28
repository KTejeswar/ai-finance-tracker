from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from datetime import datetime, timedelta
from typing import Optional
from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token, verify_password, get_password_hash, verify_token
from app.db.mongodb import mongodb
from app.models.user import UserInDB, User, UserCreate, LoginRequest
from app.api.v1.endpoints.dependencies import get_current_active_user
import uuid
import resend
from pydantic import BaseModel, EmailStr

router = APIRouter()

@router.post("/register", response_model=User, status_code=status.HTTP_201_CREATED)
async def register(user_in: UserCreate):
    normalized_email = user_in.email.strip().lower()
    user = await mongodb.db.users.find_one({"email": normalized_email})
    if user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email already exists in the system.",
        )

    hashed_password = get_password_hash(user_in.password)

    user_dict = {
        "email": normalized_email,
        "full_name": user_in.full_name.strip(),
        "hashed_password": hashed_password,
        "is_active": True,
        "is_superuser": False,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }

    result = await mongodb.db.users.insert_one(user_dict)
    created_user = await mongodb.db.users.find_one({"_id": result.inserted_id})
    return User(**created_user)

async def _process_user_login(email: str, password: str):
    normalized_email = email.strip().lower()
    user = await mongodb.db.users.find_one({"email": normalized_email})
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect email or password")
    if not verify_password(password, user.get("hashed_password", "")):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect email or password")
    if not user.get("is_active", True):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User account is inactive")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(user["_id"])}, expires_delta=access_token_expires
    )
    refresh_token = create_refresh_token(data={"sub": str(user["_id"])})

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(user["_id"]),
            "email": user["email"],
            "full_name": user["full_name"],
            "is_active": user.get("is_active", True),
            "is_superuser": user.get("is_superuser", False)
        }
    }

@router.post("/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    """
    Standard OAuth2 password flow login (form-data).
    """
    return await _process_user_login(email=form_data.username, password=form_data.password)

@router.post("/login/json")
async def login_json(payload: LoginRequest):
    """
    JSON-based login endpoint for clients submitting application/json.
    """
    return await _process_user_login(email=payload.email, password=payload.password)

@router.post("/logout")
async def logout():
    """
    Logout endpoint to invalidate client session.
    """
    return {"msg": "Successfully logged out"}

@router.post("/refresh-token")
async def refresh_token(refresh_token: str):
    user_payload = verify_token(refresh_token)
    if user_payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )
    user_id = user_payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user_id}, expires_delta=access_token_expires
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
    }

@router.get("/me", response_model=User)
async def read_current_user(current_user: UserInDB = Depends(get_current_active_user)):
    return current_user

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    password: str

@router.post("/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    email = request.email.strip().lower()
    user = await mongodb.db.users.find_one({"email": email})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found with this email address."
        )

    reset_token = str(uuid.uuid4())
    # Save code to DB
    await mongodb.db.password_resets.delete_many({"email": email})
    await mongodb.db.password_resets.insert_one({
        "email": email,
        "token": reset_token,
        "expires_at": datetime.utcnow() + timedelta(hours=1)
    })

    # Send email
    if settings.RESEND_API_KEY:
        try:
            resend.api_key = settings.RESEND_API_KEY
            reset_link = f"http://localhost:3000/#reset-password?token={reset_token}"
            
            params = {
                "from": "onboarding@resend.dev",
                "to": [email],
                "subject": "Reset Your FinTrack Password",
                "html": f"""
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #334155;">
                    <h2 style="color: #4f46e5; margin-bottom: 20px; font-weight: 800; tracking-tight;">FinTrack AI Password Reset</h2>
                    <p>Hello,</p>
                    <p>We received a request to reset your password. Click the button below to choose a new password:</p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="{reset_link}" style="background-color: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reset Password</a>
                    </div>
                    <p>If you did not request this reset, you can safely ignore this email.</p>
                    <p>This link is valid for 1 hour.</p>
                    <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 30px;" />
                    <p style="font-size: 11px; color: #94a3b8; text-align: center;">FinTrack AI Analytics Portal</p>
                </div>
                """
            }
            resend.Emails.send(params)
        except Exception as e:
            print(f"Failed to send email via Resend: {str(e)}")
            return {
                "msg": "We encountered an issue sending the email, but you can reset your password directly using this dev-mode link:",
                "reset_link": f"http://localhost:3000/#reset-password?token={reset_token}"
            }
    else:
        # Fallback for dev: return the token in response so they can use it without working email configuration
        return {
            "msg": "Resend API key is not configured. Here is the reset link (development mode fallback)",
            "reset_link": f"http://localhost:3000/#reset-password?token={reset_token}"
        }

    return {"msg": "Password reset link sent to your email address."}

@router.post("/reset-password")
async def reset_password(request: ResetPasswordRequest):
    token = request.token.strip()
    new_password = request.password
    
    if len(new_password) < 8:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password must be at least 8 characters long.")

    reset_entry = await mongodb.db.password_resets.find_one({"token": token})
    if not reset_entry:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")
        
    expires_at = reset_entry.get("expires_at")
    if expires_at and expires_at < datetime.utcnow():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired")

    hashed_password = get_password_hash(new_password)
    
    # Update password in DB
    await mongodb.db.users.update_one(
        {"email": reset_entry["email"]},
        {"$set": {"hashed_password": hashed_password, "updated_at": datetime.utcnow()}}
    )
    
    # Clean up token
    await mongodb.db.password_resets.delete_one({"_id": reset_entry["_id"]})
    
    return {"msg": "Password reset successfully!"}
