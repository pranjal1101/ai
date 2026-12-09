/**
 * Handle requests to undefined routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    error: {
      code: 'NOT_FOUND',
    },
  });
}

/**
 * Basic fallback error handler for unexpected server errors.
 */
export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const isDevelopment = process.env.NODE_ENV === 'development';

  res.status(statusCode).json({
    success: false,
    message:
      !isDevelopment && statusCode >= 500
        ? 'Internal server error'
        : err.message || 'Internal server error',
    error: {
      code:
        statusCode === 400
          ? 'BAD_REQUEST'
          : statusCode === 403
            ? 'FORBIDDEN'
            : statusCode === 404
              ? 'NOT_FOUND'
              : 'INTERNAL_SERVER_ERROR',
      ...(isDevelopment && err.stack ? { stack: err.stack } : {}),
    },
  });
}
