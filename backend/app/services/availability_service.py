from datetime import datetime, date, timedelta
from bson import ObjectId
from app.extensions import get_db
from app.services.leave_service import get_active_policy
from app.utils.validators import serialize_doc

def get_department_availability(target_date_str=None, department_id=None):
    """
    Computes real-time availability metrics for departments on target_date_str.
    Returns:
    - department details
    - total_employees
    - confirmed_absent (approved leave)
    - potential_absent (pending/escalated leave)
    - available_employees
    - availability_percentage
    - staffing_warning (boolean & message)
    """
    db = get_db()
    if not target_date_str:
        target_date_str = date.today().strftime("%Y-%m-%d")

    policy = get_active_policy()
    min_threshold_pct = policy.get("min_team_availability_percent", 70)

    # Base query for departments
    dept_query = {}
    if department_id:
        dept_query["_id"] = ObjectId(department_id)

    departments = list(db.departments.find(dept_query))
    results = []

    for dept in departments:
        d_id = dept["_id"]
        # Find active employees in department
        dept_employees = list(db.users.find({
            "department_id": d_id,
            "role": "employee",
            "is_active": True
        }))
        total_employees = len(dept_employees)
        emp_ids = [e["_id"] for e in dept_employees]

        if total_employees == 0:
            results.append({
                "department": serialize_doc(dept),
                "total_employees": 0,
                "confirmed_absent_count": 0,
                "potential_absent_count": 0,
                "available_count": 0,
                "availability_percentage": 100,
                "confirmed_absent_employees": [],
                "potential_absent_employees": [],
                "staffing_warning": False,
                "warning_message": None
            })
            continue

        # Confirmed absences (approved leave spanning target_date_str)
        approved_leaves = list(db.leave_requests.find({
            "department_id": d_id,
            "user_id": {"$in": emp_ids},
            "status": "approved",
            "start_date": {"$lte": target_date_str},
            "end_date": {"$gte": target_date_str}
        }))
        # Unique employee IDs on approved leave
        approved_emp_ids = list({l["user_id"] for l in approved_leaves})
        confirmed_absent_count = len(approved_emp_ids)

        # Potential absences (pending or escalated leave spanning target_date_str)
        pending_leaves = list(db.leave_requests.find({
            "department_id": d_id,
            "user_id": {"$in": emp_ids},
            "status": {"$in": ["pending", "escalated"]},
            "start_date": {"$lte": target_date_str},
            "end_date": {"$gte": target_date_str}
        }))
        # Unique employee IDs on pending leave (excluding those already confirmed)
        pending_emp_ids = list({l["user_id"] for l in pending_leaves if l["user_id"] not in approved_emp_ids})
        potential_absent_count = len(pending_emp_ids)

        available_count = max(0, total_employees - confirmed_absent_count)
        availability_pct = round((available_count / total_employees) * 100, 1)

        # Calculate if pending requests push below threshold
        potential_available = max(0, available_count - potential_absent_count)
        potential_pct = round((potential_available / total_employees) * 100, 1)

        is_warning = availability_pct < min_threshold_pct or (potential_available <= 1 and total_employees > 1)
        warning_msg = None
        if is_warning:
            if available_count <= 1:
                warning_msg = f"Critical Staffing Warning: Only {available_count} employee(s) available in {dept.get('name')} (Threshold: {min_threshold_pct}%)."
            else:
                warning_msg = f"Low Staffing Warning: Availability ({availability_pct}%) is below the {min_threshold_pct}% threshold."

        # Map employee details for display
        confirmed_emps = [
            serialize_doc(next(e for e in dept_employees if e["_id"] == eid))
            for eid in approved_emp_ids
        ]
        potential_emps = [
            serialize_doc(next(e for e in dept_employees if e["_id"] == eid))
            for eid in pending_emp_ids
        ]

        results.append({
            "department": serialize_doc(dept),
            "date": target_date_str,
            "total_employees": total_employees,
            "confirmed_absent_count": confirmed_absent_count,
            "potential_absent_count": potential_absent_count,
            "available_count": available_count,
            "availability_percentage": availability_pct,
            "potential_available_count": potential_available,
            "potential_availability_percentage": potential_pct,
            "confirmed_absent_employees": confirmed_emps,
            "potential_absent_employees": potential_emps,
            "staffing_warning": is_warning,
            "warning_message": warning_msg
        })

    return results

