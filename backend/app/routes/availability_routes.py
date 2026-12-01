from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from app.utils.decorators import role_required
from app.services.availability_service import (
    get_department_availability,
    get_upcoming_team_absences
)

availability_bp = Blueprint("availability", __name__, url_prefix="/api/availability")

@availability_bp.route("/department", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def get_department_availability_route():
    """
    Returns department availability overview for a specific date or today.
    """
    target_date = request.args.get("date")
    dept_id = request.args.get("department_id")

    # If manager, can default to manager's department
    if g.current_user.get("role") == "manager" and not dept_id and g.current_user.get("department_id"):
        dept_id = str(g.current_user["department_id"])

    availability = get_department_availability(target_date_str=target_date, department_id=dept_id)
    return jsonify({"availability": availability}), 200

@availability_bp.route("/team", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def get_team_absences_route():
    """
    Returns calendar and timeline view of upcoming absences for the team or department.
    """
    dept_id = request.args.get("department_id")
    days_ahead = int(request.args.get("days", 30))

    if g.current_user.get("role") == "manager" and not dept_id and g.current_user.get("department_id"):
        dept_id = str(g.current_user["department_id"])

    absences = get_upcoming_team_absences(
        manager_id=g.current_user["_id"],
        department_id=dept_id,
        days_ahead=days_ahead
    )
    return jsonify({"absences": absences}), 200
