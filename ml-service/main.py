import json
import os
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from ml_engine import ml_engine

load_dotenv()

app = FastAPI(title="AI-Powered Personal Finance ML Service")

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
openai_client = None
if OPENAI_API_KEY:
    from openai import OpenAI

    openai_client = OpenAI(api_key=OPENAI_API_KEY)


class Transaction(BaseModel):
    amount: float
    category: str
    description: str
    date: str  # ISO format
    type: str  # income or expense


class PredictionRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]
    months_to_predict: int = Field(default=1, ge=1, le=12)


class CategoryPredictionRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]
    month: int = Field(..., ge=1, le=12)
    year: int = Field(..., ge=2000, le=2100)


class FinancialHealthRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]


class AIRecommendationRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]
    goals: Optional[List[dict]] = None
    budgets: Optional[List[dict]] = None


class ClassificationRequest(BaseModel):
    description: str
    transaction_type: str  # income or expense


class BatchClassificationItem(BaseModel):
    description: str
    transaction_type: str = "expense"


class BatchClassificationRequest(BaseModel):
    items: List[BatchClassificationItem]


class BudgetSuggestionRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]
    monthly_income: Optional[float] = None
    savings_target_pct: float = Field(default=0.20, ge=0.0, le=0.80)


class AnomalyDetectionRequest(BaseModel):
    user_id: str
    transactions: List[Transaction]


@app.on_event("startup")
async def load_models():
    ml_engine.initialize()
    print("FinTrack ML engine initialized (TF-IDF categorizers + Prophet + GBR + IsolationForest)")


@app.get("/")
async def root():
    return {"message": "AI-Powered Personal Finance ML Service is running"}


