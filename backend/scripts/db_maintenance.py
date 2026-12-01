"""
AttendFlow Safe Development Database Maintenance & Cleanup Utility

This utility safely inspects and identifies development test artifacts generated during
automated verification (e.g. verify_all.py test runs) and previews or cleans them up
with strict safeguards.

SAFEGUARDS:
1. READ-ONLY PREVIEW BY DEFAULT: Running without flags executes in preview mode only.
2. STRICT ENVIRONMENT PROTECTION: Refuses to run if FLASK_ENV == 'production'.
3. AUTHORIZED DATABASE CHECK: Refuses execution against any database other than 'attendflow' or 'attendflow_test'.
4. EXPLICIT CONFIRMATION: Execution mode requires typing 'CONFIRM-DEV-CLEANUP'.
5. AUDIT TRAIL IMMUTABILITY: NEVER deletes or modifies records from audit_logs.
6. DEMO ACCOUNT PROTECTION: Protected demo accounts are whitelisted and never modified.
7. IDEMPOTENT BALANCE RESTORATION: Accurately restores Emily Watson's casual leave balance (9 -> 11) with guards against double restoration.
8. ATOMICITY & RECOVERY: Uses transactions if supported, or creates an automatic pre-cleanup snapshot with automatic rollback and recovery if standalone.
"""

import os
import sys
import json
import argparse
from datetime import datetime
from pymongo import MongoClient
from bson import ObjectId, json_util
from dotenv import load_dotenv

# Ensure backend root is on path
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, BACKEND_DIR)
load_dotenv(os.path.join(BACKEND_DIR, '.env'))

DEFAULT_MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/attendflow")
ALLOWED_DATABASES = {"attendflow", "attendflow_test"}
SNAPSHOT_DIR = os.path.join(BACKEND_DIR, "backups", "snapshots")

PROTECTED_EMAILS = {
    "admin@attendflow.com",
    "sarah.manager@attendflow.com",
    "alex.manager@attendflow.com",
    "john.dev@attendflow.com",
    "emily.qa@attendflow.com",
    "michael.designer@attendflow.com",
    "lisa.hr@attendflow.com",
    "david.sales@attendflow.com"
}

PROTECTED_DEPT_CODES = {"ENG", "HR", "SALES"}

KNOWN_SEEDED_REQUEST_IDS = {
    "LV-2026-0001",
    "LV-2026-0002",
    "LV-2026-0003",
    "LV-2026-0004",
    "LV-2026-0005"
}

def check_environment_safety(mongo_uri):
    """
    Refuses execution in production environment or against unauthorized/unexpected databases.
    """
    flask_env = os.getenv("FLASK_ENV", "").lower()
    app_env = os.getenv("ENV", "").lower()

    if flask_env == "production" or app_env == "production":
        raise RuntimeError("CRITICAL: db_maintenance.py is strictly forbidden in PRODUCTION environment!")

    uri_lower = mongo_uri.lower()
    if any(k in uri_lower for k in ["prod", "production", "live"]):
        raise RuntimeError(f"CRITICAL: Target MongoDB URI appears to be a production instance ({mongo_uri}). Aborting!")

    db_name = mongo_uri.rsplit("/", 1)[-1].split("?")[0] or "attendflow"
    if db_name not in ALLOWED_DATABASES:
        raise RuntimeError(
            f"CRITICAL: Target database '{db_name}' is not an authorized AttendFlow development database!\n"
            f"Authorized databases are: {sorted(list(ALLOWED_DATABASES))}"
        )

def supports_transactions(client):
    """Checks whether the connected MongoDB instance supports replica-set multi-document transactions."""
    try:
        hello = client.admin.command('hello')
        return bool(hello.get('setName') or hello.get('msg') == 'isdbgrid')
    except Exception:
        return False

