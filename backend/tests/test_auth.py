"""
Comprehensive Authentication & Authorization Test Suite
"""
import uuid
from fastapi.testclient import TestClient
from main import app

def generate_random_email():
    return f"testuser_{uuid.uuid4().hex[:8]}@example.com"

def test_register_success(client: TestClient):
    """Test standard user registration and verify security masking"""
    email = generate_random_email()
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": email.upper(),  # Send uppercase to test auto-lowercasing
            "password": "SecurePassword123!",
            "full_name": "Antigravity Test User"
        }
    )
    assert response.status_code == 201, f"Expected 201, got {response.status_code}: {response.text}"
    data = response.json()
    assert data["email"] == email.lower(), "Email must be normalized to lowercase"
    assert data["full_name"] == "Antigravity Test User"
    assert "id" in data, "Created user must have an id"
    assert "hashed_password" not in data, "CRITICAL: hashed_password must NEVER be returned in response"

def test_register_duplicate_email(client: TestClient):
    """Test duplicate registration returns 400 Bad Request"""
    email = generate_random_email()
    # First registration
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "SecurePassword123!", "full_name": "First User"}
    )
    # Duplicate registration attempt
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "AnotherPassword456!", "full_name": "Duplicate User"}
    )
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"].lower()

def test_register_invalid_email(client: TestClient):
    """Test invalid email format returns 422"""
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "not-a-valid-email", "password": "SecurePassword123!", "full_name": "Bad Email"}
    )
    assert response.status_code == 422

def test_register_short_password(client: TestClient):
    """Test password shorter than 8 characters is rejected with 422"""
    response = client.post(
        "/api/v1/auth/register",
        json={"email": generate_random_email(), "password": "short", "full_name": "Short Pass"}
    )
    assert response.status_code == 422

def test_login_form_data(client: TestClient):
    """Test OAuth2 standard form login (x-www-form-urlencoded)"""
    email = generate_random_email()
    password = "MySecurePassword123"
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": "Form Login User"}
    )

    response = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == email.lower()

def test_login_json(client: TestClient):
    """Test modern JSON payload login (/api/v1/auth/login/json)"""
    email = generate_random_email()
    password = "MySecurePassword123"
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": "JSON Login User"}
    )

    response = client.post(
        "/api/v1/auth/login/json",
        json={"email": email, "password": password}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"

def test_login_case_insensitivity(client: TestClient):
    """Test logging in with different case variations works seamlessly"""
    email = generate_random_email()
    password = "CaseSensitivePassword123"
    client.post(
        "/api/v1/auth/register",
        json={"email": email.lower(), "password": password, "full_name": "Case User"}
    )

    # Login with mixed case email
    response = client.post(
        "/api/v1/auth/login",
        data={"username": email.upper(), "password": password}
    )
    assert response.status_code == 200, "Login must succeed regardless of email casing"

def test_login_invalid_password(client: TestClient):
    """Test login with wrong password fails with 400"""
    email = generate_random_email()
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "CorrectPassword123", "full_name": "Wrong Pass User"}
    )

    response = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": "WrongPassword999"}
    )
    assert response.status_code == 400
    assert "incorrect email or password" in response.json()["detail"].lower()

def test_login_nonexistent_user(client: TestClient):
    """Test login for nonexistent user fails with 400"""
    response = client.post(
        "/api/v1/auth/login",
        data={"username": "ghost_user_99999@example.com", "password": "SomePassword123"}
    )
    assert response.status_code == 400

def test_get_current_user_me(client: TestClient):
    """Test /api/v1/auth/me returns the active user profile"""
    email = generate_random_email()
    password = "PasswordForMe123"
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": "Profile User"}
    )

    login_resp = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password}
    )
    token = login_resp.json()["access_token"]

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert me_resp.status_code == 200
    me_data = me_resp.json()
    assert me_data["email"] == email.lower()
    assert me_data["full_name"] == "Profile User"
    assert "hashed_password" not in me_data

def test_get_me_unauthorized(client: TestClient):
    """Test /api/v1/auth/me returns 401 without token"""
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401

def test_logout(client: TestClient):
    """Test /api/v1/auth/logout endpoint exists and returns success"""
    response = client.post("/api/v1/auth/logout")
    assert response.status_code == 200
    assert "logged out" in response.json()["msg"].lower()

def test_refresh_token(client: TestClient):
    """Test refresh token workflow"""
    email = generate_random_email()
    password = "RefreshPassword123"
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": "Refresh User"}
    )

    login_resp = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password}
    )
    refresh_tok = login_resp.json()["refresh_token"]

    ref_resp = client.post(
        f"/api/v1/auth/refresh-token?refresh_token={refresh_tok}"
    )
    assert ref_resp.status_code == 200
    assert "access_token" in ref_resp.json()
