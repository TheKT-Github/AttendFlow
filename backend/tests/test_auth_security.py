import sys
import os
import unittest
from bson import ObjectId

# Ensure backend root is on path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from app.config import TestConfig
from app.extensions import get_db

class TestAuthSecurity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(config_class=TestConfig, start_scheduler=False)
        cls.client = cls.app.test_client()

    def login(self, email, password):
        res = self.client.post("/api/auth/login", json={"email": email, "password": password})
        return res

    def auth_headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    # 1. Employee Login & Role
    def test_01_employee_login(self):
        res = self.login("john.dev@attendflow.com", "Employee@123")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["role"], "employee")
        self.assertNotIn("password_hash", data["user"])

    # 2. Manager Login & Role
    def test_02_manager_login(self):
        res = self.login("sarah.manager@attendflow.com", "Manager@123")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["role"], "manager")
        self.assertNotIn("password_hash", data["user"])

    # 3. Admin Login & Role
    def test_03_admin_login(self):
        res = self.login("admin@attendflow.com", "Admin@123")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["role"], "admin")
        self.assertNotIn("password_hash", data["user"])

    # 4. Invalid credentials: Wrong password
    def test_04_invalid_password(self):
        res = self.login("john.dev@attendflow.com", "WrongPassword!999")
        self.assertEqual(res.status_code, 401)
        data = res.get_json()
        self.assertEqual(data.get("message"), "Invalid email or password")

    # 5. Invalid credentials: Non-existent email
    def test_05_nonexistent_email(self):
        res = self.login("nobody.unknown@attendflow.com", "SomePassword!123")
        self.assertEqual(res.status_code, 401)
        data = res.get_json()
        self.assertEqual(data.get("message"), "Invalid email or password")

    # 6. Direct API access without token
    def test_06_unauthenticated_requests(self):
        endpoints = [
            ("GET", "/api/auth/me"),
            ("GET", "/api/leaves"),
            ("GET", "/api/approvals/pending"),
            ("POST", "/api/departments"),
            ("PUT", "/api/policies"),
            ("GET", "/api/audit-logs"),
        ]
        for method, endpoint in endpoints:
            if method == "GET":
                res = self.client.get(endpoint)
            elif method == "PUT":
                res = self.client.put(endpoint, json={})
            else:
                res = self.client.post(endpoint, json={})
            self.assertEqual(res.status_code, 401, f"Expected 401 for unauthenticated {method} {endpoint}")

    # 7. Employee attempting to access Manager & Admin endpoints
    def test_07_employee_rbac_restrictions(self):
        res = self.login("john.dev@attendflow.com", "Employee@123")
        token = res.get_json()["access_token"]
        headers = self.auth_headers(token)

        # Manager approvals: must be 403
        r1 = self.client.get("/api/approvals/pending", headers=headers)
        self.assertEqual(r1.status_code, 403)

        # Admin department create: must be 403
        r2 = self.client.post("/api/departments", headers=headers, json={"name": "Hacked", "code": "HCK"})
        self.assertEqual(r2.status_code, 403)

        # Admin policy update: must be 403
        r3 = self.client.put("/api/policies", headers=headers, json={"max_consecutive_days": 99})
        self.assertEqual(r3.status_code, 403)

        # Admin holiday creation: must be 403
        r4 = self.client.post("/api/policies/holidays", headers=headers, json={"name": "Fake", "date": "2026-12-25"})
        self.assertEqual(r4.status_code, 403)

    # 8. Manager attempting to access Admin endpoints
    def test_08_manager_rbac_restrictions(self):
        res = self.login("sarah.manager@attendflow.com", "Manager@123")
        token = res.get_json()["access_token"]
        headers = self.auth_headers(token)

        # Admin department create: must be 403
        r1 = self.client.post("/api/departments", headers=headers, json={"name": "Manager Dept", "code": "MGT"})
        self.assertEqual(r1.status_code, 403)

        # Admin policy update: must be 403
        r2 = self.client.put("/api/policies", headers=headers, json={"max_consecutive_days": 99})
        self.assertEqual(r2.status_code, 403)

        # Admin holiday creation: must be 403
        r3 = self.client.post("/api/policies/holidays", headers=headers, json={"name": "Manager Holiday", "date": "2026-12-31"})
        self.assertEqual(r3.status_code, 403)

    # 9. Scoped audit trail permissions
    def test_09_scoped_audit_trail(self):
        adm_token = self.login("admin@attendflow.com", "Admin@123").get_json()["access_token"]
        mgr_token = self.login("sarah.manager@attendflow.com", "Manager@123").get_json()["access_token"]
        emp_token = self.login("john.dev@attendflow.com", "Employee@123").get_json()["access_token"]

        adm_res = self.client.get("/api/audit-logs", headers=self.auth_headers(adm_token))
        mgr_res = self.client.get("/api/audit-logs", headers=self.auth_headers(mgr_token))
        emp_res = self.client.get("/api/audit-logs", headers=self.auth_headers(emp_token))

        self.assertEqual(adm_res.status_code, 200)
        self.assertEqual(mgr_res.status_code, 200)
        self.assertEqual(emp_res.status_code, 200)

        adm_count = adm_res.get_json()["total"]
        mgr_count = mgr_res.get_json()["total"]
        emp_count = emp_res.get_json()["total"]

        # Admin sees all or most logs; Employee sees fewest (scoped to self)
        self.assertGreaterEqual(adm_count, mgr_count)
        self.assertGreaterEqual(mgr_count, emp_count)

    # 10. Passwords securely hashed in MongoDB
    def test_10_database_password_hashes(self):
        with self.app.app_context():
            db = get_db()
            users = list(db.users.find())
            self.assertGreater(len(users), 0)
            for u in users:
                p_hash = u.get("password_hash", "")
                self.assertTrue(len(p_hash) > 20, f"User {u.get('email')} lacks secure hash")
                self.assertNotIn("Admin@123", p_hash)
                self.assertNotIn("Manager@123", p_hash)
                self.assertNotIn("Employee@123", p_hash)
                self.assertTrue(p_hash.startswith("scrypt:") or p_hash.startswith("pbkdf2:"), "Hash algorithm must be secure")

if __name__ == "__main__":
    unittest.main()
