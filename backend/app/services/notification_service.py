from datetime import datetime
from bson import ObjectId
from app.extensions import get_db
from app.utils.validators import serialize_doc

def create_notification(user_id, title, message, notif_type="system", related_request_id=None):
    """
    Creates an in-app notification in MongoDB.
    """
    db = get_db()
    notification = {
        "user_id": ObjectId(user_id),
        "title": title,
        "message": message,
        "type": notif_type,
        "related_request_id": ObjectId(related_request_id) if related_request_id else None,
        "is_read": False,
        "created_at": datetime.utcnow()
    }
    result = db.notifications.insert_one(notification)
    notification["_id"] = result.inserted_id
    return serialize_doc(notification)

def get_user_notifications(user_id, unread_only=False, limit=50):
    db = get_db()
    query = {"user_id": ObjectId(user_id)}
    if unread_only:
        query["is_read"] = False
    
    cursor = db.notifications.find(query).sort("created_at", -1).limit(limit)
    notifs = list(cursor)
    unread_count = db.notifications.count_documents({"user_id": ObjectId(user_id), "is_read": False})
    return {
        "notifications": serialize_doc(notifs),
        "unread_count": unread_count
    }

def mark_notification_as_read(notif_id, user_id):
    db = get_db()
    result = db.notifications.update_one(
        {"_id": ObjectId(notif_id), "user_id": ObjectId(user_id)},
        {"$set": {"is_read": True}}
    )
    return result.modified_count > 0

def mark_all_notifications_as_read(user_id):
    db = get_db()
    result = db.notifications.update_many(
        {"user_id": ObjectId(user_id), "is_read": False},
        {"$set": {"is_read": True}}
    )
    return result.modified_count
