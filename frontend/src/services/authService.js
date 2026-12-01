import api from './api';

export const authService = {
  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    if (response.data && response.data.access_token) {
      localStorage.setItem('attendflow_token', response.data.access_token);
      localStorage.setItem('attendflow_user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  getProfile: async () => {
    const response = await api.get('/auth/me');
    if (response.data && response.data.user) {
      localStorage.setItem('attendflow_user', JSON.stringify(response.data.user));
    }
    return response.data.user;
  },

  logout: () => {
    localStorage.removeItem('attendflow_token');
    localStorage.removeItem('attendflow_user');
  },

  getCurrentUser: () => {
    const userStr = localStorage.getItem('attendflow_user');
    return userStr ? JSON.parse(userStr) : null;
  },

  getToken: () => {
    return localStorage.getItem('attendflow_token');
  }
};
