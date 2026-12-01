from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from app.extensions import get_db
from app.utils.decorators import role_required
from app.utils.validators import serialize_doc
from app.services.escalation_service import (
    manual_escalate,
    get_escalation_history_for_request,
    run_auto_escalation_check
)

escalation_bp = Blueprint("escalations", __name__, url_prefix="/api/escalations")

@escalation_bp.route("", methods=["GET"])
@role_required(["manager", "admin"])
def list_escalations():
    """
    Returns all currently escalated requests or requests with escalation history.
    """
    db = get_db()
    current_user = g.current_user
    is_admin = current_user.get("role") == "admin"

    query = {"is_escalated": True}
    if not is_admin:
        # Show where manager is current approver or originally assigned
        query["$or"] = [
            {"current_approver_id": current_user["_id"]},
            {"is_escalated": True}
        ]

    leaves = list(db.leave_requests.find(query).sort("escalated_at", -1))

    for l in leaves:
        u = db.users.find_one({"_id": l["user_id"]}, {"name": 1, "email": 1, "designation": 1, "department_id": 1})
        l["applicant"] = serialize_doc(u)

        if l.get("current_approver_id"):
            appr = db.users.find_one({"_id": l["current_approver_id"]}, {"name": 1, "email": 1, "role": 1})
            l["current_approver"] = serialize_doc(appr)

        if l.get("department_id"):
            d = db.departments.find_one({"_id": l["department_id"]})
            l["department"] = serialize_doc(d)

    return jsonify({"escalations": serialize_doc(leaves), "count": len(leaves)}), 200

@escalation_bp.route("/<leave_id>/manual", methods=["POST"])
@role_required(["manager", "admin"])
def manual_escalate_leave(leave_id):
    """
    Manually triggers escalation for a pending request.
    """
    data = request.get_json() or {}
    reason = data.get("reason", "Manual escalation by manager/admin")

    success, msg = manual_escalate(leave_id, g.current_user, reason)
    if not success:
        return jsonify({"error": "Bad Request", "message": msg}), 400

    return jsonify({"message": msg}), 200

@escalation_bp.route("/<leave_id>/history", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def get_history(leave_id):
    """
    Returns escalation transition log for a specific request.
    """
    history = get_escalation_history_for_request(leave_id)
    return jsonify({"history": history}), 200

@escalation_bp.route("/trigger-check", methods=["POST"])
@role_required(["manager", "admin"])
def trigger_deadline_check():
    """
    Manually invokes the auto-escalation evaluation engine on demand.
    """
    count = run_auto_escalation_check()
    return jsonify({
        "message": f"Escalation engine evaluation completed. {count} overdue request(s) escalated.",
        "escalated_count": count
    }), 200
