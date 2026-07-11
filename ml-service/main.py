from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import joblib
import os
from prophet import Prophet
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.preprocessing import StandardScaler
import openai
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="AI-Powered Personal Finance ML Service")

# Load environment variables
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
client = None
if OPENAI_API_KEY:
    from openai import OpenAI
    client = OpenAI(api_key=OPENAI_API_KEY)

# Global variables for models
expense_prediction_model = None
category_prediction_model = None
scaler = None

class Transaction(BaseModel):
    amount: float
    category: str
    description: str
    date: str  # ISO format
    type: str  # income or expense

class PredictionRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]
    months_to_predict: int = 1

class CategoryPredictionRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]
    month: int
    year: int

class FinancialHealthRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]

class AIRecommendationRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]
    goals: Optional[List[dict]] = None

@app.on_event("startup")
async def load_models():
    global expense_prediction_model, category_prediction_model, scaler
    # In a real application, we would load pre-trained models
    # For now, we'll initialize placeholder models
    expense_prediction_model = Prophet()
    category_prediction_model = GradientBoostingRegressor()
    scaler = StandardScaler()
    print("ML models initialized")

@app.get("/")
async def root():
    return {"message": "AI-Powered Personal Finance ML Service is running"}

@app.post("/predict-expenses")
async def predict_expenses(request: PredictionRequest):
    """
    Predict total expenses for the next N months.
    """
    try:
        # Convert transactions to DataFrame
        df = pd.DataFrame([t.dict() for t in request.transactions])
        df['date'] = pd.to_datetime(df['date'])

        # Filter only expenses
        expenses_df = df[df['type'] == 'expense'].copy()

        if expenses_df.empty:
            # Return zero prediction if no expense data
            return {
                "predictions": [0.0] * request.months_to_predict,
                "confidence_intervals": [[0.0, 0.0]] * request.months_to_predict
            }

        # Prepare data for Prophet: needs 'ds' (date) and 'y' (value)
        prophet_df = expenses_df[['date', 'amount']].rename(columns={'date': 'ds', 'amount': 'y'})

        # Prophet requires at least 2 distinct history dates to train
        if len(prophet_df) < 2:
            avg_amount = float(prophet_df['y'].iloc[0]) if len(prophet_df) == 1 else 0.0
            return {
                "predictions": [avg_amount] * request.months_to_predict,
                "confidence_intervals": [[avg_amount * 0.9, avg_amount * 1.1]] * request.months_to_predict
            }

        # Fit a fresh model instance (Prophet does not support re-fitting a single instance)
        model = Prophet()
        model.fit(prophet_df)

        # Make future dataframe
        future = model.make_future_dataframe(periods=request.months_to_predict, freq='ME')

        # Predict
        forecast = model.predict(future)

        # Get the predictions for the future periods
        predictions = forecast.tail(request.months_to_predict)[['ds', 'yhat', 'yhat_lower', 'yhat_upper']]

        # Format response
        result = {
            "predictions": predictions['yhat'].tolist(),
            "confidence_intervals": list(zip(predictions['yhat_lower'], predictions['yhat_upper']))
        }
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict-category")
async def predict_category_spending(request: CategoryPredictionRequest):
    """
    Predict spending per category for a specific month.
    """
    try:
        # Convert transactions to DataFrame
        df = pd.DataFrame([t.dict() for t in request.transactions])
        df['date'] = pd.to_datetime(df['date'])

        # Filter only expenses
        expenses_df = df[df['type'] == 'expense'].copy()

        if expenses_df.empty:
            return {}

        # Extract month and year
        expenses_df['month'] = expenses_df['date'].dt.month
        expenses_df['year'] = expenses_df['date'].dt.year

        # Group by category, month, year and sum amounts
        grouped = expenses_df.groupby(['category', 'month', 'year'])['amount'].sum().reset_index()

        # For simplicity, we'll return the average spending per category in the last 3 months
        # In a real app, we would use a more sophisticated model
        cutoff_date = datetime.now() - timedelta(days=90)
        recent_expenses = expenses_df[expenses_df['date'] >= cutoff_date]

        if recent_expenses.empty:
            return {}

        # Group by category and calculate mean
        category_avg = recent_expenses.groupby('category')['amount'].mean().to_dict()

        return category_avg
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/financial-health")
async def calculate_financial_health(request: FinancialHealthRequest):
    """
    Calculate a financial health score based on transactions.
    """
    try:
        df = pd.DataFrame([t.dict() for t in request.transactions])
        df['date'] = pd.to_datetime(df['date'])

        # Separate income and expenses
        income = df[df['type'] == 'income']['amount'].sum()
        expenses = df[df['type'] == 'expense']['amount'].sum()

        # Avoid division by zero
        if income == 0:
            savings_rate = 0
        else:
            savings_rate = (income - expenses) / income

        # Calculate financial health score (0-100)
        # This is a simplified version
        score = min(max(savings_rate * 100, 0), 100)

        # Additional factors could be added: consistency, emergency fund, debt, etc.

        return {
            "financial_health_score": round(score, 2),
            "monthly_income": income,
            "monthly_expenses": expenses,
            "savings_rate": round(savings_rate * 100, 2)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/ai-recommendations")
async def get_ai_recommendations(request: AIRecommendationRequest):
    """
    Generate AI-powered financial advice using OpenAI.
    """
    try:
        if not client:
            # Fallback to rule-based recommendations if OpenAI is not configured
            return get_rule_based_recommendations(request)

        # Prepare transaction summary for the prompt
        df = pd.DataFrame([t.dict() for t in request.transactions])
        df['date'] = pd.to_datetime(df['date'])

        # Calculate some basic stats
        total_income = df[df['type'] == 'income']['amount'].sum()
        total_expenses = df[df['type'] == 'expense']['amount'].sum()
        savings = total_income - total_expenses

        # Group by category for expenses
        expense_by_category = df[df['type'] == 'expense'].groupby('category')['amount'].sum().to_dict()

        # Create prompt for OpenAI
        prompt = f"""
        As a financial advisor, analyze the following financial data and provide 3-5 personalized recommendations:

        Total Income: ${total_income:.2f}
        Total Expenses: ${total_expenses:.2f}
        Savings: ${savings:.2f}

        Expenses by Category:
        {chr(10).join([f"- {cat}: ${amt:.2f}" for cat, amt in expense_by_category.items()])}

        Provide actionable advice to improve financial health, save more money, and optimize spending.
        """

        # Call OpenAI API
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a professional financial advisor assistant."},
                {"role": "user", "content": prompt}
            ],
            max_tokens=500,
            temperature=0.7,
        )

        recommendations_text = response.choices[0].message.content.strip()

        # Parse the recommendations into a list (simple split by newline)
        recommendations = [r.strip() for r in recommendations_text.split('\n') if r.strip()]

        return {
            "recommendations": recommendations,
            "source": "openai"
        }
    except Exception as e:
        # Fallback to rule-based recommendations on error
        return get_rule_based_recommendations(request)

