from datetime import datetime
from bson import ObjectId
from app.extensions import get_db
from app.services.notification_service import create_notification
from app.services.audit_service import log_audit_event
from app.utils.validators import serialize_doc

def process_leave_decision(request_id_str, approver_user, decision, comments=""):
    """
    Approves or rejects a leave request.
    - decision: 'approved' | 'rejected'
    - Deducts leave balance only upon approval
    - Prevents double-processing
    - Enforces authorization (approver is current_approver_id or admin)
    """
    db = get_db()
    if decision not in ["approved", "rejected"]:
        return False, "Decision must be 'approved' or 'rejected'"

    if decision == "rejected" and not (comments and comments.strip()):
        return False, "A rejection reason/comment is required when rejecting a leave request."

    try:
        req_id = ObjectId(request_id_str)
    except Exception:
        return False, "Invalid leave request ID"

    leave = db.leave_requests.find_one({"_id": req_id})
    if not leave:
        return False, "Leave request not found"

    if leave.get("status") not in ["pending", "escalated"]:
        return False, f"Request has already been processed (Current status: {leave.get('status')})"

    approver_id = approver_user["_id"]
    is_admin = approver_user.get("role") == "admin"
    is_assigned_approver = leave.get("current_approver_id") == approver_id

    if not is_admin and not is_assigned_approver:
        return False, "Unauthorized. You are not assigned as the approver for this request."

    applicant_user = db.users.find_one({"_id": leave["user_id"]})
    if not applicant_user:
        return False, "Applicant employee record not found"

    leave_type = leave.get("leave_type")
    days_count = leave.get("days_count", 1)
    now = datetime.utcnow()

    # If approving and not unpaid, verify and deduct leave balance atomically
    if decision == "approved" and leave_type != "unpaid":
        current_balances = applicant_user.get("leave_balances", {})
        current_bal = current_balances.get(leave_type, 0)
        if current_bal < days_count:
            return False, f"Cannot approve: Employee has insufficient {leave_type.capitalize()} Leave balance (Available: {current_bal}, Required: {days_count})."

        new_bal = current_bal - days_count
        db.users.update_one(
            {"_id": applicant_user["_id"]},
            {"$set": {f"leave_balances.{leave_type}": new_bal}}
        )

    # Update request document
    db.leave_requests.update_one(
        {"_id": req_id},
        {"$set": {
            "status": decision,
            "decision_at": now,
            "decision_by": approver_id,
            "manager_comments": comments.strip() if comments else ""
        }}
    )

    # Record Audit Log
    log_audit_event(
        action=f"LEAVE_{decision.upper()}",
        performed_by_id=approver_id,
        performed_by_name=approver_user.get("name"),
        target_id=req_id,
        details={
            "request_id": leave.get("request_id"),
            "previous_status": leave.get("status"),
            "new_status": decision,
            "leave_type": leave_type,
            "days_count": days_count,
            "comments": comments.strip() if comments else "",
            "balance_deducted": days_count if (decision == "approved" and leave_type != "unpaid") else 0
        }
    )

    # In-App Notification to Applicant
    decision_title = "Leave Request Approved" if decision == "approved" else "Leave Request Rejected"
    decision_msg = (
        f"Your leave request {leave.get('request_id')} ({days_count} days) was approved by {approver_user.get('name')}."
        if decision == "approved"
        else f"Your leave request {leave.get('request_id')} was rejected by {approver_user.get('name')}. Reason: {comments}"
    )

    create_notification(
        user_id=leave["user_id"],
        title=decision_title,
        message=decision_msg,
        notif_type="approval" if decision == "approved" else "rejection",
        related_request_id=req_id
    )

    updated_req = db.leave_requests.find_one({"_id": req_id})
    return True, serialize_doc(updated_req)
