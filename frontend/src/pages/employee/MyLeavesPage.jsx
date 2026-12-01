import React, { useState, useEffect } from 'react';
import { leaveService } from '../../services/leaveService';
import { useAuth } from '../../context/AuthContext';
import ApplyLeaveModal from '../../components/forms/ApplyLeaveModal';
import LeaveDetailModal from '../../components/dashboard/LeaveDetailModal';
import StatusBadge from '../../components/common/StatusBadge';
import { CalendarDays, Plus, Filter, Eye, Ban, Search } from 'lucide-react';
import { toast } from 'react-toastify';

const MyLeavesPage = () => {
  const { refreshUser } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const res = await leaveService.getLeaves({
        scope: 'my',
        status: statusFilter || undefined,
        leave_type: typeFilter || undefined
      });
      setLeaves(res.leaves || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load leave requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [statusFilter, typeFilter]);

  const handleCancelLeave = async (leaveId, requestId) => {
    if (!window.confirm(`Are you sure you want to cancel request ${requestId}?`)) {
      return;
    }

    try {
      setCancellingId(leaveId);
      const res = await leaveService.cancelLeave(leaveId);
      toast.success(res.message || "Request cancelled successfully");
      await refreshUser();
      fetchLeaves();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to cancel request");
    } finally {
      setCancellingId(null);
    }
  };

  // Local search filter
  const filteredLeaves = leaves.filter((l) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      l.request_id?.toLowerCase().includes(term) ||
      l.reason?.toLowerCase().includes(term) ||
      l.leave_type?.toLowerCase().includes(term)
    );
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Leave Applications</h1>
          <p className="page-subtitle">
            Track, review, and manage your time-off applications and decision statuses.
          </p>
        </div>

        <button
          onClick={() => setShowApplyModal(true)}
          className="btn btn-primary"
        >
          <Plus size={18} /> Apply for Leave
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
            />
            <input
              type="text"
              placeholder="Search by request ID or reason..."
              className="form-input"
              style={{ paddingLeft: '2.25rem' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ width: '180px' }}>
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="escalated">Escalated</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div style={{ width: '180px' }}>
            <select
              className="form-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="casual">Casual Leave</option>
              <option value="sick">Sick Leave</option>
              <option value="earned">Earned Leave</option>
              <option value="unpaid">Unpaid Leave</option>
            </select>
          </div>
        </div>
      </div>

      {/* Leave Requests Table */}
      <div className="card">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Loading leave records...
          </div>
        ) : filteredLeaves.length === 0 ? (
          <div className="empty-state">
            <CalendarDays className="empty-state-icon" />
            <div className="empty-state-title">No leave requests match your criteria</div>
            <p className="empty-state-desc">Try clearing your filters or apply for a new leave request.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Category</th>
                  <th>Dates Requested</th>
                  <th>Working Days</th>
                  <th>Applied On</th>
                  <th>Current Approver</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredLeaves.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{l.request_id}</td>
                    <td style={{ textTransform: 'capitalize' }}>{l.leave_type} Leave</td>
                    <td>
                      {l.start_date} <span style={{ color: 'var(--color-text-muted)' }}>to</span> {l.end_date}
                    </td>
                    <td style={{ fontWeight: 600 }}>{l.days_count}</td>
                    <td style={{ color: 'var(--color-text-muted)', fontSize: '0.8125rem' }}>
                      {new Date(l.applied_at).toLocaleDateString()}
                    </td>
                    <td>{l.current_approver?.name || 'Assigned Manager'}</td>
                    <td>
                      <StatusBadge status={l.status} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => setSelectedLeaveId(l.id)}
                          className="btn btn-secondary btn-sm"
                        >
                          <Eye size={14} /> View
                        </button>

                        {(l.status === 'pending' || l.status === 'escalated') && (
                          <button
                            onClick={() => handleCancelLeave(l.id, l.request_id)}
                            disabled={cancellingId === l.id}
                            className="btn btn-outline-danger btn-sm"
                          >
                            <Ban size={14} /> Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      <ApplyLeaveModal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        onSuccess={() => {
          fetchLeaves();
          refreshUser();
        }}
      />

      <LeaveDetailModal
        leaveId={selectedLeaveId}
        isOpen={!!selectedLeaveId}
        onClose={() => setSelectedLeaveId(null)}
      />
    </div>
  );
};

export default MyLeavesPage;
