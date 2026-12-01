import React, { useState, useEffect } from 'react';
import { analyticsService } from '../../services/analyticsService';
import { adminService } from '../../services/adminService';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid
} from 'recharts';
import {
  TrendingUp,
  PieChart as PieIcon,
  BarChart3,
  Calendar,
  Filter,
  CheckCircle2,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { toast } from 'react-toastify';

const COLORS = ['#243B64', '#7357D9', '#20A477', '#E9A23B', '#DC5B64'];

const LeaveAnalyticsPage = () => {
  const [departments, setDepartments] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [deptId, setDeptId] = useState('');
  const [leaveType, setLeaveType] = useState('');

  useEffect(() => {
    const fetchDepts = async () => {
      try {
        const res = await adminService.getDepartments();
        setDepartments(res.departments || []);
      } catch (err) {
        console.error("Could not load departments:", err);
      }
    };
    fetchDepts();
  }, []);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const data = await analyticsService.getOverview({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        department_id: deptId || undefined,
        leave_type: leaveType || undefined
      });
      setAnalytics(data);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load analytics data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [startDate, endDate, deptId, leaveType]);

  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
    setDeptId('');
    setLeaveType('');
  };

  const summary = analytics?.summary || {};
  const monthlyTrends = analytics?.monthly_trends || [];
  const categoryData = analytics?.category_distribution || [];
  const departmentData = analytics?.department_statistics || [];
  const statusData = analytics?.status_breakdown || [];
  const escStats = analytics?.escalation_stats || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Leave Pattern Analytics</h1>
          <p className="page-subtitle">
            Comprehensive business intelligence, leave distributions, trend analysis, and escalation statistics.
          </p>
        </div>

        <button onClick={resetFilters} className="btn btn-secondary btn-sm">
          <RotateCcw size={14} /> Reset Filters
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="card" style={{ marginBottom: '1.75rem', padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>FROM:</span>
            <input
              type="date"
              className="form-input"
              style={{ width: '150px', padding: '0.45rem 0.65rem' }}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>TO:</span>
            <input
              type="date"
              className="form-input"
              style={{ width: '150px', padding: '0.45rem 0.65rem' }}
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div style={{ width: '190px' }}>
            <select
              className="form-select"
              style={{ padding: '0.45rem 0.65rem' }}
              value={deptId}
              onChange={(e) => setDeptId(e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div style={{ width: '170px' }}>
            <select
              className="form-select"
              style={{ padding: '0.45rem 0.65rem' }}
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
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

      {/* Metric Summary Ribbon */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-primary-light)', color: 'var(--color-primary)' }}>
            <BarChart3 size={24} />
          </div>
          <div>
            <div className="stat-label">Total Applied</div>
            <div className="stat-value">{summary.total_leaves || 0}</div>
            <div className="stat-sub">Across filtered scope</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="stat-label">Approved Ratio</div>
            <div className="stat-value">
              {summary.total_leaves > 0 ? `${Math.round((summary.approved / summary.total_leaves) * 100)}%` : '0%'}
            </div>
            <div className="stat-sub">{summary.approved || 0} approved</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-warning-bg)', color: 'var(--color-warning)' }}>
            <TrendingUp size={24} />
          </div>
          <div>
            <div className="stat-label">Pending / Active</div>
            <div className="stat-value">{summary.pending || 0}</div>
            <div className="stat-sub">In workflow pipeline</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--color-accent-light)', color: 'var(--color-accent)' }}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <div className="stat-label">Escalation Rate</div>
            <div className="stat-value">{escStats.escalation_rate_percent || 0}%</div>
            <div className="stat-sub">{summary.escalated || 0} overdue escalations</div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          Computing visual chart matrices...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: '1.5rem' }}>
          {/* 1. Monthly Trends Chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <TrendingUp size={18} color="var(--color-primary)" />
                Monthly Leave Application Trends
              </h2>
            </div>
            <div style={{ height: '300px' }}>
              {monthlyTrends.length === 0 ? (
                <div style={{ textAlign: 'center', paddingTop: '100px', color: 'var(--color-text-muted)' }}>
                  No trend data available for this range
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="month" stroke="#7D8AA0" />
                    <YAxis allowDecimals={false} stroke="#7D8AA0" />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Applied" fill="#243B64" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Approved" fill="#20A477" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Rejected" fill="#DC5B64" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 2. Category Distribution Chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <PieIcon size={18} color="var(--color-accent)" />
                Leave Distribution by Category
              </h2>
            </div>
            <div style={{ height: '300px' }}>
              {categoryData.length === 0 ? (
                <div style={{ textAlign: 'center', paddingTop: '100px', color: 'var(--color-text-muted)' }}>
                  No category records available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={95}
                      innerRadius={45}
                      label={({ name, percent }) => `${name.split(' ')[0]} ${(percent * 100).toFixed(0)}%`}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name, props) => [`${value} requests (${props.payload.days} days)`, name]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 3. Department-wise Statistics Chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <BarChart3 size={18} color="var(--color-primary)" />
                Department-wise Absences & Approvals
              </h2>
            </div>
            <div style={{ height: '300px' }}>
              {departmentData.length === 0 ? (
                <div style={{ textAlign: 'center', paddingTop: '100px', color: 'var(--color-text-muted)' }}>
                  No department breakdown available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={departmentData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="department" stroke="#7D8AA0" />
                    <YAxis allowDecimals={false} stroke="#7D8AA0" />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="requests" name="Total Applications" fill="#526D9A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="approved" name="Approved Requests" fill="#20A477" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="days_taken" name="Days Taken" fill="#7357D9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 4. Workflow Decisions Ratio */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <CheckCircle2 size={18} color="var(--color-success)" />
                Decision Status Distribution
              </h2>
            </div>
            <div style={{ height: '300px' }}>
              {statusData.length === 0 ? (
                <div style={{ textAlign: 'center', paddingTop: '100px', color: 'var(--color-text-muted)' }}>
                  No decision records available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={95}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveAnalyticsPage;
