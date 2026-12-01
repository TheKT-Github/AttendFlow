import api from './api';

export const escalationService = {
  getEscalations: async () => {
    const response = await api.get('/escalations');
    return response.data;
  },

  manualEscalate: async (leaveId, reason) => {
    const response = await api.post(`/escalations/${leaveId}/manual`, { reason });
    return response.data;
  },

  getHistory: async (leaveId) => {
    const response = await api.get(`/escalations/${leaveId}/history`);
    return response.data;
  },

  triggerCheck: async () => {
    const response = await api.post('/escalations/trigger-check');
    return response.data;
  }
};
