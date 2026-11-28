from pydantic import BaseModel, Field, GetJsonSchemaHandler
from pydantic_core import core_schema
from typing import Optional, Any, List, Literal
from datetime import datetime
from bson import ObjectId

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

class BudgetBase(BaseModel):
    amount: float = Field(..., gt=0, description="Budget limit must be greater than zero")
    category: str = Field(..., min_length=1)
    month: int = Field(..., ge=1, le=12)  # 1-12
    year: int = Field(..., ge=2000, le=2100)

class BudgetCreate(BudgetBase):
    pass

class BudgetUpdate(BaseModel):
    amount: Optional[float] = Field(default=None, gt=0)
    category: Optional[str] = Field(default=None, min_length=1)
    month: Optional[int] = Field(default=None, ge=1, le=12)
    year: Optional[int] = Field(default=None, ge=2000, le=2100)

class BudgetInDBBase(BudgetBase):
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
                "amount": 500.0,
                "category": "food",
                "month": 6,
                "year": 2024,
                "created_at": "2021-06-01T12:00:00Z",
                "updated_at": "2021-06-01T12:00:00Z"
            }
        }
    }

class BudgetInDB(BudgetInDBBase):
    pass

class Budget(BudgetInDBBase):
    pass

class BudgetStatusItem(BudgetInDBBase):
    spent: float = 0.0
    remaining: float = 0.0
    percent_used: float = 0.0
    status: Literal["on_track", "warning", "exceeded"] = "on_track"
    daily_burn_rate: float = 0.0
    projected_spend: float = 0.0

class BudgetStatusSummary(BaseModel):
    month: int
    year: int
    days_elapsed: int
    days_in_month: int
    total_budgeted: float = 0.0
    total_spent: float = 0.0
    total_remaining: float = 0.0
    overall_percent_used: float = 0.0
    budgets: List[BudgetStatusItem] = []