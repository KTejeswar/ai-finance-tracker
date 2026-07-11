from app.db.mongodb import mongodb
from app.models.user import UserInDB
from app.models.transaction import TransactionInDB, TransactionCategory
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
        """
        # Get current month's transactions
        now = datetime.utcnow()
        start_of_month = datetime(now.year, now.month, 1)
        end_of_month = datetime(now.year, now.month, calendar.monthrange(now.year, now.month)[1], 23, 59, 59)

        # Fetch transactions for the current month
        transactions_cursor = self.transactions_collection.find({
            "user_id": ObjectId(user_id),
            "date": {"$gte": start_of_month, "$lte": end_of_month}
        })
        transactions = [TransactionInDB(**tx) async for tx in transactions_cursor]

        # Calculate totals
        total_income = sum(tx.amount for tx in transactions if tx.type == "income")
        total_expenses = sum(tx.amount for tx in transactions if tx.type == "expense")
        savings = total_income - total_expenses
        savings_rate = (savings / total_income * 100) if total_income > 0 else 0

        # Get last 6 months for trend analysis
        six_months_ago = now - timedelta(days=6*30)
        six_months_transactions_cursor = self.transactions_collection.find({
            "user_id": ObjectId(user_id),
            "date": {"$gte": six_months_ago, "$lte": now}
        })
        six_months_transactions = [TransactionInDB(**tx) async for tx in six_months_transactions_cursor]

        # Group by month for income and expenses
        monthly_data = {}
        for tx in six_months_transactions:
            month_key = tx.date.strftime("%Y-%m")
            if month_key not in monthly_data:
                monthly_data[month_key] = {"income": 0, "expenses": 0}
            if tx.type == "income":
                monthly_data[month_key]["income"] += tx.amount
            else:
                monthly_data[month_key]["expenses"] += tx.amount

        # Convert to list of months sorted by date
        sorted_months = sorted(monthly_data.keys())
        income_trend = [{"month": month, "amount": monthly_data[month]["income"]} for month in sorted_months]
        expenses_trend = [{"month": month, "amount": monthly_data[month]["expenses"]} for month in sorted_months]

        # Determine trend (simplified: compare last two months)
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

        # Get recent transactions (last 5)
        recent_transactions_cursor = self.transactions_collection.find(
            {"user_id": ObjectId(user_id)}
        ).sort("date", -1).limit(5)
        recent_transactions = [TransactionInDB(**tx) async for tx in recent_transactions_cursor]

        # Format recent transactions for frontend
        formatted_recent = []
        for tx in recent_transactions:
            formatted_recent.append({
                "id": str(tx.id),
                "amount": tx.amount,
                "category": tx.category,
                "description": tx.description,
                "date": tx.date.isoformat(),
                "type": tx.type
            })

        # Mock AI recommendations (in a real app, this would come from ML service)
        recommendations = [
            {
                "id": "1",
                "title": "Reduce dining out expenses",
                "description": "You spent 30% more on dining out this month compared to last month. Consider cooking more meals at home.",
                "priority": "high"
            },
            {
                "id": "2",
                "title": "Increase emergency fund",
                "description": "Your emergency fund covers 2.5 months of expenses. Aim for 3-6 months for better financial security.",
                "priority": "medium"
            },
            {
                "id": "3",
                "title": "Review subscription services",
                "description": "You have 5 active subscriptions totaling $45/month. Consider canceling unused ones.",
                "priority": "low"
            }
        ]

        return {
            "financialHealthScore": self._calculate_financial_health_score(total_income, total_expenses, savings_rate),
            "monthlyIncome": total_income,
            "monthlyExpenses": total_expenses,
            "savingsRate": round(savings_rate, 2),
            "trend": trend,
            "recommendations": recommendations,
            "income": income_trend,
            "expenses": expenses_trend,
            "totalIncome": total_income,
            "totalExpenses": total_expenses,
            "savings": savings,
            "recentTransactions": formatted_recent
        }

    def _calculate_financial_health_score(self, income: float, expenses: float, savings_rate: float) -> int:
        """
        Calculate a financial health score based on income, expenses, and savings rate.
        This is a simplified version. In a real app, this would be more sophisticated.
        """
        if income == 0:
            return 0

        # Score components (0-100 each)
        savings_score = min(savings_rate * 2, 100)  # 50% savings rate = 100 points
        expense_ratio = expenses / income
        expense_score = max(0, 100 - (expense_ratio * 100))  # Lower expenses = higher score

        # Weighted average
        score = (savings_score * 0.4) + (expense_score * 0.6)
        return int(min(max(score, 0), 100))

# Initialize service
dashboard_service = DashboardService()