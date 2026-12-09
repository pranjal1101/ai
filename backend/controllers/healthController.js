import { sendSuccess } from '../utils/apiResponse.js';

/**
 * Return basic service health status for liveness checks.
 */
export function getHealthStatus(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'MarketPulse backend is running',
    data: {
      status: 'healthy',
    },
  });
}
