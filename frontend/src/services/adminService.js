import api from './api';

export const adminService = {
  // Employees
  getEmployees: async (params = {}) => {
    const response = await api.get('/employees', { params });
    return response.data;
  },

  createEmployee: async (employeeData) => {
    const response = await api.post('/employees', employeeData);
    return response.data;
  },

  updateEmployee: async (empId, updates) => {
    const response = await api.put(`/employees/${empId}`, updates);
    return response.data;
  },

  // Departments
  getDepartments: async () => {
    const response = await api.get('/departments');
    return response.data;
  },

  createDepartment: async (deptData) => {
    const response = await api.post('/departments', deptData);
    return response.data;
  },

  updateDepartment: async (deptId, updates) => {
    const response = await api.put(`/departments/${deptId}`, updates);
    return response.data;
  },

  // Policies & Holidays
  updatePolicy: async (policyUpdates) => {
    const response = await api.put('/policies', policyUpdates);
    return response.data;
  },

  addHoliday: async (holidayData) => {
    const response = await api.post('/policies/holidays', holidayData);
    return response.data;
  },

  deleteHoliday: async (holidayId) => {
    const response = await api.delete(`/policies/holidays/${holidayId}`);
    return response.data;
  },

  // Audit Logs
  getAuditLogs: async (params = {}) => {
    const response = await api.get('/audit-logs', { params });
    return response.data;
  }
};
