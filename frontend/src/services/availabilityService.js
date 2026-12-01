import api from './api';

export const availabilityService = {
  getDepartmentAvailability: async (params = {}) => {
    const response = await api.get('/availability/department', { params });
    return response.data;
  },

  getTeamAbsences: async (params = {}) => {
    const response = await api.get('/availability/team', { params });
    return response.data;
  }
};
