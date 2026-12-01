from datetime import datetime, date, timedelta
from bson import ObjectId
from app.extensions import get_db

def get_analytics_overview(start_date=None, end_date=None, department_id=None, leave_type=None):
    """
    Computes comprehensive leave metrics for Recharts dashboards with filters.
    """
    db = get_db()
    
    # Base match query
    match_stage = {}
    if start_date and end_date:
        match_stage["start_date"] = {"$gte": start_date, "$lte": end_date}
    elif start_date:
        match_stage["start_date"] = {"$gte": start_date}
    elif end_date:
        match_stage["start_date"] = {"$lte": end_date}

    if department_id:
        try:
            match_stage["department_id"] = ObjectId(department_id)
        except Exception:
            pass

    if leave_type:
        match_stage["leave_type"] = leave_type.lower()

    # 1. Summary Cards
    total_leaves = db.leave_requests.count_documents(match_stage)
    
    approved_query = {**match_stage, "status": "approved"}
    pending_query = {**match_stage, "status": "pending"}
    rejected_query = {**match_stage, "status": "rejected"}
    escalated_query = {**match_stage, "is_escalated": True}

    approved_count = db.leave_requests.count_documents(approved_query)
    pending_count = db.leave_requests.count_documents(pending_query)
    rejected_count = db.leave_requests.count_documents(rejected_query)
    escalated_count = db.leave_requests.count_documents(escalated_query)

    # 2. Leave Distribution by Category (Pie / Donut Chart)
    category_pipeline = [
        {"$match": match_stage},
        {"$group": {
            "_id": "$leave_type",
            "count": {"$sum": 1},
            "total_days": {"$sum": "$days_count"}
        }}
    ]
    category_results = list(db.leave_requests.aggregate(category_pipeline))
    category_data = []
    for cat in category_results:
        cat_name = cat["_id"].capitalize() if cat["_id"] else "Other"
        category_data.append({
            "name": f"{cat_name} Leave",
            "value": cat["count"],
            "days": cat["total_days"]
        })

    # 3. Monthly Trends (Bar / Line Chart)
    # Group by applied_at month (YYYY-MM)
    monthly_pipeline = [
        {"$match": match_stage},
        {"$group": {
            "_id": {
                "$dateToString": {"format": "%Y-%m", "date": "$applied_at"}
            },
            "total_applied": {"$sum": 1},
            "approved": {
                "$sum": {"$cond": [{"$eq": ["$status", "approved"]}, 1, 0]}
            },
            "rejected": {
                "$sum": {"$cond": [{"$eq": ["$status", "rejected"]}, 1, 0]}
            },
            "escalated": {
                "$sum": {"$cond": [{"$eq": ["$is_escalated", True]}, 1, 0]}
            }
        }},
        {"$sort": {"_id": 1}}
    ]
    monthly_results = list(db.leave_requests.aggregate(monthly_pipeline))
    monthly_trends = [
        {
            "month": m["_id"],
            "Applied": m["total_applied"],
            "Approved": m["approved"],
            "Rejected": m["rejected"],
            "Escalated": m["escalated"]
        }
        for m in monthly_results if m["_id"]
    ]

    # 4. Department-wise Leave Statistics (Bar Chart)
    dept_pipeline = [
        {"$match": match_stage},
        {"$group": {
            "_id": "$department_id",
            "total_requests": {"$sum": 1},
            "approved_requests": {
                "$sum": {"$cond": [{"$eq": ["$status", "approved"]}, 1, 0]}
            },
            "total_days": {
                "$sum": {"$cond": [{"$eq": ["$status", "approved"]}, "$days_count", 0]}
            }
        }}
    ]
    dept_results = list(db.leave_requests.aggregate(dept_pipeline))
    department_data = []
    for d in dept_results:
        dept_id = d["_id"]
        dept_name = "Unassigned"
        if dept_id:
            dept_obj = db.departments.find_one({"_id": dept_id})
            if dept_obj:
                dept_name = dept_obj.get("name", "Department")
        department_data.append({
            "department": dept_name,
            "requests": d["total_requests"],
            "approved": d["approved_requests"],
            "days_taken": d["total_days"]
        })

    # 5. Escalation Frequency Metrics
    escalation_stats = {
        "total_escalations": escalated_count,
        "escalation_rate_percent": round((escalated_count / total_leaves * 100), 1) if total_leaves > 0 else 0,
        "resolved_on_time": max(0, total_leaves - pending_count - escalated_count)
    }

    # 6. Status Breakdown
    status_breakdown = [
        {"name": "Approved", "value": approved_count, "color": "#20A477"},
        {"name": "Pending", "value": pending_count, "color": "#E9A23B"},
        {"name": "Rejected", "value": rejected_count, "color": "#DC5B64"},
        {"name": "Escalated", "value": escalated_count, "color": "#7357D9"}
    ]

    return {
        "summary": {
            "total_leaves": total_leaves,
            "approved": approved_count,
            "pending": pending_count,
            "rejected": rejected_count,
            "escalated": escalated_count
        },
        "category_distribution": category_data,
        "monthly_trends": monthly_trends,
        "department_statistics": department_data,
        "escalation_stats": escalation_stats,
        "status_breakdown": status_breakdown
    }
