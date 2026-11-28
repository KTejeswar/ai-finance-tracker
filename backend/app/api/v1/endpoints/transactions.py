import os
import re
import httpx
from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from pydantic import BaseModel
from bson import ObjectId
from app.db.mongodb import mongodb
from app.models.transaction import (
    TransactionCreate,
    TransactionUpdate,
    TransactionInDB,
    TransactionCategory,
    TransactionType,
    IncomeCategory,
    ExpenseCategory,
)
from app.services.transaction_service import transaction_service
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.models.user import UserInDB
from app.services.csv_service import csv_service

router = APIRouter()

@router.get("/categories")
async def get_categories():
    """
    Get available income and expense categories.
    """
    return {
        "income": [c.value for c in IncomeCategory],
        "expense": [c.value for c in ExpenseCategory],
    }

@router.post("/", response_model=TransactionInDB, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    transaction_in: TransactionCreate,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Create a new transaction.
    """
    transaction = await transaction_service.create_transaction(transaction_in, str(current_user.id))
    return transaction

@router.get("/", response_model=List[TransactionInDB])
async def read_transactions(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    category: Optional[TransactionCategory] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    transaction_type: Optional[str] = None,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Retrieve transactions for the current user with optional filtering.
    """
    transactions = await transaction_service.get_transactions_by_user(
        user_id=str(current_user.id),
        skip=skip,
        limit=limit,
        category=category.value if category else None,
        start_date=start_date,
        end_date=end_date,
        transaction_type=transaction_type
    )
    return transactions

@router.get("/{transaction_id}", response_model=TransactionInDB)
async def read_transaction(
    transaction_id: str,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Get a specific transaction by ID.
    """
    transaction = await transaction_service.get_transaction_by_id(transaction_id, str(current_user.id))
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return transaction

@router.put("/{transaction_id}", response_model=TransactionInDB)
async def update_transaction(
    transaction_id: str,
    transaction_in: TransactionUpdate,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Update a transaction.
    """
    transaction = await transaction_service.update_transaction(transaction_id, str(current_user.id), transaction_in)
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return transaction

@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transaction(
    transaction_id: str,
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Delete a transaction.
    """
    success = await transaction_service.delete_transaction(transaction_id, str(current_user.id))
    if not success:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return None

@router.post("/import-csv", response_model=List[Dict[str, Any]])
async def import_csv_transactions(
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Import transactions from a CSV file using semantic mapping.
    """
    if not file.filename.endswith('.csv') and not file.filename.endswith('.txt'):
        raise HTTPException(status_code=400, detail="File must be a CSV or text file")
    
    try:
        content = await file.read()
        text_content = content.decode("utf-8")
        transactions = await csv_service.import_csv(text_content, str(current_user.id))
        return transactions
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {str(e)}")

@router.post("/parse-sms", response_model=Dict[str, Any])
async def parse_sms_transaction(
    sms_data: Dict[str, str],
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Parse a transaction SMS alert using regular expressions.
    """
    sms_text = sms_data.get("text")
    if not sms_text:
        raise HTTPException(status_code=400, detail="SMS text is required")
    
    try:
        result = csv_service.parse_sms(sms_text)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse SMS: {str(e)}")


class SmsIngestRequest(BaseModel):
    message: Optional[str] = None
    text: Optional[str] = None
    sender: Optional[str] = None
    received_at: Optional[str] = None


@router.post("/sms-ingest", response_model=Dict[str, Any])
async def ingest_sms_transaction(
    payload: SmsIngestRequest,
    current_user: UserInDB = Depends(get_current_active_user),
):
    """
    Receive an automated SMS (e.g. from Android MacroDroid), filter out OTPs/spam,
    extract amount & direction, auto-categorize via ML service, deduplicate, and save.
    """
    raw_msg = (payload.message or payload.text or "").strip()
    print(f"[SMS-INGEST] user={current_user.email} sender={payload.sender!r} raw_msg={raw_msg!r}")
    if not raw_msg:
        raise HTTPException(status_code=400, detail="SMS message is required")

    lower_msg = raw_msg.lower()

    # 1. Reject OTPs and promotional messages
    otp_or_spam_terms = (
        "otp",
        "one time password",
        "verification code",
        "do not share",
        "cvv",
        "pre-approved",
        "loan offer",
        "apply now",
    )
    if any(term in lower_msg for term in otp_or_spam_terms):
        return {"status": "ignored", "reason": "otp_or_promotional_sms"}

    # 2. Determine transaction type (income vs expense)
    expense_terms = ("debited", "spent", "paid", "withdrawn", "sent", "purchase")
    income_terms = ("credited", "received", "deposited", "refund")

    is_expense = any(term in lower_msg for term in expense_terms)
    is_income = any(term in lower_msg for term in income_terms)

    if not is_expense and not is_income:
        print("[SMS-INGEST] -> ignored: no_transaction_direction_keyword")
        return {"status": "ignored", "reason": "no_transaction_direction_keyword"}

    tx_type = TransactionType.INCOME if (is_income and not is_expense) else TransactionType.EXPENSE

    # 3. Extract INR amount (supports Rs., Rs:, Rs, INR., INR:, ₹)
    amount_match = re.search(r"(?:rs[.:]?|inr[.:]?|₹)\s*([\d,]+(?:\.\d{1,2})?)", lower_msg)
    if not amount_match:
        print("[SMS-INGEST] -> ignored: no_amount_found")
        return {"status": "ignored", "reason": "no_amount_found"}

    try:
        amount = float(amount_match.group(1).replace(",", ""))
    except ValueError:
        return {"status": "ignored", "reason": "invalid_amount"}

    if amount <= 0:
        return {"status": "ignored", "reason": "non_positive_amount"}

    # 4. Extract merchant / description
    desc_match = re.search(
        r"(?:at|to|from|for|info[:\s])\s+([A-Za-z0-9 &._/-]{2,60})",
        raw_msg,
        re.IGNORECASE,
    )
    if desc_match:
        description = desc_match.group(1).strip(" .,-")
    elif payload.sender:
        description = f"SMS from {payload.sender.strip()}"
    else:
        description = raw_msg[:60]

    # 5. Parse date (DD-MM-YYYY / DD/MM/YYYY in SMS, else received_at, else utcnow)
    tx_date = datetime.utcnow()
    date_match = re.search(r"(\d{2})[-/](\d{2})[-/](\d{4})", raw_msg)
    if date_match:
        try:
            day, mon, yr = map(int, date_match.groups())
            tx_date = datetime(yr, mon, day, 12, 0, 0)
        except ValueError:
            pass
    elif payload.received_at:
        try:
            tx_date = datetime.fromisoformat(payload.received_at.replace("Z", "+00:00")).replace(tzinfo=None)
        except ValueError:
            pass

    # 6. Auto-categorize via ML service
    category_val = "other"
    ml_url = os.getenv("ML_SERVICE_URL", "http://localhost:8001")
    try:
        async with httpx.AsyncClient() as client:
            ml_resp = await client.post(
                f"{ml_url}/classify-transaction",
                json={"description": description, "transaction_type": tx_type.value},
                timeout=5.0,
            )
            if ml_resp.status_code == 200:
                predicted = ml_resp.json().get("category", "other")
                valid_set = (
                    {c.value for c in IncomeCategory}
                    if tx_type == TransactionType.INCOME
                    else {c.value for c in ExpenseCategory}
                )
                if predicted in valid_set:
                    category_val = predicted
    except Exception:
        pass

    # 7. Deduplicate within same day for identical amount/type/description
    day_start = datetime(tx_date.year, tx_date.month, tx_date.day, 0, 0, 0)
    day_end = day_start + timedelta(days=1)
    existing = await mongodb.db.transactions.find_one(
        {
            "user_id": ObjectId(str(current_user.id)),
            "amount": amount,
            "type": tx_type.value,
            "description": description,
            "date": {"$gte": day_start, "$lt": day_end},
        }
    )
    if existing:
        return {
            "status": "duplicate_ignored",
            "transaction_id": str(existing["_id"]),
        }

    created = await transaction_service.create_transaction(
        TransactionCreate(
            amount=amount,
            category=TransactionCategory(category_val),
            description=description,
            date=tx_date,
            type=tx_type,
            notes=f"Auto-imported from SMS ({payload.sender or 'Android'})",
        ),
        str(current_user.id),
    )

    return {
        "status": "saved",
        "transaction_id": str(created.id),
        "type": tx_type.value,
        "amount": amount,
        "category": category_val,
        "description": description,
    }