def get_rule_based_recommendations(request: AIRecommendationRequest):
    """
    Generate rule-based financial recommendations as a fallback.
    """
    df = pd.DataFrame([t.dict() for t in request.transactions])
    df['date'] = pd.to_datetime(df['date'])

    total_income = df[df['type'] == 'income']['amount'].sum()
    total_expenses = df[df['type'] == 'expense']['amount'].sum()
    savings = total_income - total_expenses

    recommendations = []

    if total_income == 0:
        recommendations.append("No income recorded. Please add your income transactions to get personalized advice.")
        return {"recommendations": recommendations, "source": "rule-based"}

    savings_rate = savings / total_income if total_income > 0 else 0

    if savings_rate < 0.1:
        recommendations.append("Your savings rate is below 10%. Consider reducing expenses to save at least 10-20% of your income.")
    elif savings_rate > 0.3:
        recommendations.append("Excellent savings rate! Consider investing your surplus to grow your wealth.")
    else:
        recommendations.append("Your savings rate is good. Try to increase it gradually to reach 20% or more.")

    # Category-specific advice
    expense_by_category = df[df['type'] == 'expense'].groupby('category')['amount'].sum()
    if not expense_by_category.empty:
        top_category = expense_by_category.idxmax()
        top_amount = expense_by_category.max()
        if top_amount > total_expenses * 0.3:
            recommendations.append(f"You spend a lot on {top_category} (${top_amount:.2f}). Look for ways to reduce expenses in this category.")

    # Add some general recommendations
    recommendations.append("Track your expenses daily to stay aware of your spending habits.")
    recommendations.append("Review your subscriptions monthly and cancel any unused services.")

    return {
        "recommendations": recommendations[:5],  # Limit to 5
        "source": "rule-based"
    }

