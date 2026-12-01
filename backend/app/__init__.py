import os
from flask import Flask, jsonify
from flask_cors import CORS
from app.config import Config
from app.extensions import jwt, init_db
from app.jobs.escalation_scheduler import init_scheduler

def create_app(config_class=Config, start_scheduler=True):
    app = Flask(__name__)
    app.config.from_object(config_class)

    if not app.config.get("SECRET_KEY") or not app.config.get("JWT_SECRET_KEY"):
        raise RuntimeError(
            "Missing required security configuration: SECRET_KEY and JWT_SECRET_KEY must be set in environment or backend/.env."
        )

    # Initialize CORS
    CORS(app, resources={r"/api/*": {"origins": "*"}}, supports_credentials=True)

    # Initialize extensions
    jwt.init_app(app)
    init_db(app)

    # Register Blueprints
    from app.routes.auth_routes import auth_bp
    from app.routes.employee_routes import employee_bp
    from app.routes.leave_routes import leave_bp
    from app.routes.approval_routes import approval_bp
    from app.routes.escalation_routes import escalation_bp
    from app.routes.availability_routes import availability_bp
    from app.routes.department_routes import department_bp
    from app.routes.policy_routes import policy_bp
    from app.routes.notification_routes import notification_bp
    from app.routes.analytics_routes import analytics_bp
    from app.routes.audit_routes import audit_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(employee_bp)
    app.register_blueprint(leave_bp)
    app.register_blueprint(approval_bp)
    app.register_blueprint(escalation_bp)
    app.register_blueprint(availability_bp)
    app.register_blueprint(department_bp)
    app.register_blueprint(policy_bp)
    app.register_blueprint(notification_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(audit_bp)

    # Health check route
    @app.route("/api/health", methods=["GET"])
    def health_check():
        return jsonify({
            "status": "healthy",
            "service": "AttendFlow API",
            "version": "1.0.0"
        }), 200

    # Global error handlers
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Not Found", "message": "The requested API endpoint was not found"}), 404

    @app.errorhandler(500)
    def internal_error(e):
        app.logger.error(f"Internal server error: {e}")
        return jsonify({"error": "Internal Server Error", "message": "An unexpected error occurred"}), 500

    # Start background scheduler if enabled
    if start_scheduler and not os.environ.get("WERKZEUG_RUN_MAIN") == "false":
        try:
            init_scheduler(app)
        except Exception as e:
            app.logger.warning(f"Could not initialize background scheduler: {e}")

    return app
