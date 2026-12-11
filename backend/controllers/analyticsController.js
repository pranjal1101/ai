import { getDashboardAnalytics } from '../services/analyticsService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboardAnalyticsHandler = asyncHandler(async (req, res) => {
  const analytics = await getDashboardAnalytics(req.user);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Dashboard analytics retrieved successfully',
    data: analytics,
  });
});
