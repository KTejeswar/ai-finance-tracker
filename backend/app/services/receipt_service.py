import cloudinary
import cloudinary.uploader
from pytesseract import image_to_string
from PIL import Image
import os
import re
from datetime import datetime
from typing import Dict, Any

# Configure Cloudinary
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
)

class ReceiptService:
    def __init__(self):
        pass

    async def upload_receipt(self, file) -> Dict[str, Any]:
        """
        Upload a receipt image to Cloudinary and extract transaction data using OCR.
        """
        # Upload to Cloudinary with fallback
        image_url = None
        try:
            cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME")
            api_key = os.getenv("CLOUDINARY_API_KEY")
            api_secret = os.getenv("CLOUDINARY_API_SECRET")
            if cloud_name and api_key and api_secret:
                upload_result = cloudinary.uploader.upload(file.file, folder="finance_tracker/receipts")
                image_url = upload_result.get("secure_url")
            else:
                print("Cloudinary not configured. Skipping upload and using local fallback URL.")
        except Exception as e:
            print(f"Cloudinary upload failed: {e}")

        if not image_url:
            image_url = "/uploads/fallback_receipt.png"

        # For OCR, we need to save the file temporarily or read from the stream
        # We'll reset the file pointer and read the image
        file.file.seek(0)
        
        # Wrap OCR in try-except in case pytesseract is not installed or configured on the system
        text = ""
        try:
            image = Image.open(file.file)
            text = image_to_string(image)
        except Exception as e:
            print(f"OCR processing failed (check if Tesseract is installed and in PATH): {e}")
            text = "Receipt OCR failed. Please check backend logs."

        # Parse the extracted text to get transaction details
        parsed_data = self._parse_receipt_text(text)

        return {
            "receipt_url": image_url,
            "parsed_data": parsed_data,
            "raw_text": text  # For debugging
        }

    def _parse_receipt_text(self, text: str) -> Dict[str, Any]:
        """
        Parse the OCR text to extract transaction details.
        This is a simplified version and would need to be enhanced for real use.
        """
        # Initialize default values
        parsed = {
            "amount": 0.0,
            "date": None,
            "description": "Receipt upload",
            "category": "other"
        }

        # Look for amount (common patterns: $123.45, 123.45, etc.)
        amount_patterns = [
            r'\$\s*(\d+\.?\d*)',  # $123.45
            r'(\d+\.?\d*)\s*\$',  # 123.45$
            r'amount\s*[:=]\s*(\d+\.?\d*)',  # amount: 123.45
            r'total\s*[:=]\s*(\d+\.?\d*)',  # total: 123.45
        ]

        for pattern in amount_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                try:
                    parsed["amount"] = float(match.group(1))
                    break
                except ValueError:
                    pass

        # Look for date (common patterns: MM/DD/YYYY, DD/MM/YYYY, etc.)
        date_patterns = [
            r'(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})',  # MM/DD/YYYY or DD/MM/YYYY
            r'(\d{4})[/-](\d{1,2})[/-](\d{1,2})',    # YYYY/MM/DD
        ]

        for pattern in date_patterns:
            match = re.search(pattern, text)
            if match:
                try:
                    groups = match.groups()
                    if len(groups[0]) == 4:  # YYYY/MM/DD
                        year, month, day = map(int, groups)
                    else:
                        # Assume MM/DD/YYYY, but note: this can be ambiguous
                        month, day, year = map(int, groups)
                        if year < 100:
                            year += 2000
                    parsed["date"] = datetime(year, month, day).isoformat()
                    break
                except ValueError:
                    pass

        # If no date found, use today
        if parsed["date"] is None:
            parsed["date"] = datetime.now().isoformat()

        # Look for description (we'll use the first line or a common header)
        lines = text.split('\n')
        for line in lines:
            line = line.strip()
            if line and len(line) > 3 and not re.match(r'[\d\$\s]+', line):
                # Skip lines that are just numbers and symbols
                parsed["description"] = line[:100]  # Limit length
                break

        # Try to guess category from description (very basic)
        description_lower = parsed["description"].lower()
        if any(word in description_lower for word in ['food', 'restaurant', 'cafe', 'grocery', 'supermarket']):
            parsed["category"] = "food"
        elif any(word in description_lower for word in ['shop', 'mall', 'store', 'retail', 'clothing']):
            parsed["category"] = "shopping"
        elif any(word in description_lower for word in ['gas', 'fuel', 'transport', 'taxi', 'bus', 'train']):
            parsed["category"] = "transport"
        elif any(word in description_lower for word in ['hospital', 'clinic', 'pharmacy', 'medical']):
            parsed["category"] = "health"
        elif any(word in description_lower for word in ['movie', 'cinema', 'concert', 'event', 'ticket']):
            parsed["category"] = "entertainment"
        elif any(word in description_lower for word in ['salary', 'wage', 'income', 'paycheck']):
            parsed["category"] = "salary"
        elif any(word in description_lower for word in ['school', 'college', 'tuition', 'book']):
            parsed["category"] = "education"

        return parsed

# Initialize service
receipt_service = ReceiptService()