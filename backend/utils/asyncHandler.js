/**
 * Wrap an async Express route or middleware function and forward rejections to next(err).
 */
export function asyncHandler(fn) {
  return function asyncWrappedHandler(req, res, next) {
    return Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default asyncHandler;
