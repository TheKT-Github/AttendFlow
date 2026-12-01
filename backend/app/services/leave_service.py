from datetime import datetime, timedelta
from bson import ObjectId
from app.extensions import get_db
from app.utils.validators import validate_date_range, calculate_working_days, serialize_doc
from app.services.notification_service import create_notification
from app.services.audit_service import log_audit_event

def get_active_policy():
    """
    Retrieves the active organization leave policy or default values.
    """
    db = get_db()
    policy = db.leave_policies.find_one()
    if not policy:
        # Default policy fallback
        policy = {
            "annual_allowances": {"casual": 12, "sick": 10, "earned": 15, "unpaid": 30},
            "max_consecutive_days": 14,
            "approval_deadline_hours": 48,
            "escalation_deadline_hours": 24,
            "exclude_weekends": True,
            "min_team_availability_percent": 70,
            "updated_at": datetime.utcnow()
        }
    return policy

def get_holidays_set():
    """
    Returns a set of holiday date strings (YYYY-MM-DD).
    """
    db = get_db()
    holidays = db.holidays.find({}, {"date": 1})
    return {h["date"] for h in holidays if "date" in h}

def validate_leave_request(user_id, leave_type, start_date_str, end_date_str):
    """
    Intelligent Leave Policy Validation (Signature Feature 06)
    Checks:
    1. Valid date formatting and start <= end
    2. Start date not in the past (optional / allowed with warning, but must be valid)
    3. Company holidays & weekend exclusion to calculate actual working days
    4. Max consecutive days violation
    5. Leave category validity and remaining balance
    6. Overlapping requests (approved or pending)
    """
    db = get_db()
    user = db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        return False, "User not found", None

    policy = get_active_policy()
    holidays = get_holidays_set()

    # 1. Date Range Check
    start_dt, end_dt, err = validate_date_range(start_date_str, end_date_str)
    if err:
        return False, err, None

    # 2. Calculate Working Days (excluding weekends and holidays)
    exclude_weekends = policy.get("exclude_weekends", True)
    days_count, counted_dates = calculate_working_days(start_dt, end_dt, exclude_weekends, holidays)

    if days_count <= 0:
        return False, "The selected date range contains 0 working days (falls entirely on weekends or company holidays).", None

    # 3. Max Consecutive Days Check
    max_consecutive = policy.get("max_consecutive_days", 14)
    if days_count > max_consecutive:
        return False, f"Requested duration ({days_count} days) exceeds maximum allowable consecutive leave ({max_consecutive} days).", None

    # 4. Leave Category & Balance Check
    leave_type = leave_type.lower()
    valid_categories = ["casual", "sick", "earned", "unpaid"]
    if leave_type not in valid_categories:
        return False, f"Invalid leave category. Must be one of: {', '.join(valid_categories)}", None

    balances = user.get("leave_balances", {})
    available_balance = balances.get(leave_type, 0)

    if leave_type != "unpaid" and available_balance < days_count:
        return False, f"Insufficient {leave_type.capitalize()} Leave balance. Available: {available_balance} day(s), Requested: {days_count} day(s).", None

    # 5. Overlapping Request Detection
    # Look for existing pending, approved, or escalated leaves for the same user
    overlapping = db.leave_requests.find_one({
        "user_id": ObjectId(user_id),
        "status": {"$in": ["pending", "approved", "escalated"]},
        "$or": [
            {"start_date": {"$lte": end_date_str}, "end_date": {"$gte": start_date_str}}
        ]
    })
    if overlapping:
        return False, f"Overlapping leave request exists (Request ID: {overlapping.get('request_id')}, Dates: {overlapping.get('start_date')} to {overlapping.get('end_date')}).", None

    return True, None, {
        "days_count": days_count,
        "counted_dates": counted_dates,
        "policy": policy,
        "user": user
    }

def generate_request_id():
    """
    Generates a human-friendly unique request ID e.g., LV-2026-0001
    """
    db = get_db()
    year = datetime.utcnow().year
    count = db.leave_requests.count_documents({}) + 1
    return f"LV-{year}-{count:04d}"

