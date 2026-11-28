import csv
import re
from datetime import datetime
from typing import List, Dict, Any
from bson import ObjectId
from app.db.mongodb import mongodb

class CSVService:
    def __init__(self):
        # Semantic mapping synonyms
        self.synonyms = {
            "date": ["date", "txn date", "transaction date", "booking date", "value date", "timestamp", "time"],
            "description": ["description", "desc", "narrative", "transaction details", "details", "payee", "remarks", "particulars", "info"],
            "amount": ["amount", "value", "sum", "price", "total", "amt"],
            "type": ["type", "debit/credit", "dr/cr", "transaction type", "credit/debit", "direction"],
            "debit_col": ["debit", "withdrawal", "w/d", "paid out", "out", "charge"],
            "credit_col": ["credit", "deposit", "dep", "paid in", "in", "refund", "received"]
        }

        self.debit_keywords = ["debit", "dr", "withdrawal", "w/d", "out", "payment", "charge", "spent"]
        self.credit_keywords = ["credit", "cr", "deposit", "dep", "in", "transfer", "refund", "received"]

        # Category mapping keywords
        self.category_keywords = {
            "food": ["food", "restaurant", "cafe", "grocery", "supermarket", "swiggy", "zomato", "eat", "dining", "starbucks", "mcdonald"],
            "shopping": ["shop", "mall", "store", "retail", "clothing", "amazon", "flipkart", "myntra", "walmart", "target"],
            "transportation": ["gas", "fuel", "transport", "taxi", "bus", "train", "uber", "ola", "auto", "metro", "petrol"],
            "healthcare": ["hospital", "clinic", "pharmacy", "medical", "medicine", "doctor", "dentist", "health"],
            "entertainment": ["movie", "cinema", "concert", "event", "ticket", "netflix", "spotify", "youtube", "game", "disney"],
            "salary": ["salary", "wage", "income", "paycheck", "employer", "stipend", "bonus"],
            "education": ["school", "college", "tuition", "book", "course", "udemy", "coursera"],
            "housing": ["rent", "mortgage", "housing", "flat", "apartment", "landlord", "maintenance"],
            "utilities": ["electricity", "water", "gas", "internet", "wifi", "broadband", "power", "utility"],
            "investment": ["stock", "mutual fund", "sip", "crypto", "dividend", "zerodha", "groww"]
        }

    async def import_csv(self, file_content: str, user_id: str) -> List[Dict[str, Any]]:
        # Read lines and check delimiter
        lines = [line.strip() for line in file_content.split('\n') if line.strip()]
        if not lines:
            return []

        # Guess delimiter (comma or semicolon or tab)
        delimiter = ','
        if ';' in lines[0] and lines[0].count(';') > lines[0].count(','):
            delimiter = ';'
        elif '\t' in lines[0]:
            delimiter = '\t'

        reader = csv.reader(lines, delimiter=delimiter)
        headers = next(reader)
        headers_cleaned = [h.strip().lower() for h in headers]

        # Determine column mappings
        mappings = {}
        for key, syn_list in self.synonyms.items():
            for i, header in enumerate(headers_cleaned):
                if any(syn in header for syn in syn_list):
                    mappings[key] = i
                    break

        # Fallback mappings if not found
        if "amount" not in mappings:
            # Look for any header containing "amount" or "value"
            for i, header in enumerate(headers_cleaned):
                if "amt" in header or "val" in header:
                    mappings["amount"] = i
                    break

        # If we still don't have basic mappings, throw error
        if "amount" not in mappings and "debit_col" not in mappings:
            raise ValueError("Could not find amount column in CSV")

        imported_transactions = []

        for row in reader:
            if not row or len(row) < len(mappings):
                continue

            try:
                # 1. Parse description
                desc_idx = mappings.get("description")
                description = row[desc_idx].strip() if desc_idx is not None and desc_idx < len(row) else "CSV Import"

                # 2. Parse date
                date_idx = mappings.get("date")
                parsed_date = datetime.utcnow()
                if date_idx is not None and date_idx < len(row):
                    date_str = row[date_idx].strip()
                    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%m/%d/%Y", "%d/%m/%Y", "%Y/%m/%d"):
                        try:
                            parsed_date = datetime.strptime(date_str, fmt)
                            break
                        except ValueError:
                            continue

                # 3. Parse amount and direction (type)
                amount = 0.0
                tx_type = "expense"  # default

                # Check if separate debit/credit columns
                debit_idx = mappings.get("debit_col")
                credit_idx = mappings.get("credit_col")

                if debit_idx is not None and debit_idx < len(row) and row[debit_idx].strip():
                    try:
                        amount = abs(float(row[debit_idx].strip().replace(',', '')))
                        tx_type = "expense"
                    except ValueError:
                        pass
                elif credit_idx is not None and credit_idx < len(row) and row[credit_idx].strip():
                    try:
                        amount = abs(float(row[credit_idx].strip().replace(',', '')))
                        tx_type = "income"
                    except ValueError:
                        pass
                else:
                    # Single amount column
                    amount_idx = mappings.get("amount")
                    if amount_idx is not None and amount_idx < len(row):
                        amount_str = row[amount_idx].strip().replace(',', '')
                        amount = float(amount_str)
                        if amount < 0:
                            tx_type = "expense"
                            amount = abs(amount)
                        else:
                            # Check explicit type column
                            type_idx = mappings.get("type")
                            if type_idx is not None and type_idx < len(row):
                                type_val = row[type_idx].strip().lower()
                                if any(k in type_val for k in self.credit_keywords):
                                    tx_type = "income"
                                else:
                                    tx_type = "expense"
                            else:
                                tx_type = "expense" # default to expense for positive amounts unless type column says otherwise

                # 4. Predict Category
                category = self._guess_category(description)
                if tx_type == "income":
                    category = "salary" if category == "other" else category

                # Create transaction dict
                transaction = {
                    "user_id": ObjectId(user_id),
                    "amount": amount,
                    "category": category,
                    "description": description,
                    "date": parsed_date,
                    "type": tx_type,
                    "created_at": datetime.utcnow(),
                    "updated_at": datetime.utcnow()
                }

                imported_transactions.append(transaction)

            except Exception as e:
                print(f"Skipping CSV row due to error: {e}")
                continue

        # Save to database
        if imported_transactions:
            await mongodb.db.transactions.insert_many(imported_transactions)

        # Format output for frontend
        formatted_list = []
        for tx in imported_transactions:
            formatted_list.append({
                "id": str(tx.get("_id", "")),
                "amount": tx["amount"],
                "category": tx["category"],
                "description": tx["description"],
                "date": tx["date"].isoformat(),
                "type": tx["type"]
            })
        return formatted_list

    def parse_sms(self, text: str) -> Dict[str, Any]:
        """
        Parse raw SMS alert text into transaction details.
        Handles credit/debit alerts.
        """
        text_lower = text.lower()

        # 1. Detect transaction type
        tx_type = "expense"
        if any(w in text_lower for w in self.credit_keywords):
            tx_type = "income"

        # 2. Extract Amount
        amount = 0.0
        # Common pattern matching: Rs. 100, Rs.100.00, INR 500, Rs 500
        amount_match = re.search(r'(?:rs\.?|inr|amt)\s*([\d,]+\.?\d*)', text_lower)
        if not amount_match:
            # Fallback to debited/credited amount match
            amount_match = re.search(r'(?:debited|credited|spent|received)\s+(?:for\s+)?(?:rs\.?|inr)?\s*([\d,]+\.?\d*)', text_lower)
        
        if amount_match:
            try:
                amount = float(amount_match.group(1).replace(',', ''))
            except ValueError:
                pass

        # 3. Extract Merchant/Source description
        description = "SMS Alert Transaction"
        # Find keywords like "at", "to", "for", "from"
        merchant_match = re.search(r'(?:spent\s+at|info\s+at|paid\s+to|for|from|transfer\s+to|to)\s+([a-zA-Z0-9\s]+?)(?:\s+on|\s+at|\s+via|\.|\s*$)', text, re.IGNORECASE)
        if merchant_match:
            description = merchant_match.group(1).strip()
            # Clean up merchant description if too long
            if len(description) > 50:
                description = description[:50] + "..."

        # 4. Extract Date
        parsed_date = datetime.now()
        # Look for dates like 05-05-2026, 05/05/2026, 05-05-26
        date_match = re.search(r'(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})', text)
        if date_match:
            try:
                groups = date_match.groups()
                day = int(groups[0])
                month = int(groups[1])
                year = int(groups[2])
                if year < 100:
                    year += 2000
                parsed_date = datetime(year, month, day)
            except ValueError:
                pass

        category = self._guess_category(description)
        if tx_type == "income" and category == "other":
            category = "salary"

        return {
            "amount": amount,
            "category": category,
            "description": description,
            "date": parsed_date.isoformat(),
            "type": tx_type
        }

    def _guess_category(self, description: str) -> str:
        desc_lower = description.lower()
        for category, keywords in self.category_keywords.items():
            if any(kw in desc_lower for kw in keywords):
                return category
        return "other"

csv_service = CSVService()
