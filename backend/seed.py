import os
from datetime import datetime, timedelta, date
from pymongo import MongoClient, ASCENDING
from werkzeug.security import generate_password_hash
from dotenv import load_dotenv

load_dotenv()

import argparse

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/attendflow")

def seed_database(mongo_uri=None, reset=False, is_test=False):
    target_uri = mongo_uri or MONGO_URI
    print(f"[Seed] Connecting to MongoDB: {target_uri}")
    client = MongoClient(target_uri)
    db_name = target_uri.rsplit("/", 1)[-1].split("?")[0] or "attendflow"
    db = client[db_name]

    # Safety Guard: Check production environment
    if os.getenv("FLASK_ENV") == "production" and reset:
        raise RuntimeError("Database collection reset is strictly forbidden in production environment!")

    # Check existing data if reset is not explicitly authorized
    existing_users = db.users.count_documents({})
    if existing_users > 0 and not reset:
        print(f"[Seed Notice] Target database '{db_name}' already contains {existing_users} user records.")
        print("[Seed Notice] Safe mode active: database reset was not requested (reset=False).")
        print("[Seed Notice] Existing collections will NOT be dropped or overwritten.")
        print("[Seed Notice] To initialize a clean test database, pass reset=True or use --reset CLI flag.\n")
        return False

    if reset:
        # Clean existing collections for an explicitly authorized pristine seed
        print(f"[Seed] Resetting database collections for target '{db_name}'...")
        for col in ["users", "departments", "leave_policies", "holidays", "leave_requests", "notifications", "escalation_history", "audit_logs"]:
            db[col].drop()
    else:
        print(f"[Seed] Initializing empty database '{db_name}'...")

    # 1. Seed Departments
    print("[Seed] Seeding departments...")
    dept_eng = db.departments.insert_one({
        "name": "Engineering",
        "code": "ENG",
        "manager_id": None,
        "created_at": datetime.utcnow()
    })
    dept_hr = db.departments.insert_one({
        "name": "Human Resources",
        "code": "HR",
        "manager_id": None,
        "created_at": datetime.utcnow()
    })
    dept_sales = db.departments.insert_one({
        "name": "Sales & Marketing",
        "code": "SALES",
        "manager_id": None,
        "created_at": datetime.utcnow()
    })

    eng_id = dept_eng.inserted_id
    hr_id = dept_hr.inserted_id
    sales_id = dept_sales.inserted_id

    # 2. Seed Users
    raw_admin_pw = os.getenv("SEED_ADMIN_PASSWORD")
    raw_manager_pw = os.getenv("SEED_MANAGER_PASSWORD")
    raw_employee_pw = os.getenv("SEED_EMPLOYEE_PASSWORD")

    if not raw_admin_pw or not raw_manager_pw or not raw_employee_pw:
        raise RuntimeError(
            "Missing seed password environment variables. Set SEED_ADMIN_PASSWORD, "
            "SEED_MANAGER_PASSWORD, and SEED_EMPLOYEE_PASSWORD in backend/.env before seeding."
        )

    print("[Seed] Seeding users with hashed passwords...")
    admin_pw = generate_password_hash(raw_admin_pw)
    manager_pw = generate_password_hash(raw_manager_pw)
    employee_pw = generate_password_hash(raw_employee_pw)

    # Admin
    admin_res = db.users.insert_one({
        "name": "System Administrator",
        "email": "admin@attendflow.com",
        "password_hash": admin_pw,
        "role": "admin",
        "department_id": hr_id,
        "manager_id": None,
        "designation": "Director of People & Ops",
        "leave_balances": {"casual": 12, "sick": 10, "earned": 15, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=90)
    })
    admin_id = admin_res.inserted_id

    # Manager 1 (Engineering Lead)
    sarah_res = db.users.insert_one({
        "name": "Sarah Jenkins",
        "email": "sarah.manager@attendflow.com",
        "password_hash": manager_pw,
        "role": "manager",
        "department_id": eng_id,
        "manager_id": admin_id,
        "designation": "Engineering Manager",
        "leave_balances": {"casual": 10, "sick": 9, "earned": 12, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=80)
    })
    sarah_id = sarah_res.inserted_id

    # Manager 2 (HR Lead)
    alex_res = db.users.insert_one({
        "name": "Alex Mercer",
        "email": "alex.manager@attendflow.com",
        "password_hash": manager_pw,
        "role": "manager",
        "department_id": hr_id,
        "manager_id": admin_id,
        "designation": "HR Operations Lead",
        "leave_balances": {"casual": 11, "sick": 10, "earned": 14, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=75)
    })
    alex_id = alex_res.inserted_id

    # Update department manager IDs
    db.departments.update_one({"_id": eng_id}, {"$set": {"manager_id": sarah_id}})
    db.departments.update_one({"_id": hr_id}, {"$set": {"manager_id": alex_id}})

    # Employees
    john_res = db.users.insert_one({
        "name": "John Davis",
        "email": "john.dev@attendflow.com",
        "password_hash": employee_pw,
        "role": "employee",
        "department_id": eng_id,
        "manager_id": sarah_id,
        "designation": "Senior Full-Stack Engineer",
        "leave_balances": {"casual": 8, "sick": 7, "earned": 11, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=60)
    })
    john_id = john_res.inserted_id

    emily_res = db.users.insert_one({
        "name": "Emily Watson",
        "email": "emily.qa@attendflow.com",
        "password_hash": employee_pw,
        "role": "employee",
        "department_id": eng_id,
        "manager_id": sarah_id,
        "designation": "QA Automation Lead",
        "leave_balances": {"casual": 11, "sick": 8, "earned": 13, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=55)
    })
    emily_id = emily_res.inserted_id

    michael_res = db.users.insert_one({
        "name": "Michael Chang",
        "email": "michael.designer@attendflow.com",
        "password_hash": employee_pw,
        "role": "employee",
        "department_id": eng_id,
        "manager_id": sarah_id,
        "designation": "Senior Product Designer",
        "leave_balances": {"casual": 9, "sick": 10, "earned": 14, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=50)
    })
    michael_id = michael_res.inserted_id

    lisa_res = db.users.insert_one({
        "name": "Lisa Ray",
        "email": "lisa.hr@attendflow.com",
        "password_hash": employee_pw,
        "role": "employee",
        "department_id": hr_id,
        "manager_id": alex_id,
        "designation": "Talent Acquisition Specialist",
        "leave_balances": {"casual": 10, "sick": 9, "earned": 15, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=45)
    })
    lisa_id = lisa_res.inserted_id

    david_res = db.users.insert_one({
        "name": "David Miller",
        "email": "david.sales@attendflow.com",
        "password_hash": employee_pw,
        "role": "employee",
        "department_id": sales_id,
        "manager_id": sarah_id, # reports to sarah for now
        "designation": "Enterprise Account Executive",
        "leave_balances": {"casual": 7, "sick": 10, "earned": 8, "unpaid": 30},
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=40)
    })
    david_id = david_res.inserted_id

    # 3. Seed Leave Policy
    print("[Seed] Seeding default organization leave policy...")
    policy_doc = {
        "annual_allowances": {"casual": 12, "sick": 10, "earned": 15, "unpaid": 30},
        "max_consecutive_days": 14,
        "approval_deadline_hours": 48,
        "escalation_deadline_hours": 24,
        "exclude_weekends": True,
        "min_team_availability_percent": 70,
        "updated_at": datetime.utcnow()
    }
    policy_res = db.leave_policies.insert_one(policy_doc)

    # 4. Seed Holidays
    print("[Seed] Seeding company holidays...")
    holidays = [
        {"name": "New Year's Day", "date": "2026-01-01", "type": "National Holiday"},
        {"name": "Republic Day", "date": "2026-01-26", "type": "National Holiday"},
        {"name": "Labor Day", "date": "2026-05-01", "type": "Public Holiday"},
        {"name": "Independence Day", "date": "2026-08-15", "type": "National Holiday"},
        {"name": "Gandhi Jayanti", "date": "2026-10-02", "type": "National Holiday"},
        {"name": "Thanksgiving Day", "date": "2026-11-26", "type": "Company Holiday"},
        {"name": "Christmas Day", "date": "2026-12-25", "type": "Public Holiday"}
    ]
    db.holidays.insert_many(holidays)

    # 5. Seed Leave Requests & Realistic Scenarios
    print("[Seed] Seeding realistic leave requests & lifecycle events...")
    today = date.today()

    # Request 1: Approved Past Leave (John - 3 days Casual)
    past_start = (today - timedelta(days=15)).strftime("%Y-%m-%d")
    past_end = (today - timedelta(days=13)).strftime("%Y-%m-%d")
    l1 = db.leave_requests.insert_one({
        "request_id": "LV-2026-0001",
        "user_id": john_id,
        "department_id": eng_id,
        "leave_type": "casual",
        "start_date": past_start,
        "end_date": past_end,
        "days_count": 3,
        "reason": "Family gathering and out-of-town travel.",
        "status": "approved",
        "current_approver_id": sarah_id,
        "approval_level": 1,
        "applied_at": datetime.utcnow() - timedelta(days=20),
        "deadline_at": datetime.utcnow() - timedelta(days=18),
        "decision_at": datetime.utcnow() - timedelta(days=19),
        "decision_by": sarah_id,
        "manager_comments": "Approved. Enjoy your time with family!",
        "is_escalated": False,
        "escalated_at": None
    })

    # Request 2: Rejected Past Leave (Emily - 2 days Sick without note)
    l2 = db.leave_requests.insert_one({
        "request_id": "LV-2026-0002",
        "user_id": emily_id,
        "department_id": eng_id,
        "leave_type": "sick",
        "start_date": (today - timedelta(days=10)).strftime("%Y-%m-%d"),
        "end_date": (today - timedelta(days=9)).strftime("%Y-%m-%d"),
        "days_count": 2,
        "reason": "Severe headache and rest.",
        "status": "rejected",
        "current_approver_id": sarah_id,
        "approval_level": 1,
        "applied_at": datetime.utcnow() - timedelta(days=12),
        "deadline_at": datetime.utcnow() - timedelta(days=10),
        "decision_at": datetime.utcnow() - timedelta(days=11),
        "decision_by": sarah_id,
        "manager_comments": "Sprint release freeze on those dates. Please coordinate with backup QA.",
        "is_escalated": False,
        "escalated_at": None
    })

    # Request 3: Pending Upcoming Leave (John - 2 days Earned)
    upcoming_start = (today + timedelta(days=3)).strftime("%Y-%m-%d")
    upcoming_end = (today + timedelta(days=4)).strftime("%Y-%m-%d")
    l3 = db.leave_requests.insert_one({
        "request_id": "LV-2026-0003",
        "user_id": john_id,
        "department_id": eng_id,
        "leave_type": "earned",
        "start_date": upcoming_start,
        "end_date": upcoming_end,
        "days_count": 2,
        "reason": "Personal vacation for long weekend.",
        "status": "pending",
        "current_approver_id": sarah_id,
        "approval_level": 1,
        "applied_at": datetime.utcnow() - timedelta(hours=6),
        "deadline_at": datetime.utcnow() + timedelta(hours=42),
        "decision_at": None,
        "decision_by": None,
        "manager_comments": None,
        "is_escalated": False,
        "escalated_at": None
    })

    # Request 4: Escalated Leave Request! (Michael - 3 days Casual - deadline expired)
    esc_start = (today + timedelta(days=7)).strftime("%Y-%m-%d")
    esc_end = (today + timedelta(days=9)).strftime("%Y-%m-%d")
    l4 = db.leave_requests.insert_one({
        "request_id": "LV-2026-0004",
        "user_id": michael_id,
        "department_id": eng_id,
        "leave_type": "casual",
        "start_date": esc_start,
        "end_date": esc_end,
        "days_count": 3,
        "reason": "Attending Design Systems Summit 2026.",
        "status": "escalated",
        "current_approver_id": admin_id, # Escalated to Admin
        "approval_level": 2,
        "applied_at": datetime.utcnow() - timedelta(days=3),
        "deadline_at": datetime.utcnow() - timedelta(days=1), # Expired!
        "decision_at": None,
        "decision_by": None,
        "manager_comments": None,
        "is_escalated": True,
        "escalated_at": datetime.utcnow() - timedelta(hours=12)
    })
    l4_id = l4.inserted_id

    # Escalation history record for Request 4
    db.escalation_history.insert_one({
        "request_id": l4_id,
        "from_user_id": sarah_id,
        "to_user_id": admin_id,
        "level": 2,
        "reason": "Approval deadline (48 hours) expired without manager decision.",
        "escalated_at": datetime.utcnow() - timedelta(hours=12)
    })

    # Request 5: Approved Future Leave in HR (Lisa - 1 day Casual)
    hr_leave_date = (today + timedelta(days=2)).strftime("%Y-%m-%d")
    l5 = db.leave_requests.insert_one({
        "request_id": "LV-2026-0005",
        "user_id": lisa_id,
        "department_id": hr_id,
        "leave_type": "casual",
        "start_date": hr_leave_date,
        "end_date": hr_leave_date,
        "days_count": 1,
        "reason": "Doctor appointment and personal errand.",
        "status": "approved",
        "current_approver_id": alex_id,
        "approval_level": 1,
        "applied_at": datetime.utcnow() - timedelta(days=1),
        "deadline_at": datetime.utcnow() + timedelta(days=1),
        "decision_at": datetime.utcnow() - timedelta(hours=4),
        "decision_by": alex_id,
        "manager_comments": "Approved. Take care!",
        "is_escalated": False,
        "escalated_at": None
    })

    # 6. Seed Notifications
    print("[Seed] Seeding sample in-app notifications...")
    notifications = [
        {
            "user_id": sarah_id,
            "title": "New Leave Request Pending",
            "message": f"John Davis submitted a 2-day Earned Leave request starting {upcoming_start}.",
            "type": "submission",
            "related_request_id": l3.inserted_id,
            "is_read": False,
            "created_at": datetime.utcnow() - timedelta(hours=6)
        },
        {
            "user_id": admin_id,
            "title": "Escalated Request Assigned",
            "message": "Leave request LV-2026-0004 from Michael Chang has been escalated to you due to manager deadline expiry.",
            "type": "escalation",
            "related_request_id": l4_id,
            "is_read": False,
            "created_at": datetime.utcnow() - timedelta(hours=12)
        },
        {
            "user_id": michael_id,
            "title": "Request Escalated to Admin",
            "message": "Your leave request LV-2026-0004 was escalated to Director of People & Ops for expedited review.",
            "type": "escalation",
            "related_request_id": l4_id,
            "is_read": False,
            "created_at": datetime.utcnow() - timedelta(hours=12)
        },
        {
            "user_id": john_id,
            "title": "Leave Approved",
            "message": "Your leave request LV-2026-0001 (3 days) has been approved by Sarah Jenkins.",
            "type": "approval",
            "related_request_id": l1.inserted_id,
            "is_read": True,
            "created_at": datetime.utcnow() - timedelta(days=19)
        }
    ]
    db.notifications.insert_many(notifications)

    # 7. Seed Audit Logs
    print("[Seed] Seeding transparent audit logs...")
    audit_events = [
        {
            "action": "POLICY_UPDATED",
            "performed_by": admin_id,
            "performed_by_name": "System Administrator",
            "target_id": policy_res.inserted_id,
            "details": {"approval_deadline_hours": 48, "min_team_availability_percent": 70},
            "timestamp": datetime.utcnow() - timedelta(days=30)
        },
        {
            "action": "LEAVE_SUBMITTED",
            "performed_by": john_id,
            "performed_by_name": "John Davis",
            "target_id": l1.inserted_id,
            "details": {"request_id": "LV-2026-0001", "leave_type": "casual", "days_count": 3},
            "timestamp": datetime.utcnow() - timedelta(days=20)
        },
        {
            "action": "LEAVE_APPROVED",
            "performed_by": sarah_id,
            "performed_by_name": "Sarah Jenkins",
            "target_id": l1.inserted_id,
            "details": {"request_id": "LV-2026-0001", "previous_status": "pending", "new_status": "approved", "comments": "Approved. Enjoy your time with family!"},
            "timestamp": datetime.utcnow() - timedelta(days=19)
        },
        {
            "action": "LEAVE_SUBMITTED",
            "performed_by": michael_id,
            "performed_by_name": "Michael Chang",
            "target_id": l4_id,
            "details": {"request_id": "LV-2026-0004", "leave_type": "casual", "days_count": 3},
            "timestamp": datetime.utcnow() - timedelta(days=3)
        },
        {
            "action": "LEAVE_ESCALATED",
            "performed_by": None,
            "performed_by_name": "Escalation Engine (System)",
            "target_id": l4_id,
            "details": {"request_id": "LV-2026-0004", "previous_approver": "Sarah Jenkins", "new_approver": "System Administrator", "level": 2},
            "timestamp": datetime.utcnow() - timedelta(hours=12)
        },
        {
            "action": "LEAVE_SUBMITTED",
            "performed_by": john_id,
            "performed_by_name": "John Davis",
            "target_id": l3.inserted_id,
            "details": {"request_id": "LV-2026-0003", "leave_type": "earned", "days_count": 2},
            "timestamp": datetime.utcnow() - timedelta(hours=6)
        }
    ]
    db.audit_logs.insert_many(audit_events)

    print("[SUCCESS] AttendFlow database seed completed successfully!")
    print("Seeded Accounts (passwords configured via SEED_*_PASSWORD environment variables):")
    print("1. Admin:    admin@attendflow.com")
    print("2. Manager:  sarah.manager@attendflow.com")
    print("3. Manager:  alex.manager@attendflow.com")
    print("4. Employee: john.dev@attendflow.com")
    print("5. Employee: emily.qa@attendflow.com")
    print("6. Employee: michael.designer@attendflow.com")
    print("7. Employee: lisa.hr@attendflow.com")
    print("8. Employee: david.sales@attendflow.com")
    print("=======================================================\n")
    return True

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="AttendFlow Controlled Database Seeder")
    parser.add_argument("--uri", type=str, default=None, help="Target MongoDB connection URI")
    parser.add_argument("--db", type=str, default=None, help="Target database name (e.g. attendflow_test)")
    parser.add_argument("--reset", action="store_true", help="Explicitly authorize dropping and recreating collections")
    args = parser.parse_args()

    target_uri = args.uri
    if not target_uri and args.db:
        base = MONGO_URI.rsplit("/", 1)[0]
        target_uri = f"{base}/{args.db}"

    seed_database(mongo_uri=target_uri, reset=args.reset)
