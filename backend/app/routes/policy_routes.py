from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from datetime import datetime
from app.extensions import get_db
from app.utils.decorators import role_required
from app.utils.validators import serialize_doc
from app.services.leave_service import get_active_policy
from app.services.audit_service import log_audit_event

policy_bp = Blueprint("policies", __name__, url_prefix="/api/policies")

@policy_bp.route("", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def get_policy_config():
    """
    Returns active leave policy configuration and list of company holidays.
    """
    db = get_db()
    policy = get_active_policy()
    holidays = list(db.holidays.find().sort("date", 1))

    return jsonify({
        "policy": serialize_doc(policy),
        "holidays": serialize_doc(holidays)
    }), 200

@policy_bp.route("", methods=["PUT"])
@role_required(["admin"])
def update_policy_config():
    """
    Updates leave policy business rules (Admin only).
    """
    db = get_db()
    data = request.get_json() or {}

    updates = {
        "updated_at": datetime.utcnow()
    }

    if "annual_allowances" in data:
        updates["annual_allowances"] = data["annual_allowances"]
    if "max_consecutive_days" in data:
        updates["max_consecutive_days"] = int(data["max_consecutive_days"])
    if "approval_deadline_hours" in data:
        updates["approval_deadline_hours"] = int(data["approval_deadline_hours"])
    if "escalation_deadline_hours" in data:
        updates["escalation_deadline_hours"] = int(data["escalation_deadline_hours"])
    if "exclude_weekends" in data:
        updates["exclude_weekends"] = bool(data["exclude_weekends"])
    if "min_team_availability_percent" in data:
        updates["min_team_availability_percent"] = int(data["min_team_availability_percent"])

    existing = db.leave_policies.find_one()
    if existing:
        db.leave_policies.update_one({"_id": existing["_id"]}, {"$set": updates})
        policy_id = existing["_id"]
    else:
        res = db.leave_policies.insert_one(updates)
        policy_id = res.inserted_id

    log_audit_event(
        action="POLICY_UPDATED",
        performed_by_id=g.current_user["_id"],
        performed_by_name=g.current_user.get("name"),
        target_id=policy_id,
        details={"updated_fields": list(updates.keys())}
    )

    updated_policy = db.leave_policies.find_one({"_id": policy_id})
    return jsonify({"message": "Leave policy updated successfully", "policy": serialize_doc(updated_policy)}), 200

@policy_bp.route("/holidays", methods=["POST"])
@role_required(["admin"])
def add_holiday():
    """
    Adds a company holiday to calendar (Admin only).
    """
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    date_str = data.get("date", "").strip()
    h_type = data.get("type", "Public Holiday").strip()

    if not name or not date_str:
        return jsonify({"error": "Bad Request", "message": "Holiday name and date are required"}), 400

    db = get_db()
    if db.holidays.find_one({"date": date_str}):
        return jsonify({"error": "Conflict", "message": f"Holiday on '{date_str}' already exists"}), 409

    doc = {
        "name": name,
        "date": date_str,
        "type": h_type,
        "created_at": datetime.utcnow()
    }
    res = db.holidays.insert_one(doc)
    doc["_id"] = res.inserted_id

    log_audit_event(
        action="HOLIDAY_ADDED",
        performed_by_id=g.current_user["_id"],
        performed_by_name=g.current_user.get("name"),
        target_id=doc["_id"],
        details={"name": name, "date": date_str, "type": h_type}
    )

    return jsonify({"message": f"Holiday '{name}' added", "holiday": serialize_doc(doc)}), 201

@policy_bp.route("/holidays/<holiday_id>", methods=["DELETE"])
@role_required(["admin"])
def delete_holiday(holiday_id):
    """
    Removes a company holiday (Admin only).
    """
    db = get_db()
    try:
        h_id = ObjectId(holiday_id)
    except Exception:
        return jsonify({"error": "Bad Request", "message": "Invalid holiday ID"}), 400

    existing = db.holidays.find_one({"_id": h_id})
    if not existing:
        return jsonify({"error": "Not Found", "message": "Holiday not found"}), 404

    db.holidays.delete_one({"_id": h_id})

    log_audit_event(
        action="HOLIDAY_DELETED",
        performed_by_id=g.current_user["_id"],
        performed_by_name=g.current_user.get("name"),
        target_id=h_id,
        details={"name": existing.get("name"), "date": existing.get("date")}
    )

    return jsonify({"message": "Holiday removed successfully"}), 200
