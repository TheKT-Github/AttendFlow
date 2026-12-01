from flask import Blueprint, request, jsonify, g
from app.utils.decorators import role_required
from app.services.notification_service import (
    get_user_notifications,
    mark_notification_as_read,
    mark_all_notifications_as_read
)

notification_bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")

@notification_bp.route("", methods=["GET"])
@role_required(["employee", "manager", "admin"])
def list_notifications():
    unread_only = request.args.get("unread_only", "false").lower() == "true"
    limit = int(request.args.get("limit", 50))
    res = get_user_notifications(g.current_user["_id"], unread_only=unread_only, limit=limit)
    return jsonify(res), 200

@notification_bp.route("/<notif_id>/read", methods=["PUT"])
@role_required(["employee", "manager", "admin"])
def mark_read(notif_id):
    success = mark_notification_as_read(notif_id, g.current_user["_id"])
    if not success:
        return jsonify({"error": "Not Found", "message": "Notification not found or already read"}), 404
    return jsonify({"message": "Notification marked as read"}), 200

@notification_bp.route("/read-all", methods=["PUT"])
@role_required(["employee", "manager", "admin"])
def mark_all_read():
    count = mark_all_notifications_as_read(g.current_user["_id"])
    return jsonify({"message": f"{count} notifications marked as read", "updated_count": count}), 200
