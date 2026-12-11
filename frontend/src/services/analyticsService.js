import api from './api';

export async function fetchDashboardAnalytics() {
  const response = await api.get('/analytics/dashboard');
  return response.data;
}