class ClassificationRequest(BaseModel):
    description: str
    transaction_type: str  # income or expense

@app.post("/classify-transaction")
async def classify_transaction(request: ClassificationRequest):
    """
    Classify a transaction description into standard categories using Google Generative AI (Gemini) or a fallback semantic resolver.
    """
    desc = request.description.strip()
    ttype = request.transaction_type.lower()
    
    expense_categories = ["food", "housing", "utilities", "healthcare", "transportation", "entertainment", "shopping", "education", "travel", "other"]
    income_categories = ["salary", "freelance", "investment", "business", "gift", "other"]
    
    categories = income_categories if ttype == "income" else expense_categories
    google_api_key = os.getenv("GOOGLE_API_KEY")
    
    if google_api_key:
        import httpx
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={google_api_key}"
        prompt = f"""
        Classify the following transaction description into exactly one of these categories: {", ".join(categories)}.
        
        Description: "{desc}"
        Type: {ttype}
        """
        payload = {
            "contents": [{
                "parts": [{
                    "text": prompt
                }]
            }],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseSchema": {
                    "type": "OBJECT",
                    "properties": {
                        "category": {
                            "type": "STRING",
                            "enum": categories
                        }
                    },
                    "required": ["category"]
                }
            }
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(url, json=payload, timeout=10.0)
                if response.status_code == 200:
                    data = response.json()
                    import json
                    text_content = data["candidates"][0]["content"]["parts"][0]["text"]
                    result = json.loads(text_content)
                    cat = result.get("category")
                    if cat in categories:
                        return {"category": cat, "source": "gemini"}
            except Exception as e:
                print(f"Gemini API classification failed: {e}")
                
    # Fallback keyword semantic matching
    desc_lower = desc.lower()
    category_keywords = {
        "food": ["restaurant", "cafe", "zomato", "swiggy", "pizza", "burger", "coffee", "starbucks", "bakery", "dine", "grocery", "dmart", "eat", "lunch", "dinner", "mcdonald", "swiggy instamart", "blinkit", "zepto"],
        "housing": ["rent", "landlord", "flat", "pg", "maintenance", "room", "housing", "lease", "brokerage"],
        "utilities": ["electricity", "water", "gas", "bill", "recharge", "jio", "airtel", "broadband", "wifi", "internet", "power", "bescom", "dth", "cable"],
        "healthcare": ["hospital", "pharmacy", "medical", "doctor", "medicine", "health", "lab", "chemist", "clinic", "dental"],
        "transportation": ["uber", "ola", "metro", "auto", "petrol", "fuel", "diesel", "cab", "taxi", "transport", "bus", "toll", "parking"],
        "entertainment": ["netflix", "spotify", "prime", "movie", "theater", "pvr", "game", "steam", "concert", "booking", "show", "pub", "club"],
        "shopping": ["amazon", "flipkart", "myntra", "clothing", "apparel", "shoes", "mall", "decathlon", "purchase", "store", "gadget", "electronics"],
        "education": ["tuition", "school", "college", "fee", "course", "udemy", "coursera", "book", "stationery", "exam"],
        "travel": ["flight", "train", "hotel", "irctc", "airbnb", "indigo", "makemytrip", "stay", "resort", "booking.com", "trip", "travel"],
        "salary": ["salary", "payroll", "stipend", "techcorp", "employer", "monthly wage"],
        "freelance": ["freelance", "upwork", "fiverr", "contract", "consulting", "gig"],
        "investment": ["invest", "mutual fund", "stock", "zerodha", "groww", "angelone", "crypto", "bitcoin", "dividend"],
        "business": ["business", "sale", "invoice", "client payment", "merchant payout"],
        "gift": ["gift", "reward", "cashback", "scratch card", "birthday", "shagun"],
    }
    
    for cat, keywords in category_keywords.items():
        if cat in categories:
            for kw in keywords:
                if kw in desc_lower:
                    return {"category": cat, "source": "keyword_semantic"}
                    
    return {"category": "other", "source": "fallback"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)