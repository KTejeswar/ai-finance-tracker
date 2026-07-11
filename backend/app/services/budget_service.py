from app.db.mongodb import mongodb
from app.models.budget import BudgetCreate, BudgetUpdate, BudgetInDB
from bson import ObjectId
from typing import List, Optional
from datetime import datetime

class BudgetService:
    def __init__(self):
        pass

    @property
    def collection(self):
        return mongodb.db.budgets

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

# Initialize service
budget_service = BudgetService()