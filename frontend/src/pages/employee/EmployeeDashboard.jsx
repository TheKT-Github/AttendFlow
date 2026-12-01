import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { leaveService } from '../../services/leaveService';
import ApplyLeaveModal from '../../components/forms/ApplyLeaveModal';
import LeaveDetailModal from '../../components/dashboard/LeaveDetailModal';
import StatusBadge from '../../components/common/StatusBadge';
import {
  CalendarPlus,
  CalendarCheck2,
  Clock,
  CheckCircle2,
  XCircle,
  Calendar,
  Eye,
  Info
} from 'lucide-react';
import { toast } from 'react-toastify';

const EmployeeDashboard = () => {
  const { user, refreshUser } = useAuth();
  const balances = user?.leave_balances || { casual: 0, sick: 0, earned: 0, unpaid: 30 };

  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [leavesRes, policyRes] = await Promise.all([
        leaveService.getLeaves({ scope: 'my' }),
        leaveService.getPolicies()
      ]);
      setLeaves(leavesRes.leaves || []);
      setHolidays(policyRes.holidays || []);
    } catch (err) {
      console.error("Failed to load employee dashboard data:", err);
      toast.error("Could not load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [user]);

  // Compute metrics
  const totalAllowance = (balances.casual || 0) + (balances.sick || 0) + (balances.earned || 0);
  const approvedLeaves = leaves.filter(l => l.status === 'approved');
  const pendingLeaves = leaves.filter(l => l.status === 'pending' || l.status === 'escalated');
  const rejectedLeaves = leaves.filter(l => l.status === 'rejected');

  const totalUsedDays = approvedLeaves.reduce((acc, curr) => acc + (curr.days_count || 0), 0);

  // Filter next 3 upcoming holidays
  const todayStr = new Date().toISOString().split('T')[0];
  const upcomingHolidays = holidays
    .filter(h => h.date >= todayStr)
    .slice(0, 4);

  return (
    <div>
      {/* Page Title & Apply Action */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name}!</h1>
          <p className="page-subtitle">
            {user?.designation || 'Employee'} • {user?.department_name || 'Engineering'} Department
          </p>
        </div>

        <button
          onClick={() => setShowApplyModal(true)}
          className="btn btn-primary"
          style={{ boxShadow: 'var(--shadow-md)' }}
        >
          <CalendarPlus size={18} /> Apply for Leave
        </button>
      </div>

      {/* Top Statistic Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-primary-light)', color: 'var(--color-primary)' }}>
            <CalendarCheck2 size={24} />
          </div>
          <div>
            <div className="stat-label">Total Balance</div>
            <div className="stat-value">{totalAllowance}</div>
            <div className="stat-sub">Paid days available</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-warning-bg)', color: 'var(--color-warning)' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-label">Pending Reviews</div>
            <div className="stat-value">{pendingLeaves.length}</div>
            <div className="stat-sub">Awaiting decision</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="stat-label">Approved</div>
            <div className="stat-value">{approvedLeaves.length}</div>
            <div className="stat-sub">{totalUsedDays} days taken</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-danger-bg)', color: 'var(--color-danger)' }}>
            <XCircle size={24} />
          </div>
          <div>
            <div className="stat-label">Rejected</div>
            <div className="stat-value">{rejectedLeaves.length}</div>
            <div className="stat-sub">Resolved</div>
          </div>
        </div>
      </div>

      {/* Leave Category Allowances */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1rem',
        marginBottom: '1.75rem'
      }}>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
            Casual Leave
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text)', marginTop: '0.25rem' }}>
            {balances.casual || 0} <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-muted)' }}>days</span>
          </div>
        </div>

        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
            Sick Leave
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text)', marginTop: '0.25rem' }}>
            {balances.sick || 0} <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-muted)' }}>days</span>
          </div>
        </div>

        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
            Earned Leave
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text)', marginTop: '0.25rem' }}>
            {balances.earned || 0} <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-muted)' }}>days</span>
          </div>
        </div>

        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
            Unpaid Leave
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text)', marginTop: '0.25rem' }}>
            {balances.unpaid || 30} <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-muted)' }}>days</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }}>
        {/* Recent Leave Applications */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <CalendarCheck2 size={18} color="var(--color-primary)" />
              Recent Leave Applications
            </h2>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              Loading applications...
            </div>
          ) : leaves.length === 0 ? (
            <div className="empty-state">
              <Info className="empty-state-icon" />
              <div className="empty-state-title">No leave applications yet</div>
              <p className="empty-state-desc">
                You haven't submitted any leave applications. Click the button above to request time off.
              </p>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Category</th>
                    <th>Dates</th>
                    <th>Duration</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.slice(0, 5).map((l) => (
                    <tr key={l.id}>
                      <td style={{ fontWeight: 600 }}>{l.request_id}</td>
                      <td style={{ textTransform: 'capitalize' }}>{l.leave_type}</td>
                      <td>
                        {l.start_date} <span style={{ color: 'var(--color-text-muted)' }}>to</span> {l.end_date}
                      </td>
                      <td>{l.days_count} day(s)</td>
                      <td>
                        <StatusBadge status={l.status} />
                      </td>
                      <td>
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

        {/* Upcoming Holidays Widget */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Calendar size={18} color="var(--color-accent)" />
              Upcoming Holidays
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {upcomingHolidays.length === 0 ? (
              <div style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
                No upcoming company holidays scheduled.
              </div>
            ) : (
              upcomingHolidays.map((h) => (
                <div
                  key={h.id || h.date}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: '#fafbfd',
                    border: '1px solid var(--color-border-light)'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-text)' }}>
                      {h.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      {h.type}
                    </div>
                  </div>
                  <div style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: 'var(--color-accent)',
                    backgroundColor: 'var(--color-accent-light)',
                    padding: '0.2rem 0.6rem',
                    borderRadius: 'var(--radius-full)'
                  }}>
                    {h.date}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Apply Leave Modal */}
      <ApplyLeaveModal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        onSuccess={() => {
          loadDashboardData();
          refreshUser();
        }}
      />

      {/* Detail Modal */}
      <LeaveDetailModal
        leaveId={selectedLeaveId}
        isOpen={!!selectedLeaveId}
        onClose={() => setSelectedLeaveId(null)}
      />
    </div>
  );
};

export default EmployeeDashboard;
