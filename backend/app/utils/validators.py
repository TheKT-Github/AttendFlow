from datetime import datetime, date, timedelta
from bson import ObjectId
import re

def serialize_doc(doc):
    """
    Recursively converts MongoDB documents into JSON-serializable dictionaries.
    Converts ObjectId -> str, datetime/date -> ISO format string.
    """
    if doc is None:
        return None
    if isinstance(doc, list):
        return [serialize_doc(item) for item in doc]
    if isinstance(doc, dict):
        serialized = {}
        for k, v in doc.items():
            if isinstance(v, ObjectId):
                serialized[k] = str(v)
            elif isinstance(v, (datetime, date)):
                serialized[k] = v.isoformat()
            elif isinstance(v, dict) or isinstance(v, list):
                serialized[k] = serialize_doc(v)
            else:
                serialized[k] = v
        # Ensure 'id' alias for '_id' for frontend convenience
        if "_id" in serialized and "id" not in serialized:
            serialized["id"] = serialized["_id"]
        return serialized
    if isinstance(doc, ObjectId):
        return str(doc)
    if isinstance(doc, (datetime, date)):
        return doc.isoformat()
    return doc

def validate_date_range(start_str, end_str):
    """
    Validates start and end date strings (YYYY-MM-DD).
    Returns (start_dt, end_dt, error_message).
    """
    try:
        start_dt = datetime.strptime(start_str, "%Y-%m-%d").date()
        end_dt = datetime.strptime(end_str, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None, None, "Invalid date format. Expected YYYY-MM-DD."

    if end_dt < start_dt:
        return None, None, "End date cannot be earlier than start date."

    return start_dt, end_dt, None

def calculate_working_days(start_dt, end_dt, exclude_weekends=True, holiday_dates=None):
    """
    Calculates number of working days between start_dt and end_dt inclusive.
    Excludes Saturdays and Sundays if exclude_weekends=True.
    Excludes dates matching holiday_dates (set of YYYY-MM-DD strings).
    Returns (days_count, list_of_counted_dates).
    """
    if holiday_dates is None:
        holiday_dates = set()

    current = start_dt
    counted_dates = []
    
    while current <= end_dt:
        # Check weekend: Monday is 0, Sunday is 6. Weekends are 5 (Sat), 6 (Sun)
        is_weekend = exclude_weekends and current.weekday() in (5, 6)
        is_holiday = current.strftime("%Y-%m-%d") in holiday_dates

        if not is_weekend and not is_holiday:
            counted_dates.append(current.strftime("%Y-%m-%d"))

        current += timedelta(days=1)

    return len(counted_dates), counted_dates

def is_valid_email(email):
    if not email or not isinstance(email, str):
        return False
    pattern = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$'
    return re.match(pattern, email.strip()) is not None
