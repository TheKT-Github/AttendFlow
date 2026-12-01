import React, { useState, useEffect } from 'react';
import { availabilityService } from '../../services/availabilityService';
import { adminService } from '../../services/adminService';
import StatusBadge from '../../components/common/StatusBadge';
import {
  CalendarCheck,
  Calendar,
  Users,
  ShieldAlert,
  Clock,
  UserCheck,
  UserX,
  Filter
} from 'lucide-react';
import { toast } from 'react-toastify';

const TeamAvailabilityPage = () => {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [departments, setDepartments] = useState([]);
  
  const [availabilityData, setAvailabilityData] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load department options
  useEffect(() => {
    const loadDepts = async () => {
      try {
        const res = await adminService.getDepartments();
        setDepartments(res.departments || []);
      } catch (err) {
        console.error("Could not load departments:", err);
      }
    };
    loadDepts();
  }, []);

  const fetchAvailability = async () => {
    setLoading(true);
    try {
      const [availRes, absencesRes] = await Promise.all([
        availabilityService.getDepartmentAvailability({
          date: selectedDate,
          department_id: selectedDeptId || undefined
        }),
        availabilityService.getTeamAbsences({
          department_id: selectedDeptId || undefined,
          days: 30
        })
      ]);
      setAvailabilityData(availRes.availability || []);
      setAbsences(absencesRes.absences || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load availability data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailability();
  }, [selectedDate, selectedDeptId]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Team Availability Intelligence</h1>
          <p className="page-subtitle">
            Monitor real-time staffing levels, calculate minimum staffing thresholds, and prevent coverage shortages.
          </p>
        </div>

        {/* Date and Department Filter */}
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#FFFFFF', padding: '0.35rem 0.75rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
            <Calendar size={16} color="var(--color-secondary)" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{ border: 'none', outline: 'none', fontSize: '0.875rem' }}
            />
          </div>

          <div style={{ width: '180px' }}>
            <select
              className="form-select"
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Department Cards Grid */}
      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          Computing department availability matrices...
        </div>
      ) : availabilityData.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <Users className="empty-state-icon" />
            <div className="empty-state-title">No department records found</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', marginBottom: '1.75rem' }}>
          {availabilityData.map((dept) => {
            const hasWarning = dept.staffing_warning;
            const pct = dept.availability_percentage;

            return (
              <div
                key={dept.department?.id || dept.department?.name}
                className="card"
                style={{
                  borderTop: hasWarning ? '4px solid var(--color-danger)' : '4px solid var(--color-success)',
                  backgroundColor: '#FFFFFF'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                      {dept.department?.name}
                    </h3>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      Target Date: <strong>{dept.date}</strong>
                    </div>
                  </div>

                  <div style={{
                    fontSize: '1.125rem',
                    fontWeight: 800,
                    color: hasWarning ? 'var(--color-danger)' : 'var(--color-success)'
                  }}>
                    {pct}%
                  </div>
                </div>

                {/* Progress bar */}
                <div style={{ height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden', marginBottom: '1rem' }}>
                  <div style={{
                    height: '100%',
                    width: `${pct}%`,
                    backgroundColor: hasWarning ? 'var(--color-danger)' : 'var(--color-success)',
                    borderRadius: '4px'
                  }} />
                </div>

                {/* Staffing Warning if triggered */}
                {hasWarning && (
                  <div className="alert-banner alert-warning" style={{ padding: '0.65rem 0.85rem', marginBottom: '1rem', fontSize: '0.8125rem' }}>
                    <ShieldAlert size={16} />
                    <div>{dept.warning_message}</div>
                  </div>
                )}

                {/* Breakdown counters */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', textAlign: 'center', marginBottom: '1rem' }}>
                  <div style={{ padding: '0.5rem', backgroundColor: '#f8fafc', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>TOTAL</div>
                    <div style={{ fontSize: '1.125rem', fontWeight: 700 }}>{dept.total_employees}</div>
                  </div>
                  <div style={{ padding: '0.5rem', backgroundColor: '#e8f7f1', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-success)', fontWeight: 600 }}>AVAILABLE</div>
                    <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-success)' }}>{dept.available_count}</div>
                  </div>
                  <div style={{ padding: '0.5rem', backgroundColor: '#fbeeed', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-danger)', fontWeight: 600 }}>ABSENT</div>
                    <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-danger)' }}>{dept.confirmed_absent_count}</div>
                  </div>
                </div>

                {/* List of absent employees on target date */}
                {dept.confirmed_absent_employees.length > 0 && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '0.35rem' }}>
                      On Approved Leave:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {dept.confirmed_absent_employees.map(e => (
                        <span key={e.id} style={{
                          fontSize: '0.75rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-danger-bg)',
                          color: 'var(--color-danger)',
                          fontWeight: 500
                        }}>
                          {e.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Potential absent */}
                {dept.potential_absent_employees.length > 0 && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '0.35rem' }}>
                      Pending Approval Requests:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {dept.potential_absent_employees.map(e => (
                        <span key={e.id} style={{
                          fontSize: '0.75rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-warning-bg)',
                          color: 'var(--color-warning)',
                          fontWeight: 500
                        }}>
                          {e.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Upcoming Absences Timeline (Next 30 Days) */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <CalendarCheck size={18} color="var(--color-primary)" />
            Upcoming Team Absences Calendar & Schedule
          </h2>
          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
            Next 30 Days Overview
          </span>
        </div>

        {absences.length === 0 ? (
          <div className="empty-state">
            <CalendarCheck className="empty-state-icon" style={{ color: 'var(--color-success)' }} />
            <div className="empty-state-title">No upcoming absences</div>
            <p className="empty-state-desc">The entire team is currently scheduled to be available.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Leave Type</th>
                  <th>Absence Window</th>
                  <th>Duration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {absences.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{l.user?.name}</td>
                    <td>{l.department?.name || 'Department'}</td>
                    <td style={{ textTransform: 'capitalize' }}>{l.leave_type} Leave</td>
                    <td>
                      {l.start_date} <span style={{ color: 'var(--color-text-muted)' }}>to</span> {l.end_date}
                    </td>
                    <td style={{ fontWeight: 600 }}>{l.days_count} day(s)</td>
                    <td>
                      <StatusBadge status={l.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TeamAvailabilityPage;
