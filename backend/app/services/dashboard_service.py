from app.db.mongodb import mongodb
from app.models.user import UserInDB
from app.models.transaction import TransactionInDB
from typing import List, Dict, Any
from datetime import datetime, timedelta
from bson import ObjectId
import calendar

class DashboardService:
    def __init__(self):
        pass

    @property
    def users_collection(self):
        return mongodb.db.users

    @property
    def transactions_collection(self):
        return mongodb.db.transactions

    async def get_dashboard_summary(self, user_id: str) -> Dict[str, Any]:
        """
        Get dashboard summary for the user.
        Only returns data belonging to the authenticated user.
        """
        user_oid = ObjectId(user_id)
        now = datetime.utcnow()
        start_of_month = datetime(now.year, now.month, 1)
        end_of_month = datetime(now.year, now.month, calendar.monthrange(now.year, now.month)[1], 23, 59, 59)

        # Fetch current month transactions for this user only
        transactions_cursor = self.transactions_collection.find({
            "user_id": user_oid,
            "date": {"$gte": start_of_month, "$lte": end_of_month}
        })
        transactions = []
        async for tx in transactions_cursor:
            transactions.append(tx)

        # Calculate totals — handle type as string or enum
        total_income = sum(tx["amount"] for tx in transactions if str(tx.get("type", "")).replace("TransactionType.", "") == "income")
        total_expenses = sum(tx["amount"] for tx in transactions if str(tx.get("type", "")).replace("TransactionType.", "") == "expense")
        savings = total_income - total_expenses
        savings_rate = (savings / total_income * 100) if total_income > 0 else 0

        # Get last 6 months for trend analysis
        six_months_ago = now - timedelta(days=6*30)
        six_months_cursor = self.transactions_collection.find({
            "user_id": user_oid,
            "date": {"$gte": six_months_ago, "$lte": now}
        })

        monthly_data = {}
        async for tx in six_months_cursor:
            tx_date = tx.get("date")
            if not tx_date:
                continue
            month_key = tx_date.strftime("%Y-%m")
            if month_key not in monthly_data:
                monthly_data[month_key] = {"income": 0, "expenses": 0}
            tx_type = str(tx.get("type", "")).replace("TransactionType.", "")
            if tx_type == "income":
                monthly_data[month_key]["income"] += tx["amount"]
            else:
                monthly_data[month_key]["expenses"] += tx["amount"]

        sorted_months = sorted(monthly_data.keys())
        income_trend = [{"month": month, "amount": monthly_data[month]["income"]} for month in sorted_months]
        expenses_trend = [{"month": month, "amount": monthly_data[month]["expenses"]} for month in sorted_months]

        # Determine trend
        trend = "stable"
        if len(income_trend) >= 2 and len(expenses_trend) >= 2:
            last_income = income_trend[-1]["amount"]
            prev_income = income_trend[-2]["amount"]
            last_expenses = expenses_trend[-1]["amount"]
            prev_expenses = expenses_trend[-2]["amount"]
            if last_income > prev_income and last_expenses < prev_expenses:
                trend = "up"
            elif last_income < prev_income and last_expenses > prev_expenses:
                trend = "down"

        # Get recent transactions (last 5) for this user only
        recent_cursor = self.transactions_collection.find(
            {"user_id": user_oid}
        ).sort("date", -1).limit(5)
        formatted_recent = []
        async for tx in recent_cursor:
            formatted_recent.append({
                "id": str(tx["_id"]),
                "_id": str(tx["_id"]),
                "amount": tx["amount"],
                "category": str(tx.get("category", "other")).replace("TransactionCategory.", ""),
                "description": tx.get("description", ""),
                "date": tx["date"].isoformat() if tx.get("date") else "",
                "type": str(tx.get("type", "expense")).replace("TransactionType.", "")
            })

        return {
            "financialHealthScore": self._calculate_financial_health_score(total_income, total_expenses, savings_rate),
            "monthlyIncome": total_income,
            "monthlyExpenses": total_expenses,
            "savingsRate": round(savings_rate, 2),
            "trend": trend,
            "recommendations": [],
            "income": income_trend,
            "expenses": expenses_trend,
            "totalIncome": total_income,
            "totalExpenses": total_expenses,
            "savings": savings,
            "recentTransactions": formatted_recent
        }

    def _calculate_financial_health_score(self, income: float, expenses: float, savings_rate: float) -> int:
        if income == 0:
            return 0
        savings_score = min(savings_rate * 2, 100)
        expense_ratio = expenses / income
        expense_score = max(0, 100 - (expense_ratio * 100))
        score = (savings_score * 0.4) + (expense_score * 0.6)
        return int(min(max(score, 0), 100))

# Initialize service
dashboard_service = DashboardService()
