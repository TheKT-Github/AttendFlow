import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';
import { leaveService } from '../../services/leaveService';
import StatusBadge from '../../components/common/StatusBadge';
import LeaveDetailModal from '../../components/dashboard/LeaveDetailModal';
import {
  Users,
  Building2,
  CalendarCheck2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sliders,
  History,
  TrendingUp,
  ArrowRight,
  Eye
} from 'lucide-react';
import { toast } from 'react-toastify';

const AdminDashboard = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);

  useEffect(() => {
    const fetchAdminStats = async () => {
      setLoading(true);
      try {
        const [empRes, deptRes, leaveRes] = await Promise.all([
          adminService.getEmployees(),
          adminService.getDepartments(),
          leaveService.getLeaves({ scope: 'all' })
        ]);
        setEmployees(empRes.employees || []);
        setDepartments(deptRes.departments || []);
        setLeaves(leaveRes.leaves || []);
      } catch (err) {
        console.error(err);
        toast.error("Failed to load admin dashboard statistics");
      } finally {
        setLoading(false);
      }
    };
    fetchAdminStats();
  }, []);

  const totalLeaves = leaves.length;
  const pendingCount = leaves.filter(l => l.status === 'pending').length;
  const approvedCount = leaves.filter(l => l.status === 'approved').length;
  const rejectedCount = leaves.filter(l => l.status === 'rejected').length;
  const escalatedCount = leaves.filter(l => l.is_escalated).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Executive Operations Center</h1>
          <p className="page-subtitle">
            Welcome, {user?.name} • Organization-wide governance, policies, and workforce metrics
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/admin/policies" className="btn btn-secondary">
            <Sliders size={16} /> Configure Policies
          </Link>
          <Link to="/analytics" className="btn btn-primary">
            <TrendingUp size={16} /> View Analytics
          </Link>
        </div>
      </div>

      {/* Organization KPIs */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-primary-light)', color: 'var(--color-primary)' }}>
            <Users size={24} />
          </div>
          <div>
            <div className="stat-label">Total Staff</div>
            <div className="stat-value">{employees.length}</div>
            <div className="stat-sub">Across all roles</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-accent-light)', color: 'var(--color-accent)' }}>
            <Building2 size={24} />
          </div>
          <div>
            <div className="stat-label">Departments</div>
            <div className="stat-value">{departments.length}</div>
            <div className="stat-sub">Active units</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-warning-bg)', color: 'var(--color-warning)' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-label">Pending Requests</div>
            <div className="stat-value">{pendingCount}</div>
            <div className="stat-sub">Awaiting decision</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-accent-light)', color: 'var(--color-accent)' }}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <div className="stat-label">Escalated (L2)</div>
            <div className="stat-value">{escalatedCount}</div>
            <div className="stat-sub">Overdue deadlines</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="stat-label">Approved Leaves</div>
            <div className="stat-value">{approvedCount}</div>
            <div className="stat-sub">Organization-wide</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-danger-bg)', color: 'var(--color-danger)' }}>
            <XCircle size={24} />
          </div>
          <div>
            <div className="stat-label">Rejected</div>
            <div className="stat-value">{rejectedCount}</div>
            <div className="stat-sub">Resolved</div>
          </div>
        </div>
      </div>

      {/* Quick Action Navigation Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '1.75rem' }}>
        <Link to="/admin/employees" className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <Users size={22} color="var(--color-primary)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Manage Employees</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Add, edit, assign roles</div>
            </div>
          </div>
          <ArrowRight size={16} color="var(--color-text-muted)" />
        </Link>

        <Link to="/admin/departments" className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <Building2 size={22} color="var(--color-secondary)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Departments</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Configure teams & leads</div>
            </div>
          </div>
          <ArrowRight size={16} color="var(--color-text-muted)" />
        </Link>

        <Link to="/admin/policies" className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <Sliders size={22} color="var(--color-accent)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Leave Policies</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Rules & company holidays</div>
            </div>
          </div>
          <ArrowRight size={16} color="var(--color-text-muted)" />
        </Link>

        <Link to="/admin/audit" className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <History size={22} color="var(--color-warning)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Audit Trail</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Transparent event logs</div>
            </div>
          </div>
          <ArrowRight size={16} color="var(--color-text-muted)" />
        </Link>
      </div>

      {/* Recent Organization Requests */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <CalendarCheck2 size={18} color="var(--color-primary)" />
            Recent Organization Leave Activity
          </h2>
          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
            Showing latest {Math.min(10, leaves.length)} records
          </span>
        </div>

        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Loading enterprise records...
          </div>
        ) : leaves.length === 0 ? (
          <div className="empty-state">
            <CalendarCheck2 className="empty-state-icon" />
            <div className="empty-state-title">No leave requests found</div>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Applicant</th>
                  <th>Department</th>
                  <th>Category</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Approver</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leaves.slice(0, 10).map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{l.request_id}</td>
                    <td style={{ fontWeight: 600 }}>{l.applicant?.name}</td>
                    <td>{l.department?.name || 'Department'}</td>
                    <td style={{ textTransform: 'capitalize' }}>{l.leave_type}</td>
                    <td>{l.start_date} to {l.end_date}</td>
                    <td style={{ fontWeight: 600 }}>{l.days_count}</td>
                    <td>{l.current_approver?.name || 'Assigned'}</td>
                    <td>
                      <StatusBadge status={l.status} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        onClick={() => setSelectedLeaveId(l.id)}
                        className="btn btn-secondary btn-sm"
                      >
                        <Eye size={14} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <LeaveDetailModal
        leaveId={selectedLeaveId}
        isOpen={!!selectedLeaveId}
        onClose={() => setSelectedLeaveId(null)}
      />
    </div>
  );
};

export default AdminDashboard;
