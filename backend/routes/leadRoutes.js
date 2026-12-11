import { Router } from 'express';
import {
  assignLeadHandler,
  createLeadHandler,
  getLeadByIdHandler,
  listEligibleAssigneesHandler,
  listLeadsHandler,
  updateLeadHandler,
  updateLeadStatusHandler,
} from '../controllers/leadController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  validateObjectId,
  validateRequest,
} from '../middleware/validateMiddleware.js';
import { LEAD_STATUSES } from '../utils/crmConstants.js';

const router = Router();

const leadCreateValidation = validateRequest({
  body: {
    title: { required: true, type: 'string', minLength: 2, maxLength: 150 },
    companyId: {
      required: true,
      type: 'objectId',
      message: 'companyId must be a valid ObjectId',
    },
    contactId: {
      required: false,
      type: 'objectId',
      message: 'contactId must be a valid ObjectId',
    },
    assignedTo: {
      required: false,
      type: 'objectId',
      message: 'assignedTo must be a valid ObjectId',
    },
    estimatedValue: { required: false, type: 'number', min: 0 },
    notes: { required: false, type: 'string', maxLength: 2000 },
  },
});

const leadUpdateValidation = validateRequest({
  body: {
    title: { required: false, type: 'string', minLength: 2, maxLength: 150 },
    companyId: {
      required: false,
      type: 'objectId',
      message: 'companyId must be a valid ObjectId',
    },
    contactId: {
      required: false,
      type: 'objectId',
      message: 'contactId must be a valid ObjectId',
    },
    estimatedValue: { required: false, type: 'number', min: 0 },
    notes: { required: false, type: 'string', maxLength: 2000 },
  },
});

const assignLeadValidation = validateRequest({
  body: {
    assignedTo: {
      required: true,
      type: 'objectId',
      message: 'assignedTo must be a valid ObjectId',
    },
  },
});

const leadStatusValidation = validateRequest({
  body: {
    status: { required: true, type: 'string', enum: LEAD_STATUSES },
    reason: { required: false, type: 'string', maxLength: 500 },
  },
});

router.use(authenticate);

// Registered before /:id so 'assignees' is not treated as an ObjectId param
router.get(
  '/assignees',
  authorizeRoles('Admin', 'Sales Manager'),
  listEligibleAssigneesHandler
);

router.get(
  '/',
  authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'),
  listLeadsHandler
);

router.post(
  '/',
  authorizeRoles('Admin', 'Sales Representative'),
  leadCreateValidation,
  createLeadHandler
);

router.get(
  '/:id',
  authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'),
  validateObjectId('id'),
  getLeadByIdHandler
);

router.put(
  '/:id',
  authorizeRoles('Admin', 'Sales Representative'),
  validateObjectId('id'),
  leadUpdateValidation,
  updateLeadHandler
);

router.patch(
  '/:id/assign',
  authorizeRoles('Admin', 'Sales Manager'),
  validateObjectId('id'),
  assignLeadValidation,
  assignLeadHandler
);

router.patch(
  '/:id/status',
  authorizeRoles('Admin', 'Sales Manager', 'Sales Representative'),
  validateObjectId('id'),
  leadStatusValidation,
  updateLeadStatusHandler
);

export default router;
