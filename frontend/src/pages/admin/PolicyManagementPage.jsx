import React, { useState, useEffect } from 'react';
import { leaveService } from '../../services/leaveService';
import { adminService } from '../../services/adminService';
import {
  Sliders,
  Calendar,
  Save,
  Plus,
  Trash2,
  Clock,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { toast } from 'react-toastify';

const PolicyManagementPage = () => {
  const [policy, setPolicy] = useState(null);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // New holiday form
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayType, setHolidayType] = useState('National Holiday');
  const [addingHoliday, setAddingHoliday] = useState(false);

  const fetchPolicyAndHolidays = async () => {
    setLoading(true);
    try {
      const res = await leaveService.getPolicies();
      setPolicy(res.policy || {});
      setHolidays(res.holidays || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load leave policy configuration");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolicyAndHolidays();
  }, []);

  const handlePolicySave = async (e) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const res = await adminService.updatePolicy({
        annual_allowances: policy.annual_allowances,
        max_consecutive_days: parseInt(policy.max_consecutive_days) || 14,
        approval_deadline_hours: parseInt(policy.approval_deadline_hours) || 48,
        escalation_deadline_hours: parseInt(policy.escalation_deadline_hours) || 24,
        exclude_weekends: Boolean(policy.exclude_weekends),
        min_team_availability_percent: parseInt(policy.min_team_availability_percent) || 70
      });
      toast.success(res.message || "Leave policy rules updated successfully!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update policy");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleAddHoliday = async (e) => {
    e.preventDefault();
    if (!holidayName.trim() || !holidayDate) {
      toast.error("Please provide holiday name and date.");
      return;
    }

    setAddingHoliday(true);
    try {
      const res = await adminService.addHoliday({
        name: holidayName.trim(),
        date: holidayDate,
        type: holidayType
      });
      toast.success(res.message || "Holiday added to company calendar");
      setHolidayName('');
      setHolidayDate('');
      fetchPolicyAndHolidays();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add holiday");
    } finally {
      setAddingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (id, name) => {
    if (!window.confirm(`Remove holiday '${name}' from calendar?`)) return;

    try {
      await adminService.deleteHoliday(id);
      toast.info(`Holiday '${name}' removed`);
      fetchPolicyAndHolidays();
    } catch (err) {
      toast.error("Failed to delete holiday");
    }
  };

  if (loading || !policy) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
        Loading enterprise policy configuration...
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Leave Policy & Calendar Management</h1>
          <p className="page-subtitle">
            Configure organization-wide business validation rules, SLA approval deadlines, and corporate holidays.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '1.5rem', alignItems: 'flex-start' }}>
        {/* Policy Configuration Form */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Sliders size={18} color="var(--color-primary)" />
              Enterprise Business Rules (Signature Feature 06)
            </h2>
          </div>

          <form onSubmit={handlePolicySave}>
            {/* SLA Deadlines */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '0.75rem' }}>
                Workflow & SLA Deadlines
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Approval Decision Deadline (Hours)</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={policy.approval_deadline_hours || 48}
                    onChange={(e) => setPolicy({ ...policy, approval_deadline_hours: e.target.value })}
                    required
                  />
                  <div className="form-hint">Time allowed before automatic escalation</div>
                </div>

                <div className="form-group">
                  <label className="form-label">Max Consecutive Leave (Days)</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={policy.max_consecutive_days || 14}
                    onChange={(e) => setPolicy({ ...policy, max_consecutive_days: e.target.value })}
                    required
                  />
                  <div className="form-hint">Enforced during employee submission</div>
                </div>
              </div>
            </div>

            {/* Availability & Weekend Rules */}
            <div style={{ marginBottom: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border-light)' }}>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '0.75rem' }}>
                Staffing Thresholds & Calendar Calculation
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Min Team Availability Warning (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className="form-input"
                    value={policy.min_team_availability_percent || 70}
                    onChange={(e) => setPolicy({ ...policy, min_team_availability_percent: e.target.value })}
                    required
                  />
                  <div className="form-hint">Triggers staffing shortage warnings</div>
                </div>

                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <label className="form-label" style={{ marginBottom: '0.5rem' }}>Weekend Exclusion Rule</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input
                      type="checkbox"
                      checked={policy.exclude_weekends}
                      onChange={(e) => setPolicy({ ...policy, exclude_weekends: e.target.checked })}
                      style={{ width: '18px', height: '18px', accentColor: 'var(--color-primary)' }}
                    />
                    <span>Exclude Saturdays & Sundays from working days</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Default Annual Allowances */}
            <div style={{ marginBottom: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border-light)' }}>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '0.75rem' }}>
                Standard Annual Allowances (Days)
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
                <div>
                  <label className="form-label">Casual</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={policy.annual_allowances?.casual || 0}
                    onChange={(e) => setPolicy({
                      ...policy,
                      annual_allowances: { ...policy.annual_allowances, casual: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
                <div>
                  <label className="form-label">Sick</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={policy.annual_allowances?.sick || 0}
                    onChange={(e) => setPolicy({
                      ...policy,
                      annual_allowances: { ...policy.annual_allowances, sick: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
                <div>
                  <label className="form-label">Earned</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={policy.annual_allowances?.earned || 0}
                    onChange={(e) => setPolicy({
                      ...policy,
                      annual_allowances: { ...policy.annual_allowances, earned: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
                <div>
                  <label className="form-label">Unpaid</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={policy.annual_allowances?.unpaid || 30}
                    onChange={(e) => setPolicy({
                      ...policy,
                      annual_allowances: { ...policy.annual_allowances, unpaid: parseInt(e.target.value) || 0 }
                    })}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={savingPolicy} className="btn btn-primary">
                <Save size={16} /> {savingPolicy ? 'Updating Policy...' : 'Save Policy Rules'}
              </button>
            </div>
          </form>
        </div>

        {/* Corporate Holidays Management */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Calendar size={18} color="var(--color-accent)" />
              Corporate Holiday Calendar
            </h2>
          </div>

          {/* Add Holiday Form */}
          <form onSubmit={handleAddHoliday} style={{ marginBottom: '1.25rem', paddingBottom: '1.25rem', borderBottom: '1px solid var(--color-border-light)' }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.5rem' }}>
              Add Holiday (Exempts Working-Day Deductions)
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <input
                type="text"
                placeholder="Holiday Name (e.g. Christmas Day)"
                className="form-input"
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
                required
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <input
                  type="date"
                  className="form-input"
                  value={holidayDate}
                  onChange={(e) => setHolidayDate(e.target.value)}
                  required
                />
                <select
                  className="form-select"
                  value={holidayType}
                  onChange={(e) => setHolidayType(e.target.value)}
                >
                  <option value="National Holiday">National Holiday</option>
                  <option value="Public Holiday">Public Holiday</option>
                  <option value="Company Holiday">Company Holiday</option>
                </select>
              </div>

              <button type="submit" disabled={addingHoliday} className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-end' }}>
                <Plus size={14} /> Add Holiday
              </button>
            </div>
          </form>

          {/* Holidays List */}
          <div style={{ maxHeight: '340px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {holidays.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--color-text-muted)', fontSize: '0.8125rem' }}>
                No holidays recorded yet.
              </div>
            ) : (
              holidays.map((h) => (
                <div
                  key={h.id || h.date}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.85rem',
                    backgroundColor: '#fafbfd',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border-light)'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--color-text)' }}>
                      {h.name}
                    </div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>
                      {h.type}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-accent)' }}>
                      {h.date}
                    </span>
                    <button
                      onClick={() => handleDeleteHoliday(h.id, h.name)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--color-danger)',
                        cursor: 'pointer',
                        padding: '0.2rem'
                      }}
                      title="Delete holiday"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PolicyManagementPage;
