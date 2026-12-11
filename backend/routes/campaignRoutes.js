import { Router } from 'express';
import {
  associateCampaignAccountsHandler,
  createCampaignHandler,
  getCampaignAccountsHandler,
  getCampaignByIdHandler,
  getCampaignMatchingCompaniesHandler,
  getCampaignPerformanceHandler,
  listCampaignsHandler,
  previewMatchingCompaniesHandler,
  removeCampaignAccountHandler,
  updateCampaignHandler,
  updateCampaignStatusHandler,
} from '../controllers/campaignController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  validateObjectId,
  validateRequest,
} from '../middleware/validateMiddleware.js';
import { CAMPAIGN_STATUSES } from '../utils/crmConstants.js';

const router = Router();

const campaignBodyValidation = (isCreate) =>
  validateRequest({
    body: {
      name: {
        required: isCreate,
        type: 'string',
        minLength: 2,
        maxLength: 150,
      },
      description: { required: false, type: 'string', maxLength: 1000 },
      targetIndustry: { required: false, type: 'string', maxLength: 100 },
      targetLocation: { required: false, type: 'string', maxLength: 150 },
      targetCompanySize: { required: false, type: 'string', maxLength: 50 },
      minimumIntentScore: { required: false, type: 'number', min: 0, max: 100 },
      startDate: { required: false, type: 'date' },
      endDate: { required: false, type: 'date' },
      status: { required: false, type: 'string', enum: CAMPAIGN_STATUSES },
    },
  });

const campaignStatusValidation = validateRequest({
  body: {
    status: {
      required: true,
      type: 'string',
      enum: CAMPAIGN_STATUSES,
    },
  },
});

router.use(authenticate);
router.use(authorizeRoles('Admin', 'Marketing Manager'));

// Registered before /:id so preview-matches is not matched as an ObjectId
router.get('/preview-matches', previewMatchingCompaniesHandler);

router.get('/', listCampaignsHandler);
router.post('/', campaignBodyValidation(true), createCampaignHandler);

router.get('/:id', validateObjectId('id'), getCampaignByIdHandler);
router.put(
  '/:id',
  validateObjectId('id'),
  campaignBodyValidation(false),
  updateCampaignHandler
);
router.patch(
  '/:id/status',
  validateObjectId('id'),
  campaignStatusValidation,
  updateCampaignStatusHandler
);

router.get(
  '/:id/matching-companies',
  validateObjectId('id'),
  getCampaignMatchingCompaniesHandler
);
router.get('/:id/accounts', validateObjectId('id'), getCampaignAccountsHandler);
router.post(
  '/:id/accounts',
  validateObjectId('id'),
  associateCampaignAccountsHandler
);
router.delete(
  '/:id/accounts/:companyId',
  validateObjectId('id'),
  validateObjectId('companyId'),
  removeCampaignAccountHandler
);
router.get(
  '/:id/performance',
  validateObjectId('id'),
  getCampaignPerformanceHandler
);

export default router;
