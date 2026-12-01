import React, { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import { Building2, Plus, Edit2, Users, X } from 'lucide-react';
import { toast } from 'react-toastify';

const DepartmentManagementPage = () => {
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit'
  const [targetDept, setTargetDept] = useState(null);
  const [formData, setFormData] = useState({ name: '', code: '', manager_id: '' });
  const [saving, setSaving] = useState(false);

  const fetchDeptsAndManagers = async () => {
    setLoading(true);
    try {
      const [deptRes, empRes] = await Promise.all([
        adminService.getDepartments(),
        adminService.getEmployees()
      ]);
      setDepartments(deptRes.departments || []);
      const emps = empRes.employees || [];
      setManagers(emps.filter(e => e.role === 'manager' || e.role === 'admin'));
    } catch (err) {
      console.error(err);
      toast.error("Failed to load departments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeptsAndManagers();
  }, []);

  const openAddModal = () => {
    setModalMode('add');
    setTargetDept(null);
    setFormData({ name: '', code: '', manager_id: managers[0]?.id || '' });
  };

  const openEditModal = (dept) => {
    setModalMode('edit');
    setTargetDept(dept);
    setFormData({
      name: dept.name || '',
      code: dept.code || '',
      manager_id: dept.manager_id || ''
    });
  };

  const closeModal = () => {
    setModalMode(null);
    setTargetDept(null);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.code.trim()) {
      toast.error("Department name and code are required");
      return;
    }

    setSaving(true);
    try {
      if (modalMode === 'add') {
        const res = await adminService.createDepartment(formData);
        toast.success(res.message || "Department created");
      } else {
        const res = await adminService.updateDepartment(targetDept.id, formData);
        toast.success(res.message || "Department updated");
      }
      closeModal();
      fetchDeptsAndManagers();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save department");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Department Management</h1>
          <p className="page-subtitle">
            Configure business units, assign team leads, and monitor departmental headcounts.
          </p>
        </div>

        <button onClick={openAddModal} className="btn btn-primary">
          <Plus size={18} /> Add Department
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Loading departments...
          </div>
        ) : departments.length === 0 ? (
          <div className="empty-state">
            <Building2 className="empty-state-icon" />
            <div className="empty-state-title">No departments configured</div>
            <p className="empty-state-desc">Create your organization's first department using the button above.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department Name</th>
                  <th>Code</th>
                  <th>Department Manager</th>
                  <th>Active Headcount</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((d) => (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 600 }}>{d.name}</td>
                    <td>
                      <span style={{
                        padding: '0.2rem 0.55rem',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: '#f1f5f9',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--color-secondary)'
                      }}>
                        {d.code}
                      </span>
                    </td>
                    <td>{d.manager?.name || 'Unassigned Lead'}</td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                        <Users size={14} color="var(--color-secondary)" /> {d.employee_count || 0} employees
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        onClick={() => openEditModal(d)}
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

      {/* Add / Edit Department Modal */}
      {modalMode && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">
                {modalMode === 'add' ? 'Create New Department' : `Edit Department: ${targetDept?.name}`}
              </h3>
              <button onClick={closeModal} className="modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Department Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Product Engineering"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Department Code *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. ENG"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Assigned Department Manager</label>
                  <select
                    className="form-select"
                    value={formData.manager_id}
                    onChange={(e) => setFormData({ ...formData, manager_id: e.target.value })}
                  >
                    <option value="">No Manager Assigned</option>
                    {managers.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  {saving ? 'Saving...' : modalMode === 'add' ? 'Create Department' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentManagementPage;
