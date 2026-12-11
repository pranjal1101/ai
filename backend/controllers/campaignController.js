import {
  associateCampaignAccounts,
  createCampaign,
  getCampaignAccounts,
  getCampaignById,
  getCampaignMatchingCompanies,
  getCampaignPerformance,
  listCampaigns,
  previewMatchingCompanies,
  removeCampaignAccount,
  updateCampaign,
  updateCampaignStatus,
} from '../services/campaignService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createCampaignHandler = asyncHandler(async (req, res) => {
  const campaign = await createCampaign(req.user, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Campaign created successfully',
    data: { campaign },
  });
});

export const listCampaignsHandler = asyncHandler(async (req, res) => {
  const result = await listCampaigns(req.user, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Campaigns retrieved successfully',
    data: result,
  });
});

export const getCampaignByIdHandler = asyncHandler(async (req, res) => {
  const result = await getCampaignById(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Campaign retrieved successfully',
    data: result,
  });
});

export const updateCampaignHandler = asyncHandler(async (req, res) => {
  const campaign = await updateCampaign(req.user, req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Campaign updated successfully',
    data: { campaign },
  });
});

export const updateCampaignStatusHandler = asyncHandler(async (req, res) => {
  const campaign = await updateCampaignStatus(
    req.user,
    req.params.id,
    req.body.status
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Campaign status updated successfully',
    data: { campaign },
  });
});

export const previewMatchingCompaniesHandler = asyncHandler(async (req, res) => {
  const result = await previewMatchingCompanies(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Matching companies retrieved successfully',
    data: result,
  });
});

export const getCampaignMatchingCompaniesHandler = asyncHandler(
  async (req, res) => {
    const result = await getCampaignMatchingCompanies(
      req.user,
      req.params.id,
      req.query
    );

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Campaign matching companies retrieved successfully',
      data: result,
    });
  }
);

export const getCampaignAccountsHandler = asyncHandler(async (req, res) => {
  const associatedCompanies = await getCampaignAccounts(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Campaign associated companies retrieved successfully',
    data: { associatedCompanies },
  });
});

export const associateCampaignAccountsHandler = asyncHandler(
  async (req, res) => {
    const result = await associateCampaignAccounts(
      req.user,
      req.params.id,
      req.body
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Companies associated with campaign successfully',
      data: result,
    });
  }
);

export const removeCampaignAccountHandler = asyncHandler(async (req, res) => {
  const result = await removeCampaignAccount(
    req.user,
    req.params.id,
    req.params.companyId
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company removed from campaign successfully',
    data: result,
  });
});

export const getCampaignPerformanceHandler = asyncHandler(async (req, res) => {
  const performance = await getCampaignPerformance(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Campaign performance retrieved successfully',
    data: { performance },
  });
});
