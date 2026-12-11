import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../models/User.js';
import { getBootstrapToken } from '../config/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { signAuthToken } from '../utils/generateToken.js';

const BCRYPT_SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;
const BOOTSTRAP_LOCK_COLLECTION = 'bootstrap_locks';
const BOOTSTRAP_LOCK_ID = 'initial_admin_bootstrap';

// Precomputed bcrypt hash used to equalize timing when login email does not exist
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKxGhu5Z.2m6jJ0L2y3G7V3T8S4w6zG2qG8e2';

/**
 * Strip sensitive internal fields before exposing user data in API responses or req.user.
 */
export function sanitizeUser(userDoc) {
  if (!userDoc) {
    return null;
  }

  return {
    id: String(userDoc._id),
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
    isActive: userDoc.isActive,
    createdAt: userDoc.createdAt,
    updatedAt: userDoc.updatedAt,
  };
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validatePasswordInput(password) {
  if (
    typeof password !== 'string' ||
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new ApiError(
      400,
      `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters`,
      'VALIDATION_ERROR'
    );
  }
}

function verifyBootstrapSecret(providedToken, expectedToken) {
  if (
    typeof providedToken !== 'string' ||
    providedToken.trim() === '' ||
    !expectedToken
  ) {
    return false;
  }

  const providedBuf = Buffer.from(providedToken.trim(), 'utf8');
  const expectedBuf = Buffer.from(expectedToken, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function createUserRecord({ name, email, password, role }) {
  const normalizedEmail = normalizeEmail(email);
  validatePasswordInput(password);

  const existing = await User.exists({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'Email address is already registered', 'CONFLICT');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    name,
    email: normalizedEmail,
    password: passwordHash,
    role,
    isActive: true,
  });

  return user;
}

/**
 * Public self-registration. Strictly forces role to 'Sales Representative' and rejects
 * attempts to self-assign privileged roles.
 */
export async function registerPublicUser({ name, email, password, role }) {
  if (role !== undefined && role !== 'Sales Representative') {
    throw new ApiError(
      403,
      'Public registration cannot assign privileged roles',
      'FORBIDDEN'
    );
  }

  const user = await createUserRecord({
    name,
    email,
    password,
    role: 'Sales Representative',
  });

  const token = signAuthToken(user);
  return { user: sanitizeUser(user), token };
}

/**
 * One-time secure initial Admin bootstrap guarded by ADMIN_BOOTSTRAP_TOKEN
 * and an atomic MongoDB lock to prevent concurrent first-user race conditions.
 */
export async function bootstrapInitialAdmin(
  { name, email, password },
  providedBootstrapToken
) {
  const expectedToken = getBootstrapToken();
  if (!expectedToken) {
    throw new ApiError(
      403,
      'Administrator bootstrap is disabled',
      'BOOTSTRAP_DISABLED'
    );
  }

  if (!verifyBootstrapSecret(providedBootstrapToken, expectedToken)) {
    throw new ApiError(
      403,
      'Invalid administrator bootstrap token',
      'FORBIDDEN'
    );
  }

  const existingAdmin = await User.exists({ role: 'Admin' });
  if (existingAdmin) {
    throw new ApiError(
      409,
      'Initial administrator already exists',
      'CONFLICT'
    );
  }

  const lockCollection = mongoose.connection.collection(BOOTSTRAP_LOCK_COLLECTION);
  try {
    await lockCollection.insertOne({
      _id: BOOTSTRAP_LOCK_ID,
      createdAt: new Date(),
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(
        409,
        'Initial administrator bootstrap is already completed or in progress',
        'CONFLICT'
      );
    }
    throw error;
  }

  try {
    const adminStillMissing = !(await User.exists({ role: 'Admin' }));
    if (!adminStillMissing) {
      throw new ApiError(
        409,
        'Initial administrator already exists',
        'CONFLICT'
      );
    }

    const adminUser = await createUserRecord({
      name,
      email,
      password,
      role: 'Admin',
    });

    const token = signAuthToken(adminUser);
    return { user: sanitizeUser(adminUser), token };
  } catch (error) {
    await lockCollection.deleteOne({ _id: BOOTSTRAP_LOCK_ID }).catch(() => {});
    throw error;
  }
}

/**
 * Admin-only user creation allowing assignment of any approved MarketPulse role.
 */
export async function createUserAsAdmin({ name, email, password, role }) {
  if (!USER_ROLES.includes(role)) {
    throw new ApiError(
      400,
      `Role must be one of: ${USER_ROLES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  const user = await createUserRecord({ name, email, password, role });
  return { user: sanitizeUser(user) };
}

/**
 * Authenticate a user by normalized email and bcrypt password comparison.
 */
export async function loginUser({ email, password }) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || typeof password !== 'string' || password.length === 0) {
    throw new ApiError(400, 'Email and password are required', 'VALIDATION_ERROR');
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'User account is inactive', 'ACCOUNT_INACTIVE');
  }

  const token = signAuthToken(user);
  return { user: sanitizeUser(user), token };
}

/**
 * Retrieve the currently authenticated user's safe profile.
 */
export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(401, 'Authenticated user not found', 'UNAUTHORIZED');
  }
  if (!user.isActive) {
    throw new ApiError(401, 'User account is inactive', 'ACCOUNT_INACTIVE');
  }
  return sanitizeUser(user);
}
