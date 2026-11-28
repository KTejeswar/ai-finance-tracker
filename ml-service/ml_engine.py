"""
ML Engine for FinTrack-AI.

Provides:
1. TF-IDF + LogisticRegression transaction auto-categorizers (income & expense)
   persisted via joblib in ./artifacts/.
2. Monthly aggregated Prophet expense forecaster.
3. GradientBoostingRegressor / weighted-average category spending forecaster
   and AI budget suggestion generator.
4. IsolationForest / robust Z-score anomaly detector for unusual expenses.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from prophet import Prophet
from sklearn.ensemble import GradientBoostingRegressor, IsolationForest
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"

# Curated Indian personal-finance & UPI/bank description training samples
EXPENSE_TRAINING_SAMPLES: List[Tuple[str, str]] = [
    # food
    ("swiggy food order", "food"),
    ("zomato dinner delivery", "food"),
    ("blinkit groceries vegetables", "food"),
    ("zepto instant grocery", "food"),
    ("bigbasket monthly ration", "food"),
    ("dmart supermarket shopping", "food"),
    ("starbucks coffee cafe", "food"),
    ("mcdonalds burger lunch", "food"),
    ("dominos pizza dinner", "food"),
    ("upi/chai point/tea", "food"),
    ("bakery bread milk", "food"),
    ("restaurant family dinner", "food"),
    ("haldirams snacks lunch", "food"),
    ("reliance fresh fruits", "food"),
    # housing
    ("monthly house rent", "housing"),
    ("upi/landlord/flat rent", "housing"),
    ("society maintenance charges", "housing"),
    ("pg accommodation rent", "housing"),
    ("nobroker rent payment", "housing"),
    ("home repair plumber electrician", "housing"),
    ("lease security deposit", "housing"),
    # utilities
    ("bescom electricity bill", "utilities"),
    ("tata power electricity", "utilities"),
    ("airtel broadband wifi bill", "utilities"),
    ("jio fiber internet recharge", "utilities"),
    ("jio prepaid mobile recharge", "utilities"),
    ("indane lpg gas cylinder", "utilities"),
    ("water bill municipal", "utilities"),
    ("tataplay dth recharge", "utilities"),
    ("fastag recharge", "utilities"),
    # transportation
    ("uber cab ride", "transportation"),
    ("ola auto trip", "transportation"),
    ("rapido bike taxi", "transportation"),
    ("metro card recharge", "transportation"),
    ("indian oil petrol pump", "transportation"),
    ("hpcl fuel diesel", "transportation"),
    ("bharat petroleum petrol", "transportation"),
    ("car parking toll", "transportation"),
    ("redbus bus ticket", "transportation"),
    # healthcare
    ("apollo pharmacy medicines", "healthcare"),
    ("1mg medicine order", "healthcare"),
    ("pharmeasy health checkup", "healthcare"),
    ("dr lal pathlabs blood test", "healthcare"),
    ("hospital consultation fee", "healthcare"),
    ("dental clinic checkup", "healthcare"),
    ("practo doctor appointment", "healthcare"),
    # entertainment
    ("netflix monthly subscription", "entertainment"),
    ("spotify premium plan", "entertainment"),
    ("amazon prime video", "entertainment"),
    ("hotstar disney subscription", "entertainment"),
    ("pvr cinemas movie tickets", "entertainment"),
    ("bookmyshow concert tickets", "entertainment"),
    ("steam game purchase", "entertainment"),
    ("youtube premium", "entertainment"),
    # shopping
    ("amazon india shopping", "shopping"),
    ("flipkart order electronics", "shopping"),
    ("myntra clothing apparel", "shopping"),
    ("ajio fashion shoes", "shopping"),
    ("decathlon sports gear", "shopping"),
    ("nykaa cosmetics order", "shopping"),
    ("croma gadget accessories", "shopping"),
    ("zara lifestyle store", "shopping"),
    # education
    ("udemy online course", "education"),
    ("coursera certification fee", "education"),
    ("college tuition fee", "education"),
    ("school books stationery", "education"),
    ("exam registration fee", "education"),
    ("kindle ebook purchase", "education"),
    # travel
    ("indigo flight ticket", "travel"),
    ("air india flight booking", "travel"),
    ("irctc train ticket", "travel"),
    ("makemytrip hotel booking", "travel"),
    ("goibibo resort stay", "travel"),
    ("airbnb weekend stay", "travel"),
    ("oyo hotel room", "travel"),
    # personal_care
    ("urban company salon haircut", "personal_care"),
    ("gym membership cultfit", "personal_care"),
    ("spa grooming service", "personal_care"),
    ("skincare grooming kit", "personal_care"),
    # debt_loan
    ("hdfc home loan emi", "debt_loan"),
    ("icici credit card bill payment", "debt_loan"),
    ("sbi personal loan emi", "debt_loan"),
    ("bajaj finserv emi", "debt_loan"),
    ("education loan repayment", "debt_loan"),
    # savings_investment
    ("zerodha kite sip", "savings_investment"),
    ("groww mutual fund sip", "savings_investment"),
    ("ppf deposit sbi", "savings_investment"),
    ("rd recurring deposit", "savings_investment"),
    ("nps pension contribution", "savings_investment"),
    # donations
    ("temple donation charity", "donations"),
    ("ngo relief fund donation", "donations"),
    ("ketto crowdfunding contribution", "donations"),
    # other_expense
    ("miscellaneous cash expense", "other_expense"),
    ("atm cash withdrawal", "other_expense"),
    ("courier postal charges", "other_expense"),
]

INCOME_TRAINING_SAMPLES: List[Tuple[str, str]] = [
    # salary
    ("monthly salary credit", "salary"),
    ("neft salary techcorp", "salary"),
    ("payroll stipend credit", "salary"),
    ("annual performance bonus", "salary"),
    # freelance
    ("upwork freelance payout", "freelance"),
    ("fiverr client payment", "freelance"),
    ("consulting project invoice", "freelance"),
    ("freelance web development", "freelance"),
    # business
    ("razorpay merchant settlement", "business"),
    ("client invoice payment", "business"),
    ("shop sales revenue", "business"),
    ("b2b service payout", "business"),
    # investment
    ("zerodha dividend credit", "investment"),
    ("mutual fund redemption", "investment"),
    ("stock profit realization", "investment"),
    ("groww dividend payout", "investment"),
    # rental
    ("tenant monthly rent received", "rental"),
    ("house rental income", "rental"),
    ("flat lease rent credit", "rental"),
    # gift
    ("birthday gift money", "gift"),
    ("diwali shagun gift", "gift"),
    ("credit card cashback reward", "gift"),
    ("upi cashback reward", "gift"),
    # refund
    ("amazon order refund", "refund"),
    ("flipkart return refund", "refund"),
    ("irctc ticket cancellation refund", "refund"),
    ("tax refund incometax", "refund"),
    # interest
    ("sbi savings bank interest", "interest"),
    ("fd fixed deposit interest", "interest"),
    ("quarterly interest credit", "interest"),
    # other_income
    ("miscellaneous credit", "other_income"),
    ("other income receipt", "other_income"),
]


def _build_categorizer_pipeline() -> Pipeline:
    return Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    lowercase=True,
                    ngram_range=(1, 2),
                    sublinear_tf=True,
                ),
            ),
            (
                "clf",
                LogisticRegression(
                    max_iter=1000,
                    C=4.0,
                    class_weight="balanced",
                    random_state=42,
                ),
            ),
        ]
    )


class FinTrackMLEngine:
    def __init__(self, artifacts_dir: Path = ARTIFACTS_DIR):
        self.artifacts_dir = artifacts_dir
        self.expense_categorizer: Optional[Pipeline] = None
        self.income_categorizer: Optional[Pipeline] = None

    def initialize(self) -> None:
        self.artifacts_dir.mkdir(parents=True, exist_ok=True)
        exp_path = self.artifacts_dir / "expense_categorizer.joblib"
        inc_path = self.artifacts_dir / "income_categorizer.joblib"

        if exp_path.exists():
            self.expense_categorizer = joblib.load(exp_path)
        else:
            self.expense_categorizer = self._train_categorizer(EXPENSE_TRAINING_SAMPLES)
            joblib.dump(self.expense_categorizer, exp_path)

        if inc_path.exists():
            self.income_categorizer = joblib.load(inc_path)
        else:
            self.income_categorizer = self._train_categorizer(INCOME_TRAINING_SAMPLES)
            joblib.dump(self.income_categorizer, inc_path)

    @staticmethod
    def _train_categorizer(samples: List[Tuple[str, str]]) -> Pipeline:
        texts = [text for text, _ in samples]
        labels = [label for _, label in samples]
        pipeline = _build_categorizer_pipeline()
        pipeline.fit(texts, labels)
        return pipeline

    def classify_description(
        self, description: str, transaction_type: str
    ) -> Dict[str, Any]:
        if self.expense_categorizer is None or self.income_categorizer is None:
            self.initialize()

        desc = (description or "").strip()
        ttype = (transaction_type or "expense").lower()
        if not desc:
            return {"category": "other", "confidence": 0.0, "source": "fallback"}

        model = self.income_categorizer if ttype == "income" else self.expense_categorizer
        assert model is not None
        probs = model.predict_proba([desc])[0]
        classes = model.classes_
        best_idx = int(np.argmax(probs))
        best_cat = str(classes[best_idx])
        confidence = round(float(probs[best_idx]), 4)

        if confidence < 0.18:
            return {"category": "other", "confidence": confidence, "source": "ml_low_confidence"}

        return {
            "category": best_cat,
            "confidence": confidence,
            "source": "ml_tfidf",
        }

    @staticmethod
    def prepare_dataframe(transactions: List[Dict[str, Any]]) -> pd.DataFrame:
        if not transactions:
            return pd.DataFrame(columns=["amount", "category", "description", "date", "type"])
        df = pd.DataFrame(transactions)
        df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0.0)
        df["date"] = pd.to_datetime(df["date"], errors="coerce", utc=True).dt.tz_localize(None)
        df = df.dropna(subset=["date"])
        df["type"] = df["type"].astype(str).str.lower()
        df["category"] = df["category"].astype(str).str.lower()
        return df

    def forecast_monthly_expenses(
        self, transactions: List[Dict[str, Any]], months_to_predict: int = 1
    ) -> Dict[str, Any]:
        df = self.prepare_dataframe(transactions)
        expenses = df[df["type"] == "expense"].copy()

        if expenses.empty:
            return {
                "predictions": [0.0] * months_to_predict,
                "confidence_intervals": [[0.0, 0.0]] * months_to_predict,
                "model_used": "empty_baseline",
            }

        # Aggregate expenses by month-start so Prophet models monthly cash flow properly
        expenses["month_start"] = expenses["date"].dt.to_period("M").dt.to_timestamp()
        monthly = (
            expenses.groupby("month_start", as_index=False)["amount"]
            .sum()
            .sort_values("month_start")
            .rename(columns={"month_start": "ds", "amount": "y"})
        )

        if len(monthly) < 3:
            avg_amount = round(float(monthly["y"].mean()), 2)
            return {
                "predictions": [avg_amount] * months_to_predict,
                "confidence_intervals": [
                    [round(max(avg_amount * 0.85, 0.0), 2), round(avg_amount * 1.15, 2)]
                ]
                * months_to_predict,
                "model_used": "monthly_mean_fallback",
            }

        model = Prophet(
            yearly_seasonality=len(monthly) >= 12,
            weekly_seasonality=False,
            daily_seasonality=False,
        )
        model.fit(monthly)
        future = model.make_future_dataframe(periods=months_to_predict, freq="MS")
        forecast = model.predict(future).tail(months_to_predict)

        preds = [round(max(float(v), 0.0), 2) for v in forecast["yhat"].tolist()]
        cis = [
            [round(max(float(lo), 0.0), 2), round(max(float(hi), 0.0), 2)]
            for lo, hi in zip(forecast["yhat_lower"].tolist(), forecast["yhat_upper"].tolist())
        ]
        return {
            "predictions": preds,
            "confidence_intervals": cis,
            "model_used": "prophet_monthly",
        }

    def predict_category_spending(
        self, transactions: List[Dict[str, Any]], target_month: int, target_year: int
    ) -> Dict[str, float]:
        df = self.prepare_dataframe(transactions)
        expenses = df[df["type"] == "expense"].copy()
        if expenses.empty:
            return {}

        expenses["month_start"] = expenses["date"].dt.to_period("M").dt.to_timestamp()
        monthly_cat = (
            expenses.groupby(["category", "month_start"], as_index=False)["amount"]
            .sum()
            .sort_values("month_start")
        )

        # Restrict to recent 12 months for relevance
        latest_date = expenses["date"].max()
        cutoff = latest_date - timedelta(days=365)
        monthly_cat = monthly_cat[monthly_cat["month_start"] >= cutoff]

        predictions: Dict[str, float] = {}
        for cat, group in monthly_cat.groupby("category"):
            values = group["amount"].astype(float).tolist()
            if len(values) >= 4:
                # Train GradientBoostingRegressor on lag + month index features
                rows = []
                targets = []
                dates = group["month_start"].tolist()
                for idx in range(2, len(values)):
                    rows.append([
                        values[idx - 1],
                        float(np.mean(values[max(0, idx - 3):idx])),
                        dates[idx].month,
                    ])
                    targets.append(values[idx])
                X = np.array(rows, dtype=float)
                y = np.array(targets, dtype=float)
                gbr = GradientBoostingRegressor(
                    n_estimators=40,
                    max_depth=2,
                    learning_rate=0.1,
                    random_state=42,
                )
                gbr.fit(X, y)
                next_features = np.array(
                    [[values[-1], float(np.mean(values[-3:])), target_month]],
                    dtype=float,
                )
                pred = float(gbr.predict(next_features)[0])
            else:
                # Weighted average favoring the most recent months
                weights = np.arange(1, len(values) + 1, dtype=float)
                pred = float(np.average(values, weights=weights))

            predictions[str(cat)] = round(max(pred, 0.0), 2)

        return predictions

    def suggest_budgets(
        self,
        transactions: List[Dict[str, Any]],
        monthly_income: Optional[float] = None,
        savings_target_pct: float = 0.20,
    ) -> Dict[str, Any]:
        df = self.prepare_dataframe(transactions)
        expenses = df[df["type"] == "expense"].copy()
        if expenses.empty:
            return {
                "suggested_budgets": [],
                "projected_total_spend": 0.0,
                "savings_target_pct": round(savings_target_pct * 100, 1),
            }

        now = datetime.utcnow()
        predicted_map = self.predict_category_spending(transactions, now.month, now.year)

        # Infer monthly income from data if not explicitly provided
        inferred_income = monthly_income
        if inferred_income is None:
            incomes = df[df["type"] == "income"].copy()
            if not incomes.empty:
                incomes["month_start"] = incomes["date"].dt.to_period("M").dt.to_timestamp()
                inferred_income = float(incomes.groupby("month_start")["amount"].sum().mean())

        essential_cats = {"housing", "utilities", "food", "healthcare", "education", "debt_loan"}
        total_predicted = sum(predicted_map.values())
        spend_cap = (
            inferred_income * max(1.0 - savings_target_pct, 0.2)
            if inferred_income and inferred_income > 0
            else None
        )
        needs_trim = spend_cap is not None and total_predicted > spend_cap

        # Compute 3-month monthly averages for comparison
        expenses["month_start"] = expenses["date"].dt.to_period("M").dt.to_timestamp()
        cutoff_3m = expenses["date"].max() - timedelta(days=90)
        recent = expenses[expenses["month_start"] >= cutoff_3m]
        avg_3m_map = (
            recent.groupby(["category", "month_start"])["amount"]
            .sum()
            .groupby("category")
            .mean()
            .to_dict()
        )

        suggestions = []
        for cat, pred in sorted(predicted_map.items(), key=lambda x: x[1], reverse=True):
            is_essential = cat in essential_cats
            if needs_trim and not is_essential:
                suggested = round(pred * 0.90, -1) if pred >= 100 else round(pred * 0.90, 2)
                rationale = "Trimmed 10% to help meet your savings target."
            elif is_essential:
                suggested = round(pred * 1.05, -1) if pred >= 100 else round(pred * 1.05, 2)
                rationale = "Essential category with a 5% buffer above forecast."
            else:
                suggested = round(pred, -1) if pred >= 100 else round(pred, 2)
                rationale = "Aligned with your recent monthly spending trend."

            suggestions.append(
                {
                    "category": cat,
                    "suggested_amount": max(float(suggested), 100.0 if pred >= 50 else float(pred)),
                    "predicted_spend": round(pred, 2),
                    "avg_3m_spend": round(float(avg_3m_map.get(cat, pred)), 2),
                    "rationale": rationale,
                }
            )

        return {
            "suggested_budgets": suggestions,
            "projected_total_spend": round(total_predicted, 2),
            "estimated_monthly_income": round(float(inferred_income), 2) if inferred_income else None,
            "savings_target_pct": round(savings_target_pct * 100, 1),
        }

    def detect_anomalies(self, transactions: List[Dict[str, Any]]) -> Dict[str, Any]:
        df = self.prepare_dataframe(transactions)
        expenses = df[df["type"] == "expense"].copy()
        if len(expenses) < 6:
            return {"anomalies": [], "category_spikes": [], "model_used": "insufficient_data"}

        anomalies: List[Dict[str, Any]] = []
        # Per-transaction IsolationForest on amount + log(amount)
        amounts = expenses["amount"].values.reshape(-1, 1)
        iso = IsolationForest(contamination=0.1, random_state=42)
        preds = iso.fit_predict(amounts)
        median_amt = float(expenses["amount"].median())

        for idx, (_, row) in enumerate(expenses.iterrows()):
            if preds[idx] == -1 and float(row["amount"]) > median_amt * 1.75:
                anomalies.append(
                    {
                        "date": row["date"].strftime("%Y-%m-%d"),
                        "category": str(row["category"]),
                        "description": str(row.get("description", "")),
                        "amount": round(float(row["amount"]), 2),
                        "reason": f"Unusually high compared to your typical ₹{median_amt:,.0f} expense.",
                    }
                )

        # Category spike check (latest month vs prior monthly average)
        expenses["month_start"] = expenses["date"].dt.to_period("M").dt.to_timestamp()
        latest_month = expenses["month_start"].max()
        monthly_cat = expenses.groupby(["category", "month_start"])["amount"].sum().reset_index()

        spikes: List[Dict[str, Any]] = []
        for cat, group in monthly_cat.groupby("category"):
            current_rows = group[group["month_start"] == latest_month]
            prior_rows = group[group["month_start"] < latest_month]
            if current_rows.empty or prior_rows.empty:
                continue
            current_val = float(current_rows["amount"].iloc[0])
            prior_avg = float(prior_rows["amount"].mean())
            if prior_avg > 0 and current_val > prior_avg * 1.5:
                ratio = round(current_val / prior_avg, 1)
                spikes.append(
                    {
                        "category": str(cat),
                        "current_month_spend": round(current_val, 2),
                        "historical_avg": round(prior_avg, 2),
                        "multiplier": ratio,
                        "message": f"{str(cat).replace('_', ' ').title()} spend is {ratio}x your historical average.",
                    }
                )

        return {
            "anomalies": sorted(anomalies, key=lambda x: x["amount"], reverse=True)[:5],
            "category_spikes": sorted(spikes, key=lambda x: x["multiplier"], reverse=True)[:5],
            "model_used": "isolation_forest_and_baseline",
        }


ml_engine = FinTrackMLEngine()
