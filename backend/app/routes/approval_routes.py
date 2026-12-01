from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from app.extensions import get_db
from app.utils.decorators import role_required
from app.utils.validators import serialize_doc
from app.services.approval_service import process_leave_decision
from app.services.availability_service import check_staffing_impact_for_request

approval_bp = Blueprint("approvals", __name__, url_prefix="/api/approvals")

@approval_bp.route("/pending", methods=["GET"])
@role_required(["manager", "admin"])
def get_pending_approvals():
    """
    Returns pending/escalated requests waiting for current manager or admin action.
    """
    db = get_db()
    current_user = g.current_user
    is_admin = current_user.get("role") == "admin"

    query = {"status": {"$in": ["pending", "escalated"]}}
    if not is_admin:
        query["current_approver_id"] = current_user["_id"]

    leaves = list(db.leave_requests.find(query).sort("applied_at", 1))

    # Populate applicant, department, and staffing warning preview
    for l in leaves:
        u = db.users.find_one({"_id": l["user_id"]}, {"name": 1, "email": 1, "designation": 1, "department_id": 1, "leave_balances": 1})
        l["applicant"] = serialize_doc(u)

        if l.get("department_id"):
            d = db.departments.find_one({"_id": l["department_id"]})
            l["department"] = serialize_doc(d)

        # Attach staffing impact assessment
        impact = check_staffing_impact_for_request(str(l["_id"]))
        l["staffing_impact"] = impact

    return jsonify({"pending_approvals": serialize_doc(leaves), "count": len(leaves)}), 200

@approval_bp.route("/<leave_id>/staffing-impact", methods=["GET"])
@role_required(["manager", "admin"])
def get_staffing_impact(leave_id):
    """
    Returns detailed staffing impact preview before making approval decision.
    """
    impact = check_staffing_impact_for_request(leave_id)
    if not impact:
        return jsonify({"error": "Not Found", "message": "Request or department not found"}), 404
    return jsonify({"staffing_impact": impact}), 200

@approval_bp.route("/<leave_id>/approve", methods=["POST"])
@role_required(["manager", "admin"])
def approve_leave(leave_id):
    """
    Approves leave request, deducts balance, logs audit trail, notifies employee.
    """
    data = request.get_json() or {}
    comments = data.get("comments", "")

    success, result = process_leave_decision(
        request_id_str=leave_id,
        approver_user=g.current_user,
        decision="approved",
        comments=comments
    )

    if not success:
        return jsonify({"error": "Bad Request", "message": result}), 400

    return jsonify({"message": "Leave request approved successfully", "leave": result}), 200

@approval_bp.route("/<leave_id>/reject", methods=["POST"])
@role_required(["manager", "admin"])
def reject_leave(leave_id):
    """
    Rejects leave request. Requires a reason/comment. Does NOT deduct balance.
    """
    data = request.get_json() or {}
    comments = data.get("comments", "")

    if not comments or not comments.strip():
        return jsonify({"error": "Bad Request", "message": "A rejection reason/comment is required."}), 400

    success, result = process_leave_decision(
        request_id_str=leave_id,
        approver_user=g.current_user,
        decision="rejected",
        comments=comments
    )

    if not success:
        return jsonify({"error": "Bad Request", "message": result}), 400

    return jsonify({"message": "Leave request rejected", "leave": result}), 200