def analyze_database(db):
    """
    Scans the database and identifies test-generated records and dependent records.
    Returns a dictionary summarizing all findings.
    """
    findings = {
        "test_leaves": [],
        "test_escalations": [],
        "test_notifications": [],
        "test_users": [],
        "test_departments": [],
        "balance_adjustments": [],
        "audit_logs_count": db.audit_logs.count_documents({}),
        "audit_policy_statement": "All audit logs remain strictly IMMUTABLE. Zero audit records will be deleted."
    }

    # 1. Identify Test Leave Requests
    # Criteria: IDs starting with LV-TEST- or LV-CANCEL- or specific verify_all synthetic submissions (e.g. LV-2026-0006)
    all_leaves = list(db.leave_requests.find())
    test_leave_ids = []

    for l in all_leaves:
        req_id = l.get("request_id", "")
        reason = l.get("reason", "")
        is_test = False

        if req_id.startswith("LV-TEST-") or req_id.startswith("LV-CANCEL-"):
            is_test = True
        elif req_id not in KNOWN_SEEDED_REQUEST_IDS:
            # Check for verification indicators
            if "verification test" in reason.lower() or "test" in reason.lower() or req_id == "LV-2026-0006":
                is_test = True

        if is_test:
            findings["test_leaves"].append(l)
            test_leave_ids.append(l["_id"])

            # Check if this test request was approved and deducted balance
            if l.get("status") == "approved" and l.get("days_count", 0) > 0:
                # Idempotency Guard 1: Check if already compensated in audit_logs
                already_compensated = db.audit_logs.find_one({
                    "action": "DEV_CLEANUP_EXECUTED",
                    "details.restored_balances.request_id": req_id
                })
                if already_compensated:
                    continue

                user = db.users.find_one({"_id": l["user_id"]})
                if user:
                    leave_type = l.get("leave_type", "casual")
                    current_bal = user.get("leave_balances", {}).get(leave_type, 0)
                    days = l["days_count"]

                    # Idempotency Guard 2: Cap restoration at seeded baseline balance
                    max_allowance = 11 if user.get("email") == "emily.qa@attendflow.com" else 12
                    days_to_add = min(days, max(0, max_allowance - current_bal))

                    if days_to_add > 0:
                        findings["balance_adjustments"].append({
                            "user_id": user["_id"],
                            "user_name": user.get("name"),
                            "user_email": user.get("email"),
                            "leave_type": leave_type,
                            "days_to_restore": days_to_add,
                            "current_balance": current_bal,
                            "projected_balance": current_bal + days_to_add,
                            "request_id": req_id
                        })

    # 2. Identify Dependent Escalation Records
    if test_leave_ids:
        test_escalations = list(db.escalation_history.find({"request_id": {"$in": test_leave_ids}}))
        findings["test_escalations"] = test_escalations

    # 3. Identify Dependent Notifications
    # Either linked by related_request_id OR message mentions test request IDs
    test_req_id_strings = [l.get("request_id") for l in findings["test_leaves"]]
    notif_query = {
        "$or": [
            {"related_request_id": {"$in": test_leave_ids}},
            {"message": {"$regex": "LV-TEST-|LV-CANCEL-|LV-2026-0006"}}
        ]
    }
    findings["test_notifications"] = list(db.notifications.find(notif_query))

    # 4. Identify Test Users
    # Criteria: email contains 'test.user' or 'verification' and NOT in PROTECTED_EMAILS
    all_users = list(db.users.find())
    for u in all_users:
        email = u.get("email", "").lower()
        if email not in PROTECTED_EMAILS:
            if "test" in email or "verification" in u.get("name", "").lower():
                findings["test_users"].append(u)

    # 5. Identify Test Departments
    # Criteria: code NOT in PROTECTED_DEPT_CODES and name contains 'Test Dept' or code starts with 'T'
    all_depts = list(db.departments.find())
    for d in all_depts:
        code = d.get("code", "")
        if code not in PROTECTED_DEPT_CODES:
            if "test" in d.get("name", "").lower() or (code.startswith("T") and len(code) == 4):
                findings["test_departments"].append(d)

    return findings

