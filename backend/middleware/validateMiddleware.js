import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isMissing(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '')
  );
}

function validateType(value, type, source) {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      if (typeof value === 'number') {
        return Number.isFinite(value);
      }
      if (source === 'query' && typeof value === 'string' && value.trim() !== '') {
        return Number.isFinite(Number(value));
      }
      return false;
    case 'boolean':
      if (typeof value === 'boolean') {
        return true;
      }
      if (source === 'query') {
        return value === 'true' || value === 'false';
      }
      return false;
    case 'array':
      return Array.isArray(value);
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'objectId':
      return (
        typeof value === 'string' &&
        OBJECT_ID_REGEX.test(value) &&
        mongoose.isValidObjectId(value)
      );
    case 'email':
      return typeof value === 'string' && EMAIL_REGEX.test(value.trim());
    case 'date': {
      if (value instanceof Date) {
        return !Number.isNaN(value.getTime());
      }
      if (typeof value === 'string' || typeof value === 'number') {
        return !Number.isNaN(new Date(value).getTime());
      }
      return false;
    }
    default:
      return true;
  }
}

function validateSection(data, schema, source, errors) {
  const payload = data && typeof data === 'object' ? data : {};

  for (const [field, rules] of Object.entries(schema)) {
    const value = payload[field];
    const missing = isMissing(value);

    if (rules.required && missing) {
      errors.push({
        location: source,
        field,
        message: rules.message || `${field} is required`,
      });
      continue;
    }

    if (value === undefined || value === null) {
      continue;
    }

    if (rules.type && !validateType(value, rules.type, source)) {
      errors.push({
        location: source,
        field,
        message: rules.message || `${field} must be a valid ${rules.type}`,
      });
      continue;
    }

    if (typeof value === 'string') {
      const candidate = rules.trim === false ? value : value.trim();
      if (rules.minLength !== undefined && candidate.length < rules.minLength) {
        errors.push({
          location: source,
          field,
          message: `${field} must be at least ${rules.minLength} characters`,
        });
      }
      if (rules.maxLength !== undefined && candidate.length > rules.maxLength) {
        errors.push({
          location: source,
          field,
          message: `${field} must be at most ${rules.maxLength} characters`,
        });
      }
    }

    if (rules.type === 'number') {
      const numeric = typeof value === 'number' ? value : Number(value);
      if (rules.min !== undefined && numeric < rules.min) {
        errors.push({
          location: source,
          field,
          message: `${field} must be at least ${rules.min}`,
        });
      }
      if (rules.max !== undefined && numeric > rules.max) {
        errors.push({
          location: source,
          field,
          message: `${field} must be at most ${rules.max}`,
        });
      }
    }

    if (Array.isArray(rules.enum) && !rules.enum.includes(value)) {
      errors.push({
        location: source,
        field,
        message: `${field} must be one of: ${rules.enum.join(', ')}`,
      });
    }

    if (typeof rules.custom === 'function') {
      const customError = rules.custom(value, payload);
      if (customError) {
        errors.push({
          location: source,
          field,
          message: typeof customError === 'string' ? customError : `${field} is invalid`,
        });
      }
    }
  }
}

/**
 * Validate request body, query, and/or params against declarative zero-dependency rules.
 */
export function validateRequest(schemas = {}) {
  return function requestValidator(req, _res, next) {
    const errors = [];

    for (const source of ['params', 'query', 'body']) {
      if (schemas[source]) {
        validateSection(req[source], schemas[source], source, errors);
      }
    }

    if (errors.length > 0) {
      return next(
        new ApiError(400, 'Request validation failed', 'VALIDATION_ERROR', errors)
      );
    }

    return next();
  };
}

/**
 * Validate that a specific route parameter, query param, or body field is a valid MongoDB ObjectId.
 */
export function validateObjectId(field = 'id', source = 'params') {
  return validateRequest({
    [source]: {
      [field]: {
        required: true,
        type: 'objectId',
        message: `${field} must be a valid ObjectId`,
      },
    },
  });
}

export default validateRequest;
