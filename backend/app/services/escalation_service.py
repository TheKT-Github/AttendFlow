from datetime import datetime, timedelta
from bson import ObjectId
from app.extensions import get_db
from app.services.notification_service import create_notification
from app.services.audit_service import log_audit_event
from app.utils.validators import serialize_doc

def find_next_approver(current_approver_id, user_department_id=None):
    """
    Finds the next escalation authority in the hierarchy.
    1. If current approver has a manager, return that manager.
    2. Otherwise, find an active admin in the organization.
    """
    db = get_db()
    if current_approver_id:
        current_approver = db.users.find_one({"_id": ObjectId(current_approver_id)})
        if current_approver and current_approver.get("manager_id"):
            next_mgr = db.users.find_one({"_id": current_approver["manager_id"], "is_active": True})
            if next_mgr:
                return next_mgr

    # Fallback: Find an active Admin
    admin = db.users.find_one({"role": "admin", "is_active": True})
    return admin

def escalate_single_request(leave, reason="Approval deadline expired (Automated Escalation)", triggered_by_user=None):
    """
    Performs escalation of a single leave request document.
    """
    db = get_db()
    req_id = leave["_id"]

    # Safety checks
    if leave.get("status") not in ["pending", "escalated"]:
        return False, "Cannot escalate resolved or cancelled request"

    # Prevent repeated escalation at max level (level 2+)
    current_level = leave.get("approval_level", 1)
    if current_level >= 2 and leave.get("is_escalated", False):
        return False, "Request is already at highest escalation level"

    current_approver_id = leave.get("current_approver_id")
    next_approver = find_next_approver(current_approver_id, leave.get("department_id"))

    if not next_approver:
        return False, "No next approver available to escalate to"

    # Avoid escalating to the same user
    if str(next_approver["_id"]) == str(current_approver_id):
        # Find any other admin or manager
        alt_approver = db.users.find_one({
            "role": "admin",
            "is_active": True,
            "_id": {"$ne": ObjectId(current_approver_id)}
        })
        if alt_approver:
            next_approver = alt_approver

    now = datetime.utcnow()
    new_level = current_level + 1

    # Update leave request
    db.leave_requests.update_one(
        {"_id": req_id},
        {"$set": {
            "status": "escalated",
            "is_escalated": True,
            "escalated_at": now,
            "current_approver_id": next_approver["_id"],
            "approval_level": new_level
        }}
    )

    # 1. Record Escalation History
    esc_record = {
        "request_id": req_id,
        "from_user_id": ObjectId(current_approver_id) if current_approver_id else None,
        "to_user_id": next_approver["_id"],
        "level": new_level,
        "reason": reason,
        "escalated_at": now
    }
    db.escalation_history.insert_one(esc_record)

    # 2. Record Audit Trail
    performed_by_id = triggered_by_user["_id"] if triggered_by_user else None
    performed_by_name = triggered_by_user.get("name") if triggered_by_user else "Escalation Engine (System)"
    log_audit_event(
        action="LEAVE_ESCALATED",
        performed_by_id=performed_by_id,
        performed_by_name=performed_by_name,
        target_id=req_id,
        details={
            "request_id": leave.get("request_id"),
            "previous_approver_id": str(current_approver_id) if current_approver_id else None,
            "new_approver_id": str(next_approver["_id"]),
            "new_approver_name": next_approver.get("name"),
            "level": new_level,
            "reason": reason
        }
    )

    applicant = db.users.find_one({"_id": leave["user_id"]})
    applicant_name = applicant.get("name") if applicant else "Employee"

    # 3. Notify the new escalated approver
    create_notification(
        user_id=next_approver["_id"],
        title="Escalated Leave Request Assigned",
        message=f"Leave request {leave.get('request_id')} from {applicant_name} has been escalated to you for approval. Reason: {reason}",
        notif_type="escalation",
        related_request_id=req_id
    )

    # 4. Notify the previous approver
    if current_approver_id:
        create_notification(
            user_id=current_approver_id,
            title="Leave Request Escalated",
            message=f"Leave request {leave.get('request_id')} exceeded decision deadline and has been escalated to {next_approver.get('name')}.",
            notif_type="escalation",
            related_request_id=req_id
        )

    # 5. Notify the employee
    create_notification(
        user_id=leave["user_id"],
        title="Request Escalated",
        message=f"Your leave request {leave.get('request_id')} has been escalated to {next_approver.get('name')} for expedited review.",
        notif_type="escalation",
        related_request_id=req_id
    )

    return True, f"Request {leave.get('request_id')} escalated to {next_approver.get('name')}"

def run_auto_escalation_check():
    """
    Scheduled job executed periodically by APScheduler.
    Finds all pending requests where deadline_at <= now and escalates them.
    """
    db = get_db()
    if db is None:
        return 0

    now = datetime.utcnow()
    # Find requests that are pending, not yet escalated (or level 1), and deadline expired
    expired_requests = list(db.leave_requests.find({
        "status": "pending",
        "is_escalated": False,
        "deadline_at": {"$lte": now}
    }))

    escalated_count = 0
    for req in expired_requests:
        success, msg = escalate_single_request(
            leave=req,
            reason=f"Approval deadline expired on {req.get('deadline_at').strftime('%Y-%m-%d %H:%M:%S UTC') if isinstance(req.get('deadline_at'), datetime) else req.get('deadline_at')}"
        )
        if success:
            escalated_count += 1

    return escalated_count

def manual_escalate(request_id_str, user, reason):
    """
    Allows a manager or admin to manually escalate a pending leave request.
    """
    db = get_db()
    try:
        req_id = ObjectId(request_id_str)
    except Exception:
        return False, "Invalid request ID"

    leave = db.leave_requests.find_one({"_id": req_id})
    if not leave:
        return False, "Leave request not found"

    # Only employee's manager or admin can trigger manual escalation
    is_admin = user.get("role") == "admin"
    is_approver = leave.get("current_approver_id") == user["_id"]
    if not is_admin and not is_approver:
        return False, "Unauthorized to escalate this request"

    esc_reason = reason.strip() if reason and reason.strip() else "Manual escalation requested by manager/admin"
    return escalate_single_request(leave, reason=esc_reason, triggered_by_user=user)

def get_escalation_history_for_request(request_id_str):
    db = get_db()
    try:
        req_id = ObjectId(request_id_str)
    except Exception:
        return []

    records = list(db.escalation_history.find({"request_id": req_id}).sort("escalated_at", -1))
    
    # Populate user names
    for rec in records:
        if rec.get("from_user_id"):
            u = db.users.find_one({"_id": rec["from_user_id"]}, {"name": 1, "email": 1})
            rec["from_user"] = serialize_doc(u)
        if rec.get("to_user_id"):
            u = db.users.find_one({"_id": rec["to_user_id"]}, {"name": 1, "email": 1})
            rec["to_user"] = serialize_doc(u)

    return serialize_doc(records)
