from flask import Blueprint, request, jsonify, g
from app.utils.decorators import role_required
from app.services.analytics_service import get_analytics_overview

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")

@analytics_bp.route("/overview", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def analytics_overview():
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    dept_id = request.args.get("department_id")
    leave_type = request.args.get("leave_type")

    # If manager and no dept_id specified, default to manager's department
    if g.current_user.get("role") == "manager" and not dept_id and g.current_user.get("department_id"):
        dept_id = str(g.current_user["department_id"])

    data = get_analytics_overview(
        start_date=start_date,
        end_date=end_date,
        department_id=dept_id,
        leave_type=leave_type
    )
    return jsonify(data), 200

@analytics_bp.route("/leave-trends", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def analytics_leave_trends():
    data = get_analytics_overview()
    return jsonify({"monthly_trends": data["monthly_trends"]}), 200

@analytics_bp.route("/departments", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def analytics_departments():
    data = get_analytics_overview()
    return jsonify({"department_statistics": data["department_statistics"]}), 200
