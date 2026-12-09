const DEFAULT_ERROR_CODES = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION_ERROR',
  500: 'INTERNAL_SERVER_ERROR',
};

/**
 * Operational API error with explicit HTTP status code, machine-readable code, and optional details.
 */
export class ApiError extends Error {
  constructor(statusCode = 500, message = 'Internal server error', code, details) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code || DEFAULT_ERROR_CODES[statusCode] || 'INTERNAL_SERVER_ERROR';
    if (details !== undefined) {
      this.details = details;
    }
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export default ApiError;
