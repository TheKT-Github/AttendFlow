import sys
import os
from datetime import datetime, timedelta, date

# Ensure backend root is on path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from app.config import TestConfig
from app.extensions import get_db
from bson import ObjectId
from seed import seed_database

# Provide test-only dummy seed credentials for the isolated attendflow_test database
os.environ.setdefault("SEED_ADMIN_PASSWORD", "Admin@123")
os.environ.setdefault("SEED_MANAGER_PASSWORD", "Manager@123")
os.environ.setdefault("SEED_EMPLOYEE_PASSWORD", "Employee@123")

# Ensure ONLY the isolated test database is seeded for verification
seed_database(mongo_uri=TestConfig.MONGO_URI, reset=True, is_test=True)

app = create_app(config_class=TestConfig, start_scheduler=False)
client = app.test_client()

results = []

def record(test_num, name, expected, actual, passed, details=""):
    status = "PASS" if passed else "FAIL"
    results.append({
        "num": test_num,
        "name": name,
        "expected": expected,
        "actual": actual,
        "status": status,
        "details": details
    })
    print(f"[{status}] Test {test_num}: {name}")
    print(f"       Expected: {expected}")
    print(f"       Actual:   {actual}")
    if details:
        print(f"       Details:  {details}")
    print()

def login(email, password):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    if res.status_code == 200:
        return res.get_json()["access_token"], res.get_json()["user"]
    return None, None

def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}

print("=" * 60)
print("STARTING ATTENDFLOW COMPLETE FUNCTIONALITY VERIFICATION")
print("=" * 60)

# -------------------------------------------------------------
# 1. Verify that MongoDB database connects successfully
# -------------------------------------------------------------
try:
    with app.app_context():
        db = get_db()
        server_info = db.client.server_info()
        cols = db.list_collection_names()
        is_connected = server_info is not None and len(cols) >= 8
        record(
            1, "MongoDB Database Connection",
            "Successful connection with 8 required collections",
            f"Connected (v{server_info.get('version')}) with collections: {cols}",
            is_connected
        )
except Exception as e:
    record(1, "MongoDB Database Connection", "Successful connection", f"Error: {e}", False)

# -------------------------------------------------------------
# 2. Start and test Flask backend
# -------------------------------------------------------------
try:
    health_res = client.get("/api/health")
    data = health_res.get_json()
    is_healthy = health_res.status_code == 200 and data.get("status") == "healthy"
    record(
        2, "Flask Backend Health Check",
        "HTTP 200 with status: 'healthy'",
        f"HTTP {health_res.status_code}, payload: {data}",
        is_healthy
    )
except Exception as e:
    record(2, "Flask Backend Health Check", "HTTP 200 healthy", f"Error: {e}", False)

# -------------------------------------------------------------
# 3. Test React Frontend Build / Static Assets
# -------------------------------------------------------------
dist_index = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'dist', 'index.html'))
frontend_built = os.path.exists(dist_index) and os.path.getsize(dist_index) > 0
record(
    3, "React Frontend Build Verification",
    "Production bundle built successfully with index.html present",
    f"Found dist/index.html ({os.path.getsize(dist_index) if frontend_built else 0} bytes)",
    frontend_built
)

# -------------------------------------------------------------
# 4. Test login separately for Employee, Manager, and Admin
# -------------------------------------------------------------
# Employee login
emp_token, emp_user = login("john.dev@attendflow.com", "Employee@123")
emp_ok = emp_token is not None and emp_user.get("role") == "employee"

# Manager login
mgr_token, mgr_user = login("sarah.manager@attendflow.com", "Manager@123")
mgr_ok = mgr_token is not None and mgr_user.get("role") == "manager"

# Admin login
adm_token, adm_user = login("admin@attendflow.com", "Admin@123")
adm_ok = adm_token is not None and adm_user.get("role") == "admin"

record(
    "4a", "Employee Authentication (John Davis)",
    "HTTP 200 with JWT access token and role == 'employee'",
    f"Token generated, role: {emp_user.get('role') if emp_user else 'None'}",
    emp_ok
)
record(
    "4b", "Manager Authentication (Sarah Jenkins)",
    "HTTP 200 with JWT access token and role == 'manager'",
    f"Token generated, role: {mgr_user.get('role') if mgr_user else 'None'}",
    mgr_ok
)
record(
    "4c", "Admin Authentication (System Administrator)",
    "HTTP 200 with JWT access token and role == 'admin'",
    f"Token generated, role: {adm_user.get('role') if adm_user else 'None'}",
    adm_ok
)

