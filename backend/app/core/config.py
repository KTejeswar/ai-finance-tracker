from pydantic_settings import BaseSettings
from pydantic import Field
from typing import List
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI-Powered Personal Finance & Expense Prediction System"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Security
    SECRET_KEY: str = Field(default="your-secret-key-here", env="SECRET_KEY")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8  # 8 days
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    ALGORITHM: str = "HS256"

    # Database
    MONGODB_URL: str = Field(default="mongodb://localhost:27017", env="MONGODB_URL")
    DATABASE_NAME: str = Field(default="finance_tracker", env="DATABASE_NAME")

    # Google Gemini API (for AI categorisation)
    GOOGLE_API_KEY: str = Field(default="", env="GOOGLE_API_KEY")

    # Resend Email API (for password reset emails)
    RESEND_API_KEY: str = Field(default="", env="RESEND_API_KEY")

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:5173",
    ]

    model_config = {
        "case_sensitive": True,
        "env_file": str(BASE_DIR / ".env"),
        "extra": "ignore"
    }

settings = Settings()
