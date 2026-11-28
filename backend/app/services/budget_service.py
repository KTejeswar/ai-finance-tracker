import calendar
from app.db.mongodb import mongodb
from app.models.budget import (
    BudgetCreate,
    BudgetUpdate,
    BudgetInDB,
    BudgetStatusItem,
    BudgetStatusSummary,
)
from bson import ObjectId
from typing import Dict, List, Optional
from datetime import datetime

class BudgetService:
    def __init__(self):
        pass

    @property
    def collection(self):
        return mongodb.db.budgets

    @property
    def transactions_collection(self):
        return mongodb.db.transactions

    async def create_budget(self, budget: BudgetCreate, user_id: str) -> BudgetInDB:
        budget_dict = budget.dict()
        budget_dict["user_id"] = ObjectId(user_id)
        budget_dict["created_at"] = datetime.utcnow()
        budget_dict["updated_at"] = datetime.utcnow()
        result = await self.collection.insert_one(budget_dict)
        budget_dict["_id"] = result.inserted_id
        return BudgetInDB(**budget_dict)

    async def get_budget_by_id(self, budget_id: str, user_id: str) -> Optional[BudgetInDB]:
        budget = await self.collection.find_one({
            "_id": ObjectId(budget_id),
            "user_id": ObjectId(user_id)
        })
        if budget:
            return BudgetInDB(**budget)
        return None

    async def get_budgets_by_user(
        self,
        user_id: str,
        skip: int = 0,
        limit: int = 100,
        month: Optional[int] = None,
        year: Optional[int] = None
    ) -> List[BudgetInDB]:
        query = {"user_id": ObjectId(user_id)}
        if month:
            query["month"] = month
        if year:
            query["year"] = year

        cursor = self.collection.find(query).skip(skip).limit(limit).sort([("year", -1), ("month", -1)])
        budgets = []
        async for budget in cursor:
            budgets.append(BudgetInDB(**budget))
        return budgets

    async def update_budget(self, budget_id: str, user_id: str, budget_update: BudgetUpdate) -> Optional[BudgetInDB]:
        budget_dict = budget_update.dict(exclude_unset=True)
        budget_dict["updated_at"] = datetime.utcnow()
        result = await self.collection.update_one(
            {"_id": ObjectId(budget_id), "user_id": ObjectId(user_id)},
            {"$set": budget_dict}
        )
        if result.modified_count:
            return await self.get_budget_by_id(budget_id, user_id)
        return None

    async def delete_budget(self, budget_id: str, user_id: str) -> bool:
        result = await self.collection.delete_one(
            {"_id": ObjectId(budget_id), "user_id": ObjectId(user_id)}
        )
        return result.deleted_count > 0

    async def get_budgets_status(self, user_id: str, month: int, year: int) -> BudgetStatusSummary:
        """
        Compute budget utilization, remaining allowance, and monthly burn pacing
        for all budgets in the specified month and year.
        """
        budgets = await self.get_budgets_by_user(user_id=user_id, limit=500, month=month, year=year)

        days_in_month = calendar.monthrange(year, month)[1]
        now = datetime.utcnow()
        if (year, month) == (now.year, now.month):
            days_elapsed = max(now.day, 1)
        elif (year, month) < (now.year, now.month):
            days_elapsed = days_in_month
        else:
            days_elapsed = 0

        start_of_month = datetime(year, month, 1)
        end_of_month = datetime(year, month, days_in_month, 23, 59, 59, 999999)

        spent_by_category: Dict[str, float] = {}
        tx_cursor = self.transactions_collection.find({
            "user_id": ObjectId(user_id),
            "date": {"$gte": start_of_month, "$lte": end_of_month},
        })
        async for tx in tx_cursor:
            tx_type = str(tx.get("type", "")).replace("TransactionType.", "").lower()
            if tx_type != "expense":
                continue
            cat = str(tx.get("category", "other")).replace("TransactionCategory.", "").lower()
            spent_by_category[cat] = spent_by_category.get(cat, 0.0) + float(tx.get("amount", 0.0))

        items: List[BudgetStatusItem] = []
        total_budgeted = 0.0
        total_spent = 0.0

        for b in budgets:
            cat_key = b.category.lower()
            spent = round(spent_by_category.get(cat_key, 0.0), 2)
            limit = float(b.amount)
            remaining = round(limit - spent, 2)
            percent_used = round((spent / limit) * 100, 1) if limit > 0 else 0.0

            if percent_used >= 100.0:
                status_label = "exceeded"
            elif percent_used >= 80.0:
                status_label = "warning"
            else:
                status_label = "on_track"

            daily_burn_rate = round(spent / days_elapsed, 2) if days_elapsed > 0 else 0.0
            projected_spend = (
                round(daily_burn_rate * days_in_month, 2)
                if (year, month) == (now.year, now.month) and days_elapsed > 0
                else spent
            )

            total_budgeted += limit
            total_spent += spent

            items.append(
                BudgetStatusItem(
                    **b.model_dump(by_alias=True),
                    spent=spent,
                    remaining=remaining,
                    percent_used=percent_used,
                    status=status_label,
                    daily_burn_rate=daily_burn_rate,
                    projected_spend=projected_spend,
                )
            )

        total_budgeted = round(total_budgeted, 2)
        total_spent = round(total_spent, 2)
        total_remaining = round(total_budgeted - total_spent, 2)
        overall_percent = round((total_spent / total_budgeted) * 100, 1) if total_budgeted > 0 else 0.0

        return BudgetStatusSummary(
            month=month,
            year=year,
            days_elapsed=days_elapsed,
            days_in_month=days_in_month,
            total_budgeted=total_budgeted,
            total_spent=total_spent,
            total_remaining=total_remaining,
            overall_percent_used=overall_percent,
            budgets=items,
        )

# Initialize service
budget_service = BudgetService()