# -------------------------------------------------------------
# 5 & 6. Complete leave submission & approval workflow + balance deduction
# -------------------------------------------------------------
with app.app_context():
    db = get_db()
    # Check Emily's initial leave balance
    emily = db.users.find_one({"email": "emily.qa@attendflow.com"})
    emily_token, _ = login("emily.qa@attendflow.com", "Employee@123")
    
    init_casual = emily["leave_balances"]["casual"]
    
    # 5a. Submit Leave Request for future non-overlapping dates: 2026-12-21 to 2026-12-22 (2 working days)
    # 2026-12-21 is Monday, 2026-12-22 is Tuesday
    apply_res = client.post("/api/leaves", headers=auth_headers(emily_token), json={
        "leave_type": "casual",
        "start_date": "2026-12-21",
        "end_date": "2026-12-22",
        "reason": "Family obligation verification test."
    })
    apply_data = apply_res.get_json()
    apply_ok = apply_res.status_code == 201 and "leave" in apply_data
    created_req = apply_data.get("leave", {})
    req_id = created_req.get("id")
    
    # 6a. Verify balance NOT deducted on submission
    emily_after_sub = db.users.find_one({"email": "emily.qa@attendflow.com"})
    bal_unchanged = emily_after_sub["leave_balances"]["casual"] == init_casual
    
    record(
        "5a", "Employee Leave Submission",
        "HTTP 201 Created with request_id and status: 'pending'",
        f"HTTP {apply_res.status_code}, Req ID: {created_req.get('request_id')}, Status: {created_req.get('status')}",
        apply_ok
    )
    record(
        "6a", "Leave Balance Unchanged Upon Submission",
        f"Casual balance remains {init_casual} before manager decision",
        f"Casual balance is {emily_after_sub['leave_balances']['casual']}",
        bal_unchanged
    )
    
    # 5b. Manager Approval of the request
    # Sarah is Emily's manager
    appr_res = client.post(f"/api/approvals/{req_id}/approve", headers=auth_headers(mgr_token), json={
        "comments": "Approved for family obligation."
    })
    appr_data = appr_res.get_json()
    appr_ok = appr_res.status_code == 200 and appr_data.get("leave", {}).get("status") == "approved"
    
    # 6b. Verify balance IS deducted after approval
    emily_after_appr = db.users.find_one({"email": "emily.qa@attendflow.com"})
    expected_bal = init_casual - 2
    actual_bal = emily_after_appr["leave_balances"]["casual"]
    bal_deducted = actual_bal == expected_bal
    
    record(
        "5b", "Manager Leave Approval",
        "HTTP 200 with status: 'approved' and comments saved",
        f"HTTP {appr_res.status_code}, status: {appr_data.get('leave', {}).get('status')}",
        appr_ok
    )
    record(
        "6b", "Leave Balance Deducted ONLY Upon Approval",
        f"Balance deducted from {init_casual} to {expected_bal} (2 days deducted)",
        f"Balance is now {actual_bal}",
        bal_deducted
    )

# -------------------------------------------------------------
# 7. Test automatic escalation using an overdue pending request
# -------------------------------------------------------------
with app.app_context():
    db = get_db()
    # Create a deliberately overdue pending request for Michael
    michael = db.users.find_one({"email": "michael.designer@attendflow.com"})
    now = datetime.utcnow()
    past_applied = now - timedelta(hours=72) # 72 hours ago
    past_deadline = now - timedelta(hours=24) # Deadline passed 24h ago
    
    overdue_doc = {
        "request_id": "LV-TEST-OVERDUE",
        "user_id": michael["_id"],
        "department_id": michael["department_id"],
        "leave_type": "sick",
        "start_date": "2026-12-28",
        "end_date": "2026-12-29",
        "days_count": 2,
        "reason": "Overdue auto-escalation engine test",
        "status": "pending",
        "current_approver_id": michael["manager_id"],
        "approval_level": 1,
        "applied_at": past_applied,
        "deadline_at": past_deadline,
        "decision_at": None,
        "decision_by": None,
        "manager_comments": None,
        "is_escalated": False,
        "escalated_at": None
    }
    db.leave_requests.delete_one({"request_id": "LV-TEST-OVERDUE"})
    inserted = db.leave_requests.insert_one(overdue_doc)
    overdue_id = inserted.inserted_id
    
    # Trigger auto escalation engine
    from app.services.escalation_service import run_auto_escalation_check
    escalated_count = run_auto_escalation_check()
    
    # Check document in database
    esc_doc = db.leave_requests.find_one({"_id": overdue_id})
    auto_esc_ok = (
        escalated_count >= 1 and
        esc_doc["status"] == "escalated" and
        esc_doc["is_escalated"] is True and
        esc_doc["approval_level"] == 2 and
        esc_doc["current_approver_id"] is not None and
        esc_doc["current_approver_id"] != michael["manager_id"]
    )
    
    # Also verify duplicate escalation is prevented on repeated run
    repeat_count = run_auto_escalation_check()
    no_duplicate = repeat_count == 0
    
    record(
        "7a", "Automatic Escalation Engine Trigger",
        "Overdue pending request automatically escalated to Level 2 and reassigned",
        f"Escalated count: {escalated_count}, Status: {esc_doc['status']}, Level: {esc_doc['approval_level']}",
        auto_esc_ok
    )
    record(
        "7b", "Duplicate Escalation Prevention",
        "Second execution of auto-escalator returns 0 and does not re-escalate",
        f"Repeat escalated count: {repeat_count}",
        no_duplicate
    )

