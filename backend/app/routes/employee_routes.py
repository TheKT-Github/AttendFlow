from flask import Blueprint, request, jsonify, g
from werkzeug.security import generate_password_hash
from bson import ObjectId
from datetime import datetime
from app.extensions import get_db
from app.utils.decorators import role_required
from app.utils.validators import serialize_doc, is_valid_email
from app.services.audit_service import log_audit_event

employee_bp = Blueprint("employees", __name__, url_prefix="/api/employees")

@employee_bp.route("", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def list_employees():
    """
    Returns list of employees.
    - Admins see all users.
    - Managers see their assigned team (or all employees if querying directory).
    - Employees can view directory info.
    """
    db = get_db()
    current_user = g.current_user
    role = current_user.get("role")
    
    query = {}
    
    # Query parameters
    dept_id = request.args.get("department_id")
    role_filter = request.args.get("role")
    team_only = request.args.get("team_only", "false").lower() == "true"
    search = request.args.get("search", "").strip()

    if team_only and role == "manager":
        query["manager_id"] = current_user["_id"]

    if dept_id:
        try:
            query["department_id"] = ObjectId(dept_id)
        except Exception:
            pass

    if role_filter:
        query["role"] = role_filter

    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"designation": {"$regex": search, "$options": "i"}}
        ]

    users = list(db.users.find(query).sort("name", 1))

    # Populate department & manager info
    for u in users:
        u.pop("password_hash", None)
        if u.get("department_id"):
            dept = db.departments.find_one({"_id": u["department_id"]})
            u["department_name"] = dept.get("name") if dept else None
        else:
            u["department_name"] = None

        if u.get("manager_id"):
            mgr = db.users.find_one({"_id": u["manager_id"]})
            u["manager_name"] = mgr.get("name") if mgr else None
        else:
            u["manager_name"] = None

    return jsonify({"employees": serialize_doc(users)}), 200

@employee_bp.route("/<emp_id>", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def get_employee(emp_id):
    db = get_db()
    try:
        u_id = ObjectId(emp_id)
    except Exception:
        return jsonify({"error": "Bad Request", "message": "Invalid employee ID"}), 400

    user = db.users.find_one({"_id": u_id})
    if not user:
        return jsonify({"error": "Not Found", "message": "Employee not found"}), 404

    user.pop("password_hash", None)
    if user.get("department_id"):
        dept = db.departments.find_one({"_id": user["department_id"]})
        user["department_name"] = dept.get("name") if dept else None
    if user.get("manager_id"):
        mgr = db.users.find_one({"_id": user["manager_id"]})
        user["manager_name"] = mgr.get("name") if mgr else None

    return jsonify({"employee": serialize_doc(user)}), 200

@employee_bp.route("", methods=["POST"])
@role_required(["admin"])
def create_employee():
    """
    Creates a new employee account (Admin only).
    """
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    name = data.get("name", "").strip()
    password = data.get("password", "")
    role = data.get("role", "employee").lower()
    department_id = data.get("department_id")
    manager_id = data.get("manager_id")
    designation = data.get("designation", "").strip()

    if not name or not email or not password:
        return jsonify({"error": "Bad Request", "message": "Name, email, and password are required"}), 400

    if not is_valid_email(email):
        return jsonify({"error": "Bad Request", "message": "Invalid email format"}), 400

    db = get_db()
    if db.users.find_one({"email": email}):
        return jsonify({"error": "Conflict", "message": f"User with email '{email}' already exists"}), 409

    policy = db.leave_policies.find_one()
    default_allowances = policy.get("annual_allowances", {"casual": 12, "sick": 10, "earned": 15, "unpaid": 30}) if policy else {"casual": 12, "sick": 10, "earned": 15, "unpaid": 30}

    user_doc = {
        "name": name,
        "email": email,
        "password_hash": generate_password_hash(password),
        "role": role,
        "department_id": ObjectId(department_id) if department_id else None,
        "manager_id": ObjectId(manager_id) if manager_id else None,
        "designation": designation,
        "leave_balances": data.get("leave_balances", default_allowances),
        "is_active": True,
        "created_at": datetime.utcnow()
    }

    res = db.users.insert_one(user_doc)
    user_doc["_id"] = res.inserted_id

    log_audit_event(
        action="USER_CREATED",
        performed_by_id=g.current_user["_id"],
        performed_by_name=g.current_user.get("name"),
        target_id=user_doc["_id"],
        details={"name": name, "email": email, "role": role, "designation": designation}
    )

    out = serialize_doc(user_doc)
    out.pop("password_hash", None)
    return jsonify({"message": f"Employee {name} created successfully", "employee": out}), 201

@employee_bp.route("/<emp_id>", methods=["PUT"])
@role_required(["admin"])
def update_employee(emp_id):
    """
    Updates employee details, department, manager, or status (Admin only).
    """
    db = get_db()
    try:
        u_id = ObjectId(emp_id)
    except Exception:
        return jsonify({"error": "Bad Request", "message": "Invalid employee ID"}), 400

    existing = db.users.find_one({"_id": u_id})
    if not existing:
        return jsonify({"error": "Not Found", "message": "Employee not found"}), 404

    data = request.get_json() or {}
    updates = {}

    if "name" in data and data["name"].strip():
        updates["name"] = data["name"].strip()
    if "designation" in data:
        updates["designation"] = data["designation"].strip()
    if "role" in data and data["role"] in ["employee", "manager", "admin"]:
        updates["role"] = data["role"]
    if "department_id" in data:
        updates["department_id"] = ObjectId(data["department_id"]) if data["department_id"] else None
    if "manager_id" in data:
        updates["manager_id"] = ObjectId(data["manager_id"]) if data["manager_id"] else None
    if "is_active" in data:
        updates["is_active"] = bool(data["is_active"])
    if "leave_balances" in data and isinstance(data["leave_balances"], dict):
        updates["leave_balances"] = data["leave_balances"]
    if "password" in data and data["password"]:
        updates["password_hash"] = generate_password_hash(data["password"])

    if updates:
        db.users.update_one({"_id": u_id}, {"$set": updates})
        log_audit_event(
            action="USER_UPDATED",
            performed_by_id=g.current_user["_id"],
            performed_by_name=g.current_user.get("name"),
            target_id=u_id,
            details={"changes": {k: str(v) for k, v in updates.items() if k != "password_hash"}}
        )

    updated_user = db.users.find_one({"_id": u_id})
    updated_user.pop("password_hash", None)
    return jsonify({"message": "Employee updated successfully", "employee": serialize_doc(updated_user)}), 200
