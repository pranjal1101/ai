import { Router } from 'express';
import {
  bootstrapAdmin,
  createUser,
  getMe,
  login,
  logout,
  register,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { USER_ROLES } from '../models/User.js';
import { bootstrapRateLimit, loginIpRateLimit, loginRateLimit, registrationIpRateLimit, registrationRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

const registerValidation = validateRequest({
  body: {
    name: { required: true, type: 'string', minLength: 2, maxLength: 100 },
    email: { required: true, type: 'email', maxLength: 254 },
    password: { required: true, type: 'string', trim: false, minLength: 8, maxLength: 72 },
  },
});

const loginValidation = validateRequest({
  body: {
    email: { required: true, type: 'email', maxLength: 254 },
    password: { required: true, type: 'string', trim: false, minLength: 1, maxLength: 72 },
  },
});

const adminCreateUserValidation = validateRequest({
  body: {
    name: { required: true, type: 'string', minLength: 2, maxLength: 100 },
    email: { required: true, type: 'email', maxLength: 254 },
    password: { required: true, type: 'string', trim: false, minLength: 8, maxLength: 72 },
    role: { required: true, type: 'string', enum: USER_ROLES },
  },
});

router.post('/register', registrationIpRateLimit, registrationRateLimit, registerValidation, register);
router.post('/bootstrap-admin', bootstrapRateLimit, registerValidation, bootstrapAdmin);
router.post(
  '/users',
  authenticate,
  authorizeRoles('Admin'),
  adminCreateUserValidation,
  createUser
);
router.post('/login', loginIpRateLimit, loginRateLimit, loginValidation, login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);

export default router;
