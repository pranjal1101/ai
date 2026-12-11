import mongoose from 'mongoose';
import { emitToUser } from '../config/socket.js';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Lead from '../models/Lead.js';
import Notification from '../models/Notification.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  NOTIFICATION_TYPES,
  TASK_FOLLOWUP_WINDOW_HOURS,
} from '../utils/crmConstants.js';
import { buildPaginationMeta, parsePagination } from '../utils/queryOptions.js';

const MS_PER_HOUR = 60 * 60 * 1000;

function extractRefId(val) {
  if (!val) {
    return null;
  }
  if (typeof val === 'object' && val._id) {
    return String(val._id);
  }
  return String(val.id || val);
}

export function serializeNotification(doc) {
  if (!doc) {
    return null;
  }
  return {
    _id: String(doc._id),
    userId: String(doc.userId),
    type: doc.type,
    message: doc.message,
    isRead: Boolean(doc.isRead),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/**
 * Persist a notification in MongoDB FIRST, then emit it to the recipient's
 * authenticated Socket.IO room. Duplicate eventKey writes (MongoDB 11000)
 * are treated as idempotent no-ops with zero duplicate Socket.IO emissions.
 */
export async function createAndEmitNotification({
  userId,
  type,
  message,
  eventKey,
}) {
  if (!userId || !mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, 'Valid notification userId is required', 'VALIDATION_ERROR');
  }
  if (!NOTIFICATION_TYPES.includes(type)) {
    throw new ApiError(
      400,
      `Notification type must be one of: ${NOTIFICATION_TYPES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  const trimmedMessage = typeof message === 'string' ? message.trim() : '';
  if (!trimmedMessage) {
    throw new ApiError(400, 'Notification message is required', 'VALIDATION_ERROR');
  }

  const cleanEventKey =
    typeof eventKey === 'string' && eventKey.trim() !== ''
      ? eventKey.trim()
      : undefined;

  if (cleanEventKey) {
    const existing = await Notification.findOne({
      userId,
      eventKey: cleanEventKey,
    });
    if (existing) {
      return {
        notification: serializeNotification(existing),
        created: false,
      };
    }
  }

  try {
    const created = await Notification.create({
      userId,
      type,
      message: trimmedMessage,
      isRead: false,
      ...(cleanEventKey ? { eventKey: cleanEventKey } : {}),
    });

    const serialized = serializeNotification(created);
    emitToUser(created.userId, 'notification:new', serialized);
    return {
      notification: serialized,
      created: true,
    };
  } catch (error) {
    const mongoCode = error?.code ?? error?.cause?.code;
    if (mongoCode === 11000 && cleanEventKey) {
      const existing = await Notification.findOne({
        userId,
        eventKey: cleanEventKey,
      });
      return {
        notification: serializeNotification(existing),
        created: false,
      };
    }
    throw error;
  }
}

async function filterActiveUserIds(candidateIds = []) {
  const uniqueIds = Array.from(
    new Set(
      candidateIds
        .map((id) => extractRefId(id))
        .filter((id) => id && mongoose.isValidObjectId(id))
    )
  );
  if (uniqueIds.length === 0) {
    return [];
  }
  const activeUsers = await User.find({
    _id: { $in: uniqueIds },
    isActive: true,
  })
    .select('_id')
    .lean();
  return activeUsers.map((u) => String(u._id));
}

async function notifyUniqueActiveUsers({
  candidateIds,
  type,
  message,
  eventKey,
}) {
  const activeUserIds = await filterActiveUserIds(candidateIds);
  if (activeUserIds.length === 0) {
    return [];
  }

  return Promise.all(
    activeUserIds.map((userId) =>
      createAndEmitNotification({
        userId,
        type,
        message,
        eventKey,
      })
    )
  );
}

/**
 * Trigger 1: High-intent company identified.
 * Notifies active Admins, Sales Representatives assigned via Lead/Task, and
 * Marketing Managers owning Campaigns associated with the company.
 */
export async function notifyHighIntentCompany({ company }) {
  if (!company?._id) {
    return [];
  }

  const [admins, leadReps, taskReps, campAccountRows] = await Promise.all([
    User.find({ role: 'Admin', isActive: true }).select('_id').lean(),
    Lead.distinct('assignedTo', {
      companyId: company._id,
      assignedTo: { $ne: null },
    }),
    Task.distinct('assignedTo', {
      companyId: company._id,
      assignedTo: { $ne: null },
    }),
    CampaignAccount.find({ companyId: company._id }).select('campaignId').lean(),
  ]);

  const campaignIds = campAccountRows.map((row) => row.campaignId);
  const marketingOwners =
    campaignIds.length > 0
      ? await Campaign.distinct('createdBy', { _id: { $in: campaignIds } })
      : [];

  const candidateIds = [
    ...admins.map((a) => a._id),
    ...leadReps,
    ...taskReps,
    ...marketingOwners,
  ];

  const utcDay = new Date().toISOString().slice(0, 10);
  return notifyUniqueActiveUsers({
    candidateIds,
    type: 'high_intent_company',
    message: `Company "${company.name}" reached High Intent (score ${company.intentScore}/100).`,
    eventKey: `high_intent_company:${company._id}:${utcDay}`,
  });
}

/**
 * Trigger 2: Lead assigned.
 */
export async function notifyLeadAssigned({ lead, assigneeId, assignmentVersion }) {
  if (!lead?._id || !assigneeId) {
    return [];
  }

  return notifyUniqueActiveUsers({
    candidateIds: [assigneeId],
    type: 'lead_assigned',
    message: `You have been assigned to lead "${lead.title}".`,
    eventKey: `lead_assigned:${lead._id}:${assigneeId}:${assignmentVersion || 'initial'}`,
  });
}

/**
 * Trigger 4: Lead status changed.
 */
export async function notifyLeadStatusChanged({
  lead,
  previousStatus,
  newStatus,
  actor,
}) {
  if (!lead?._id) {
    return [];
  }

  const actorId = extractRefId(actor?.id || actor?._id);
  const assigneeId = extractRefId(lead.assignedTo);
  const admins = await User.find({ role: 'Admin', isActive: true })
    .select('_id')
    .lean();

  const candidateIds = [];
  if (assigneeId && assigneeId !== actorId) {
    candidateIds.push(assigneeId);
  }
  for (const admin of admins) {
    if (String(admin._id) !== actorId) {
      candidateIds.push(admin._id);
    }
  }

  // Fallback: if no external recipient exists (e.g., Admin self-updated an unassigned lead),
  // still persist an auditable status-change notification for the actor if needed? No — only
  // notify non-actor stakeholders when present; if no non-actor exists and unassigned, notify admins.
  if (candidateIds.length === 0 && admins.length > 0) {
    candidateIds.push(admins[0]._id);
  }

  const historySeq = Array.isArray(lead.statusHistory)
    ? lead.statusHistory.length
    : Date.now();

  return notifyUniqueActiveUsers({
    candidateIds,
    type: 'lead_status_changed',
    message: `Lead "${lead.title}" status changed from ${previousStatus} to ${newStatus}${actor?.name ? ` by ${actor.name}` : ''}.`,
    eventKey: `lead_status_changed:${lead._id}:${historySeq}`,
  });
}

/**
 * Trigger 3: Follow-up task approaching its due date.
 */
export function isTaskDueApproaching(
  task,
  { referenceTime = new Date(), windowHours = TASK_FOLLOWUP_WINDOW_HOURS } = {}
) {
  if (!task?.dueDate || task.status === 'Completed') {
    return false;
  }
  const refMs = new Date(referenceTime).getTime();
  const dueMs = new Date(task.dueDate).getTime();
  if (!Number.isFinite(refMs) || !Number.isFinite(dueMs)) {
    return false;
  }

  // Notify when due within next 48 hours (including up to 24 hours past due)
  const pastGraceMs = refMs - 24 * MS_PER_HOUR;
  const upcomingCutoffMs = refMs + windowHours * MS_PER_HOUR;
  return dueMs >= pastGraceMs && dueMs <= upcomingCutoffMs;
}

export async function notifyFollowUpApproaching({
  task,
  referenceTime = new Date(),
  windowHours = TASK_FOLLOWUP_WINDOW_HOURS,
}) {
  if (!task?._id || !task.assignedTo) {
    return [];
  }
  if (!isTaskDueApproaching(task, { referenceTime, windowHours })) {
    return [];
  }

  const dueDateIso = new Date(task.dueDate).toISOString().slice(0, 10);
  return notifyUniqueActiveUsers({
    candidateIds: [task.assignedTo],
    type: 'follow_up_due',
    message: `Follow-up task "${task.title}" is due on ${dueDateIso}.`,
    eventKey: `follow_up_due:${task._id}:${dueDateIso}`,
  });
}

export async function checkApproachingTaskFollowUps({
  userId,
  referenceTime = new Date(),
  windowHours = TASK_FOLLOWUP_WINDOW_HOURS,
} = {}) {
  const refMs = new Date(referenceTime).getTime();
  if (!Number.isFinite(refMs)) {
    return [];
  }

  const pastGrace = new Date(refMs - 24 * MS_PER_HOUR);
  const upcomingCutoff = new Date(refMs + windowHours * MS_PER_HOUR);

  const filter = {
    status: { $ne: 'Completed' },
    dueDate: { $gte: pastGrace, $lte: upcomingCutoff },
  };
  if (userId && mongoose.isValidObjectId(userId)) {
    filter.assignedTo = userId;
  }

  const approachingTasks = await Task.find(filter)
    .select('_id title assignedTo dueDate status')
    .lean();

  if (approachingTasks.length === 0) {
    return [];
  }

  const results = await Promise.all(
    approachingTasks.map((task) =>
      notifyFollowUpApproaching({ task, referenceTime, windowHours })
    )
  );
  return results.flat();
}

/**
 * Trigger 5: Campaign target reached.
 */
export async function notifyCampaignTargetReached({
  campaign,
  targetedCompaniesCount = 0,
  convertedLead = null,
}) {
  if (!campaign?._id) {
    return [];
  }

  const admins = await User.find({ role: 'Admin', isActive: true })
    .select('_id')
    .lean();
  const candidateIds = [campaign.createdBy, ...admins.map((a) => a._id)];

  if (convertedLead) {
    return notifyUniqueActiveUsers({
      candidateIds,
      type: 'campaign_target_reached',
      message: `Campaign "${campaign.name}" achieved a converted lead: "${convertedLead.title}".`,
      eventKey: `campaign_target_reached:${campaign._id}:converted:${convertedLead._id}`,
    });
  }

  return notifyUniqueActiveUsers({
    candidateIds,
    type: 'campaign_target_reached',
    message: `Campaign "${campaign.name}" reached target accounts (${targetedCompaniesCount} associated companies).`,
    eventKey: `campaign_target_reached:${campaign._id}:accounts_associated`,
  });
}

export async function notifyConvertedCampaignsForLead(lead) {
  if (!lead?.companyId || lead.status !== 'Converted') {
    return [];
  }

  const assocRows = await CampaignAccount.find({ companyId: lead.companyId })
    .select('campaignId')
    .lean();
  if (assocRows.length === 0) {
    return [];
  }

  const campaignIds = assocRows.map((row) => row.campaignId);
  const activeCampaigns = await Campaign.find({
    _id: { $in: campaignIds },
    status: 'Active',
  }).lean();

  if (activeCampaigns.length === 0) {
    return [];
  }

  const results = await Promise.all(
    activeCampaigns.map((campaign) =>
      notifyCampaignTargetReached({ campaign, convertedLead: lead })
    )
  );
  return results.flat();
}

/**
 * Authenticated REST retrieval strictly scoped to the requesting user's notifications.
 */
export async function listUserNotifications(
  user,
  query = {},
  { checkFollowUps = true, referenceTime = new Date() } = {}
) {
  if (checkFollowUps) {
    await checkApproachingTaskFollowUps({
      userId: user.id,
      referenceTime,
    });
  }

  const { page, limit, skip } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
  });

  const filter = { userId: user.id };
  if (query.isRead === 'true' || query.isRead === true) {
    filter.isRead = true;
  } else if (query.isRead === 'false' || query.isRead === false) {
    filter.isRead = false;
  } else if (
    query.isRead !== undefined &&
    query.isRead !== ''
  ) {
    throw new ApiError(
      400,
      'isRead filter must be true or false',
      'VALIDATION_ERROR'
    );
  }

  if (typeof query.type === 'string' && query.type.trim()) {
    const type = query.type.trim();
    if (!NOTIFICATION_TYPES.includes(type)) {
      throw new ApiError(
        400,
        `type filter must be one of: ${NOTIFICATION_TYPES.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
    filter.type = type;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId: user.id, isRead: false }),
  ]);

  return {
    items: items.map(serializeNotification),
    unreadCount,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function markNotificationRead(user, notificationId) {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new ApiError(404, 'Notification not found', 'NOT_FOUND');
  }

  if (String(notification.userId) !== String(user.id)) {
    throw new ApiError(
      403,
      'You do not have permission to modify this notification',
      'FORBIDDEN'
    );
  }

  if (!notification.isRead) {
    notification.isRead = true;
    await notification.save();
  }

  const unreadCount = await Notification.countDocuments({
    userId: user.id,
    isRead: false,
  });

  return {
    notification: serializeNotification(notification),
    unreadCount,
  };
}

export async function markAllNotificationsRead(user) {
  const result = await Notification.updateMany(
    { userId: user.id, isRead: false },
    { $set: { isRead: true } }
  );

  return {
    modifiedCount: result.modifiedCount ?? 0,
    unreadCount: 0,
  };
}
