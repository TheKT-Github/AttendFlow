from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from app.extensions import get_db
from app.utils.decorators import role_required
from app.utils.validators import serialize_doc
from app.services.leave_service import apply_for_leave, cancel_leave_request, validate_leave_request
from app.services.escalation_service import get_escalation_history_for_request

leave_bp = Blueprint("leaves", __name__, url_prefix="/api/leaves")

@leave_bp.route("/validate", methods=["POST"])
@role_required(["employee", "manager", "admin"])
def pre_validate_leave():
    """
    Live policy validation check without submitting.
    Used by frontend form for instant feedback on days count and balance.
    """
    data = request.get_json() or {}
    leave_type = data.get("leave_type", "")
    start_date = data.get("start_date", "")
    end_date = data.get("end_date", "")

    if not leave_type or not start_date or not end_date:
        return jsonify({"valid": False, "message": "Missing required fields"}), 400

    is_valid, err_msg, details = validate_leave_request(
        user_id=g.current_user["_id"],
        leave_type=leave_type,
        start_date_str=start_date,
        end_date_str=end_date
    )

    if not is_valid:
        return jsonify({"valid": False, "message": err_msg}), 200

    return jsonify({
        "valid": True,
        "days_count": details["days_count"],
        "counted_dates": details["counted_dates"],
        "message": f"Valid request for {details['days_count']} working day(s)."
    }), 200

@leave_bp.route("", methods=["POST"])
@role_required(["employee", "manager", "admin"])
def submit_leave():
    """
    Submits a new leave application.
    """
    data = request.get_json() or {}
    leave_type = data.get("leave_type")
    start_date = data.get("start_date")
    end_date = data.get("end_date")
    reason = data.get("reason", "")

    if not leave_type or not start_date or not end_date or not reason.strip():
        return jsonify({"error": "Bad Request", "message": "Leave category, start date, end date, and reason are required"}), 400

    success, err_msg, leave_doc = apply_for_leave(
        user_id=g.current_user["_id"],
        leave_type=leave_type,
        start_date_str=start_date,
        end_date_str=end_date,
        reason=reason
    )

    if not success:
        return jsonify({"error": "Policy Validation Failed", "message": err_msg}), 422

    return jsonify({
        "message": f"Leave request {leave_doc.get('request_id')} submitted successfully",
        "leave": leave_doc
    }), 201

@leave_bp.route("", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def list_leaves():
    """
    List leave requests with role-based filtering:
    - Employees see only their own requests.
    - Managers see their team's requests (or their own if requested).
    - Admins see organization-wide requests.
    """
    db = get_db()
    current_user = g.current_user
    role = current_user.get("role")

    query = {}
    scope = request.args.get("scope", "auto") # "my" or "team" or "all"
    status_filter = request.args.get("status")
    type_filter = request.args.get("leave_type")

    if role == "employee" or scope == "my":
        query["user_id"] = current_user["_id"]
    elif role == "manager":
        if scope == "my":
            query["user_id"] = current_user["_id"]
        else:
            # Show requests where manager is current approver or requests from managed employees
            managed_emps = db.users.find({"manager_id": current_user["_id"]}, {"_id": 1})
            emp_ids = [e["_id"] for e in managed_emps]
            query["$or"] = [
                {"current_approver_id": current_user["_id"]},
                {"user_id": {"$in": emp_ids}}
            ]
    elif role == "admin":
        if scope == "my":
            query["user_id"] = current_user["_id"]
        # otherwise query matches all

    if status_filter:
        query["status"] = status_filter
    if type_filter:
        query["leave_type"] = type_filter.lower()

    cursor = db.leave_requests.find(query).sort("applied_at", -1)
    leaves = list(cursor)

    # Populate employee and department details
    for l in leaves:
        u = db.users.find_one({"_id": l["user_id"]}, {"name": 1, "email": 1, "designation": 1, "department_id": 1})
        l["applicant"] = serialize_doc(u)
        
        if l.get("current_approver_id"):
            appr = db.users.find_one({"_id": l["current_approver_id"]}, {"name": 1, "email": 1, "role": 1})
            l["current_approver"] = serialize_doc(appr)
        
        if l.get("department_id"):
            dept = db.departments.find_one({"_id": l["department_id"]}, {"name": 1, "code": 1})
            l["department"] = serialize_doc(dept)

    return jsonify({"leaves": serialize_doc(leaves), "count": len(leaves)}), 200

@leave_bp.route("/<leave_id>", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def get_leave_details(leave_id):
    """
    Returns single leave request details, escalation journey, and audit timeline.
    """
    db = get_db()
    try:
        query = {"_id": ObjectId(leave_id)}
    except Exception:
        query = {"request_id": leave_id}

    leave = db.leave_requests.find_one(query)
    if not leave:
        return jsonify({"error": "Not Found", "message": "Leave request not found"}), 404

    current_user = g.current_user
    # Security: check employee access
    if current_user.get("role") == "employee" and leave["user_id"] != current_user["_id"]:
        return jsonify({"error": "Forbidden", "message": "Access denied"}), 403

    # Populate applicant, department, current approver
    u = db.users.find_one({"_id": leave["user_id"]}, {"name": 1, "email": 1, "designation": 1, "department_id": 1, "leave_balances": 1})
    leave["applicant"] = serialize_doc(u)

    if leave.get("current_approver_id"):
        appr = db.users.find_one({"_id": leave["current_approver_id"]}, {"name": 1, "email": 1, "role": 1})
        leave["current_approver"] = serialize_doc(appr)

    if leave.get("department_id"):
        dept = db.departments.find_one({"_id": leave["department_id"]}, {"name": 1, "code": 1})
        leave["department"] = serialize_doc(dept)

    # Escalation history
    escalations = get_escalation_history_for_request(str(leave["_id"]))

    # Relevant audit logs for this request
    audit_records = list(db.audit_logs.find({"target_id": leave["_id"]}).sort("timestamp", 1))

    return jsonify({
        "leave": serialize_doc(leave),
        "escalation_history": escalations,
        "audit_timeline": serialize_doc(audit_records)
    }), 200

@leave_bp.route("/<leave_id>/cancel", methods=["PUT"])
@role_required(["employee", "manager", "admin"])
def cancel_leave(leave_id):
    """
    Cancels an eligible pending leave request.
    """
    success, msg = cancel_leave_request(leave_id, g.current_user["_id"])
    if not success:
        return jsonify({"error": "Bad Request", "message": msg}), 400

    return jsonify({"message": msg}), 200
