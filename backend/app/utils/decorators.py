from functools import wraps
from flask import jsonify, g, request
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from bson import ObjectId
from app.extensions import get_db

def role_required(allowed_roles):
    """
    Decorator to verify JWT and restrict endpoint access to specific roles.
    Injects g.current_user with the DB user record.
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            try:
                verify_jwt_in_request()
            except Exception as e:
                return jsonify({"error": "Unauthorized", "message": "Missing or invalid token"}), 401
            
            user_id = get_jwt_identity()
            db = get_db()
            try:
                user = db.users.find_one({"_id": ObjectId(user_id)})
            except Exception:
                return jsonify({"error": "Unauthorized", "message": "Invalid user identity"}), 401

            if not user or not user.get("is_active", True):
                return jsonify({"error": "Forbidden", "message": "User account inactive or not found"}), 403

            if allowed_roles and user.get("role") not in allowed_roles:
                return jsonify({
                    "error": "Forbidden", 
                    "message": f"Access denied. Requires one of roles: {', '.join(allowed_roles)}"
                }), 403

            g.current_user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator

def get_current_user():
    return getattr(g, "current_user", None)
