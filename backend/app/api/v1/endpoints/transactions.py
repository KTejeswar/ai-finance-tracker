from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File
from typing import List, Optional, Dict, Any
from datetime import datetime
from app.models.transaction import TransactionCreate, TransactionUpdate, TransactionInDB, TransactionCategory
from app.services.transaction_service import transaction_service
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.models.user import UserInDB
from app.services.csv_service import csv_service

router = APIRouter()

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