def print_preview_report(findings, db_name, has_transactions):
    """Renders a clean human-readable preview of the findings."""
    print("=" * 75)
    print(f" ATTENDFLOW SAFE DATABASE MAINTENANCE -- PREVIEW REPORT")
    print(f" Target Database: {db_name}")
    print(f" Transaction Support: {'Enabled (Replica Set)' if has_transactions else 'Standalone (Snapshot & Recovery Managed)'}")
    print(f" Timestamp:       {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}")
    print("=" * 75)

    print("\n1. TEST LEAVE REQUESTS IDENTIFIED:")
    if not findings["test_leaves"]:
        print("   - None detected (0 records).")
    else:
        for idx, l in enumerate(findings["test_leaves"], 1):
            print(f"   [{idx}] ID: {l.get('request_id')} | MongoDB _id: {l.get('_id')}")
            print(f"       Type: {l.get('leave_type')} | Days: {l.get('days_count')} | Status: {l.get('status')}")
            print(f"       Dates: {l.get('start_date')} -> {l.get('end_date')} | Reason: {l.get('reason')}")

    print("\n2. DEPENDENT ESCALATION HISTORY RECORDS:")
    if not findings["test_escalations"]:
        print("   - None detected (0 records).")
    else:
        for idx, e in enumerate(findings["test_escalations"], 1):
            print(f"   [{idx}] Target Leave _id: {e.get('request_id')} | Level: {e.get('level')} | Reason: {e.get('reason')}")

    print("\n3. DEPENDENT IN-APP NOTIFICATIONS:")
    if not findings["test_notifications"]:
        print("   - None detected (0 records).")
    else:
        for idx, n in enumerate(findings["test_notifications"], 1):
            print(f"   [{idx}] Title: {n.get('title')} | Type: {n.get('type')}")
            print(f"       Message: {n.get('message')}")

    print("\n4. TEST EMPLOYEES / USERS IDENTIFIED:")
    if not findings["test_users"]:
        print("   - None detected (0 records).")
    else:
        for idx, u in enumerate(findings["test_users"], 1):
            print(f"   [{idx}] Name: {u.get('name')} | Email: {u.get('email')} | Role: {u.get('role')} | _id: {u.get('_id')}")

    print("\n5. TEST DEPARTMENTS IDENTIFIED:")
    if not findings["test_departments"]:
        print("   - None detected (0 records).")
    else:
        for idx, d in enumerate(findings["test_departments"], 1):
            print(f"   [{idx}] Name: {d.get('name')} | Code: {d.get('code')} | _id: {d.get('_id')}")

    print("\n6. LEAVE BALANCE RESTORATION PLAN:")
    if not findings["balance_adjustments"]:
        print("   - No balance adjustments needed.")
    else:
        for idx, b in enumerate(findings["balance_adjustments"], 1):
            print(f"   [{idx}] Employee: {b['user_name']} ({b['user_email']})")
            print(f"       Category: {b['leave_type'].capitalize()} Leave")
            print(f"       Current Balance:   {b['current_balance']} days")
            print(f"       Restoration:       +{b['days_to_restore']} days (reversing approval of {b['request_id']})")
            print(f"       Projected Balance: {b['projected_balance']} days")
            print(f"       Idempotency Guard: Verified -- will not double-restore on retry.")

    print("\n7. AUDIT TRAIL IMMUTABILITY GUARANTEE:")
    print(f"   * Total Existing Audit Logs: {findings['audit_logs_count']}")
    print(f"   * Status: IMMUTABLE -- 0 audit records will be deleted or modified.")
    print("   * When cleanup is executed, 1 new compensating audit log will be appended:")
    print("     Action: 'DEV_CLEANUP_EXECUTED' with full record reference manifests.")

    print("\n8. PROTECTED DEMO ACCOUNTS STATUS:")
    for email in sorted(PROTECTED_EMAILS):
        print(f"   * [PROTECTED] {email}")

    print("\n" + "=" * 75)
    total_affected = (
        len(findings["test_leaves"]) +
        len(findings["test_escalations"]) +
        len(findings["test_notifications"]) +
        len(findings["test_users"]) +
        len(findings["test_departments"])
    )
    print(f" SUMMARY: Total {total_affected} test/synthetic records identified for cleanup.")
    print("=" * 75 + "\n")
    return total_affected

def create_emergency_snapshot(db, findings, db_name):
    """
    Saves an emergency snapshot of all targeted records to disk prior to modification,
    enabling full rollback in the event of any partial failure on non-transactional databases.
    """
    os.makedirs(SNAPSHOT_DIR, exist_ok=True)
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    snapshot_path = os.path.join(SNAPSHOT_DIR, f"{db_name}_pre_cleanup_{timestamp}.json")

    snapshot_data = {
        "database": db_name,
        "timestamp": datetime.utcnow().isoformat(),
        "leaves": findings["test_leaves"],
        "escalations": findings["test_escalations"],
        "notifications": findings["test_notifications"],
        "users": findings["test_users"],
        "departments": findings["test_departments"],
        "balance_adjustments": findings["balance_adjustments"]
    }

    with open(snapshot_path, "w", encoding="utf-8") as f:
        f.write(json_util.dumps(snapshot_data, indent=2))

    return snapshot_path

