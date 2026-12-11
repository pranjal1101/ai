import { Router } from 'express';
import {
  assignTaskHandler,
  createTaskHandler,
  getTaskByIdHandler,
  listEligibleTaskAssigneesHandler,
  listTasksHandler,
  updateTaskHandler,
  updateTaskStatusHandler,
} from '../controllers/taskController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  validateObjectId,
  validateRequest,
} from '../middleware/validateMiddleware.js';
import { TASK_STATUSES } from '../utils/crmConstants.js';

const router = Router();

const taskCreateValidation = validateRequest({
  body: {
    title: { required: true, type: 'string', minLength: 2, maxLength: 160 },
    description: { required: false, type: 'string', maxLength: 2000 },
    assignedTo: {
      required: false,
      type: 'objectId',
      message: 'assignedTo must be a valid ObjectId',
    },
    companyId: {
      required: false,
      type: 'objectId',
      message: 'companyId must be a valid ObjectId',
    },
    leadId: {
      required: false,
      type: 'objectId',
      message: 'leadId must be a valid ObjectId',
    },
    dueDate: { required: false, type: 'date' },
    status: { required: false, type: 'string', enum: TASK_STATUSES },
  },
});

const taskUpdateValidation = validateRequest({
  body: {
    title: { required: false, type: 'string', minLength: 2, maxLength: 160 },
    description: { required: false, type: 'string', maxLength: 2000 },
    assignedTo: {
      required: false,
      type: 'objectId',
      message: 'assignedTo must be a valid ObjectId',
    },
    companyId: {
      required: false,
      type: 'objectId',
      message: 'companyId must be a valid ObjectId',
    },
    leadId: {
      required: false,
      type: 'objectId',
      message: 'leadId must be a valid ObjectId',
    },
    dueDate: { required: false, type: 'date' },
    status: { required: false, type: 'string', enum: TASK_STATUSES },
  },
});

const assignTaskValidation = validateRequest({
  body: {
    assignedTo: {
      required: true,
      type: 'objectId',
      message: 'assignedTo must be a valid ObjectId',
    },
  },
});

const taskStatusValidation = validateRequest({
  body: {
    status: { required: true, type: 'string', enum: TASK_STATUSES },
  },
});

router.use(authenticate);

// Registered before /:id so 'assignees' is not matched as an ObjectId
router.get(
  '/assignees',
  authorizeRoles('Admin'),
  listEligibleTaskAssigneesHandler
);

router.get(
  '/',
  authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'),
  listTasksHandler
);

router.post(
  '/',
  authorizeRoles('Admin', 'Sales Representative'),
  taskCreateValidation,
  createTaskHandler
);

router.get(
  '/:id',
  authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'),
  validateObjectId('id'),
  getTaskByIdHandler
);

router.put(
  '/:id',
  authorizeRoles('Admin', 'Sales Representative'),
  validateObjectId('id'),
  taskUpdateValidation,
  updateTaskHandler
);

router.patch(
  '/:id/assign',
  authorizeRoles('Admin'),
  validateObjectId('id'),
  assignTaskValidation,
  assignTaskHandler
);

router.patch(
  '/:id/status',
  authorizeRoles('Admin', 'Sales Representative'),
  validateObjectId('id'),
  taskStatusValidation,
  updateTaskStatusHandler
);

export default router;
