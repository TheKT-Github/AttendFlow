from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from bson import ObjectId
from app.extensions import get_db
from app.utils.validators import serialize_doc, is_valid_email
from app.utils.decorators import role_required
from app.services.audit_service import log_audit_event

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

@auth_bp.route("/login", methods=["POST"])
def login():
    """
    Authenticates user and returns JWT access token with role details.
    """
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({"error": "Bad Request", "message": "Email and password are required"}), 400

    db = get_db()
    user = db.users.find_one({"email": email})

    if not user or not check_password_hash(user.get("password_hash", ""), password):
        return jsonify({"error": "Unauthorized", "message": "Invalid email or password"}), 401

    if not user.get("is_active", True):
        return jsonify({"error": "Forbidden", "message": "This account has been deactivated. Please contact an Administrator."}), 403

    # Generate JWT token
    access_token = create_access_token(identity=str(user["_id"]))

    # Populate department name
    dept_name = None
    if user.get("department_id"):
        dept = db.departments.find_one({"_id": user["department_id"]})
        if dept:
            dept_name = dept.get("name")

    user_info = serialize_doc(user)
    user_info["department_name"] = dept_name
    user_info.pop("password_hash", None)

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "user": user_info
    }), 200

@auth_bp.route("/me", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def get_current_user_profile():
    """
    Returns current authenticated user profile with latest leave balances.
    """
    user_id = get_jwt_identity()
    db = get_db()
    user = db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        return jsonify({"error": "Not Found", "message": "User not found"}), 404

    # Populate department & manager info
    dept_name = None
    if user.get("department_id"):
        dept = db.departments.find_one({"_id": user["department_id"]})
        if dept:
            dept_name = dept.get("name")

    mgr_name = None
    if user.get("manager_id"):
        mgr = db.users.find_one({"_id": user["manager_id"]})
        if mgr:
            mgr_name = mgr.get("name")

    serialized = serialize_doc(user)
    serialized["department_name"] = dept_name
    serialized["manager_name"] = mgr_name
    serialized.pop("password_hash", None)

    return jsonify({"user": serialized}), 200

@auth_bp.route("/register", methods=["POST"])
@role_required(["admin"])
def register_user():
    """
    Admin-only endpoint to create new employee or manager credentials.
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

    if role not in ["employee", "manager", "admin"]:
        return jsonify({"error": "Bad Request", "message": "Invalid role specified"}), 400

    db = get_db()
    if db.users.find_one({"email": email}):
        return jsonify({"error": "Conflict", "message": f"User with email '{email}' already exists"}), 409

    # Default balances from policy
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
        "created_at": None
    }

    from datetime import datetime
    user_doc["created_at"] = datetime.utcnow()
    res = db.users.insert_one(user_doc)
    user_doc["_id"] = res.inserted_id

    from flask import g
    admin_user = getattr(g, "current_user", {})
    log_audit_event(
        action="USER_CREATED",
        performed_by_id=admin_user.get("_id"),
        performed_by_name=admin_user.get("name", "Admin"),
        target_id=user_doc["_id"],
        details={"name": name, "email": email, "role": role, "designation": designation}
    )

    out = serialize_doc(user_doc)
    out.pop("password_hash", None)
    return jsonify({"message": f"User {name} successfully created", "user": out}), 201
