# AttendFlow – Safe Database Maintenance & Cleanup Guide

This document describes the design, safeguards, preview mechanics, and operational procedures for maintaining the AttendFlow MongoDB database.

---

## 1. Safety Architecture Principles

1. **Read-Only Preview by Default**: Running the maintenance script without explicit flags performs deep inspection and generates a preview without writing or deleting any records.
2. **Audit Ledger Immutability**: Historical audit records in `audit_logs` are **never deleted or modified**. When maintenance is executed, a transparent compensating audit log (`DEV_CLEANUP_EXECUTED`) is recorded.
3. **Protected Demo Accounts**: All eight seeded demo accounts are hardcoded into an immutable protection whitelist:
   - `admin@attendflow.com` (System Administrator)
   - `sarah.manager@attendflow.com` (Sarah Jenkins)
   - `alex.manager@attendflow.com` (Alex Mercer)
   - `john.dev@attendflow.com` (John Davis)
   - `emily.qa@attendflow.com` (Emily Watson)
   - `michael.designer@attendflow.com` (Michael Chang)
   - `lisa.hr@attendflow.com` (Lisa Ray)
   - `david.sales@attendflow.com` (David Miller)
4. **Environment & Database Whitelist Isolation**:
   - Automated tests run strictly against an isolated database (`attendflow_test`).
   - The maintenance script refuses execution if `FLASK_ENV == "production"`.
   - The maintenance script refuses execution against any database other than `attendflow` or `attendflow_test`.
5. **Interactive Confirmation Guard**: The execution mode requires the operator to manually type `CONFIRM-DEV-CLEANUP` before any database changes are made.
6. **Idempotent Balance Restoration**: Automatically calculates and restores employee leave balances altered during automated test approvals (e.g. restoring Emily Watson's casual leave balance from 9 to 11). Includes idempotency guards to prevent double-restoration on retries.
7. **Transaction Support & Emergency Recovery Snapshot**:
   - Uses multi-document transactions when running on replica sets.
   - On standalone MongoDB instances, takes an automated pre-cleanup emergency snapshot (`backups/snapshots/`) with automatic rollback on error.
   - Provides manual rollback capability: `python scripts/db_maintenance.py --rollback <snapshot_file>`.

---

## 2. Complete Database Backup & Restore

A native backup and restore utility is provided in `backend/scripts/backup_restore.py` without requiring external binaries:

```powershell
# 1. Create a full timestamped backup of attendflow:
python scripts/backup_restore.py --backup

# 2. Restore from a backup directory:
python scripts/backup_restore.py --restore backups/attendflow_backup_<timestamp>
```

---

## 3. How to Preview Test Artifacts (Read-Only)

To preview test-generated records and dependent records without modifying the database:

```powershell
cd c:\Users\khush\OneDrive\Dokumen\AttendFlow\backend
.\venv\Scripts\python scripts\db_maintenance.py
```

### Preview Output Details
The preview displays:
- Identified test leave requests (`LV-TEST-*`, `LV-CANCEL-*`, `LV-2026-0006`).
- Linked escalation history records.
- Linked in-app notifications.
- Test employees and test departments.
- Leave balance restoration calculations.
- Audit log immutability verification.
- Protected accounts verification.

---

## 4. How to Execute Development Cleanup (Requires Approval)

> [!WARNING]
> Cleanup execution deletes test records and restores balances. It must only be run in development environments after explicit approval.

1. Run the maintenance script with the `--execute` flag:
   ```powershell
   cd c:\Users\khush\OneDrive\Dokumen\AttendFlow\backend
   .\venv\Scripts\python scripts\db_maintenance.py --execute
   ```
2. When prompted, type the exact confirmation phrase:
   ```
   Type 'CONFIRM-DEV-CLEANUP' to proceed with execution: CONFIRM-DEV-CLEANUP
   ```
3. The utility will:
   - Create an emergency pre-cleanup snapshot.
   - Restore affected leave balances (idempotent).
   - Delete test leave requests, escalations, notifications, test users, and test departments.
   - Append a `DEV_CLEANUP_EXECUTED` event to the `audit_logs` collection.

---

## 5. Controlled Database Seeder Usage

The database seeder (`seed.py`) includes safety controls to prevent accidental data loss:

```powershell
# Safe Mode (Default): Refuses to drop collections if records already exist
python seed.py

# Seed an isolated test database:
python seed.py --db attendflow_test --reset

# Explicit reset of development database (Requires --reset):
python seed.py --reset
```
In production environments (`FLASK_ENV=production`), collection resets are blocked.
