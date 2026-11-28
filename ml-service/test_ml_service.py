from fastapi.testclient import TestClient

import main


def run_checks() -> None:
    with TestClient(main.app) as client:
        r = client.get("/")
        assert r.status_code == 200, r.text

        c1 = client.post(
            "/classify-transaction",
            json={"description": "SWIGGY INSTAMART ORDER", "transaction_type": "expense"},
        ).json()
        assert c1["category"] == "food" and c1["source"] == "ml_tfidf", c1

        c2 = client.post(
            "/classify-transaction",
            json={"description": "MONTHLY SALARY CREDIT", "transaction_type": "income"},
        ).json()
        assert c2["category"] == "salary" and c2["source"] == "ml_tfidf", c2

        cb = client.post(
            "/classify-batch",
            json={
                "items": [
                    {"description": "UBER CAB RIDE", "transaction_type": "expense"},
                    {"description": "BESCOM ELECTRICITY BILL", "transaction_type": "expense"},
                ]
            },
        ).json()
        assert [x["category"] for x in cb["results"]] == ["transportation", "utilities"], cb

        txs = [
            {"amount": 45000, "category": "salary", "description": "Salary", "date": "2026-07-01T00:00:00Z", "type": "income"},
            {"amount": 45000, "category": "salary", "description": "Salary", "date": "2026-08-01T00:00:00Z", "type": "income"},
            {"amount": 45000, "category": "salary", "description": "Salary", "date": "2026-09-01T00:00:00Z", "type": "income"},
            {"amount": 45000, "category": "salary", "description": "Salary", "date": "2026-10-01T00:00:00Z", "type": "income"},
            {"amount": 4000, "category": "food", "description": "Swiggy", "date": "2026-06-15T12:00:00Z", "type": "expense"},
            {"amount": 4200, "category": "food", "description": "Zomato", "date": "2026-07-15T12:00:00Z", "type": "expense"},
            {"amount": 4500, "category": "food", "description": "Blinkit", "date": "2026-08-15T12:00:00Z", "type": "expense"},
            {"amount": 4800, "category": "food", "description": "Dmart", "date": "2026-09-15T12:00:00Z", "type": "expense"},
            {"amount": 12000, "category": "food", "description": "Party dinner", "date": "2026-10-15T12:00:00Z", "type": "expense"},
            {"amount": 1500, "category": "utilities", "description": "Bescom", "date": "2026-10-10T12:00:00Z", "type": "expense"},
            {"amount": 800, "category": "transportation", "description": "Uber", "date": "2026-10-12T12:00:00Z", "type": "expense"},
        ]

        pe = client.post(
            "/predict-expenses",
            json={"user_id": "u1", "transactions": txs, "months_to_predict": 2},
        ).json()
        assert len(pe["predictions"]) == 2 and all(p >= 0 for p in pe["predictions"]), pe

        pc = client.post(
            "/predict-category",
            json={"user_id": "u1", "transactions": txs, "month": 11, "year": 2026},
        ).json()
        assert "food" in pc and pc["food"] > 0, pc

        sb = client.post(
            "/suggest-budgets",
            json={"user_id": "u1", "transactions": txs, "savings_target_pct": 0.2},
        ).json()
        assert len(sb["suggested_budgets"]) >= 1 and sb["projected_total_spend"] > 0, sb

        da = client.post(
            "/detect-anomalies",
            json={"user_id": "u1", "transactions": txs},
        ).json()
        assert len(da["category_spikes"]) >= 1, da

        fh = client.post(
            "/financial-health",
            json={"user_id": "u1", "transactions": txs},
        ).json()
        assert 0 <= fh["financial_health_score"] <= 100, fh

        ar = client.post(
            "/ai-recommendations",
            json={
                "user_id": "u1",
                "transactions": txs,
                "budgets": [{"category": "food", "amount": 5000, "spent": 12000}],
            },
        ).json()
        assert len(ar["recommendations"]) >= 1 and all("$" not in rec for rec in ar["recommendations"]), ar

        print("ALL ML SERVICE CHECKS PASSED (9/9 endpoints verified)")


if __name__ == "__main__":
    run_checks()
