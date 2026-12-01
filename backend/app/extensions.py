from pymongo import MongoClient, ASCENDING, DESCENDING
from flask_jwt_extended import JWTManager

jwt = JWTManager()
mongo_client = None
db = None

def init_db(app):
    global mongo_client, db
    mongo_uri = app.config.get("MONGO_URI", "mongodb://localhost:27017/attendflow")
    mongo_client = MongoClient(mongo_uri)
    # Extract database name from URI or default to attendflow
    db_name = mongo_uri.rsplit("/", 1)[-1].split("?")[0] or "attendflow"
    db = mongo_client[db_name]

    # Create indexes for performance and constraints
    try:
        db.users.create_index([("email", ASCENDING)], unique=True)
        db.users.create_index([("role", ASCENDING)])
        db.users.create_index([("department_id", ASCENDING)])
        db.users.create_index([("manager_id", ASCENDING)])

        db.departments.create_index([("code", ASCENDING)], unique=True)
        
        db.leave_requests.create_index([("request_id", ASCENDING)], unique=True)
        db.leave_requests.create_index([("user_id", ASCENDING)])
        db.leave_requests.create_index([("department_id", ASCENDING)])
        db.leave_requests.create_index([("status", ASCENDING)])
        db.leave_requests.create_index([("current_approver_id", ASCENDING)])
        db.leave_requests.create_index([("applied_at", DESCENDING)])
        db.leave_requests.create_index([("start_date", ASCENDING), ("end_date", ASCENDING)])

        db.notifications.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
        db.notifications.create_index([("is_read", ASCENDING)])

        db.audit_logs.create_index([("timestamp", DESCENDING)])
        db.audit_logs.create_index([("target_id", ASCENDING)])
        db.audit_logs.create_index([("performed_by", ASCENDING)])

        db.escalation_history.create_index([("request_id", ASCENDING)])
        db.escalation_history.create_index([("escalated_at", DESCENDING)])

        db.holidays.create_index([("date", ASCENDING)], unique=True)
    except Exception as e:
        app.logger.warning(f"Index creation notice: {e}")

    return db

def get_db():
    return db