def apply_for_leave(user_id, leave_type, start_date_str, end_date_str, reason):
    """
    Submits a new leave request after full policy validation.
    """
    db = get_db()
    is_valid, error_msg, details = validate_leave_request(user_id, leave_type, start_date_str, end_date_str)
    if not is_valid:
        return False, error_msg, None

    user = details["user"]
    policy = details["policy"]
    days_count = details["days_count"]

    # Determine initial approver
    manager_id = user.get("manager_id")
    if not manager_id:
        # If no direct manager, assign to first admin
        admin = db.users.find_one({"role": "admin"})
        manager_id = admin["_id"] if admin else None

    # Calculate approval deadline
    approval_deadline_hours = policy.get("approval_deadline_hours", 48)
    applied_at = datetime.utcnow()
    deadline_at = applied_at + timedelta(hours=approval_deadline_hours)

    request_id = generate_request_id()

    leave_doc = {
        "request_id": request_id,
        "user_id": ObjectId(user_id),
        "department_id": ObjectId(user.get("department_id")) if user.get("department_id") else None,
        "leave_type": leave_type.lower(),
        "start_date": start_date_str,
        "end_date": end_date_str,
        "days_count": days_count,
        "reason": reason.strip(),
        "status": "pending",
        "current_approver_id": ObjectId(manager_id) if manager_id else None,
        "approval_level": 1,
        "applied_at": applied_at,
        "deadline_at": deadline_at,
        "decision_at": None,
        "decision_by": None,
        "manager_comments": None,
        "is_escalated": False,
        "escalated_at": None
    }

    result = db.leave_requests.insert_one(leave_doc)
    leave_doc["_id"] = result.inserted_id

    # 1. Audit Log
    log_audit_event(
        action="LEAVE_SUBMITTED",
        performed_by_id=user_id,
        performed_by_name=user.get("name"),
        target_id=leave_doc["_id"],
        details={
            "request_id": request_id,
            "leave_type": leave_type,
            "days_count": days_count,
            "start_date": start_date_str,
            "end_date": end_date_str,
            "reason": reason
        }
    )

    # 2. In-App Notification to Approver
    if manager_id:
        create_notification(
            user_id=manager_id,
            title="New Leave Request",
            message=f"{user.get('name')} submitted a {leave_type.capitalize()} Leave request ({days_count} days) for {start_date_str}.",
            notif_type="submission",
            related_request_id=leave_doc["_id"]
        )

    # 3. Notification to Employee
    create_notification(
        user_id=user_id,
        title="Leave Request Submitted",
        message=f"Your request {request_id} has been submitted and assigned to your manager for approval.",
        notif_type="submission",
        related_request_id=leave_doc["_id"]
    )

    return True, None, serialize_doc(leave_doc)

def cancel_leave_request(request_id_or_id, user_id):
    """
    Cancels an eligible pending leave request by the employee.
    """
    db = get_db()
    id_filters = [{"request_id": str(request_id_or_id)}]
    if ObjectId.is_valid(str(request_id_or_id)):
        id_filters.append({"_id": ObjectId(str(request_id_or_id))})

    uid_filters = [str(user_id)]
    if ObjectId.is_valid(str(user_id)):
        uid_filters.append(ObjectId(str(user_id)))

    query = {
        "$or": id_filters,
        "user_id": {"$in": uid_filters}
    }
    leave = db.leave_requests.find_one(query)
    if not leave:
        return False, "Leave request not found or unauthorized"

    if leave.get("status") not in ["pending", "escalated"]:
        return False, f"Cannot cancel request in '{leave.get('status')}' status."

    u_obj_id = ObjectId(str(user_id)) if ObjectId.is_valid(str(user_id)) else user_id
    user = db.users.find_one({"_id": u_obj_id})
    now = datetime.utcnow()

    db.leave_requests.update_one(
        {"_id": leave["_id"]},
        {"$set": {"status": "cancelled", "decision_at": now}}
    )

    log_audit_event(
        action="LEAVE_CANCELLED",
        performed_by_id=user_id,
        performed_by_name=user.get("name") if user else "Employee",
        target_id=leave["_id"],
        details={
            "request_id": leave.get("request_id"),
            "previous_status": leave.get("status"),
            "new_status": "cancelled"
        }
    )

    # Notify current approver of cancellation
    if leave.get("current_approver_id"):
        create_notification(
            user_id=leave["current_approver_id"],
            title="Leave Request Cancelled",
            message=f"{user.get('name', 'Employee')} cancelled leave request {leave.get('request_id')}.",
            notif_type="system",
            related_request_id=leave["_id"]
        )

    return True, "Leave request successfully cancelled"
