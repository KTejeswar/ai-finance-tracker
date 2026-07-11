from pydantic import BaseModel, Field, GetJsonSchemaHandler
from pydantic_core import core_schema
from typing import Optional, List, Any
from datetime import datetime
from bson import ObjectId
from enum import Enum
from typing_extensions import Annotated

class PyObjectId(str):
    @classmethod
    def __get_pydantic_core_schema__(cls, _source_type: Any, handler) -> core_schema.CoreSchema:
        return core_schema.no_info_after_validator_function(
            cls.validate,
            core_schema.any_schema(),
        )

    @classmethod
    def __get_pydantic_json_schema__(cls, _schema: core_schema.CoreSchema, handler: GetJsonSchemaHandler) -> dict[str, Any]:
        return handler(_schema)

    @classmethod
    def validate(cls, v):
        if isinstance(v, cls):
            return v
        if isinstance(v, ObjectId):
            return cls(str(v))
        if not ObjectId.is_valid(v):
            raise ValueError("Invalid objectid")
        return cls(str(ObjectId(v)))

class TransactionCategory(str, Enum):
    FOOD = "food"
    HOUSING = "housing"
    UTILITIES = "utilities"
    HEALTHCARE = "healthcare"
    TRANSPORTATION = "transportation"
    ENTERTAINMENT = "entertainment"
    SHOPPING = "shopping"
    EDUCATION = "education"
    TRAVEL = "travel"
    OTHER = "other"
    SALARY = "salary"
    FREELANCE = "freelance"
    INVESTMENT = "investment"
    BUSINESS = "business"
    GIFT = "gift"

class TransactionBase(BaseModel):
    amount: float
    category: TransactionCategory
    description: str
    date: datetime
    type: str  # income or expense
    receipt_url: Optional[str] = None
    notes: Optional[str] = None

class TransactionCreate(TransactionBase):
    pass

class TransactionUpdate(BaseModel):
    amount: Optional[float] = None
    category: Optional[TransactionCategory] = None
    description: Optional[str] = None
    date: Optional[datetime] = None
    type: Optional[str] = None
    receipt_url: Optional[str] = None
    notes: Optional[str] = None

class TransactionInDBBase(TransactionBase):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    user_id: PyObjectId
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = {
        "validate_by_name": True,
        "arbitrary_types_allowed": True,
        "json_encoders": {ObjectId: str},
        "json_schema_extra": {
            "example": {
                "_id": "60c72b2f9b1d8e001c8a4e3b",
                "user_id": "60c72b2f9b1d8e001c8a4e3a",
                "amount": 25.50,
                "category": "food",
                "description": "Lunch at restaurant",
                "date": "2021-06-01T12:00:00Z",
                "type": "expense",
                "receipt_url": "https://example.com/receipt.jpg",
                "notes": "Business lunch",
                "created_at": "2021-06-01T12:00:00Z",
                "updated_at": "2021-06-01T12:00:00Z"
            }
        }
    }

class TransactionInDB(TransactionInDBBase):
    pass

class Transaction(TransactionInDBBase):
    pass