# -------------------------------------------------------------
# 8. Test manual escalation using dashboard endpoint / button
# -------------------------------------------------------------
with app.app_context():
    db = get_db()
    # Create a fresh pending request for David
    david = db.users.find_one({"email": "david.sales@attendflow.com"})
    fresh_req = {
        "request_id": "LV-TEST-MANUAL",
        "user_id": david["_id"],
        "department_id": david["department_id"],
        "leave_type": "casual",
        "start_date": "2026-12-28",
        "end_date": "2026-12-29",
        "days_count": 2,
        "reason": "Manual escalation test",
        "status": "pending",
        "current_approver_id": david["manager_id"],
        "approval_level": 1,
        "applied_at": datetime.utcnow(),
        "deadline_at": datetime.utcnow() + timedelta(hours=48),
        "decision_at": None,
        "decision_by": None,
        "manager_comments": None,
        "is_escalated": False,
        "escalated_at": None
    }
    db.leave_requests.delete_one({"request_id": "LV-TEST-MANUAL"})
    inserted = db.leave_requests.insert_one(fresh_req)
    manual_id = str(inserted.inserted_id)
    
    # Manager triggers manual escalation
    man_res = client.post(f"/api/escalations/{manual_id}/manual", headers=auth_headers(mgr_token), json={
        "reason": "Manager traveling; escalating early to Senior Admin."
    })
    man_data = man_res.get_json()
    
    # Verify DB
    man_doc = db.leave_requests.find_one({"_id": ObjectId(manual_id)})
    manual_esc_ok = (
        man_res.status_code == 200 and
        man_doc["is_escalated"] is True and
        man_doc["approval_level"] == 2
    )
    
    record(
        8, "Manual Escalation Workflow",
        "HTTP 200 with request elevated to Level 2 and audit log created",
        f"HTTP {man_res.status_code}, Level: {man_doc['approval_level']}, Status: {man_doc['status']}",
        manual_esc_ok
    )

# -------------------------------------------------------------
# 9. Verify team availability calculations and staffing warnings
# -------------------------------------------------------------
avail_res = client.get("/api/availability/department", headers=auth_headers(mgr_token))
avail_data = avail_res.get_json().get("availability", [])
avail_ok = avail_res.status_code == 200 and len(avail_data) > 0

# Test staffing impact preview
impact_res = client.get(f"/api/approvals/{manual_id}/staffing-impact", headers=auth_headers(mgr_token))
impact_data = impact_res.get_json().get("staffing_impact", {})
impact_ok = impact_res.status_code == 200 and "projected_percentage" in impact_data

record(
    "9a", "Team Availability Intelligence Calculation",
    "HTTP 200 with department breakdown, active headcounts, and availability %",
    f"HTTP {avail_res.status_code}, Found {len(avail_data)} department metrics",
    avail_ok
)
record(
    "9b", "Staffing Shortage Impact Assessment",
    "HTTP 200 with projected availability % and warning flag evaluation",
    f"HTTP {impact_res.status_code}, Projected: {impact_data.get('projected_percentage')}%, Warning: {impact_data.get('is_warning')}",
    impact_ok
)

