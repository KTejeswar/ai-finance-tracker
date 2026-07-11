from fastapi import APIRouter, Depends, HTTPException, status, File, UploadFile
from typing import Dict, Any
from app.services.receipt_service import receipt_service
from app.api.v1.endpoints.dependencies import get_current_active_user
from app.models.user import UserInDB

router = APIRouter()

@router.post("/upload", response_model=Dict[str, Any])
async def upload_receipt(
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Upload a receipt and extract transaction data using OCR.
    """
    # Validate file type
    if not file.content_type.startswith('image/'):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be an image"
        )

    # Process the receipt
    result = await receipt_service.upload_receipt(file)

    return result

@router.post("/parse-transaction", response_model=Dict[str, Any])
async def parse_receipt_to_transaction(
    receipt_data: Dict[str, Any],
    current_user: UserInDB = Depends(get_current_active_user)
):
    """
    Convert parsed receipt data to a transaction (for preview before saving).
    """
    parsed = receipt_data.get("parsed_data", {})

    # Validate required fields
    if not parsed.get("amount") or parsed["amount"] <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or missing amount in receipt"
        )

    # Set default type as expense (most receipts are for expenses)
    transaction_data = {
        "amount": parsed["amount"],
        "category": parsed.get("category", "other"),
        "description": parsed.get("description", "Receipt upload"),
        "date": parsed.get("date"),
        "type": "expense",  # Receipts are typically for expenses
        "receipt_url": receipt_data.get("receipt_url"),
        "notes": f"Extracted from receipt: {receipt_data.get('raw_text', '')[:200]}..."
    }

    return transaction_data