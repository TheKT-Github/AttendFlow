import api from './api';

export const leaveService = {
  // Pre-validate leave without submitting (Signature Feature 06)
  validateLeave: async (leaveData) => {
    const response = await api.post('/leaves/validate', leaveData);
    return response.data;
  },

  // Submit leave application
  applyLeave: async (leaveData) => {
    const response = await api.post('/leaves', leaveData);
    return response.data;
  },

  // List leaves with optional filters (status, leave_type, scope: 'my' | 'team' | 'all')
  getLeaves: async (params = {}) => {
    const response = await api.get('/leaves', { params });
    return response.data;
  },

  // Get detailed single leave including audit timeline and escalation history
  getLeaveDetails: async (leaveId) => {
    const response = await api.get(`/leaves/${leaveId}`);
    return response.data;
  },

  // Cancel an eligible pending leave request
  cancelLeave: async (leaveId) => {
    const response = await api.put(`/leaves/${leaveId}/cancel`);
    return response.data;
  },

  // Get active leave policy and holiday calendar
  getPolicies: async () => {
    const response = await api.get('/policies');
    return response.data;
  }
};