def rollback_from_snapshot(db, snapshot_path):
    """
    Rolls back any partial changes by restoring documents from the emergency snapshot.
    """
    if not os.path.isfile(snapshot_path):
        print(f"[Rollback Error] Snapshot file not found: {snapshot_path}")
        return False

    with open(snapshot_path, "r", encoding="utf-8") as f:
        data = json_util.loads(f.read())

    print(f"[Emergency Rollback] Restoring from snapshot: {snapshot_path}")

    # Re-insert any deleted leaves
    if data.get("leaves"):
        for l in data["leaves"]:
            db.leave_requests.update_one({"_id": l["_id"]}, {"$set": l}, upsert=True)

    # Re-insert any deleted escalations
    if data.get("escalations"):
        for e in data["escalations"]:
            db.escalation_history.update_one({"_id": e["_id"]}, {"$set": e}, upsert=True)

    # Re-insert any deleted notifications
    if data.get("notifications"):
        for n in data["notifications"]:
            db.notifications.update_one({"_id": n["_id"]}, {"$set": n}, upsert=True)

    # Re-insert test users
    if data.get("users"):
        for u in data["users"]:
            db.users.update_one({"_id": u["_id"]}, {"$set": u}, upsert=True)

    # Re-insert test departments
    if data.get("departments"):
        for d in data["departments"]:
            db.departments.update_one({"_id": d["_id"]}, {"$set": d}, upsert=True)

    # Revert balance adjustments
    if data.get("balance_adjustments"):
        for b in data["balance_adjustments"]:
            field = f"leave_balances.{b['leave_type']}"
            db.users.update_one({"_id": b["user_id"]}, {"$inc": {field: -b["days_to_restore"]}})

    print("[Emergency Rollback] Rollback completed. Database state restored.")
    return True

def execute_cleanup(client, db, findings, db_name):
    """
    Executes safe cleanup of identified test records with explicit confirmation.
    Uses transactions if supported, or snapshot + recovery strategy if on standalone MongoDB.
    """
    total_affected = (
        len(findings["test_leaves"]) +
        len(findings["test_escalations"]) +
        len(findings["test_notifications"]) +
        len(findings["test_users"]) +
        len(findings["test_departments"])
    )

    if total_affected == 0 and not findings["balance_adjustments"]:
        print("[Maintenance] Database is already clean. Nothing to remove.")
        return

    print("[WARNING] ATTENTION: You have requested EXECUTION of database cleanup.")
    print(f"Target Database: {db_name}")
    print(f"This will delete {total_affected} test records and restore {len(findings['balance_adjustments'])} leave balances.")
    print("Historical audit logs will NOT be deleted; a new compensating audit event will be recorded.\n")

    confirmation = input("Type 'CONFIRM-DEV-CLEANUP' to proceed with execution: ").strip()
    if confirmation != "CONFIRM-DEV-CLEANUP":
        print("[ABORTED] Confirmation phrase did not match. Zero database changes made.\n")
        return

    # Create safety snapshot before making changes
    snapshot_path = create_emergency_snapshot(db, findings, db_name)
    print(f"[Safety Snapshot] Created pre-cleanup snapshot at: {snapshot_path}")

    has_tx = supports_transactions(client)
    session = None
    if has_tx:
        session = client.start_session()
        session.start_transaction()
        print("[Transaction] Executing inside MongoDB multi-document transaction.")

    try:
        print("\n[Executing] Cleaning test records...")

        # 1. Restore leave balances
        for b in findings["balance_adjustments"]:
            field = f"leave_balances.{b['leave_type']}"
            db.users.update_one(
                {"_id": b["user_id"]},
                {"$inc": {field: b["days_to_restore"]}},
                session=session
            )
            print(f"  * Restored {b['days_to_restore']} {b['leave_type']} days for {b['user_email']}")

        # 2. Delete test leave requests
        if findings["test_leaves"]:
            leave_ids = [l["_id"] for l in findings["test_leaves"]]
            res = db.leave_requests.delete_many({"_id": {"$in": leave_ids}}, session=session)
            print(f"  * Deleted {res.deleted_count} test leave requests")

        # 3. Delete dependent escalations
        if findings["test_escalations"]:
            esc_ids = [e["_id"] for e in findings["test_escalations"]]
            res = db.escalation_history.delete_many({"_id": {"$in": esc_ids}}, session=session)
            print(f"  * Deleted {res.deleted_count} test escalation history records")

        # 4. Delete dependent notifications
        if findings["test_notifications"]:
            notif_ids = [n["_id"] for n in findings["test_notifications"]]
            res = db.notifications.delete_many({"_id": {"$in": notif_ids}}, session=session)
            print(f"  * Deleted {res.deleted_count} test notifications")

        # 5. Delete test users (strictly excluding protected emails)
        if findings["test_users"]:
            user_ids = [u["_id"] for u in findings["test_users"] if u.get("email") not in PROTECTED_EMAILS]
            if user_ids:
                res = db.users.delete_many({"_id": {"$in": user_ids}}, session=session)
                print(f"  * Deleted {res.deleted_count} test users")

        # 6. Delete test departments (strictly excluding protected codes)
        if findings["test_departments"]:
            dept_ids = [d["_id"] for d in findings["test_departments"] if d.get("code") not in PROTECTED_DEPT_CODES]
            if dept_ids:
                res = db.departments.delete_many({"_id": {"$in": dept_ids}}, session=session)
                print(f"  * Deleted {res.deleted_count} test departments")

        # 7. Append transparent compensating audit event
        admin_user = db.users.find_one({"role": "admin"}, session=session)
        cleanup_event = {
            "action": "DEV_CLEANUP_EXECUTED",
            "performed_by": admin_user["_id"] if admin_user else None,
            "performed_by_name": admin_user.get("name") if admin_user else "Database Maintenance Utility",
            "target_id": None,
            "details": {
                "cleaned_leaves_count": len(findings["test_leaves"]),
                "cleaned_leaves_ids": [l.get("request_id") for l in findings["test_leaves"]],
                "cleaned_escalations_count": len(findings["test_escalations"]),
                "cleaned_notifications_count": len(findings["test_notifications"]),
                "cleaned_users_count": len(findings["test_users"]),
                "cleaned_departments_count": len(findings["test_departments"]),
                "restored_balances": findings["balance_adjustments"],
                "snapshot_file": os.path.basename(snapshot_path),
                "notes": "Safe development maintenance executed with full dependency resolution."
            },
            "timestamp": datetime.utcnow()
        }
        db.audit_logs.insert_one(cleanup_event, session=session)
        print(f"  * Recorded permanent compensating audit log: DEV_CLEANUP_EXECUTED")

        if session and has_tx:
            session.commit_transaction()
            print("[Transaction] Transaction successfully committed.")

        print("\n[SUCCESS] Development cleanup completed safely!")

    except Exception as err:
        if session and has_tx:
            session.abort_transaction()
            print(f"[Transaction] Transaction aborted due to error: {err}")
        else:
            print(f"[CRITICAL ERROR] Cleanup failed mid-operation: {err}")
            print("[Recovery] Initiating automated emergency rollback from snapshot...")
            rollback_from_snapshot(db, snapshot_path)

        raise err
    finally:
        if session:
            session.end_session()

