import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getJwtConfig,
} from '../config/auth.js';
import {
  bootstrapInitialAdmin,
  createUserAsAdmin,
  getCurrentUser,
  loginUser,
  registerPublicUser,
} from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function attachAuthCookie(res, token) {
  const { maxAgeMs } = getJwtConfig();
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...getAuthCookieOptions(),
    maxAge: maxAgeMs,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions());
}

/**
 * POST /api/auth/register — public self-registration (Sales Representative only).
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const { user, token } = await registerPublicUser({ name, email, password, role });

  attachAuthCookie(res, token);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Registration successful',
    data: { user },
  });
});

/**
 * POST /api/auth/bootstrap-admin — one-time initial Admin bootstrap guarded by ADMIN_BOOTSTRAP_TOKEN.
 */
export const bootstrapAdmin = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const bootstrapToken = req.headers['x-bootstrap-token'];

  const { user, token } = await bootstrapInitialAdmin(
    { name, email, password },
    bootstrapToken
  );

  attachAuthCookie(res, token);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Initial administrator created successfully',
    data: { user },
  });
});

/**
 * POST /api/auth/users — Admin-only endpoint to provision users with any approved role.
 */
export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const { user } = await createUserAsAdmin({ name, email, password, role });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'User created successfully',
    data: { user },
  });
});

/**
 * POST /api/auth/login — authenticate user and set HttpOnly JWT cookie.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token } = await loginUser({ email, password });

  attachAuthCookie(res, token);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful',
    data: { user },
  });
});

/**
 * POST /api/auth/logout — clear the browser HttpOnly authentication cookie.
 * Note: Stateless JWTs remain cryptographically valid until their exp claim expires.
 */
export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully',
    data: { loggedOut: true },
  });
});

/**
 * GET /api/auth/me — return the authenticated user's safe profile.
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Authenticated user retrieved successfully',
    data: { user },
  });
});
