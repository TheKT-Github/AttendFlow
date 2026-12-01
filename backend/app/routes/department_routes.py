from flask import Blueprint, request, jsonify, g
from bson import ObjectId
from datetime import datetime
from app.extensions import get_db
from app.utils.decorators import role_required
from app.utils.validators import serialize_doc
from app.services.audit_service import log_audit_event

department_bp = Blueprint("departments", __name__, url_prefix="/api/departments")

@department_bp.route("", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def list_departments():
    """
    Returns all departments with manager info and active employee count.
    """
    db = get_db()
    departments = list(db.departments.find().sort("name", 1))

    for d in departments:
        # Populate manager
        if d.get("manager_id"):
            mgr = db.users.find_one({"_id": d["manager_id"]}, {"name": 1, "email": 1, "designation": 1})
            d["manager"] = serialize_doc(mgr)
        else:
            d["manager"] = None

        # Employee count
        count = db.users.count_documents({
            "department_id": d["_id"],
            "role": "employee",
            "is_active": True
        })
        d["employee_count"] = count

    return jsonify({"departments": serialize_doc(departments)}), 200

@department_bp.route("", methods=["POST"])
@role_required(["admin"])
def create_department():
    """
    Creates a new department (Admin only).
    """
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    code = data.get("code", "").strip().upper()
    manager_id = data.get("manager_id")

    if not name or not code:
        return jsonify({"error": "Bad Request", "message": "Department name and code are required"}), 400

    db = get_db()
    if db.departments.find_one({"code": code}):
        return jsonify({"error": "Conflict", "message": f"Department with code '{code}' already exists"}), 409

    dept_doc = {
        "name": name,
        "code": code,
        "manager_id": ObjectId(manager_id) if manager_id else None,
        "created_at": datetime.utcnow()
    }
    res = db.departments.insert_one(dept_doc)
    dept_doc["_id"] = res.inserted_id

    log_audit_event(
        action="DEPARTMENT_CREATED",
        performed_by_id=g.current_user["_id"],
        performed_by_name=g.current_user.get("name"),
        target_id=dept_doc["_id"],
        details={"name": name, "code": code}
    )

    return jsonify({"message": f"Department '{name}' created", "department": serialize_doc(dept_doc)}), 201

@department_bp.route("/<dept_id>", methods=["PUT"])
@role_required(["admin"])
def update_department(dept_id):
    """
    Updates department name, code, or assigned manager (Admin only).
    """
    db = get_db()
    try:
        d_id = ObjectId(dept_id)
    except Exception:
        return jsonify({"error": "Bad Request", "message": "Invalid department ID"}), 400

    existing = db.departments.find_one({"_id": d_id})
    if not existing:
        return jsonify({"error": "Not Found", "message": "Department not found"}), 404

    data = request.get_json() or {}
    updates = {}
    if "name" in data and data["name"].strip():
        updates["name"] = data["name"].strip()
    if "code" in data and data["code"].strip():
        new_code = data["code"].strip().upper()
        # Ensure code uniqueness if changed
        if new_code != existing.get("code") and db.departments.find_one({"code": new_code}):
            return jsonify({"error": "Conflict", "message": f"Code '{new_code}' already in use"}), 409
        updates["code"] = new_code
    if "manager_id" in data:
        updates["manager_id"] = ObjectId(data["manager_id"]) if data["manager_id"] else None

    if updates:
        db.departments.update_one({"_id": d_id}, {"$set": updates})
        log_audit_event(
            action="DEPARTMENT_UPDATED",
            performed_by_id=g.current_user["_id"],
            performed_by_name=g.current_user.get("name"),
            target_id=d_id,
            details=updates
        )

    updated = db.departments.find_one({"_id": d_id})
    return jsonify({"message": "Department updated successfully", "department": serialize_doc(updated)}), 200