@app.post("/predict-expenses")
async def predict_expenses(request: PredictionRequest):
    """
    Predict total monthly expenses for the next N months using monthly-aggregated Prophet.
    """
    try:
        tx_dicts = [t.model_dump() for t in request.transactions]
        return ml_engine.forecast_monthly_expenses(
            tx_dicts, months_to_predict=request.months_to_predict
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/predict-category")
async def predict_category_spending(request: CategoryPredictionRequest):
    """
    Predict spending per category for a target month using GradientBoostingRegressor / weighted history.
    """
    try:
        tx_dicts = [t.model_dump() for t in request.transactions]
        return ml_engine.predict_category_spending(
            tx_dicts, target_month=request.month, target_year=request.year
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/suggest-budgets")
async def suggest_budgets(request: BudgetSuggestionRequest):
    """
    Generate AI-suggested monthly category budgets based on historical spend & savings target.
    """
    try:
        tx_dicts = [t.model_dump() for t in request.transactions]
        return ml_engine.suggest_budgets(
            tx_dicts,
            monthly_income=request.monthly_income,
            savings_target_pct=request.savings_target_pct,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/detect-anomalies")
async def detect_anomalies(request: AnomalyDetectionRequest):
    """
    Detect unusual expense transactions and category spending spikes.
    """
    try:
        tx_dicts = [t.model_dump() for t in request.transactions]
        return ml_engine.detect_anomalies(tx_dicts)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/financial-health")
async def calculate_financial_health(request: FinancialHealthRequest):
    """
    Calculate a financial health score (0-100) based on transactions.
    """
    try:
        tx_dicts = [t.model_dump() for t in request.transactions]
        df = ml_engine.prepare_dataframe(tx_dicts)

        if df.empty:
            return {
                "financial_health_score": 0.0,
                "monthly_income": 0.0,
                "monthly_expenses": 0.0,
                "savings_rate": 0.0,
            }

        income = float(df[df["type"] == "income"]["amount"].sum())
        expenses = float(df[df["type"] == "expense"]["amount"].sum())

        savings_rate = (income - expenses) / income if income > 0 else 0.0
        score = min(max(savings_rate * 100.0, 0.0), 100.0)

        return {
            "financial_health_score": round(score, 2),
            "monthly_income": round(income, 2),
            "monthly_expenses": round(expenses, 2),
            "savings_rate": round(savings_rate * 100.0, 2),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_rule_based_recommendations(request: AIRecommendationRequest) -> Dict[str, Any]:
    """
    Generate INR-aware rule-based financial recommendations as a deterministic fallback.
    """
    tx_dicts = [t.model_dump() for t in request.transactions]
    df = ml_engine.prepare_dataframe(tx_dicts)

    if df.empty:
        return {
            "recommendations": [
                "Add your income and expense transactions to receive personalized AI recommendations."
            ],
            "source": "rule-based",
        }

    total_income = float(df[df["type"] == "income"]["amount"].sum())
    total_expenses = float(df[df["type"] == "expense"]["amount"].sum())
    savings = total_income - total_expenses

    recommendations: List[str] = []

    if total_income == 0:
        recommendations.append(
            "No income recorded for this period. Add your income entries to unlock savings-rate insights."
        )
    else:
        savings_rate = savings / total_income
        if savings_rate < 0.1:
            recommendations.append(
                f"Your savings rate is {savings_rate * 100:.1f}%. Aim to save at least 15–20% of your ₹{total_income:,.0f} income."
            )
        elif savings_rate > 0.3:
            recommendations.append(
                f"Strong {savings_rate * 100:.1f}% savings rate (₹{savings:,.0f} saved). Consider allocating surplus into SIPs or debt reduction."
            )
        else:
            recommendations.append(
                f"Your savings rate is {savings_rate * 100:.1f}% (₹{savings:,.0f}). Trimming top discretionary expenses can push you above 25%."
            )

    expense_df = df[df["type"] == "expense"]
    if not expense_df.empty and total_expenses > 0:
        expense_by_category = expense_df.groupby("category")["amount"].sum()
        top_category = str(expense_by_category.idxmax())
        top_amount = float(expense_by_category.max())
        share = (top_amount / total_expenses) * 100.0
        if share > 30.0:
            recommendations.append(
                f"{top_category.replace('_', ' ').title()} accounts for {share:.0f}% of spending (₹{top_amount:,.0f}). Setting a monthly cap here will have the biggest impact."
            )

    # Budget-specific observations if budgets were provided
    if request.budgets:
        for b in request.budgets:
            limit = float(b.get("amount", 0))
            spent = float(b.get("spent", 0))
            cat = str(b.get("category", "")).replace("_", " ").title()
            if limit > 0 and spent > limit:
                recommendations.append(
                    f"You exceeded your {cat} budget of ₹{limit:,.0f} by ₹{spent - limit:,.0f}."
                )
                break

    anomaly_result = ml_engine.detect_anomalies(tx_dicts)
    for spike in anomaly_result.get("category_spikes", [])[:1]:
        recommendations.append(spike["message"])

    if len(recommendations) < 3:
        recommendations.append(
            "Review recurring subscriptions and UPI autopay mandates monthly to eliminate unused charges."
        )

    return {
        "recommendations": recommendations[:5],
        "source": "rule-based",
    }


@app.post("/ai-recommendations")
async def get_ai_recommendations(request: AIRecommendationRequest):
    """
    Generate INR-aware financial advice using OpenAI when configured, or deterministic ML/rule fallback.
    """
    try:
        if not openai_client or not request.transactions:
            return get_rule_based_recommendations(request)

        tx_dicts = [t.model_dump() for t in request.transactions]
        df = ml_engine.prepare_dataframe(tx_dicts)
        if df.empty:
            return get_rule_based_recommendations(request)

        total_income = float(df[df["type"] == "income"]["amount"].sum())
        total_expenses = float(df[df["type"] == "expense"]["amount"].sum())
        savings = total_income - total_expenses
        expense_by_category = (
            df[df["type"] == "expense"].groupby("category")["amount"].sum().to_dict()
        )

        budget_lines = ""
        if request.budgets:
            budget_lines = "\nActive Budgets:\n" + "\n".join(
                f"- {b.get('category')}: spent ₹{float(b.get('spent', 0)):,.0f} / limit ₹{float(b.get('amount', 0)):,.0f}"
                for b in request.budgets
            )

        prompt = f"""
        As a personal finance advisor for an Indian user (all amounts in INR ₹), analyze this summary and provide 3-5 concise, actionable recommendations:

        Total Income: ₹{total_income:,.2f}
        Total Expenses: ₹{total_expenses:,.2f}
        Net Savings: ₹{savings:,.2f}

        Expenses by Category:
        {chr(10).join([f"- {cat}: ₹{amt:,.2f}" for cat, amt in expense_by_category.items()])}
        {budget_lines}
        """

        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {
                    "role": "system",
                    "content": "You are a concise, practical Indian personal-finance advisor. Use INR (₹) formatting.",
                },
                {"role": "user", "content": prompt},
            ],
            max_tokens=450,
            temperature=0.5,
        )

        recommendations_text = (response.choices[0].message.content or "").strip()
        recommendations = [
            r.lstrip("-• ").strip() for r in recommendations_text.split("\n") if r.strip()
        ]
        if not recommendations:
            return get_rule_based_recommendations(request)

        return {"recommendations": recommendations[:5], "source": "openai"}
    except Exception:
        return get_rule_based_recommendations(request)


@app.post("/classify-transaction")
async def classify_transaction(request: ClassificationRequest):
    """
    Classify a transaction description using Gemini (if GOOGLE_API_KEY is set),
    otherwise the local TF-IDF + LogisticRegression ML classifier.
    """
    desc = request.description.strip()
    ttype = request.transaction_type.lower()

    expense_categories = [
        "food",
        "housing",
        "utilities",
        "healthcare",
        "transportation",
        "entertainment",
        "shopping",
        "education",
        "travel",
        "personal_care",
        "debt_loan",
        "savings_investment",
        "donations",
        "other_expense",
        "other",
    ]
    income_categories = [
        "salary",
        "freelance",
        "business",
        "investment",
        "rental",
        "gift",
        "refund",
        "interest",
        "other_income",
        "other",
    ]

    categories = income_categories if ttype == "income" else expense_categories
    google_api_key = os.getenv("GOOGLE_API_KEY")

    if google_api_key and desc:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={google_api_key}"
        prompt = (
            f"Classify this {ttype} transaction description into exactly one of: "
            f"{', '.join(categories)}.\nDescription: \"{desc}\""
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseSchema": {
                    "type": "OBJECT",
                    "properties": {
                        "category": {"type": "STRING", "enum": categories}
                    },
                    "required": ["category"],
                },
            },
        }
        async with httpx.AsyncClient() as http_client:
            try:
                response = await http_client.post(url, json=payload, timeout=10.0)
                if response.status_code == 200:
                    data = response.json()
                    text_content = data["candidates"][0]["content"]["parts"][0]["text"]
                    result = json.loads(text_content)
                    cat = result.get("category")
                    if cat in categories:
                        return {"category": cat, "confidence": 0.95, "source": "gemini"}
            except Exception as e:
                print(f"Gemini API classification failed: {e}")

    return ml_engine.classify_description(desc, ttype)


@app.post("/classify-batch")
async def classify_batch(request: BatchClassificationRequest):
    """
    Classify multiple transaction descriptions in one call using the local ML model.
    """
    results = [
        ml_engine.classify_description(item.description, item.transaction_type)
        for item in request.items
    ]
    return {"results": results}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8001)
