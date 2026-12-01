import React, { useState, useEffect } from 'react';
import { leaveService } from '../../services/leaveService';
import StatusBadge from '../common/StatusBadge';
import { X, Calendar, User, Clock, AlertTriangle, FileText, CheckCircle2, History } from 'lucide-react';

const LeaveDetailModal = ({ leaveId, isOpen, onClose }) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!isOpen || !leaveId) return;

    const fetchDetails = async () => {
      setLoading(true);
      try {
        const res = await leaveService.getLeaveDetails(leaveId);
        setData(res);
      } catch (err) {
        console.error("Failed to load request details:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [leaveId, isOpen]);

  if (!isOpen) return null;

  const leave = data?.leave;
  const escalations = data?.escalation_history || [];
  const auditTimeline = data?.audit_timeline || [];

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: '640px' }}>
        <div className="modal-header">
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
              REQUEST DETAILS
            </div>
            <h3 className="modal-title">{leave?.request_id || 'Leave Request'}</h3>
          </div>
          <button onClick={onClose} className="modal-close">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
              Loading request details...
            </div>
          ) : !leave ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-danger)' }}>
              Could not retrieve leave details.
            </div>
          ) : (
            <div>
              {/* Header Status Bar */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '1rem',
                backgroundColor: '#fafbfd',
                borderRadius: 'var(--radius-md)',
                marginBottom: '1.25rem',
                border: '1px solid var(--color-border-light)'
              }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Status</div>
                  <div style={{ marginTop: '0.2rem' }}><StatusBadge status={leave.status} /></div>
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Duration</div>
                  <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-text)' }}>
                    {leave.days_count} working day(s)
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Category</div>
                  <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-primary)', textTransform: 'capitalize' }}>
                    {leave.leave_type} Leave
                  </div>
                </div>
              </div>

              {/* Employee & Approver info */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div style={{ padding: '0.85rem', border: '1px solid var(--color-border-light)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <User size={14} /> Applicant
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', marginTop: '0.25rem' }}>
                    {leave.applicant?.name || 'Employee'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    {leave.department?.name || 'Department'}
                  </div>
                </div>

                <div style={{ padding: '0.85rem', border: '1px solid var(--color-border-light)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Clock size={14} /> Current Approver (Level {leave.approval_level || 1})
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', marginTop: '0.25rem' }}>
                    {leave.current_approver?.name || 'Pending Assignment'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                    Role: {leave.current_approver?.role || 'N/A'}
                  </div>
                </div>
              </div>

              {/* Date Schedule */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.35rem' }}>
                  Dates Requested
                </div>
                <div style={{ fontSize: '0.875rem', color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Calendar size={16} color="var(--color-secondary)" />
                  <strong>{leave.start_date}</strong> to <strong>{leave.end_date}</strong>
                </div>
              </div>

              {/* Reason */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.35rem' }}>
                  Applicant Reason
                </div>
                <div style={{
                  padding: '0.75rem 1rem',
                  backgroundColor: '#f8fafc',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.875rem',
                  lineHeight: 1.5,
                  border: '1px solid var(--color-border-light)'
                }}>
                  {leave.reason}
                </div>
              </div>

              {/* Manager comments if rejected or approved */}
              {leave.manager_comments && (
                <div style={{ marginBottom: '1.25rem' }}>
                  <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.35rem' }}>
                    Decision Notes & Comments
                  </div>
                  <div style={{
                    padding: '0.75rem 1rem',
                    backgroundColor: leave.status === 'rejected' ? 'var(--color-danger-bg)' : 'var(--color-success-bg)',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.875rem',
                    color: leave.status === 'rejected' ? 'var(--color-danger)' : 'var(--color-success)',
                    border: '1px solid var(--color-border-light)'
                  }}>
                    {leave.manager_comments}
                  </div>
                </div>
              )}

              {/* Escalation Alert if active */}
              {leave.is_escalated && (
                <div className="alert-banner alert-warning" style={{ marginBottom: '1.25rem' }}>
                  <AlertTriangle size={18} />
                  <div>
                    <strong>Automated Escalation Active:</strong> This request exceeded the approval deadline and was elevated to senior authority for review.
                  </div>
                </div>
              )}

              {/* Transparent Audit Timeline (Signature Feature 05) */}
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.75rem' }}>
                  <History size={16} /> Transparent Activity Journey
                </div>

                <div style={{ position: 'relative', paddingLeft: '1.5rem', borderLeft: '2px solid var(--color-border)' }}>
                  {auditTimeline.length === 0 ? (
                    <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                      No audit events recorded yet.
                    </div>
                  ) : (
                    auditTimeline.map((item, idx) => (
                      <div key={idx} style={{ marginBottom: '1rem', position: 'relative' }}>
                        {/* Dot */}
                        <div style={{
                          position: 'absolute',
                          left: '-1.85rem',
                          top: '2px',
                          width: '10px',
                          height: '10px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--color-accent)'
                        }} />
                        <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)' }}>
                          {item.action.replace('_', ' ')}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                          By {item.performed_by_name} • {new Date(item.timestamp).toLocaleString()}
                        </div>
                        {item.details?.comments && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--color-text)', fontStyle: 'italic', marginTop: '0.2rem' }}>
                            "{item.details.comments}"
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default LeaveDetailModal;
