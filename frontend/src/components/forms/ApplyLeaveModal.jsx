import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { leaveService } from '../../services/leaveService';
import { X, Calendar, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { toast } from 'react-toastify';

const ApplyLeaveModal = ({ isOpen, onClose, onSuccess }) => {
  const { user, refreshUser } = useAuth();
  const balances = user?.leave_balances || { casual: 0, sick: 0, earned: 0, unpaid: 30 };

  const [leaveType, setLeaveType] = useState('casual');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  const [validationState, setValidationState] = useState({
    checking: false,
    valid: null,
    message: '',
    daysCount: 0
  });
  const [submitting, setSubmitting] = useState(false);

  // Trigger pre-validation when dates or type change
  useEffect(() => {
    if (!startDate || !endDate || !leaveType) {
      setValidationState({ checking: false, valid: null, message: '', daysCount: 0 });
      return;
    }

    const timer = setTimeout(async () => {
      setValidationState(prev => ({ ...prev, checking: true }));
      try {
        const res = await leaveService.validateLeave({
          leave_type: leaveType,
          start_date: startDate,
          end_date: endDate
        });
        setValidationState({
          checking: false,
          valid: res.valid,
          message: res.message,
          daysCount: res.days_count || 0
        });
      } catch (err) {
        setValidationState({
          checking: false,
          valid: false,
          message: err.response?.data?.message || 'Error validating dates',
          daysCount: 0
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [leaveType, startDate, endDate]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) {
      toast.error('Please complete all required fields.');
      return;
    }

    if (validationState.valid === false) {
      toast.error(validationState.message || 'Please fix policy validation errors before submitting.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await leaveService.applyLeave({
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim()
      });
      toast.success(res.message || 'Leave application submitted successfully!');
      await refreshUser();
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit leave request');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedBalance = balances[leaveType] !== undefined ? balances[leaveType] : 0;

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calendar size={20} color="var(--color-primary)" />
            <h3 className="modal-title">Apply for Leave</h3>
          </div>
          <button onClick={onClose} className="modal-close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Category Select */}
            <div className="form-group">
              <label className="form-label">Leave Category *</label>
              <select
                className="form-select"
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
              >
                <option value="casual">Casual Leave ({balances.casual || 0} days remaining)</option>
                <option value="sick">Sick Leave ({balances.sick || 0} days remaining)</option>
                <option value="earned">Earned Leave ({balances.earned || 0} days remaining)</option>
                <option value="unpaid">Unpaid Leave ({balances.unpaid || 30} days available)</option>
              </select>
              <div className="form-hint">
                Remaining balance: <strong>{selectedBalance} day(s)</strong>
              </div>
            </div>

            {/* Date Range Fields */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Start Date *</label>
                <input
                  type="date"
                  className="form-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">End Date *</label>
                <input
                  type="date"
                  className="form-input"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Live Policy Validation Status (Signature Feature 06) */}
            {validationState.checking && (
              <div className="alert-banner alert-info" style={{ padding: '0.6rem 0.85rem' }}>
                <Clock size={16} /> Evaluating policy, weekends, and holidays...
              </div>
            )}

            {!validationState.checking && validationState.valid === true && (
              <div className="alert-banner alert-success" style={{ padding: '0.6rem 0.85rem' }}>
                <CheckCircle size={16} />
                <div>
                  <strong>{validationState.daysCount} working day(s)</strong> calculated (weekends & holidays excluded).
                </div>
              </div>
            )}

            {!validationState.checking && validationState.valid === false && (
              <div className="alert-banner alert-danger" style={{ padding: '0.6rem 0.85rem' }}>
                <AlertCircle size={16} />
                <div>{validationState.message}</div>
              </div>
            )}

            {/* Reason */}
            <div className="form-group">
              <label className="form-label">Reason for Absence *</label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="Please describe the purpose of your leave request..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || validationState.valid === false}
              className="btn btn-primary"
            >
              {submitting ? 'Submitting...' : 'Submit Leave Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ApplyLeaveModal;