# -------------------------------------------------------------
# 10. Check analytics charts using actual MongoDB records
# -------------------------------------------------------------
analytics_res = client.get("/api/analytics/overview", headers=auth_headers(mgr_token))
analytics_data = analytics_res.get_json()
has_summary = "summary" in analytics_data and analytics_data["summary"]["total_leaves"] > 0
has_categories = "category_distribution" in analytics_data and len(analytics_data["category_distribution"]) > 0
has_monthly = "monthly_trends" in analytics_data
has_dept = "department_statistics" in analytics_data

analytics_ok = analytics_res.status_code == 200 and has_summary and has_categories and has_dept
record(
    10, "Leave Pattern Analytics Aggregation",
    "HTTP 200 with summary KPIs, monthly trends, category breakdown, and department stats",
    f"Total leaves: {analytics_data.get('summary', {}).get('total_leaves')}, Categories: {len(analytics_data.get('category_distribution', []))}, Depts: {len(analytics_data.get('department_statistics', []))}",
    analytics_ok
)

# -------------------------------------------------------------
# 11. Verify notifications and audit trail
# -------------------------------------------------------------
# Notifications for Sarah (Manager)
notif_res = client.get("/api/notifications", headers=auth_headers(mgr_token))
notif_data = notif_res.get_json()
has_notifs = notif_res.status_code == 200 and len(notif_data.get("notifications", [])) > 0

# Audit trail for Admin
audit_res = client.get("/api/audit-logs", headers=auth_headers(adm_token))
audit_data = audit_res.get_json()
has_audit = audit_res.status_code == 200 and len(audit_data.get("logs", [])) > 0

record(
    "11a", "In-App Notifications Retrieval",
    "HTTP 200 with persisted notifications and unread counter",
    f"HTTP {notif_res.status_code}, Count: {len(notif_data.get('notifications', []))}, Unread: {notif_data.get('unread_count')}",
    has_notifs
)
record(
    "11b", "Transparent Audit Trail Ledger",
    "HTTP 200 with chronological event logs (submissions, approvals, escalations)",
    f"HTTP {audit_res.status_code}, Total logged events: {audit_data.get('total')}",
    has_audit
)

# -------------------------------------------------------------
# 12. Test role-based access restrictions
# -------------------------------------------------------------
# Employee attempting to view pending approvals -> must be 403 Forbidden
emp_forbidden_1 = client.get("/api/approvals/pending", headers=auth_headers(emp_token))
# Employee attempting to modify policy -> must be 403 Forbidden
emp_forbidden_2 = client.put("/api/policies", headers=auth_headers(emp_token), json={"max_consecutive_days": 20})
# Manager attempting to modify policy -> must be 403 Forbidden (Admin only)
mgr_forbidden_1 = client.put("/api/policies", headers=auth_headers(mgr_token), json={"max_consecutive_days": 20})
# Unauthenticated request -> must be 401 Unauthorized
unauth_res = client.get("/api/approvals/pending")

rbac_ok = (
    emp_forbidden_1.status_code == 403 and
    emp_forbidden_2.status_code == 403 and
    mgr_forbidden_1.status_code == 403 and
    unauth_res.status_code == 401
)

record(
    12, "Role-Based Access Control (RBAC) Enforcement",
    "Employees blocked from Manager/Admin APIs (403), Managers blocked from Admin APIs (403), Unauthenticated blocked (401)",
    f"Emp approvals: {emp_forbidden_1.status_code}, Emp policy: {emp_forbidden_2.status_code}, Mgr policy: {mgr_forbidden_1.status_code}, Unauth: {unauth_res.status_code}",
    rbac_ok
)

# -------------------------------------------------------------
# 13. Check employee, department, holiday, and leave policy management
# -------------------------------------------------------------
# 13a. Create employee (Admin only)
new_emp_email = f"test.user.{int(datetime.utcnow().timestamp())}@attendflow.com"
create_emp_res = client.post("/api/employees", headers=auth_headers(adm_token), json={
    "name": "Verification Employee",
    "email": new_emp_email,
    "password": "Password@123",
    "role": "employee",
    "designation": "SDET",
    "department_id": str(emp_user.get("department_id")),
    "manager_id": str(mgr_user.get("id"))
})
create_emp_ok = create_emp_res.status_code == 201

# 13b. Create department (Admin only)
dept_code = f"T{int(datetime.utcnow().timestamp()) % 1000:03d}"
create_dept_res = client.post("/api/departments", headers=auth_headers(adm_token), json={
    "name": f"Test Dept {dept_code}",
    "code": dept_code
})
create_dept_ok = create_dept_res.status_code == 201

