import React, { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import {
  History,
  Search,
  Filter,
  User,
  Clock,
  Shield,
  FileText,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw
} from 'lucide-react';
import { toast } from 'react-toastify';

const AuditTrailPage = () => {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('');

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const res = await adminService.getAuditLogs({
        action: actionFilter || undefined,
        search: searchTerm || undefined,
        limit: 100
      });
      setLogs(res.logs || []);
      setTotal(res.total || 0);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, [actionFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchAuditLogs();
  };

  const getActionBadgeColor = (action) => {
    if (action.includes('APPROVED')) return { bg: 'var(--color-success-bg)', text: 'var(--color-success)' };
    if (action.includes('REJECTED') || action.includes('DELETED')) return { bg: 'var(--color-danger-bg)', text: 'var(--color-danger)' };
    if (action.includes('ESCALATED')) return { bg: 'var(--color-accent-light)', text: 'var(--color-accent)' };
    if (action.includes('POLICY')) return { bg: 'var(--color-warning-bg)', text: 'var(--color-warning)' };
    return { bg: '#f1f5f9', text: 'var(--color-primary)' };
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Transparent Audit Trail</h1>
          <p className="page-subtitle">
            Immutable, chronological system ledger recording all leave transitions, manager approvals, escalations, and governance changes.
          </p>
        </div>

        <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
          Total Logged Events: <strong>{total}</strong>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem 1.25rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
            />
            <input
              type="text"
              placeholder="Search by performer, request ID, or action..."
              className="form-input"
              style={{ paddingLeft: '2.25rem' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ width: '220px' }}>
            <select
              className="form-select"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
            >
              <option value="">All Actions</option>
              <option value="LEAVE_SUBMITTED">LEAVE SUBMITTED</option>
              <option value="LEAVE_APPROVED">LEAVE APPROVED</option>
              <option value="LEAVE_REJECTED">LEAVE REJECTED</option>
              <option value="LEAVE_CANCELLED">LEAVE CANCELLED</option>
              <option value="LEAVE_ESCALATED">LEAVE ESCALATED</option>
              <option value="POLICY_UPDATED">POLICY UPDATED</option>
              <option value="USER_CREATED">USER CREATED</option>
              <option value="USER_UPDATED">USER UPDATED</option>
              <option value="DEPARTMENT_CREATED">DEPARTMENT CREATED</option>
              <option value="HOLIDAY_ADDED">HOLIDAY ADDED</option>
            </select>
          </div>

          <button type="submit" className="btn btn-secondary btn-sm">
            Search
          </button>
        </form>
      </div>

      {/* Audit Log Timeline */}
      <div className="card">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Retrieving audit event ledger...
          </div>
        ) : logs.length === 0 ? (
          <div className="empty-state">
            <History className="empty-state-icon" />
            <div className="empty-state-title">No audit records match your query</div>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp (UTC)</th>
                  <th>Action</th>
                  <th>Performed By</th>
                  <th>Target Entity</th>
                  <th>Details & Context</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const badge = getActionBadgeColor(log.action);
                  return (
                    <tr key={log.id}>
                      <td style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td>
                        <span style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          backgroundColor: badge.bg,
                          color: badge.text,
                          whiteSpace: 'nowrap'
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.8125rem' }}>{log.performed_by_name}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.8125rem', fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>
                          {log.details?.request_id || log.target_id?.substring(0, 10) || 'N/A'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.8125rem', color: 'var(--color-text)', maxWidth: '400px' }}>
                          {log.details?.comments && (
                            <div style={{ fontStyle: 'italic', marginBottom: '0.2rem' }}>
                              "{log.details.comments}"
                            </div>
                          )}
                          {log.details?.reason && (
                            <div style={{ color: 'var(--color-accent)' }}>
                              Reason: {log.details.reason}
                            </div>
                          )}
                          {log.details?.previous_status && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                              Transition: {log.details.previous_status} → {log.details.new_status}
                            </div>
                          )}
                          {log.details?.changes && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                              Fields changed: {Object.keys(log.details.changes).join(', ')}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuditTrailPage;
