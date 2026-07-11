from pydantic import BaseModel, Field, GetJsonSchemaHandler
from pydantic_core import core_schema
from typing import Optional, Any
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

class GoalBase(BaseModel):
    target_amount: float
    current_amount: float = 0.0
    description: str
    deadline: datetime  # ISO format string

class GoalCreate(GoalBase):
    pass

class GoalUpdate(BaseModel):
    target_amount: Optional[float] = None
    current_amount: Optional[float] = None
    description: Optional[str] = None
    deadline: Optional[datetime] = None

class GoalInDBBase(GoalBase):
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
                "target_amount": 5000.0,
                "current_amount": 1500.0,
                "description": "Emergency fund",
                "deadline": "2024-12-31T00:00:00Z",
                "created_at": "2021-06-01T12:00:00Z",
                "updated_at": "2021-06-01T12:00:00Z"
            }
        }
    }

class GoalInDB(GoalInDBBase):
    pass

class Goal(GoalInDBBase):
    pass