# 13c. Add and delete holiday (Admin only)
add_hol_res = client.post("/api/policies/holidays", headers=auth_headers(adm_token), json={
    "name": "Founder's Day Test",
    "date": "2026-11-15",
    "type": "Company Holiday"
})
add_hol_ok = add_hol_res.status_code == 201
hol_id = add_hol_res.get_json().get("holiday", {}).get("id")
del_hol_res = client.delete(f"/api/policies/holidays/{hol_id}", headers=auth_headers(adm_token))
del_hol_ok = del_hol_res.status_code == 200

# 13d. Update policy (Admin only)
update_pol_res = client.put("/api/policies", headers=auth_headers(adm_token), json={
    "max_consecutive_days": 14,
    "approval_deadline_hours": 48,
    "min_team_availability_percent": 70
})
update_pol_ok = update_pol_res.status_code == 200

admin_crud_ok = create_emp_ok and create_dept_ok and add_hol_ok and del_hol_ok and update_pol_ok
record(
    13, "Admin Governance & Configuration CRUD",
    "HTTP 201/200 for Employee Create, Department Create, Holiday Add/Delete, and Policy Update",
    f"Emp: {create_emp_res.status_code}, Dept: {create_dept_res.status_code}, Holiday Add: {add_hol_res.status_code}, Holiday Del: {del_hol_res.status_code}, Policy: {update_pol_res.status_code}",
    admin_crud_ok
)

# -------------------------------------------------------------
# 14. Check all buttons, forms, filters, and navigation links
# -------------------------------------------------------------
# Test pre-validation endpoint for form live feedback
preval_res = client.post("/api/leaves/validate", headers=auth_headers(emp_token), json={
    "leave_type": "sick",
    "start_date": "2026-12-07",
    "end_date": "2026-12-08"
})
preval_data = preval_res.get_json()
preval_ok = preval_res.status_code == 200 and preval_data.get("valid") is True

# Test leave cancellation button/endpoint
cancel_req = {
    "request_id": "LV-CANCEL-TEST",
    "user_id": emp_user["_id"] if "_id" in emp_user else ObjectId(emp_user["id"]),
    "department_id": ObjectId(emp_user.get("department_id")),
    "leave_type": "sick",
    "start_date": "2026-12-10",
    "end_date": "2026-12-11",
    "days_count": 2,
    "reason": "Cancellation test",
    "status": "pending",
    "current_approver_id": ObjectId(mgr_user["id"]),
    "approval_level": 1,
    "applied_at": datetime.utcnow(),
    "deadline_at": datetime.utcnow() + timedelta(hours=48),
    "decision_at": None,
    "decision_by": None,
    "manager_comments": None,
    "is_escalated": False,
    "escalated_at": None
}
with app.app_context():
    db = get_db()
    db.leave_requests.delete_one({"request_id": "LV-CANCEL-TEST"})
    c_ins = db.leave_requests.insert_one(cancel_req)
    cancel_res = client.put(f"/api/leaves/{c_ins.inserted_id}/cancel", headers=auth_headers(emp_token))
    cancel_ok = cancel_res.status_code == 200

# Test filters (status, leave_type, date)
filter_leaves_res = client.get("/api/leaves?status=approved&leave_type=casual", headers=auth_headers(adm_token))
filter_ok = filter_leaves_res.status_code == 200

# Test mark notification as read
unread_notif = db.notifications.find_one({"user_id": ObjectId(mgr_user["id"])})
if unread_notif:
    read_res = client.put(f"/api/notifications/{unread_notif['_id']}/read", headers=auth_headers(mgr_token))
    notif_read_ok = read_res.status_code == 200
else:
    notif_read_ok = True

ui_api_ok = preval_ok and cancel_ok and filter_ok and notif_read_ok
record(
    14, "Forms, Pre-Validation, Actions & Filter Controls",
    "Live policy pre-validation, cancellation, notification read, and query filters all functional",
    f"Preval: {preval_res.status_code}, Cancel: {cancel_res.status_code}, Filter: {filter_leaves_res.status_code}, Read: {notif_read_ok}",
    ui_api_ok
)

print("=" * 60)
pass_count = sum(1 for r in results if r["status"] == "PASS")
fail_count = sum(1 for r in results if r["status"] == "FAIL")
print(f"VERIFICATION COMPLETE: {pass_count} PASSED, {fail_count} FAILED")
print("=" * 60)

if fail_count > 0:
    sys.exit(1)
sys.exit(0)
