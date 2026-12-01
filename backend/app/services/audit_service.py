from datetime import datetime
from bson import ObjectId
from app.extensions import get_db
from app.utils.validators import serialize_doc

def log_audit_event(action, performed_by_id, performed_by_name, target_id=None, details=None):
    """
    Records an immutable audit event in the database.
    """
    db = get_db()
    event = {
        "action": action,
        "performed_by": ObjectId(performed_by_id) if performed_by_id else None,
        "performed_by_name": performed_by_name or "System",
        "target_id": ObjectId(target_id) if target_id else None,
        "details": details or {},
        "timestamp": datetime.utcnow()
    }
    db.audit_logs.insert_one(event)
    return event

def get_audit_logs(filter_query=None, limit=100, skip=0):
    """
    Retrieves audit logs with optional query filters, sorted latest first.
    """
    db = get_db()
    query = filter_query or {}
    total = db.audit_logs.count_documents(query)
    cursor = db.audit_logs.find(query).sort("timestamp", -1).skip(skip).limit(limit)
    logs = list(cursor)
    return {
        "total": total,
        "logs": serialize_doc(logs)
    }
