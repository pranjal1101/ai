import api from './api';

/**
 * Fetch and validate backend service health status from GET /api/health.
 */
export async function fetchBackendHealth() {
  const response = await api.get('/health');
  const payload = response.data;

  if (!payload || payload.success !== true || !payload.data?.status) {
    const error = new Error(
      'Received an invalid health-check response from the backend.'
    );
    error.isInvalidHealthPayload = true;
    throw error;
  }

  return payload;
}
