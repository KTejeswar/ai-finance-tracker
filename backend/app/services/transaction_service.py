from app.db.mongodb import mongodb
from app.models.transaction import TransactionInDB, TransactionCreate, TransactionUpdate
from bson import ObjectId
from typing import List, Optional
from datetime import datetime

class TransactionService:
    def __init__(self):
        pass

    @property
    def collection(self):
        return mongodb.db.transactions

    async def create_transaction(self, transaction: TransactionCreate, user_id: str) -> TransactionInDB:
        transaction_dict = transaction.model_dump()
        transaction_dict["user_id"] = ObjectId(user_id)
        transaction_dict["created_at"] = datetime.utcnow()
        transaction_dict["updated_at"] = datetime.utcnow()
        if hasattr(transaction_dict.get("type"), "value"):
            transaction_dict["type"] = transaction_dict["type"].value
        if hasattr(transaction_dict.get("category"), "value"):
            transaction_dict["category"] = transaction_dict["category"].value
        result = await self.collection.insert_one(transaction_dict)
        transaction_dict["_id"] = result.inserted_id
        return TransactionInDB(**transaction_dict)

    async def get_transaction_by_id(self, transaction_id: str, user_id: str) -> Optional[TransactionInDB]:
        try:
            oid = ObjectId(transaction_id)
        except Exception:
            return None
        transaction = await self.collection.find_one({
            "_id": oid,
            "user_id": ObjectId(user_id)
        })
        if transaction:
            return TransactionInDB(**transaction)
        return None

    async def get_transactions_by_user(
        self,
        user_id: str,
        skip: int = 0,
        limit: int = 100,
        category: Optional[str] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        transaction_type: Optional[str] = None
    ) -> List[TransactionInDB]:
        query = {"user_id": ObjectId(user_id)}
        if category:
            query["category"] = category
        if start_date or end_date:
            query["date"] = {}
            if start_date:
                query["date"]["$gte"] = start_date
            if end_date:
                query["date"]["$lte"] = end_date
        if transaction_type:
            query["type"] = transaction_type

        cursor = self.collection.find(query).skip(skip).limit(limit).sort("date", -1)
        transactions = []
        async for transaction in cursor:
            transactions.append(TransactionInDB(**transaction))
        return transactions

    async def update_transaction(self, transaction_id: str, user_id: str, transaction_update: TransactionUpdate) -> Optional[TransactionInDB]:
        try:
            oid = ObjectId(transaction_id)
        except Exception:
            return None
        transaction_dict = transaction_update.model_dump(exclude_unset=True)
        if not transaction_dict:
            return await self.get_transaction_by_id(transaction_id, user_id)

        if hasattr(transaction_dict.get("type"), "value"):
            transaction_dict["type"] = transaction_dict["type"].value
        if hasattr(transaction_dict.get("category"), "value"):
            transaction_dict["category"] = transaction_dict["category"].value
        transaction_dict["updated_at"] = datetime.utcnow()
        result = await self.collection.update_one(
            {"_id": oid, "user_id": ObjectId(user_id)},
            {"$set": transaction_dict}
        )
        if result.matched_count > 0:
            return await self.get_transaction_by_id(transaction_id, user_id)
        return None

    async def delete_transaction(self, transaction_id: str, user_id: str) -> bool:
        try:
            oid = ObjectId(transaction_id)
        except Exception:
            return False
        result = await self.collection.delete_one(
            {"_id": oid, "user_id": ObjectId(user_id)}
        )
        return result.deleted_count > 0

# Initialize service
transaction_service = TransactionService()
