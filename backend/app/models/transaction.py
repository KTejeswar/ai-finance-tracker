from pydantic import BaseModel, Field, field_validator, model_validator, computed_field
from typing import Optional, Any
from datetime import datetime
from bson import ObjectId
from enum import Enum

class TransactionType(str, Enum):
    INCOME = "income"
    EXPENSE = "expense"

class IncomeCategory(str, Enum):
    SALARY = "salary"
    FREELANCE = "freelance"
    BUSINESS = "business"
    INVESTMENT = "investment"
    RENTAL = "rental"
    GIFT = "gift"
    REFUND = "refund"
    INTEREST = "interest"
    OTHER_INCOME = "other_income"
    OTHER = "other"

class ExpenseCategory(str, Enum):
    FOOD = "food"
    HOUSING = "housing"
    UTILITIES = "utilities"
    TRANSPORTATION = "transportation"
    HEALTHCARE = "healthcare"
    ENTERTAINMENT = "entertainment"
    SHOPPING = "shopping"
    EDUCATION = "education"
    TRAVEL = "travel"
    PERSONAL_CARE = "personal_care"
    DEBT_LOAN = "debt_loan"
    SAVINGS_INVESTMENT = "savings_investment"
    DONATIONS = "donations"
    OTHER_EXPENSE = "other_expense"
    OTHER = "other"

class TransactionCategory(str, Enum):
    # Income Categories
    SALARY = "salary"
    FREELANCE = "freelance"
    BUSINESS = "business"
    INVESTMENT = "investment"
    RENTAL = "rental"
    GIFT = "gift"
    REFUND = "refund"
    INTEREST = "interest"
    OTHER_INCOME = "other_income"

    # Expense Categories
    FOOD = "food"
    HOUSING = "housing"
    UTILITIES = "utilities"
    HEALTHCARE = "healthcare"
    TRANSPORTATION = "transportation"
    ENTERTAINMENT = "entertainment"
    SHOPPING = "shopping"
    EDUCATION = "education"
    TRAVEL = "travel"
    PERSONAL_CARE = "personal_care"
    DEBT_LOAN = "debt_loan"
    SAVINGS_INVESTMENT = "savings_investment"
    DONATIONS = "donations"
    OTHER_EXPENSE = "other_expense"

    # Generic / Fallback
    OTHER = "other"

INCOME_CATEGORIES = {c.value for c in IncomeCategory}
EXPENSE_CATEGORIES = {c.value for c in ExpenseCategory}

class TransactionBase(BaseModel):
    amount: float = Field(..., gt=0, description="Amount must be greater than zero")
    category: TransactionCategory
    description: str = Field(..., min_length=1)
    date: datetime
    type: TransactionType
    receipt_url: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Description cannot be empty")
        return v

    @model_validator(mode="after")
    def validate_category_for_type(self):
        cat_val = self.category.value if hasattr(self.category, "value") else str(self.category)
        tx_type = self.type.value if hasattr(self.type, "value") else str(self.type)
        if tx_type == "income" and cat_val not in INCOME_CATEGORIES:
            raise ValueError(f"Category '{cat_val}' is not a valid income category.")
        if tx_type == "expense" and cat_val not in EXPENSE_CATEGORIES:
            raise ValueError(f"Category '{cat_val}' is not a valid expense category.")
        return self

class TransactionCreate(TransactionBase):
    pass

class TransactionUpdate(BaseModel):
    amount: Optional[float] = Field(None, gt=0)
    category: Optional[TransactionCategory] = None
    description: Optional[str] = None
    date: Optional[datetime] = None
    type: Optional[TransactionType] = None
    receipt_url: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if not v:
                raise ValueError("Description cannot be empty")
        return v

    @model_validator(mode="after")
    def validate_category_for_type(self):
        if self.category is not None and self.type is not None:
            cat_val = self.category.value if hasattr(self.category, "value") else str(self.category)
            tx_type = self.type.value if hasattr(self.type, "value") else str(self.type)
            if tx_type == "income" and cat_val not in INCOME_CATEGORIES:
                raise ValueError(f"Category '{cat_val}' is not a valid income category.")
            if tx_type == "expense" and cat_val not in EXPENSE_CATEGORIES:
                raise ValueError(f"Category '{cat_val}' is not a valid expense category.")
        return self

class TransactionInDBBase(TransactionBase):
    id: str = Field(default="")
    user_id: str = Field(default="")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    @model_validator(mode="before")
    @classmethod
    def normalize_id(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "_id" in data and not data.get("id"):
                data["id"] = str(data["_id"])
            elif "id" in data and not data.get("_id"):
                data["_id"] = str(data["id"])
            if "user_id" in data:
                data["user_id"] = str(data["user_id"])
        return data

    @computed_field
    @property
    def _id(self) -> str:
        return self.id

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
        "arbitrary_types_allowed": True,
        "json_encoders": {ObjectId: str},
    }

class TransactionInDB(TransactionInDBBase):
    pass

class Transaction(TransactionInDBBase):
    pass
