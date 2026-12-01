import React, { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import {
  Users,
  UserPlus,
  Search,
  Edit2,
  CheckCircle,
  XCircle,
  Shield,
  Briefcase,
  UserCheck,
  X
} from 'lucide-react';
import { toast } from 'react-toastify';

const EmployeeManagementPage = () => {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Add / Edit Modal state
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | null
  const [targetEmployee, setTargetEmployee] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'employee',
    department_id: '',
    manager_id: '',
    designation: '',
    is_active: true,
    leave_balances: { casual: 12, sick: 10, earned: 15, unpaid: 30 }
  });
  const [saving, setSaving] = useState(false);

  const fetchEmployeesAndRefs = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes] = await Promise.all([
        adminService.getEmployees(),
        adminService.getDepartments()
      ]);
      const emps = empRes.employees || [];
      setEmployees(emps);
      setDepartments(deptRes.departments || []);
      // Filter potential managers (managers & admins)
      setManagers(emps.filter(e => e.role === 'manager' || e.role === 'admin'));
    } catch (err) {
      console.error(err);
      toast.error("Failed to load employee records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployeesAndRefs();
  }, []);

  const openAddModal = () => {
    setModalMode('add');
    setTargetEmployee(null);
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'employee',
      department_id: departments[0]?.id || '',
      manager_id: managers[0]?.id || '',
      designation: '',
      is_active: true,
      leave_balances: { casual: 12, sick: 10, earned: 15, unpaid: 30 }
    });
  };

  const openEditModal = (emp) => {
    setModalMode('edit');
    setTargetEmployee(emp);
    setFormData({
      name: emp.name || '',
      email: emp.email || '',
      password: '', // optional on edit
      role: emp.role || 'employee',
      department_id: emp.department_id || '',
      manager_id: emp.manager_id || '',
      designation: emp.designation || '',
      is_active: emp.is_active !== undefined ? emp.is_active : true,
      leave_balances: emp.leave_balances || { casual: 12, sick: 10, earned: 15, unpaid: 30 }
    });
  };

  const closeModal = () => {
    setModalMode(null);
    setTargetEmployee(null);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'add') {
        const res = await adminService.createEmployee(formData);
        toast.success(res.message || "Employee created successfully");
      } else {
        const res = await adminService.updateEmployee(targetEmployee.id, formData);
        toast.success(res.message || "Employee updated successfully");
      }
      closeModal();
      fetchEmployeesAndRefs();
    } catch (err) {
      toast.error(err.response?.data?.message || "Operation failed");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    const newStatus = !emp.is_active;
    const confirmMsg = newStatus
      ? `Reactivate account for ${emp.name}?`
      : `Deactivate ${emp.name}'s account? They will not be able to log in.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await adminService.updateEmployee(emp.id, { is_active: newStatus });
      toast.info(`Account status updated for ${emp.name}`);
      fetchEmployeesAndRefs();
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  // Search and filter
  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch = !searchTerm ||
      emp.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.designation?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRole = !roleFilter || emp.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employee Directory & Access</h1>
          <p className="page-subtitle">
            Manage user accounts, department assignments, management hierarchies, and leave allowances.
          </p>
        </div>

        <button onClick={openAddModal} className="btn btn-primary">
          <UserPlus size={18} /> Add Employee
        </button>
      </div>

      {/* Search and Filters */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
            />
            <input
              type="text"
              placeholder="Search by name, email, or designation..."
              className="form-input"
              style={{ paddingLeft: '2.25rem' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ width: '180px' }}>
            <select
              className="form-select"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">All Roles</option>
              <option value="admin">Administrator</option>
              <option value="manager">Manager</option>
              <option value="employee">Employee</option>
            </select>
          </div>
        </div>
      </div>

      {/* Employees Table */}
      <div className="card">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Loading employee records...
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="empty-state">
            <Users className="empty-state-icon" />
            <div className="empty-state-title">No employees found</div>
            <p className="empty-state-desc">Try modifying your search criteria or add a new employee.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Direct Manager</th>
                  <th>Casual / Sick / Earned</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{emp.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                        {emp.email} • {emp.designation || 'Staff'}
                      </div>
                    </td>
                    <td>
                      <span style={{
                        padding: '0.2rem 0.55rem',
                        borderRadius: 'var(--radius-full)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        backgroundColor: emp.role === 'admin' ? 'var(--color-primary-light)' : emp.role === 'manager' ? 'var(--color-accent-light)' : '#f1f5f9',
                        color: emp.role === 'admin' ? 'var(--color-primary)' : emp.role === 'manager' ? 'var(--color-accent)' : 'var(--color-secondary)'
                      }}>
                        {emp.role}
                      </span>
                    </td>
                    <td>{emp.department_name || 'Unassigned'}</td>
                    <td>{emp.manager_name || 'N/A'}</td>
                    <td>
                      <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>
                        {emp.leave_balances?.casual || 0} / {emp.leave_balances?.sick || 0} / {emp.leave_balances?.earned || 0}
                      </span>
                    </td>
                    <td>
                      <button
                        onClick={() => handleToggleStatus(emp)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          color: emp.is_active ? 'var(--color-success)' : 'var(--color-danger)'
                        }}
                      >
                        {emp.is_active ? <CheckCircle size={14} /> : <XCircle size={14} />}
                        {emp.is_active ? 'Active' : 'Deactivated'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        onClick={() => openEditModal(emp)}
                        className="btn btn-secondary btn-sm"
                      >
                        <Edit2 size={14} /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Employee Modal */}
      {modalMode && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">
                {modalMode === 'add' ? 'Add New Employee' : `Edit ${targetEmployee?.name}`}
              </h3>
              <button onClick={closeModal} className="modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Corporate Email *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={formData.email}
                      disabled={modalMode === 'edit'}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">
                      {modalMode === 'add' ? 'Temporary Password *' : 'Change Password (Optional)'}
                    </label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder={modalMode === 'edit' ? 'Leave blank to preserve' : 'Min 6 characters'}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required={modalMode === 'add'}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Designation / Title</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Senior Frontend Engineer"
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">System Role *</label>
                    <select
                      className="form-select"
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    >
                      <option value="employee">Employee</option>
                      <option value="manager">Manager</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Department</label>
                    <select
                      className="form-select"
                      value={formData.department_id}
                      onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                    >
                      <option value="">Select Department</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Reporting Manager</label>
                    <select
                      className="form-select"
                      value={formData.manager_id}
                      onChange={(e) => setFormData({ ...formData, manager_id: e.target.value })}
                    >
                      <option value="">No Direct Manager</option>
                      {managers
                        .filter(m => !targetEmployee || m.id !== targetEmployee.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* Leave Allowances Fields */}
                <div style={{ marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-border-light)' }}>
                  <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '0.5rem' }}>
                    Annual Leave Allowances (Days)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
                    <div>
                      <label className="form-label">Casual</label>
                      <input
                        type="number"
                        className="form-input"
                        value={formData.leave_balances?.casual || 0}
                        onChange={(e) => setFormData({
                          ...formData,
                          leave_balances: { ...formData.leave_balances, casual: parseInt(e.target.value) || 0 }
                        })}
                      />
                    </div>
                    <div>
                      <label className="form-label">Sick</label>
                      <input
                        type="number"
                        className="form-input"
                        value={formData.leave_balances?.sick || 0}
                        onChange={(e) => setFormData({
                          ...formData,
                          leave_balances: { ...formData.leave_balances, sick: parseInt(e.target.value) || 0 }
                        })}
                      />
                    </div>
                    <div>
                      <label className="form-label">Earned</label>
                      <input
                        type="number"
                        className="form-input"
                        value={formData.leave_balances?.earned || 0}
                        onChange={(e) => setFormData({
                          ...formData,
                          leave_balances: { ...formData.leave_balances, earned: parseInt(e.target.value) || 0 }
                        })}
                      />
                    </div>
                    <div>
                      <label className="form-label">Unpaid</label>
                      <input
                        type="number"
                        className="form-input"
                        value={formData.leave_balances?.unpaid || 30}
                        onChange={(e) => setFormData({
                          ...formData,
                          leave_balances: { ...formData.leave_balances, unpaid: parseInt(e.target.value) || 0 }
                        })}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  {saving ? 'Saving...' : modalMode === 'add' ? 'Create Employee' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeManagementPage;
