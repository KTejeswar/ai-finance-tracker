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

class NotificationBase(BaseModel):
    type: str  # e.g., budget_alert, spending_warning, goal_completion, system
    title: str
    message: str
    is_read: bool = False

class NotificationCreate(NotificationBase):
    pass

class NotificationUpdate(BaseModel):
    is_read: Optional[bool] = None

class NotificationInDBBase(NotificationBase):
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
                "type": "budget_alert",
                "title": "Budget Exceeded",
                "message": "You have exceeded your food budget for this month.",
                "is_read": False,
                "created_at": "2021-06-01T12:00:00Z",
                "updated_at": "2021-06-01T12:00:00Z"
            }
        }
    }

class NotificationInDB(NotificationInDBBase):
    pass

class Notification(NotificationInDBBase):
    pass