import { Router } from 'express';
import {
  issueDemoTokenHandler,
  listActivitiesHandler,
  listDemoCompaniesHandler,
  recordActivityHandler,
} from '../controllers/activityController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ACTIVITY_EVENT_TYPES } from '../utils/crmConstants.js';

const router = Router();

const demoTokenValidation = validateRequest({
  body: {
    demoKey: {
      required: true,
      type: 'string',
      minLength: 1,
      maxLength: 80,
    },
  },
});

const recordActivityValidation = validateRequest({
  body: {
    companyToken: {
      required: true,
      type: 'string',
      minLength: 10,
      maxLength: 1024,
    },
    visitorId: {
      required: true,
      type: 'string',
      minLength: 1,
      maxLength: 120,
    },
    sessionId: {
      required: true,
      type: 'string',
      minLength: 1,
      maxLength: 120,
    },
    eventType: {
      required: true,
      type: 'string',
      enum: ACTIVITY_EVENT_TYPES,
    },
    page: {
      required: true,
      type: 'string',
      minLength: 1,
      maxLength: 200,
    },
    eventMetadata: {
      required: true,
      type: 'object',
      message: 'eventMetadata must be a plain JSON object',
    },
    idempotencyKey: {
      required: true,
      type: 'string',
      minLength: 4,
      maxLength: 160,
    },
    timestamp: {
      required: false,
      type: 'date',
    },
  },
});

// Public demonstration ERP tracking endpoints
router.get('/demo/companies', listDemoCompaniesHandler);
router.post('/demo/token', demoTokenValidation, issueDemoTokenHandler);
router.post('/', recordActivityValidation, recordActivityHandler);

// Authenticated MarketPulse activity history endpoint
router.get(
  '/',
  authenticate,
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  listActivitiesHandler
);

export default router;
