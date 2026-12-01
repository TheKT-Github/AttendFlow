# AttendFlow – Intelligent Leave & Workforce Operations Platform

![AttendFlow Architecture](https://img.shields.io/badge/Architecture-Modular%20Full--Stack-243B64?style=for-the-badge)
![React](https://img.shields.io/badge/Frontend-React%20%7C%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Python Flask](https://img.shields.io/badge/Backend-Python%20Flask-3776AB?style=for-the-badge&logo=python&logoColor=white)
![MongoDB](https://img.shields.io/badge/Database-MongoDB%20%7C%20PyMongo-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

**AttendFlow** is a modern, enterprise-grade leave management and workforce operations platform built from scratch. Designed for organizations requiring strict SLA compliance, high team availability, and transparent governance, AttendFlow replaces chaotic email threads with intelligent policy validation, real-time availability intelligence, and an automated escalation engine.

---

## 🌟 Key Differentiating Features (The 6 Signatures)

### 1. Smart Approval & Escalation Engine
- **Deadline Monitoring**: Automatically sets a decision SLA (default 48 hours) upon leave application.
- **Background Automation**: Powered by `APScheduler`, periodic daemon workers evaluate pending applications against live deadlines.
- **Multi-Level Escalation**: Overdue requests automatically transition from Level 1 (Manager) to Level 2 (Senior Management / People Ops Admin) with comprehensive reason tagging.
- **Idempotency & Safeguards**: Guaranteed duplicate prevention, safe handling of missing approvers, and strict protection preventing automated modification of resolved leaves.
- **Manual Escalation**: Managers and administrators can trigger expedited escalations with audit-logged reasons.

### 2. Team Availability Intelligence
- **Real-Time Coverage Metrics**: Live department availability calculations based on confirmed leaves (approved) and potential leaves (pending).
- **Proactive Staffing Warnings**: Instant alerts if approving a leave will breach the configured department availability threshold (e.g. `< 70%` staff remaining).
- **Non-blocking Decision Support**: Staffing shortage warnings inform managers without arbitrarily overriding human judgment.
- **Upcoming Absence Schedule**: Interactive 30-day team absence timeline eliminating double-counting across overlapping leave spans.

### 3. Leave Pattern Analytics
- **Visual Intelligence**: Interactive Recharts dashboards with live aggregation pipelines.
- **Multi-Dimensional Analysis**:
  - Monthly application and approval trends.
  - Leave category breakdown (Casual, Sick, Earned, Unpaid).
  - Department-wise absence frequency and days consumed.
  - Decision ratios (Approved vs. Rejected vs. Escalated).
- **Dynamic Filters**: Instant filtering by date range, department, and leave category.

### 4. Real-Time Workflow Notifications
- **Database-Backed In-App Alerts**: Persistent notifications generated on every status transition (submission, approval, rejection, escalation).
- **Interactive Drawer**: Instant unread badges, mark-as-read toggles, and direct links to affected request journeys.

### 5. Transparent Audit Trail
- **Immutable Ledger**: Centralized logging recording all lifecycle events (`LEAVE_SUBMITTED`, `LEAVE_APPROVED`, `LEAVE_REJECTED`, `LEAVE_CANCELLED`, `LEAVE_ESCALATED`, `POLICY_UPDATED`, `USER_CREATED`).
- **Scoped Visibility**: Role-based access where employees view their request journeys, managers track their team, and administrators monitor organization-wide governance.
- **Timeline Journey UI**: Chronological visual tracker displaying actors, timestamps, status transitions, and managerial notes.

### 6. Intelligent Leave Policy Validation
- **Server-Side Verification**: Pre-submission and submission-time evaluation of leave balances, max consecutive days, and overlapping dates.
- **Smart Calendar Engine**: Automatically excludes weekends and corporate holidays from deducted working days.
- **Atomic Balance Control**: Balances are deducted strictly upon manager approval—never upon submission or rejection—preventing duplicate deductions.

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client["React Frontend (Vite)"]
    API["Flask REST API"]
    Auth["JWT Authentication & RBAC"]
    DB[("MongoDB Database")]
    Scheduler["APScheduler Daemon"]

    Client -->|Axios REST / JWT| API
    API --> Auth
    Auth --> DB
    API --> DB
    Scheduler -->|Overdue SLA Checks| DB
    Scheduler -->|Auto-Escalate| API
```

---

## 📂 Project Structure

```
AttendFlow/
├── backend/
│   ├── app/
│   │   ├── __init__.py           # Application factory & Blueprint registration
│   │   ├── config.py             # App configurations & environment mappings
│   │   ├── extensions.py         # PyMongo & JWTManager instances + Indexing
│   │   ├── routes/
│   │   │   ├── auth_routes.py         # /api/auth (login, register, me)
│   │   │   ├── employee_routes.py     # /api/employees (CRUD, directory)
│   │   │   ├── leave_routes.py        # /api/leaves (apply, validate, cancel)
│   │   │   ├── approval_routes.py     # /api/approvals (approve, reject, impact)
│   │   │   ├── escalation_routes.py   # /api/escalations (manual, history, trigger)
│   │   │   ├── availability_routes.py # /api/availability (department, team)
│   │   │   ├── department_routes.py   # /api/departments (CRUD)
│   │   │   ├── policy_routes.py       # /api/policies (rules, holidays)
│   │   │   ├── notification_routes.py # /api/notifications (alerts, read-all)
│   │   │   ├── analytics_routes.py    # /api/analytics (trends, categories)
│   │   │   └── audit_routes.py        # /api/audit-logs (event ledger)
│   │   ├── services/
│   │   │   ├── leave_service.py       # Policy validation & leave lifecycle
│   │   │   ├── approval_service.py    # Decision processing & balance deduction
│   │   │   ├── escalation_service.py  # Hierarchy routing & SLA evaluation
│   │   │   ├── availability_service.py# Staffing formulas & warnings
│   │   │   ├── analytics_service.py   # Aggregation queries for Recharts
│   │   │   ├── notification_service.py# In-app alerts dispatch
│   │   │   └── audit_service.py       # Immutable ledger persistence
│   │   ├── utils/
│   │   │   ├── decorators.py          # @role_required, @jwt_required
│   │   │   └── validators.py          # Working days & calendar algorithms
│   │   └── jobs/
│   │       └── escalation_scheduler.py# Background APScheduler job
│   ├── tests/
│   │   ├── test_api.py           # Pytest API integration tests (attendflow_test)
│   │   ├── test_auth_security.py # Pytest RBAC & auth security tests (attendflow_test)
│   │   └── verify_all.py         # End-to-end verification suite (attendflow_test)
│   ├── scripts/
│   │   ├── db_maintenance.py     # Safe dev database cleanup utility
│   │   └── backup_restore.py     # Native MongoDB backup & restore helper
│   ├── docs/
│   │   └── DATABASE_MAINTENANCE.md
│   ├── app.py                    # Entry point
│   ├── seed.py                   # Controlled development seed script
│   ├── requirements.txt          # Python dependencies
│   └── .env.example              # Environment configuration template
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/           # ProtectedRoute, StatusBadge
│   │   │   ├── layout/           # Sidebar, Navbar, AppLayout
│   │   │   ├── dashboard/        # LeaveDetailModal (Audit Timeline)
│   │   │   └── forms/            # ApplyLeaveModal (Live Validation)
│   │   ├── pages/
│   │   │   ├── auth/             # LoginPage, AccessDeniedPage (403)
│   │   │   ├── employee/         # EmployeeDashboard, MyLeavesPage
│   │   │   ├── manager/          # ManagerDashboard, LeaveApprovalsPage,
│   │   │   │                     # TeamAvailabilityPage, EscalationCenterPage,
│   │   │   │                     # LeaveAnalyticsPage
│   │   │   └── admin/            # AdminDashboard, EmployeeManagementPage,
│   │   │                         # DepartmentManagementPage, PolicyManagementPage,
│   │   │                         # AuditTrailPage
│   │   ├── services/             # Axios API service layer
│   │   ├── context/              # AuthContext (JWT session & RBAC state)
│   │   ├── utils/                # routeUtils (Role-based route matrix & redirects)
│   │   ├── styles/               # theme.css (Design System Palette)
│   │   ├── App.jsx               # Router & Notifications Container
│   │   ├── main.jsx              # DOM Mount
│   │   └── index.css             # Enterprise SaaS Styling
│   ├── package.json              # Frontend dependencies
│   └── vite.config.js            # Vite build configuration
└── README.md
```

---

## 🛠️ Technology Stack

| Domain | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React 18 (Vite) | High-speed compilation, reactive hooks, SPA routing |
| **Icons & Charts**| Lucide React, Recharts | Consistent SaaS iconography and responsive data visualization |
| **Alerts** | React Toastify | Non-intrusive action feedback |
| **Backend** | Python 3 + Flask | Clean modular blueprints, readable business logic |
| **Security** | Flask-JWT-Extended, Werkzeug | Cryptographic password hashing and stateless token RBAC |
| **Background Jobs**| APScheduler | Autonomous background SLA evaluation without heavy queue brokers |
| **Database** | MongoDB + PyMongo | Flexible document model with indexing for high-speed queries |

---

## ⚡ Local Development Setup

### Prerequisites
- **Python**: 3.8+
- **Node.js**: v18+ or v20+
- **MongoDB**: Community Server running locally on `mongodb://localhost:27017`

---

### Step 1: Backend Installation & Environment Configuration
Navigate to the `backend` folder, create/activate a virtual environment, install Python dependencies, and configure your `.env` file from `.env.example`:

```bash
cd backend
python -m venv venv
.\venv\Scripts\activate   # Windows
# source venv/bin/activate # macOS/Linux

pip install -r requirements.txt

# Create local environment file from template
copy .env.example .env   # Windows
# cp .env.example .env   # macOS/Linux
```

Open `backend/.env` and replace the placeholder values for:
- `SECRET_KEY` and `JWT_SECRET_KEY` (use strong random values; the backend requires both at startup)
- `SEED_ADMIN_PASSWORD`, `SEED_MANAGER_PASSWORD`, and `SEED_EMPLOYEE_PASSWORD` (required before running `seed.py`)

---

### Step 2: Database Seeding
Run the controlled seed script to populate initial departments, policies, company holidays, sample leave requests, and user accounts:

```bash
cd backend
python seed.py
```

---

### Step 3: Start Backend Server
Run the Flask API server:

```bash
cd backend
python app.py
```
*Backend will start locally on `http://localhost:5000`.*

---

### Step 4: Start Frontend Client
In a new terminal window:

```bash
cd frontend
npm install
npm run dev
```
*Frontend will launch locally on `http://localhost:5173`.*

---

## 🔐 Authentication & Role-Based Access Control (RBAC)

AttendFlow uses standard **email and password authentication** backed by `Werkzeug` PBKDF2 password hashing and `Flask-JWT-Extended` access tokens:
- Users sign in at `/login` with their corporate email and password (role is resolved exclusively from MongoDB, never from the client).
- Unauthenticated requests are redirected to `/login` with safe post-login redirection to the originally requested route if authorized.
- Unauthorized role access is blocked both on the API (`403 Forbidden`) and in the frontend (`/unauthorized` Access Denied page).
- **Scoped Audit Trail**: Employees view their own request journey, Managers monitor their authorized teams, and Administrators have organization-wide access to `/admin/audit`.

### Seeded Local Accounts
When initialized via `seed.py`, the following accounts are created using the passwords configured in your local `backend/.env` (`SEED_ADMIN_PASSWORD`, `SEED_MANAGER_PASSWORD`, `SEED_EMPLOYEE_PASSWORD`):

| Role | Name | Email | Access Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | System Administrator | `admin@attendflow.com` | Organization KPIs, Employee CRUD, Policies, Full Audit Log |
| **Manager** | Sarah Jenkins | `sarah.manager@attendflow.com` | Engineering Approvals, Staffing Warnings, Escalation Center |
| **Manager** | Alex Mercer | `alex.manager@attendflow.com` | HR Team Approvals & Department Availability |
| **Employee** | John Davis | `john.dev@attendflow.com` | Leave Application, Balance Tracking, Cancellation |
| **Employee** | Emily Watson | `emily.qa@attendflow.com` | Quality Assurance Self-Service |
| **Employee** | Michael Chang | `michael.designer@attendflow.com` | Product Design Self-Service |
| **Employee** | Lisa Ray | `lisa.hr@attendflow.com` | Human Resources Self-Service |
| **Employee** | David Miller | `david.sales@attendflow.com` | Sales Self-Service |

---

## 🧪 Testing & Verification

Automated backend tests can be run using `pytest`:

```bash
cd backend
.\venv\Scripts\python -m pytest -v
```

### Verified Test Cases:
1. `test_health_check`: Validates API availability.
2. `test_login_success`: Validates JWT token generation and role payload.
3. `test_login_failure`: Rejects incorrect passwords with HTTP 401.
4. `test_get_policies_authenticated`: Verifies policy and holiday calendar retrieval.
5. `test_leave_pre_validation_valid`: Verifies correct working day calculation (excluding weekends and holidays).
6. `test_leave_pre_validation_overlapping_detected`: Enforces policy protection against duplicate date applications.
7. `test_manager_pending_approvals_and_action`: Confirms approval pipeline and staffing impact calculations.

---

## 📄 License
This project is open-source and created for educational, portfolio, and technical interview demonstration purposes.
