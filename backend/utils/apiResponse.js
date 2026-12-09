/**
 * Send a standardized JSON success response matching the API response convention.
 */
export function sendSuccess(
  res,
  { statusCode = 200, message = 'Success', data = null } = {}
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export default sendSuccess;
