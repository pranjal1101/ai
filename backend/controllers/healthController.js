/**
 * Return basic service health status for liveness checks.
 */
export function getHealthStatus(req, res) {
  res.status(200).json({
    success: true,
    message: 'MarketPulse backend is running',
    data: {
      status: 'healthy',
    },
  });
}
