import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { approvalService } from '../../services/approvalService';
import { availabilityService } from '../../services/availabilityService';
import { leaveService } from '../../services/leaveService';
import StatusBadge from '../../components/common/StatusBadge';
import LeaveDetailModal from '../../components/dashboard/LeaveDetailModal';
import {
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  CalendarCheck,
  ArrowRight,
  ShieldAlert,
  Eye
} from 'lucide-react';
import { toast } from 'react-toastify';

const ManagerDashboard = () => {
  const { user } = useAuth();
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [teamLeaves, setTeamLeaves] = useState([]);
  const [deptAvailability, setDeptAvailability] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);

  const loadManagerData = async () => {
    setLoading(true);
    try {
      const [pendingRes, leavesRes, availRes] = await Promise.all([
        approvalService.getPendingApprovals(),
        leaveService.getLeaves({ scope: 'team' }),
        availabilityService.getDepartmentAvailability()
      ]);
      setPendingApprovals(pendingRes.pending_approvals || []);
      setTeamLeaves(leavesRes.leaves || []);
      setDeptAvailability(availRes.availability || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load manager dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadManagerData();
  }, [user]);

  // Metric counts
  const approvedCount = teamLeaves.filter(l => l.status === 'approved').length;
  const rejectedCount = teamLeaves.filter(l => l.status === 'rejected').length;
  const escalatedCount = teamLeaves.filter(l => l.is_escalated).length;

  // Department staffing warning check
  const activeWarnings = deptAvailability.filter(d => d.staffing_warning);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manager Operations Dashboard</h1>
          <p className="page-subtitle">
            Welcome, {user?.name} • Overseeing {user?.department_name || 'Department'} Team Workflows
          </p>
        </div>

        <Link to="/manager/approvals" className="btn btn-primary">
          <Clock size={18} /> Review Approvals ({pendingApprovals.length})
        </Link>
      </div>

      {/* Staffing Warning Banner (Signature Feature 02) */}
      {activeWarnings.length > 0 && (
        <div className="alert-banner alert-warning">
          <ShieldAlert size={20} />
          <div>
            <strong>Team Availability Intelligence Notice:</strong>{' '}
            {activeWarnings.map(w => w.warning_message).join(' | ')}
          </div>
        </div>
      )}

      {/* KPI Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-warning-bg)', color: 'var(--color-warning)' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-label">Pending Decisions</div>
            <div className="stat-value">{pendingApprovals.length}</div>
            <div className="stat-sub">Requires action</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-accent-light)', color: 'var(--color-accent)' }}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <div className="stat-label">Escalated Requests</div>
            <div className="stat-value">{escalatedCount}</div>
            <div className="stat-sub">Overdue / Elevated</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="stat-label">Approved (Team)</div>
            <div className="stat-value">{approvedCount}</div>
            <div className="stat-sub">Confirmed leaves</div>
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

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginBottom: '1.75rem' }}>
        {/* Pending Approvals Quick Table */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Clock size={18} color="var(--color-primary)" />
              Urgent Pending Approvals
            </h2>
            <Link to="/manager/approvals" style={{ fontSize: '0.8125rem', color: 'var(--color-accent)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              Loading pending requests...
            </div>
          ) : pendingApprovals.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 className="empty-state-icon" style={{ color: 'var(--color-success)' }} />
              <div className="empty-state-title">All caught up!</div>
              <p className="empty-state-desc">There are no pending leave requests awaiting your decision.</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Category</th>
                    <th>Dates</th>
                    <th>Days</th>
                    <th>Staffing Warning</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingApprovals.slice(0, 5).map((l) => (
                    <tr key={l.id}>
                      <td style={{ fontWeight: 600 }}>{l.applicant?.name}</td>
                      <td style={{ textTransform: 'capitalize' }}>{l.leave_type}</td>
                      <td>{l.start_date} to {l.end_date}</td>
                      <td style={{ fontWeight: 600 }}>{l.days_count}</td>
                      <td>
                        {l.staffing_impact?.is_warning ? (
                          <span style={{ color: 'var(--color-danger)', fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <AlertTriangle size={12} /> Low Availability ({l.staffing_impact.projected_percentage}%)
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-success)', fontSize: '0.75rem', fontWeight: 600 }}>
                            Healthy ({l.staffing_impact?.projected_percentage || 100}%)
                          </span>
                        )}
                      </td>
                      <td>
                        <Link to="/manager/approvals" className="btn btn-primary btn-sm">
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Team Availability Snapshot Widget */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <CalendarCheck size={18} color="var(--color-accent)" />
              Availability Snapshot
            </h2>
            <Link to="/availability" style={{ fontSize: '0.8125rem', color: 'var(--color-accent)', fontWeight: 600 }}>
              Full Details
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {deptAvailability.map((dept) => (
              <div
                key={dept.department?.id || dept.department?.name}
                style={{
                  padding: '1rem',
                  border: '1px solid var(--color-border-light)',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: '#fafbfd'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                    {dept.department?.name}
                  </div>
                  <div style={{
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    color: dept.staffing_warning ? 'var(--color-danger)' : 'var(--color-success)'
                  }}>
                    {dept.availability_percentage}% Available
                  </div>
                </div>

                <div style={{
                  height: '6px',
                  backgroundColor: '#e2e8f0',
                  borderRadius: '3px',
                  margin: '0.6rem 0',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    height: '100%',
                    width: `${dept.availability_percentage}%`,
                    backgroundColor: dept.staffing_warning ? 'var(--color-danger)' : 'var(--color-success)',
                    borderRadius: '3px'
                  }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  <span>{dept.available_count} of {dept.total_employees} present</span>
                  <span>{dept.confirmed_absent_count} on leave</span>
                </div>
              </div>
            ))}
          </div>
        </div>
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

export default ManagerDashboard;
