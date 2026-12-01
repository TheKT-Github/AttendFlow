import React, { useState, useEffect } from 'react';
import { approvalService } from '../../services/approvalService';
import { escalationService } from '../../services/escalationService';
import StatusBadge from '../../components/common/StatusBadge';
import LeaveDetailModal from '../../components/dashboard/LeaveDetailModal';
import {
  FileCheck2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Eye,
  MessageSquare,
  ShieldAlert,
  ArrowUpRight
} from 'lucide-react';
import { toast } from 'react-toastify';

const LeaveApprovalsPage = () => {
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);

  // Decision Modal State
  const [activeModal, setActiveModal] = useState(null); // 'approve' | 'reject' | 'escalate' | null
  const [targetRequest, setTargetRequest] = useState(null);
  const [comments, setComments] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchApprovals = async () => {
    setLoading(true);
    try {
      const res = await approvalService.getPendingApprovals();
      setPendingApprovals(res.pending_approvals || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load pending approvals");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovals();
  }, []);

  const openDecisionModal = (action, req) => {
    setActiveModal(action);
    setTargetRequest(req);
    setComments('');
  };

  const closeDecisionModal = () => {
    setActiveModal(null);
    setTargetRequest(null);
    setComments('');
  };

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    if (!targetRequest) return;

    if (activeModal === 'reject' && !comments.trim()) {
      toast.error("Please provide a rejection reason/comment.");
      return;
    }

    setProcessing(true);
    try {
      if (activeModal === 'approve') {
        const res = await approvalService.approveLeave(targetRequest.id, comments.trim());
        toast.success(res.message || "Leave request approved successfully!");
      } else if (activeModal === 'reject') {
        const res = await approvalService.rejectLeave(targetRequest.id, comments.trim());
        toast.info(res.message || "Leave request rejected.");
      } else if (activeModal === 'escalate') {
        const res = await escalationService.manualEscalate(
          targetRequest.id,
          comments.trim() || "Manual escalation requested by manager"
        );
        toast.warning(res.message || "Leave request escalated to next level.");
      }
      closeDecisionModal();
      fetchApprovals();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to process decision");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Leave Approvals Management</h1>
          <p className="page-subtitle">
            Review pending leave requests, evaluate staffing impact warnings, and make approval decisions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={fetchApprovals}
            className="btn btn-secondary"
          >
            Refresh List
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          Loading pending requests...
        </div>
      ) : pendingApprovals.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <CheckCircle2 className="empty-state-icon" style={{ color: 'var(--color-success)' }} />
            <div className="empty-state-title">No pending approval requests</div>
            <p className="empty-state-desc">
              All team leave applications have been reviewed and processed.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {pendingApprovals.map((req) => {
            const impact = req.staffing_impact;
            const hasWarning = impact?.is_warning;

            return (
              <div key={req.id} className="card" style={{ borderLeft: hasWarning ? '4px solid var(--color-warning)' : '4px solid var(--color-primary)' }}>
                {/* Staffing Warning Banner inside Card (Signature Feature 02) */}
                {hasWarning && (
                  <div className="alert-banner alert-warning" style={{ marginBottom: '1rem', padding: '0.75rem 1rem' }}>
                    <ShieldAlert size={18} />
                    <div style={{ fontSize: '0.8125rem' }}>
                      <strong>Staffing Shortage Warning:</strong> {impact.warning_message}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                  {/* Left: Applicant details */}
                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                    <div style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--color-primary-light)',
                      color: 'var(--color-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '1rem'
                    }}>
                      {req.applicant?.name?.charAt(0) || 'E'}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text)' }}>
                          {req.applicant?.name}
                        </h3>
                        <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                          ({req.request_id})
                        </span>
                        <StatusBadge status={req.status} />
                      </div>

                      <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
                        {req.applicant?.designation} • {req.department?.name}
                      </div>

                      <div style={{ marginTop: '0.75rem', display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.875rem' }}>
                        <div>
                          <span style={{ color: 'var(--color-text-muted)' }}>Leave Type: </span>
                          <strong style={{ textTransform: 'capitalize' }}>{req.leave_type} Leave</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--color-text-muted)' }}>Duration: </span>
                          <strong>{req.days_count} working day(s)</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--color-text-muted)' }}>Requested Dates: </span>
                          <strong>{req.start_date} to {req.end_date}</strong>
                        </div>
                      </div>

                      {/* Reason */}
                      <div style={{
                        marginTop: '0.75rem',
                        padding: '0.65rem 0.85rem',
                        backgroundColor: '#f8fafc',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.8125rem',
                        color: 'var(--color-text)',
                        border: '1px solid var(--color-border-light)'
                      }}>
                        <strong>Reason:</strong> {req.reason}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: '160px' }}>
                    <button
                      onClick={() => openDecisionModal('approve', req)}
                      className="btn btn-success btn-sm"
                    >
                      <CheckCircle2 size={16} /> Approve
                    </button>

                    <button
                      onClick={() => openDecisionModal('reject', req)}
                      className="btn btn-danger btn-sm"
                    >
                      <XCircle size={16} /> Reject
                    </button>

                    <button
                      onClick={() => openDecisionModal('escalate', req)}
                      className="btn btn-secondary btn-sm"
                      title="Manually escalate to senior admin"
                    >
                      <ArrowUpRight size={14} /> Escalate
                    </button>

                    <button
                      onClick={() => setSelectedLeaveId(req.id)}
                      className="btn btn-sm"
                      style={{ background: 'transparent', color: 'var(--color-accent)', border: 'none', cursor: 'pointer' }}
                    >
                      <Eye size={14} /> View History
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Decision Action Modal (Approve / Reject / Escalate) */}
      {activeModal && targetRequest && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title" style={{
                color: activeModal === 'approve' ? 'var(--color-success)' : activeModal === 'reject' ? 'var(--color-danger)' : 'var(--color-accent)'
              }}>
                {activeModal === 'approve' && 'Approve Leave Request'}
                {activeModal === 'reject' && 'Reject Leave Request'}
                {activeModal === 'escalate' && 'Manually Escalate Request'}
              </h3>
            </div>

            <form onSubmit={handleDecisionSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.875rem', color: 'var(--color-text)', marginBottom: '1rem' }}>
                  {activeModal === 'approve' && `Approve ${targetRequest.days_count} day(s) of ${targetRequest.leave_type} leave for ${targetRequest.applicant?.name}? Balance will be deducted immediately.`}
                  {activeModal === 'reject' && `Please state the justification for rejecting ${targetRequest.applicant?.name}'s leave request. This will be visible to the employee.`}
                  {activeModal === 'escalate' && `Escalate request ${targetRequest.request_id} to senior management/admin for decision?`}
                </p>

                <div className="form-group">
                  <label className="form-label">
                    {activeModal === 'reject' ? 'Rejection Reason *' : 'Manager Comments (Optional)'}
                  </label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder={activeModal === 'reject' ? 'Specify reason for rejection...' : 'Add encouraging notes or handover instructions...'}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    required={activeModal === 'reject'}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={closeDecisionModal} className="btn btn-secondary">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className={`btn ${activeModal === 'approve' ? 'btn-success' : activeModal === 'reject' ? 'btn-danger' : 'btn-accent'}`}
                >
                  {processing ? 'Processing...' : `Confirm ${activeModal.toUpperCase()}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Leave Detail Modal */}
      <LeaveDetailModal
        leaveId={selectedLeaveId}
        isOpen={!!selectedLeaveId}
        onClose={() => setSelectedLeaveId(null)}
      />
    </div>
  );
};

export default LeaveApprovalsPage;
