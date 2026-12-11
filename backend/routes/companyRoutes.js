import { Router } from 'express';
import { getCompanyActivitiesHandler } from '../controllers/activityController.js';
import {
  archiveCompanyHandler,
  createCompanyHandler,
  getCompanyByIdHandler,
  getCompanyIntentScoreHandler,
  listCompaniesHandler,
  recalculateCompanyIntentScoreHandler,
  updateCompanyHandler,
} from '../controllers/companyController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  validateObjectId,
  validateRequest,
} from '../middleware/validateMiddleware.js';
import { COMPANY_STATUSES } from '../utils/crmConstants.js';

const router = Router();

const companyBodyValidation = (isCreate) =>
  validateRequest({
    body: {
      name: {
        required: isCreate,
        type: 'string',
        minLength: 2,
        maxLength: 150,
      },
      website: { required: false, type: 'string', maxLength: 255 },
      industry: { required: false, type: 'string', maxLength: 100 },
      location: { required: false, type: 'string', maxLength: 150 },
      employeeCount: { required: false, type: 'number', min: 0 },
      annualRevenue: { required: false, type: 'number', min: 0 },
      companySize: { required: false, type: 'string', maxLength: 50 },
      status: { required: false, type: 'string', enum: COMPANY_STATUSES },
    },
  });

router.use(authenticate);

router.get(
  '/',
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  listCompaniesHandler
);

router.post('/', authorizeRoles('Admin'), companyBodyValidation(true), createCompanyHandler);

router.get(
  '/:id/activities',
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  validateObjectId('id'),
  getCompanyActivitiesHandler
);

router.get(
  '/:id/intent-score',
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  validateObjectId('id'),
  getCompanyIntentScoreHandler
);

router.post(
  '/:id/intent-score/recalculate',
  authorizeRoles('Admin'),
  validateObjectId('id'),
  recalculateCompanyIntentScoreHandler
);

router.get(
  '/:id',
  authorizeRoles(
    'Admin',
    'Sales Manager',
    'Sales Representative',
    'Marketing Manager'
  ),
  validateObjectId('id'),
  getCompanyByIdHandler
);

router.put(
  '/:id',
  authorizeRoles('Admin'),
  validateObjectId('id'),
  companyBodyValidation(false),
  updateCompanyHandler
);

router.delete(
  '/:id',
  authorizeRoles('Admin'),
  validateObjectId('id'),
  archiveCompanyHandler
);

export default router;
