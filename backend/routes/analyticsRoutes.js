import { Router } from 'express';
import { getDashboardAnalyticsHandler } from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get(
  '/dashboard',
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  getDashboardAnalyticsHandler
);

export default router;
