import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotificationsHandler = asyncHandler(async (req, res) => {
  const result = await listUserNotifications(req.user, req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notifications retrieved successfully',
    data: result,
  });
});

export const markNotificationReadHandler = asyncHandler(async (req, res) => {
  const result = await markNotificationRead(req.user, req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notification marked as read',
    data: result,
  });
});

export const markAllNotificationsReadHandler = asyncHandler(
  async (req, res) => {
    const result = await markAllNotificationsRead(req.user);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'All notifications marked as read',
      data: result,
    });
  }
);
