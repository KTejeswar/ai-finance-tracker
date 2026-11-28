import asyncio
import os
from datetime import datetime
from typing import Any, Dict, List, Optional

import httpx
from bson import ObjectId
from fastapi import APIRouter, Body, Depends, HTTPException, Query, status

from app.api.v1.endpoints.dependencies import get_current_active_user
from app.db.mongodb import mongodb
from app.models.user import UserInDB
from app.services.budget_service import budget_service

router = APIRouter()

ML_SERVICE_URL = os.getenv("ML_SERVICE_URL", "http://localhost:8001")


async def _proxy_ml(path: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    """Forward a JSON payload to the ML microservice and normalize error handling."""
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{ML_SERVICE_URL}{path}",
                json=payload,
                timeout=30.0,
            )
            if response.status_code != 200:
                detail = "Error in ML service"
                try:
                    detail = response.json().get("detail", detail)
                except Exception:
                    pass
                raise HTTPException(status_code=response.status_code, detail=detail)
            return response.json()
        except httpx.RequestError as e:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Error connecting to ML service: {str(e)}",
            )


async def _fetch_user_ml_transactions(user_id: str, limit: int = 1000) -> List[Dict[str, Any]]:
    """Load the authenticated user's transactions from MongoDB formatted for ml-service."""
    cursor = (
        mongodb.db.transactions.find({"user_id": ObjectId(user_id)})
        .sort("date", -1)
        .limit(limit)
    )
    items: List[Dict[str, Any]] = []
    async for tx in cursor:
        tx_date = tx.get("date")
        iso_date = (
            tx_date.isoformat()
            if isinstance(tx_date, datetime)
            else str(tx_date or datetime.utcnow().isoformat())
        )
        items.append(
            {
                "amount": float(tx.get("amount", 0.0)),
                "category": str(tx.get("category", "other"))
                .replace("TransactionCategory.", "")
                .lower(),
                "description": str(tx.get("description", "")),
                "date": iso_date,
                "type": str(tx.get("type", "expense"))
                .replace("TransactionType.", "")
                .lower(),
            }
        )
    return items


async def _fetch_user_budget_dicts(user_id: str) -> List[Dict[str, Any]]:
    """Fetch current month's budget utilization for AI context."""
    now = datetime.utcnow()
    summary = await budget_service.get_budgets_status(
        user_id=user_id, month=now.month, year=now.year
    )
    return [
        {
            "category": b.category,
            "amount": b.amount,
            "spent": b.spent,
            "percent_used": b.percent_used,
            "status": b.status,
        }
        for b in summary.budgets
    ]


async def _enrich_with_user_transactions(
    request: Dict[str, Any], user_id: str
) -> Dict[str, Any]:
    """Ensure user_id and transactions are populated from MongoDB when not provided."""
    payload = dict(request)
    payload.setdefault("user_id", user_id)
    if not payload.get("transactions"):
        payload["transactions"] = await _fetch_user_ml_transactions(user_id)
    return payload


@router.post("/predict-expenses")
async def predict_expenses(
    request: Dict[str, Any] = Body(default={}),
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Proxy to ML service for monthly expense prediction."""
    payload = await _enrich_with_user_transactions(request, str(current_user.id))
    return await _proxy_ml("/predict-expenses", payload)


@router.post("/predict-category")
async def predict_category_spending(
    request: Dict[str, Any] = Body(default={}),
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Proxy to ML service for per-category expense prediction."""
    now = datetime.utcnow()
    payload = await _enrich_with_user_transactions(request, str(current_user.id))
    payload.setdefault("month", now.month)
    payload.setdefault("year", now.year)
    return await _proxy_ml("/predict-category", payload)


@router.post("/financial-health")
async def calculate_financial_health(
    request: Dict[str, Any] = Body(default={}),
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Proxy to ML service for financial health scoring."""
    payload = await _enrich_with_user_transactions(request, str(current_user.id))
    return await _proxy_ml("/financial-health", payload)


@router.post("/ai-recommendations")
async def get_ai_recommendations(
    request: Dict[str, Any] = Body(default={}),
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Proxy to ML service for personalized INR financial recommendations."""
    user_id = str(current_user.id)
    payload = await _enrich_with_user_transactions(request, user_id)
    if "budgets" not in payload:
        payload["budgets"] = await _fetch_user_budget_dicts(user_id)
    return await _proxy_ml("/ai-recommendations", payload)


@router.post("/classify-transaction")
async def classify_transaction(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Proxy to ML service for single-transaction description categorization."""
    return await _proxy_ml("/classify-transaction", request)


@router.post("/categorize")
async def categorize_transaction(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Alias for single-transaction auto-categorization."""
    return await _proxy_ml("/classify-transaction", request)


@router.post("/categorize-batch")
async def categorize_batch(
    request: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Proxy to ML service for bulk transaction categorization (e.g. SMS/CSV import)."""
    return await _proxy_ml("/classify-batch", request)


@router.get("/suggest-budgets")
async def suggest_budgets(
    savings_target_pct: float = Query(default=0.20, ge=0.0, le=0.80),
    monthly_income: Optional[float] = Query(default=None, gt=0),
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Generate AI-suggested monthly category budgets from the user's MongoDB history."""
    user_id = str(current_user.id)
    transactions = await _fetch_user_ml_transactions(user_id)
    payload: Dict[str, Any] = {
        "user_id": user_id,
        "transactions": transactions,
        "savings_target_pct": savings_target_pct,
    }
    if monthly_income is not None:
        payload["monthly_income"] = monthly_income
    return await _proxy_ml("/suggest-budgets", payload)


@router.get("/anomalies")
async def get_spending_anomalies(
    current_user: UserInDB = Depends(get_current_active_user),
):
    """Detect unusual expenses and category spending spikes for the current user."""
    user_id = str(current_user.id)
    transactions = await _fetch_user_ml_transactions(user_id)
    return await _proxy_ml("/detect-anomalies", {"user_id": user_id, "transactions": transactions})


@router.get("/insights")
async def get_ai_insights(
    months_to_predict: int = Query(default=3, ge=1, le=6),
    current_user: UserInDB = Depends(get_current_active_user),
):
    """
    Aggregate ML forecast, anomaly alerts, financial health, and AI recommendations
    for the authenticated user in a single call.
    """
    user_id = str(current_user.id)
    transactions, budgets = await asyncio.gather(
        _fetch_user_ml_transactions(user_id),
        _fetch_user_budget_dicts(user_id),
    )

    forecast_task = _proxy_ml(
        "/predict-expenses",
        {
            "user_id": user_id,
            "transactions": transactions,
            "months_to_predict": months_to_predict,
        },
    )
    anomalies_task = _proxy_ml(
        "/detect-anomalies",
        {"user_id": user_id, "transactions": transactions},
    )
    health_task = _proxy_ml(
        "/financial-health",
        {"user_id": user_id, "transactions": transactions},
    )
    recs_task = _proxy_ml(
        "/ai-recommendations",
        {"user_id": user_id, "transactions": transactions, "budgets": budgets},
    )

    forecast, anomalies, financial_health, recommendations = await asyncio.gather(
        forecast_task, anomalies_task, health_task, recs_task
    )

    return {
        "transaction_count": len(transactions),
        "forecast": forecast,
        "anomalies": anomalies,
        "financial_health": financial_health,
        "recommendations": recommendations,
    }
