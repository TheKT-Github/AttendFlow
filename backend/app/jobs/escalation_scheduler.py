import logging
from apscheduler.schedulers.background import BackgroundScheduler
from app.services.escalation_service import run_auto_escalation_check

logger = logging.getLogger("attendflow.scheduler")
scheduler = BackgroundScheduler(daemon=True)

def scheduled_escalation_job(app):
    with app.app_context():
        try:
            count = run_auto_escalation_check()
            if count > 0:
                logger.info(f"[Escalation Engine] Automatically escalated {count} overdue request(s).")
        except Exception as e:
            logger.error(f"[Escalation Engine] Error in scheduled run: {e}")

def init_scheduler(app):
    interval_seconds = app.config.get("ESCALATION_CHECK_INTERVAL_SECONDS", 60)
    
    # Avoid duplicate jobs in Flask reloader
    if not scheduler.running:
        scheduler.add_job(
            func=scheduled_escalation_job,
            args=[app],
            trigger="interval",
            seconds=interval_seconds,
            id="attendflow_auto_escalation",
            name="Check and escalate overdue leave requests",
            replace_existing=True
        )
        scheduler.start()
        logger.info(f"[Escalation Engine] Background scheduler initialized (interval: {interval_seconds}s).")

def shutdown_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("[Escalation Engine] Background scheduler shut down.")
