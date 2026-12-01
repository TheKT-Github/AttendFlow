from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from app.extensions import get_db
from app.utils.decorators import role_required
from app.services.audit_service import get_audit_logs

audit_bp = Blueprint("audit", __name__, url_prefix="/api/audit-logs")

@audit_bp.route("", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def list_audit_logs():
    """
    Returns audit trail records with scoped permissions:
    - Admin: organization-wide logs
    - Manager: logs for actions performed by self or targeting team requests
    - Employee: logs for own actions or targeting own leave requests
    """
    db = get_db()
    current_user = g.current_user
    role = current_user.get("role")
    
    query = {}
    action_filter = request.args.get("action")
    search = request.args.get("search", "").strip()
    limit = int(request.args.get("limit", 100))
    skip = int(request.args.get("skip", 0))

    if role == "employee":
        # Find all leave requests belonging to employee
        my_leaves = db.leave_requests.find({"user_id": current_user["_id"]}, {"_id": 1})
        leave_ids = [l["_id"] for l in my_leaves]
        query["$or"] = [
            {"performed_by": current_user["_id"]},
            {"target_id": {"$in": leave_ids}}
        ]
    elif role == "manager":
        # Managed employees
        team_emps = db.users.find({"manager_id": current_user["_id"]}, {"_id": 1})
        team_ids = [e["_id"] for e in team_emps] + [current_user["_id"]]
        team_leaves = db.leave_requests.find({"user_id": {"$in": team_ids}}, {"_id": 1})
        leave_ids = [l["_id"] for l in team_leaves]
        query["$or"] = [
            {"performed_by": {"$in": team_ids}},
            {"target_id": {"$in": leave_ids}}
        ]
    # Admin sees all logs by default

    if action_filter:
        query["action"] = action_filter

    if search:
        query["$or"] = [
            {"action": {"$regex": search, "$options": "i"}},
            {"performed_by_name": {"$regex": search, "$options": "i"}},
            {"details.request_id": {"$regex": search, "$options": "i"}}
        ]

    data = get_audit_logs(filter_query=query, limit=limit, skip=skip)
    return jsonify(data), 200
