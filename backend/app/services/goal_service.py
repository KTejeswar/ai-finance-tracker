from app.db.mongodb import mongodb
from app.models.goal import GoalCreate, GoalUpdate, GoalInDB
from bson import ObjectId
from typing import List, Optional
from datetime import datetime

class GoalService:
    def __init__(self):
        pass

    @property
    def collection(self):
        return mongodb.db.goals

    async def create_goal(self, goal: GoalCreate, user_id: str) -> GoalInDB:
        goal_dict = goal.dict()
        goal_dict["user_id"] = ObjectId(user_id)
        goal_dict["created_at"] = datetime.utcnow()
        goal_dict["updated_at"] = datetime.utcnow()
        result = await self.collection.insert_one(goal_dict)
        goal_dict["_id"] = result.inserted_id
        return GoalInDB(**goal_dict)

    async def get_goal_by_id(self, goal_id: str, user_id: str) -> Optional[GoalInDB]:
        goal = await self.collection.find_one({
            "_id": ObjectId(goal_id),
            "user_id": ObjectId(user_id)
        })
        if goal:
            return GoalInDB(**goal)
        return None

    async def get_goals_by_user(
        self,
        user_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[GoalInDB]:
        query = {"user_id": ObjectId(user_id)}
        cursor = self.collection.find(query).skip(skip).limit(limit).sort("created_at", -1)
        goals = []
        async for goal in cursor:
            goals.append(GoalInDB(**goal))
        return goals

    async def update_goal(self, goal_id: str, user_id: str, goal_update: GoalUpdate) -> Optional[GoalInDB]:
        goal_dict = goal_update.dict(exclude_unset=True)
        goal_dict["updated_at"] = datetime.utcnow()
        result = await self.collection.update_one(
            {"_id": ObjectId(goal_id), "user_id": ObjectId(user_id)},
            {"$set": goal_dict}
        )
        if result.modified_count:
            return await self.get_goal_by_id(goal_id, user_id)
        return None

    async def delete_goal(self, goal_id: str, user_id: str) -> bool:
        result = await self.collection.delete_one(
            {"_id": ObjectId(goal_id), "user_id": ObjectId(user_id)}
        )
        return result.deleted_count > 0

# Initialize service
goal_service = GoalService()