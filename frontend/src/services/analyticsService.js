import api from './api';

export const analyticsService = {
  getOverview: async (params = {}) => {
    const response = await api.get('/analytics/overview', { params });
    return response.data;
  },

  getLeaveTrends: async () => {
    const response = await api.get('/analytics/leave-trends');
    return response.data;
  },

  getDepartments: async () => {
    const response = await api.get('/analytics/departments');
    return response.data;
  }
};
