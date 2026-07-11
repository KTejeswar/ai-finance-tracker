from fastapi import APIRouter, Depends
from typing import Dict, Any
from app.models.user import UserInDB
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.services.transaction_service import transaction_service

router = APIRouter()

@router.get("/summary")
async def get_analytics_summary(
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Get detailed financial analytics summary for the current user.
    """
    # Fetch user transactions (up to 1000 for analytics)
    txs = await transaction_service.get_transactions_by_user(str(current_user.id), limit=1000)
    
    category_totals = {}
    total_income = 0.0
    total_expense = 0.0
    
    for tx in txs:
        if tx.type == "income":
            total_income += tx.amount
        elif tx.type == "expense":
            total_expense += tx.amount
            category_totals[tx.category] = category_totals.get(tx.category, 0.0) + tx.amount
            
    # Grouped by category as a list of dicts for frontend charts
    category_breakdown = [
        {"category": cat, "amount": amt} for cat, amt in category_totals.items()
    ]
    
    return {
        "totalIncome": total_income,
        "totalExpense": total_expense,
        "netSavings": total_income - total_expense,
        "categoryBreakdown": category_breakdown,
        "transactionCount": len(txs)
    }
