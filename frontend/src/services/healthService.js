import api from './api';

/**
 * Fetch backend service health status from GET /api/health.
 */
export async function fetchBackendHealth() {
  const response = await api.get('/health');
  return response.data;
}
