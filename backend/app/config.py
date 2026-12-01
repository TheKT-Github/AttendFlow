import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=24)
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/attendflow")
    ESCALATION_CHECK_INTERVAL_SECONDS = int(os.getenv("ESCALATION_CHECK_INTERVAL_SECONDS", "60"))
    MIN_TEAM_AVAILABILITY_PERCENT = int(os.getenv("MIN_TEAM_AVAILABILITY_PERCENT", "70"))
    DEFAULT_APPROVAL_DEADLINE_HOURS = int(os.getenv("DEFAULT_APPROVAL_DEADLINE_HOURS", "48"))
    DEFAULT_ESCALATION_DEADLINE_HOURS = int(os.getenv("DEFAULT_ESCALATION_DEADLINE_HOURS", "24"))

class TestConfig(Config):
    TESTING = True
    SECRET_KEY = os.getenv("TEST_SECRET_KEY", "attendflow-test-only-ephemeral-secret-key")
    JWT_SECRET_KEY = os.getenv("TEST_JWT_SECRET_KEY", "attendflow-test-only-ephemeral-jwt-key")
    MONGO_URI = os.getenv("TEST_MONGO_URI", "mongodb://localhost:27017/attendflow_test")
