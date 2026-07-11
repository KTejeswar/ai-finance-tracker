"""
Transaction tests
"""
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_create_transaction():
    """Test creating a transaction"""
    # First we need to register and login to get a token
    # Register
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "test3@example.com",
            "password": "securepassword123",
            "full_name": "Test User 3"
        }
    )

    # Login
    login_response = client.post(
        "/api/v1/auth/login",
        data={
            "username": "test3@example.com",
            "password": "securepassword123"
        }
    )
    token = login_response.json()["access_token"]

    # Create transaction
    response = client.post(
        "/api/v1/transactions/",
        json={
            "amount": 25.50,
            "category": "food",
            "description": "Lunch at restaurant",
            "date": "2024-06-15T12:30:00Z",
            "type": "expense"
        },
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 201
    data = response.json()
    assert data["amount"] == 25.50
    assert data["category"] == "food"
    assert data["description"] == "Lunch at restaurant"
    assert data["type"] == "expense"
    assert "id" in data

def test_get_transactions():
    """Test getting transactions"""
    # First we need to register and login to get a token
    # Register
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "test4@example.com",
            "password": "securepassword123",
            "full_name": "Test User 4"
        }
    )

    # Login
    login_response = client.post(
        "/api/v1/auth/login",
        data={
            "username": "test4@example.com",
            "password": "securepassword123"
        }
    )
    token = login_response.json()["access_token"]

    # Create a transaction first
    client.post(
        "/api/v1/transactions/",
        json={
            "amount": 100.00,
            "category": "salary",
            "description": "Monthly salary",
            "date": "2024-06-01T09:00:00Z",
            "type": "income"
        },
        headers={"Authorization": f"Bearer {token}"}
    )

    # Get transactions
    response = client.get(
        "/api/v1/transactions/",
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 1
    assert data[0]["amount"] == 100.00
    assert data[0]["category"] == "salary"