def check_staffing_impact_for_request(request_id_str):
    """
    Evaluates what the staffing availability in the department would be
    if the specified leave request is approved.
    Used by Managers in Leave Approval modal.
    """
    db = get_db()
    try:
        leave = db.leave_requests.find_one({"_id": ObjectId(request_id_str)})
    except Exception:
        return None

    if not leave:
        return None

    dept_id = leave.get("department_id")
    if not dept_id:
        return None

    dept = db.departments.find_one({"_id": dept_id})
    policy = get_active_policy()
    min_threshold_pct = policy.get("min_team_availability_percent", 70)

    # Total employees in department
    total_emps = db.users.count_documents({
        "department_id": dept_id,
        "role": "employee",
        "is_active": True
    })

    if total_emps == 0:
        return None

    # Check the worst-case date in the leave date range
    start_dt = datetime.strptime(leave["start_date"], "%Y-%m-%d").date()
    end_dt = datetime.strptime(leave["end_date"], "%Y-%m-%d").date()

    curr = start_dt
    min_available_on_any_day = total_emps
    worst_date = curr.strftime("%Y-%m-%d")

    while curr <= end_dt:
        d_str = curr.strftime("%Y-%m-%d")
        # Count other approved employees on this date
        other_approved = db.leave_requests.distinct("user_id", {
            "department_id": dept_id,
            "status": "approved",
            "_id": {"$ne": leave["_id"]},
            "start_date": {"$lte": d_str},
            "end_date": {"$gte": d_str}
        })
        # If this request is approved, total absent = len(other_approved) + 1
        absent_if_approved = len(other_approved) + 1
        available_if_approved = max(0, total_emps - absent_if_approved)

        if available_if_approved < min_available_on_any_day:
            min_available_on_any_day = available_if_approved
            worst_date = d_str

        curr += timedelta(days=1)

    projected_pct = round((min_available_on_any_day / total_emps) * 100, 1)
    is_warning = projected_pct < min_threshold_pct or (min_available_on_any_day <= 1 and total_emps > 1)

    return {
        "department_name": dept.get("name") if dept else "Department",
        "total_employees": total_emps,
        "projected_available": min_available_on_any_day,
        "projected_percentage": projected_pct,
        "threshold_percentage": min_threshold_pct,
        "worst_date": worst_date,
        "is_warning": is_warning,
        "warning_message": (
            f"Staffing Warning: Only {min_available_on_any_day} out of {total_emps} employee(s) "
            f"({projected_pct}%) will remain available on {worst_date} if this request is approved."
            if is_warning else None
        )
    }

def get_upcoming_team_absences(manager_id=None, department_id=None, days_ahead=30):
    """
    Returns upcoming confirmed and pending absences for the next N days.
    """
    db = get_db()
    today = date.today()
    future_limit = today + timedelta(days=days_ahead)
    today_str = today.strftime("%Y-%m-%d")
    future_str = future_limit.strftime("%Y-%m-%d")

    query = {
        "status": {"$in": ["approved", "pending", "escalated"]},
        "end_date": {"$gte": today_str},
        "start_date": {"$lte": future_str}
    }

    if department_id:
        query["department_id"] = ObjectId(department_id)

    leaves = list(db.leave_requests.find(query).sort("start_date", 1))

    # Populate user and department info
    for l in leaves:
        u = db.users.find_one({"_id": l["user_id"]}, {"name": 1, "email": 1, "designation": 1, "department_id": 1})
        l["user"] = serialize_doc(u)
        if l.get("department_id"):
            d = db.departments.find_one({"_id": l["department_id"]}, {"name": 1, "code": 1})
            l["department"] = serialize_doc(d)

    return serialize_doc(leaves)
