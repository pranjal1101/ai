import { Router } from 'express';
import {
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validateObjectId } from '../middleware/validateMiddleware.js';

const router = Router();

router.use(authenticate);
router.use(
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  )
);

router.get('/', listNotificationsHandler);
router.patch('/read-all', markAllNotificationsReadHandler);
router.patch('/:id/read', validateObjectId('id'), markNotificationReadHandler);

export default router;
