import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Enforce role-based access control on authenticated routes.
 */
export function authorizeRoles(...allowedRoles) {
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          'You do not have permission to perform this action',
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
}

/**
 * Enforce record-level authorization using an async or sync policy evaluator.
 * The evaluator receives (req) and should return a boolean (or throw ApiError, e.g. 404).
 */
export function authorizeRecord(policyEvaluator) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const allowed = await policyEvaluator(req);
    if (!allowed) {
      throw new ApiError(
        403,
        'You do not have permission to access this resource',
        'FORBIDDEN'
      );
    }

    next();
  });
}

export default authorizeRoles;