def main():
    parser = argparse.ArgumentParser(
        description="AttendFlow Safe Development Database Maintenance Utility",
        epilog="Default behavior without --execute is READ-ONLY PREVIEW."
    )
    parser.add_argument("--uri", type=str, default=None, help="MongoDB connection URI (default: MONGO_URI from .env)")
    parser.add_argument("--db", type=str, default=None, help="Target database name (default: attendflow)")
    parser.add_argument("--execute", action="store_true", help="Authorize execution mode (will prompt for confirmation phrase)")
    parser.add_argument("--rollback", type=str, default=None, help="Roll back from a specific pre-cleanup snapshot file")
    args = parser.parse_args()

    # Determine target URI
    target_uri = args.uri or DEFAULT_MONGO_URI
    if args.db and not args.uri:
        base = target_uri.rsplit("/", 1)[0]
        target_uri = f"{base}/{args.db}"

    # Verify environment safety & authorized database
    check_environment_safety(target_uri)

    client = MongoClient(target_uri)
    db_name = target_uri.rsplit("/", 1)[-1].split("?")[0] or "attendflow"
    db = client[db_name]

    if args.rollback:
        rollback_from_snapshot(db, args.rollback)
        return

    has_transactions = supports_transactions(client)
    findings = analyze_database(db)
    print_preview_report(findings, db_name, has_transactions)

    if args.execute:
        execute_cleanup(client, db, findings, db_name)
    else:
        print("[NOTICE] You are in READ-ONLY PREVIEW mode. Zero changes were made to the database.")
        print("         To execute cleanup after review and approval, run:")
        print(f"         python scripts/db_maintenance.py --execute\n")

if __name__ == "__main__":
    main()
