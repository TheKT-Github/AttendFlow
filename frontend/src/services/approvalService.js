import api from './api';

export const approvalService = {
  getPendingApprovals: async () => {
    const response = await api.get('/approvals/pending');
    return response.data;
  },

  approveLeave: async (leaveId, comments = '') => {
    const response = await api.post(`/approvals/${leaveId}/approve`, { comments });
    return response.data;
  },

  rejectLeave: async (leaveId, comments) => {
    const response = await api.post(`/approvals/${leaveId}/reject`, { comments });
    return response.data;
  },

  getStaffingImpact: async (leaveId) => {
    const response = await api.get(`/approvals/${leaveId}/staffing-impact`);
    return response.data;
  }
};
