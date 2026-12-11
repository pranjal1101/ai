import {
  getCompanyActivities,
  issueDemoCompanySessionToken,
  listActivities,
  listDemoCompanies,
  recordActivity,
} from '../services/activityService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listDemoCompaniesHandler = asyncHandler(async (_req, res) => {
  const companies = await listDemoCompanies();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Demonstration companies retrieved successfully',
    data: { companies },
  });
});

export const issueDemoTokenHandler = asyncHandler(async (req, res) => {
  const result = await issueDemoCompanySessionToken(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Demonstration company token issued successfully',
    data: result,
  });
});

export const recordActivityHandler = asyncHandler(async (req, res) => {
  const { activity, duplicate } = await recordActivity(req.body);

  return sendSuccess(res, {
    statusCode: duplicate ? 200 : 201,
    message: duplicate
      ? 'Duplicate activity ignored'
      : 'Activity recorded successfully',
    data: { activity, duplicate },
  });
});

export const listActivitiesHandler = asyncHandler(async (req, res) => {
  const result = await listActivities(req.user, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Activities retrieved successfully',
    data: result,
  });
});

export const getCompanyActivitiesHandler = asyncHandler(async (req, res) => {
  const result = await getCompanyActivities(req.user, req.params.id, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company activity history retrieved successfully',
    data: result,
  });
});
