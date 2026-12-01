import React, { useState, useEffect } from 'react';
import { escalationService } from '../../services/escalationService';
import { approvalService } from '../../services/approvalService';
import StatusBadge from '../../components/common/StatusBadge';
import LeaveDetailModal from '../../components/dashboard/LeaveDetailModal';
import {
  AlertTriangle,
  RefreshCw,
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Eye,
  Info,
  ArrowRight,
  Zap
} from 'lucide-react';
import { toast } from 'react-toastify';

const EscalationCenterPage = () => {
  const [escalations, setEscalations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);

  // Decision Modal
  const [decisionModal, setDecisionModal] = useState({ open: false, action: null, req: null });
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchEscalations = async () => {
    setLoading(true);
    try {
      const res = await escalationService.getEscalations();
      setEscalations(res.escalations || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load escalations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEscalations();
  }, []);

  const handleTriggerEngineCheck = async () => {
    setChecking(true);
    try {
      const res = await escalationService.triggerCheck();
      toast.success(res.message || "Escalation evaluation cycle executed!");
      fetchEscalations();
    } catch (err) {
      toast.error("Failed to execute escalation evaluation");
    } finally {
      setChecking(false);
    }
  };

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    const { action, req } = decisionModal;
    if (!req) return;

    if (action === 'reject' && !comments.trim()) {
      toast.error("A rejection reason is required.");
      return;
    }

    setSubmitting(true);
    try {
      if (action === 'approve') {
        await approvalService.approveLeave(req.id, comments.trim());
        toast.success(`Request ${req.request_id} approved.`);
      } else {
        await approvalService.rejectLeave(req.id, comments.trim());
        toast.info(`Request ${req.request_id} rejected.`);
      }
      setDecisionModal({ open: false, action: null, req: null });
      fetchEscalations();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to process decision");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Smart Approval & Escalation Engine</h1>
          <p className="page-subtitle">
            Automated monitoring of overdue requests, rule-based escalation hierarchy, and SLA tracking.
          </p>
        </div>

        <button
          onClick={handleTriggerEngineCheck}
          disabled={checking}
          className="btn btn-accent"
        >
          <Zap size={18} /> {checking ? 'Evaluating Overdue Leaves...' : 'Run Auto-Escalation Check'}
        </button>
      </div>

      {/* Engine Architecture Information Box */}
      <div className="card" style={{ marginBottom: '1.75rem', backgroundColor: '#fcfbfe', borderLeft: '4px solid var(--color-accent)' }}>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            backgroundColor: 'var(--color-accent-light)',
            color: 'var(--color-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <ShieldCheck size={22} />
          </div>
          <div>
            <h3 style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-primary)' }}>
              How AttendFlow Escalation Engine Works
            </h3>
            <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.25rem', lineHeight: 1.5 }}>
              1. When an employee applies for leave, the system sets an approval deadline (default 48 hours).<br />
              2. APScheduler background daemon evaluates all pending requests periodically.<br />
              3. Upon deadline expiration, pending requests are automatically elevated from Level 1 to Level 2 and reassigned to the next tier (Director / HR Admin).<br />
              4. Safe guard rules prevent double-escalation and never automatically approve or reject escalated requests.
            </p>
          </div>
        </div>
      </div>

      {/* Escalated Requests Table */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <AlertTriangle size={18} color="var(--color-accent)" />
            Active & Resolved Escalations ({escalations.length})
          </h2>
          <button onClick={fetchEscalations} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Loading escalation records...
          </div>
        ) : escalations.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 className="empty-state-icon" style={{ color: 'var(--color-success)' }} />
            <div className="empty-state-title">No escalated requests</div>
            <p className="empty-state-desc">
              All managers are deciding requests within the configured approval SLAs.
            </p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Applicant</th>
                  <th>Department</th>
                  <th>Dates</th>
                  <th>Level</th>
                  <th>Current Approver</th>
                  <th>Escalated At</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {escalations.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{l.request_id}</td>
                    <td>{l.applicant?.name}</td>
                    <td>{l.department?.name || 'Department'}</td>
                    <td>{l.start_date} to {l.end_date}</td>
                    <td>
                      <span style={{
                        padding: '0.2rem 0.55rem',
                        borderRadius: 'var(--radius-full)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor: 'var(--color-accent-light)',
                        color: 'var(--color-accent)'
                      }}>
                        Level {l.approval_level || 2}
                      </span>
                    </td>
                    <td>{l.current_approver?.name || 'Director of Operations'}</td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      {l.escalated_at ? new Date(l.escalated_at).toLocaleString() : 'N/A'}
                    </td>
                    <td>
                      <StatusBadge status={l.status} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => setSelectedLeaveId(l.id)}
                          className="btn btn-secondary btn-sm"
                        >
                          <Eye size={14} /> Journey
                        </button>

                        {(l.status === 'escalated' || l.status === 'pending') && (
                          <>
                            <button
                              onClick={() => setDecisionModal({ open: true, action: 'approve', req: l })}
                              className="btn btn-success btn-sm"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => setDecisionModal({ open: true, action: 'reject', req: l })}
                              className="btn btn-danger btn-sm"
                            >
                              Reject
                            </button>
                          </>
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

      {/* Escalated Decision Modal */}
      {decisionModal.open && decisionModal.req && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title" style={{
                color: decisionModal.action === 'approve' ? 'var(--color-success)' : 'var(--color-danger)'
              }}>
                {decisionModal.action === 'approve' ? 'Approve Escalated Request' : 'Reject Escalated Request'}
              </h3>
            </div>
            <form onSubmit={handleDecisionSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>
                  {decisionModal.action === 'approve'
                    ? `Resolve escalated request ${decisionModal.req.request_id} for ${decisionModal.req.applicant?.name}? Balance will be deducted.`
                    : `State the reason for rejecting escalated request ${decisionModal.req.request_id}.`}
                </p>

                <div className="form-group">
                  <label className="form-label">
                    {decisionModal.action === 'reject' ? 'Rejection Reason *' : 'Resolution Comments (Optional)'}
                  </label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder="Enter decision comments..."
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    required={decisionModal.action === 'reject'}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setDecisionModal({ open: false, action: null, req: null })}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`btn ${decisionModal.action === 'approve' ? 'btn-success' : 'btn-danger'}`}
                >
                  {submitting ? 'Resolving...' : `Confirm ${decisionModal.action.toUpperCase()}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <LeaveDetailModal
        leaveId={selectedLeaveId}
        isOpen={!!selectedLeaveId}
        onClose={() => setSelectedLeaveId(null)}
      />
    </div>
  );
};

export default EscalationCenterPage;
