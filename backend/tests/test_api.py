import pytest
from app import create_app
from app.config import TestConfig

@pytest.fixture
def client():
    app = create_app(config_class=TestConfig, start_scheduler=False)
    with app.test_client() as client:
        yield client

def test_health_check(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "healthy"

def test_login_success(client):
    res = client.post("/api/auth/login", json={
        "email": "admin@attendflow.com",
        "password": "Admin@123"
    })
    assert res.status_code == 200
    data = res.get_json()
    assert "access_token" in data
    assert data["user"]["role"] == "admin"

def test_login_failure(client):
    res = client.post("/api/auth/login", json={
        "email": "admin@attendflow.com",
        "password": "WrongPassword"
    })
    assert res.status_code == 401

def test_get_policies_authenticated(client):
    login_res = client.post("/api/auth/login", json={
        "email": "john.dev@attendflow.com",
        "password": "Employee@123"
    })
    token = login_res.get_json()["access_token"]

    res = client.get("/api/policies", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()
    assert "policy" in data
    assert "holidays" in data
    assert len(data["holidays"]) > 0

def test_leave_pre_validation_valid(client):
    login_res = client.post("/api/auth/login", json={
        "email": "john.dev@attendflow.com",
        "password": "Employee@123"
    })
    token = login_res.get_json()["access_token"]

    # Use dates that do not overlap with seeded LV-2026-0003
    # 2026-12-15 is a Tuesday, 2026-12-17 is Thursday (3 working days)
    res = client.post("/api/leaves/validate", 
        headers={"Authorization": f"Bearer {token}"},
        json={
            "leave_type": "casual",
            "start_date": "2026-12-15",
            "end_date": "2026-12-17"
        }
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["valid"] is True
    assert data["days_count"] == 3

def test_leave_pre_validation_overlapping_detected(client):
    login_res = client.post("/api/auth/login", json={
        "email": "john.dev@attendflow.com",
        "password": "Employee@123"
    })
    token = login_res.get_json()["access_token"]

    from app.extensions import get_db
    db = get_db()
    existing = db.leave_requests.find_one({"request_id": "LV-2026-0003"})
    from datetime import date, timedelta
    start_date = existing["start_date"] if existing else (date.today() + timedelta(days=3)).strftime("%Y-%m-%d")
    end_date = existing["end_date"] if existing else (date.today() + timedelta(days=4)).strftime("%Y-%m-%d")

    # Overlaps with seeded pending request LV-2026-0003
    res = client.post("/api/leaves/validate", 
        headers={"Authorization": f"Bearer {token}"},
        json={
            "leave_type": "casual",
            "start_date": start_date,
            "end_date": end_date
        }
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["valid"] is False
    assert "Overlapping" in data["message"]

def test_manager_pending_approvals_and_action(client):
    # Login as Sarah (Engineering Manager)
    login_res = client.post("/api/auth/login", json={
        "email": "sarah.manager@attendflow.com",
        "password": "Manager@123"
    })
    token = login_res.get_json()["access_token"]

    # Get pending approvals
    pending_res = client.get("/api/approvals/pending", headers={"Authorization": f"Bearer {token}"})
    assert pending_res.status_code == 200
    data = pending_res.get_json()
    assert "pending_approvals" in data
    assert len(data["pending_approvals"]) > 0

    # Check staffing impact endpoint on the first pending request
    req_id = data["pending_approvals"][0]["id"]
    impact_res = client.get(f"/api/approvals/{req_id}/staffing-impact", headers={"Authorization": f"Bearer {token}"})
    assert impact_res.status_code == 200
    impact_data = impact_res.get_json()["staffing_impact"]
    assert "projected_percentage" in impact_data

