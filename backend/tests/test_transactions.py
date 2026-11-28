"""
Comprehensive Transactions & Categorization Test Suite
"""
import uuid
from fastapi.testclient import TestClient

def create_authenticated_user(client: TestClient):
    email = f"txtest_{uuid.uuid4().hex[:8]}@example.com"
    password = "TransactionUserPass123!"
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": "Tx Tester"}
    )
    login_resp = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password}
    )
    token = login_resp.json()["access_token"]
    return {"email": email, "token": token, "auth_header": {"Authorization": f"Bearer {token}"}}

def test_get_categories(client: TestClient):
    """Test retrieving distinct income and expense categories"""
    response = client.get("/api/v1/transactions/categories")
    assert response.status_code == 200
    data = response.json()
    assert "income" in data
    assert "expense" in data
    assert "salary" in data["income"]
    assert "freelance" in data["income"]
    assert "food" in data["expense"]
    assert "shopping" in data["expense"]
    assert "healthcare" in data["expense"]

def test_create_income_transaction(client: TestClient):
    """Test creating an income transaction with valid income category"""
    user = create_authenticated_user(client)
    response = client.post(
        "/api/v1/transactions/",
        json={
            "amount": 5000.00,
            "category": "salary",
            "description": "Tech Corp Monthly Salary",
            "date": "2026-11-01T10:00:00Z",
            "type": "income",
            "notes": "Direct bank deposit"
        },
        headers=user["auth_header"]
    )
    assert response.status_code == 201
    data = response.json()
    assert data["amount"] == 5000.00
    assert data["category"] == "salary"
    assert data["type"] == "income"
    assert "id" in data

def test_create_expense_transaction(client: TestClient):
    """Test creating an expense transaction with valid expense category"""
    user = create_authenticated_user(client)
    response = client.post(
        "/api/v1/transactions/",
        json={
            "amount": 42.50,
            "category": "food",
            "description": "Italian Restaurant Dinner",
            "date": "2026-11-15T19:30:00Z",
            "type": "expense"
        },
        headers=user["auth_header"]
    )
    assert response.status_code == 201
    data = response.json()
    assert data["amount"] == 42.50
    assert data["category"] == "food"
    assert data["type"] == "expense"

def test_category_type_mismatch_rejected(client: TestClient):
    """Test that creating an expense with an income category is rejected"""
    user = create_authenticated_user(client)
    response = client.post(
        "/api/v1/transactions/",
        json={
            "amount": 100.00,
            "category": "salary",  # Salary is income, not expense!
            "description": "Invalid category for expense",
            "date": "2026-11-20T12:00:00Z",
            "type": "expense"
        },
        headers=user["auth_header"]
    )
    assert response.status_code == 422, "Should reject income category on expense transaction"

def test_zero_or_negative_amount_rejected(client: TestClient):
    """Test that amount <= 0 is rejected"""
    user = create_authenticated_user(client)
    response = client.post(
        "/api/v1/transactions/",
        json={
            "amount": -50.00,
            "category": "food",
            "description": "Negative amount test",
            "date": "2026-11-20T12:00:00Z",
            "type": "expense"
        },
        headers=user["auth_header"]
    )
    assert response.status_code == 422

def test_filter_transactions_by_type(client: TestClient):
    """Test filtering transactions by type (income vs expense)"""
    user = create_authenticated_user(client)
    # Add 1 income
    client.post(
        "/api/v1/transactions/",
        json={"amount": 3000, "category": "freelance", "description": "Consulting Project", "date": "2026-11-10T10:00:00Z", "type": "income"},
        headers=user["auth_header"]
    )
    # Add 1 expense
    client.post(
        "/api/v1/transactions/",
        json={"amount": 120, "category": "utilities", "description": "Electric Bill", "date": "2026-11-12T10:00:00Z", "type": "expense"},
        headers=user["auth_header"]
    )

    # Filter income
    inc_resp = client.get("/api/v1/transactions/?transaction_type=income", headers=user["auth_header"])
    assert inc_resp.status_code == 200
    inc_items = inc_resp.json()
    assert all(tx["type"] == "income" for tx in inc_items)
    assert any(tx["category"] == "freelance" for tx in inc_items)

    # Filter expense
    exp_resp = client.get("/api/v1/transactions/?transaction_type=expense", headers=user["auth_header"])
    assert exp_resp.status_code == 200
    exp_items = exp_resp.json()
    assert all(tx["type"] == "expense" for tx in exp_items)
    assert any(tx["category"] == "utilities" for tx in exp_items)

def test_update_and_delete_transaction(client: TestClient):
    """Test updating and deleting a transaction"""
    user = create_authenticated_user(client)
    create_resp = client.post(
        "/api/v1/transactions/",
        json={"amount": 75.00, "category": "shopping", "description": "Online Shoes", "date": "2026-11-14T15:00:00Z", "type": "expense"},
        headers=user["auth_header"]
    )
    tx_id = create_resp.json()["id"]

    # Update amount & notes
    update_resp = client.put(
        f"/api/v1/transactions/{tx_id}",
        json={"amount": 89.99, "notes": "Added sales tax"},
        headers=user["auth_header"]
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["amount"] == 89.99
    assert update_resp.json()["notes"] == "Added sales tax"

    # Delete transaction
    del_resp = client.delete(f"/api/v1/transactions/{tx_id}", headers=user["auth_header"])
    assert del_resp.status_code == 204

    # Verify transaction is gone
    get_resp = client.get(f"/api/v1/transactions/{tx_id}", headers=user["auth_header"])
    assert get_resp.status_code == 404

def test_user_transaction_isolation(client: TestClient):
    """Test that User A cannot see or delete User B's transactions"""
    user_a = create_authenticated_user(client)
    user_b = create_authenticated_user(client)

    # User A creates transaction
    resp_a = client.post(
        "/api/v1/transactions/",
        json={"amount": 500, "category": "gift", "description": "Secret Gift", "date": "2026-11-18T10:00:00Z", "type": "income"},
        headers=user_a["auth_header"]
    )
    tx_id = resp_a.json()["id"]

    # User B tries to read User A's transaction
    get_resp = client.get(f"/api/v1/transactions/{tx_id}", headers=user_b["auth_header"])
    assert get_resp.status_code == 404

    # User B tries to delete User A's transaction
    del_resp = client.delete(f"/api/v1/transactions/{tx_id}", headers=user_b["auth_header"])
    assert del_resp.status_code == 404
