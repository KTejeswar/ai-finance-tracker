from fastapi import APIRouter, Depends, HTTPException, status
from typing import Dict, Any
import httpx
import os
from app.core.config import settings
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.models.user import UserInDB

router = APIRouter()

# URL for the ML service
ML_SERVICE_URL = os.getenv("ML_SERVICE_URL", "http://localhost:8001")

@router.post("/predict-expenses")
async def predict_expenses(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Proxy to ML service for expense prediction.
    """
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{ML_SERVICE_URL}/predict-expenses",
                json=request,
                timeout=30.0
            )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=response.json().get("detail", "Error in ML service")
                )
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Error connecting to ML service: {str(e)}"
            )

@router.post("/predict-category")
async def predict_category_spending(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Proxy to ML service for category prediction.
    """
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{ML_SERVICE_URL}/predict-category",
                json=request,
                timeout=30.0
            )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=response.json().get("detail", "Error in ML service")
                )
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Error connecting to ML service: {str(e)}"
            )

@router.post("/financial-health")
async def calculate_financial_health(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Proxy to ML service for financial health scoring.
    """
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{ML_SERVICE_URL}/financial-health",
                json=request,
                timeout=30.0
            )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=response.json().get("detail", "Error in ML service")
                )
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Error connecting to ML service: {str(e)}"
            )

@router.post("/ai-recommendations")
async def get_ai_recommendations(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Proxy to ML service for AI recommendations.
    """
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{ML_SERVICE_URL}/ai-recommendations",
                json=request,
                timeout=30.0
            )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=response.json().get("detail", "Error in ML service")
                )
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Error connecting to ML service: {str(e)}"
            )

@router.post("/classify-transaction")
async def classify_transaction(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Proxy to ML service for transaction semantic classification.
    """
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{ML_SERVICE_URL}/classify-transaction",
                json=request,
                timeout=30.0
            )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=response.json().get("detail", "Error in ML service")
                )
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Error connecting to ML service: {str(e)}"
            )