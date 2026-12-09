import { ApiError } from '../utils/ApiError.js';

function sanitizeErrorText(text) {
  if (typeof text !== 'string') {
    return 'Internal server error';
  }
  return text.replace(/\/\/[^@/\s]+@/g, '//***@');
}

function normalizeError(err) {
  if (err instanceof ApiError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
      isOperational: true,
    };
  }

  // Malformed JSON payload from express.json()
  if (
    err?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && err.status === 400 && 'body' in err)
  ) {
    return {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Invalid JSON payload',
      isOperational: true,
    };
  }

  // Mongoose schema validation error
  if (err?.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((fieldError) => ({
      field: fieldError.path,
      message: fieldError.message,
    }));
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details,
      isOperational: true,
    };
  }

  // Mongoose invalid ObjectId / type cast error
  if (err?.name === 'CastError') {
    return {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: `Invalid ${err.path || 'identifier'} format`,
      details: [{ field: err.path || 'id', message: `Invalid ${err.path || 'value'}` }],
      isOperational: true,
    };
  }

  // MongoDB duplicate key error
  const mongoCode = err?.code ?? err?.cause?.code;
  if (mongoCode === 11000) {
    const keySource = err.keyPattern || err.keyValue || err.cause?.keyPattern || {};
    const duplicateFields = Object.keys(keySource);
    const fieldLabel = duplicateFields.length > 0 ? duplicateFields.join(', ') : 'field';
    return {
      statusCode: 409,
      code: 'CONFLICT',
      message: `Duplicate value for ${fieldLabel}`,
      ...(duplicateFields.length > 0
        ? {
            details: duplicateFields.map((field) => ({
              field,
              message: `${field} already exists`,
            })),
          }
        : {}),
      isOperational: true,
    };
  }

  const statusCode = Number.isInteger(err?.statusCode)
    ? err.statusCode
    : Number.isInteger(err?.status)
      ? err.status
      : 500;

  return {
    statusCode,
    code:
      statusCode === 400
        ? 'BAD_REQUEST'
        : statusCode === 403
          ? 'FORBIDDEN'
          : statusCode === 404
            ? 'NOT_FOUND'
            : statusCode === 409
              ? 'CONFLICT'
              : 'INTERNAL_SERVER_ERROR',
    message: sanitizeErrorText(err?.message || 'Internal server error'),
    isOperational: statusCode < 500,
  };
}

/**
 * Handle requests to undefined routes.
 */
export function notFoundHandler(req, res, next) {
  next(
    new ApiError(
      404,
      `Route not found: ${req.method} ${req.originalUrl}`,
      'NOT_FOUND'
    )
  );
}

/**
 * Centralized error-handling middleware returning standardized JSON responses.
 */
export function errorHandler(err, req, res, _next) {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const normalized = normalizeError(err);

  const responseMessage =
    !isDevelopment && normalized.statusCode >= 500 && !normalized.isOperational
      ? 'Internal server error'
      : normalized.message;

  res.status(normalized.statusCode).json({
    success: false,
    message: responseMessage,
    error: {
      code: normalized.code,
      ...(normalized.details !== undefined ? { details: normalized.details } : {}),
      ...(isDevelopment && err?.stack ? { stack: sanitizeErrorText(err.stack) } : {}),
    },
  });
}
