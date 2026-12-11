import mongoose from 'mongoose';
import Company from '../models/Company.js';
import Lead from '../models/Lead.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  canAccessCompany,
  canAccessLead,
  canAccessTask,
} from '../utils/authorizationPolicies.js';
import { TASK_STATUSES } from '../utils/crmConstants.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  parseSort,
} from '../utils/queryOptions.js';
import {
  checkApproachingTaskFollowUps,
  notifyFollowUpApproaching,
} from './notificationService.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const ELIGIBLE_TASK_ASSIGNEE_ROLES = ['Sales Representative', 'Admin'];

const ALLOWED_SORT_FIELDS = [
  'title',
  'dueDate',
  'status',
  'createdAt',
  'updatedAt',
];

const EDITABLE_TASK_FIELDS = [
  'title',
  'description',
  'assignedTo',
  'companyId',
  'leadId',
  'dueDate',
  'status',
];

const PROTECTED_TASK_FIELDS = ['_id', 'id', 'createdAt', 'updatedAt'];

function isValidObjectIdString(value) {
  return (
    typeof value === 'string' &&
    OBJECT_ID_REGEX.test(value.trim()) &&
    mongoose.isValidObjectId(value.trim())
  );
}

async function populateTask(task) {
  return task.populate([
    { path: 'assignedTo', select: 'name email role isActive' },
    { path: 'companyId', select: 'name industry location status' },
    { path: 'leadId', select: 'title status companyId' },
  ]);
}

async function validateTaskAssignee(userId) {
  const normalizedId = typeof userId === 'string' ? userId.trim() : String(userId || '');
  if (!isValidObjectIdString(normalizedId)) {
    throw new ApiError(
      400,
      'assignedTo must be a valid ObjectId',
      'VALIDATION_ERROR'
    );
  }

  const user = await User.findById(normalizedId);
  if (!user) {
    throw new ApiError(404, 'Assigned user not found', 'NOT_FOUND');
  }
  if (!user.isActive) {
    throw new ApiError(
      400,
      'Tasks cannot be assigned to inactive users',
      'VALIDATION_ERROR'
    );
  }
  if (!ELIGIBLE_TASK_ASSIGNEE_ROLES.includes(user.role)) {
    throw new ApiError(
      400,
      `Tasks can only be assigned to: ${ELIGIBLE_TASK_ASSIGNEE_ROLES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  return user;
}

function parseTaskDueDate(value, { endOfDay = false } = {}) {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || value === '') {
    return null;
  }

  const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, 'dueDate must be a valid date', 'VALIDATION_ERROR');
  }

  if (
    endOfDay &&
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
  ) {
    parsed.setUTCHours(23, 59, 59, 999);
  }

  return parsed;
}

async function validateTaskCompanyAndLead(user, { companyId, leadId }) {
  let resolvedCompanyId = companyId;

  if (leadId) {
    if (!isValidObjectIdString(String(leadId))) {
      throw new ApiError(
        400,
        'leadId must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }
    const lead = await Lead.findById(leadId);
    if (!lead) {
      throw new ApiError(404, 'Referenced lead not found', 'NOT_FOUND');
    }
    if (!canAccessLead(user, lead)) {
      throw new ApiError(
        403,
        'You do not have permission to link tasks to this lead',
        'FORBIDDEN'
      );
    }

    if (
      resolvedCompanyId &&
      String(resolvedCompanyId) !== String(lead.companyId)
    ) {
      throw new ApiError(
        400,
        'Selected lead does not belong to the selected company',
        'VALIDATION_ERROR'
      );
    }

    if (!resolvedCompanyId) {
      resolvedCompanyId = lead.companyId;
    }
  }

  if (resolvedCompanyId) {
    if (!isValidObjectIdString(String(resolvedCompanyId))) {
      throw new ApiError(
        400,
        'companyId must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }
    const company = await Company.findById(resolvedCompanyId);
    if (!company) {
      throw new ApiError(404, 'Referenced company not found', 'NOT_FOUND');
    }
    if (company.status === 'Inactive') {
      throw new ApiError(
        400,
        'Cannot link tasks to an inactive company',
        'VALIDATION_ERROR'
      );
    }
    const allowed = await canAccessCompany(user, company);
    if (!allowed) {
      throw new ApiError(
        403,
        'You do not have permission to link tasks to this company',
        'FORBIDDEN'
      );
    }
  }

  return { companyId: resolvedCompanyId || null, leadId: leadId || null };
}

function pickEditableTaskFields(payload = {}) {
  for (const field of PROTECTED_TASK_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      throw new ApiError(
        400,
        `Field "${field}" cannot be modified directly`,
        'VALIDATION_ERROR'
      );
    }
  }

  const data = {};
  for (const field of EDITABLE_TASK_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      data[field] = payload[field];
    }
  }

  if (data.status !== undefined && !TASK_STATUSES.includes(data.status)) {
    throw new ApiError(
      400,
      `status must be one of: ${TASK_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  if (data.dueDate !== undefined) {
    data.dueDate = parseTaskDueDate(data.dueDate);
  }

  if (data.description !== undefined && typeof data.description === 'string') {
    data.description = data.description.trim();
  }

  return data;
}

export async function createTask(user, payload = {}) {
  const data = pickEditableTaskFields(payload);

  let targetAssigneeId;
  if (user.role === 'Sales Representative') {
    if (data.assignedTo && String(data.assignedTo).trim() !== String(user.id)) {
      throw new ApiError(
        403,
        'Sales Representatives can only assign tasks to themselves',
        'FORBIDDEN'
      );
    }
    targetAssigneeId = user.id;
  } else if (user.role === 'Admin') {
    if (!data.assignedTo) {
      throw new ApiError(
        400,
        'assignedTo is required',
        'VALIDATION_ERROR'
      );
    }
    const assignee = await validateTaskAssignee(data.assignedTo);
    targetAssigneeId = assignee._id;
  } else {
    throw new ApiError(
      403,
      'You do not have permission to create tasks',
      'FORBIDDEN'
    );
  }

  const refs = await validateTaskCompanyAndLead(user, {
    companyId: data.companyId || null,
    leadId: data.leadId || null,
  });

  const task = await Task.create({
    title: data.title,
    ...(data.description !== undefined ? { description: data.description } : {}),
    assignedTo: targetAssigneeId,
    ...(refs.companyId ? { companyId: refs.companyId } : {}),
    ...(refs.leadId ? { leadId: refs.leadId } : {}),
    ...(data.dueDate ? { dueDate: data.dueDate } : {}),
    status: data.status || 'Pending',
  });

  await populateTask(task);
  await notifyFollowUpApproaching({ task });
  return task;
}

export async function listTasks(user, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query, ALLOWED_SORT_FIELDS, {
    dueDate: 1,
    createdAt: -1,
  });

  const filter = {};
  if (typeof query.search === 'string' && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }

  if (typeof query.status === 'string' && query.status.trim()) {
    const status = query.status.trim();
    if (!TASK_STATUSES.includes(status)) {
      throw new ApiError(
        400,
        `status filter must be one of: ${TASK_STATUSES.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
    filter.status = status;
  }

  let requestedAssignee = '';
  if (typeof query.assignedTo === 'string' && query.assignedTo.trim()) {
    requestedAssignee = query.assignedTo.trim();
    if (!isValidObjectIdString(requestedAssignee)) {
      throw new ApiError(
        400,
        'assignedTo must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }
    filter.assignedTo = requestedAssignee;
  }

  if (typeof query.companyId === 'string' && query.companyId.trim()) {
    const companyId = query.companyId.trim();
    if (!isValidObjectIdString(companyId)) {
      throw new ApiError(
        400,
        'companyId must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }
    filter.companyId = companyId;
  }

  if (typeof query.leadId === 'string' && query.leadId.trim()) {
    const leadId = query.leadId.trim();
    if (!isValidObjectIdString(leadId)) {
      throw new ApiError(
        400,
        'leadId must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }
    filter.leadId = leadId;
  }

  if (typeof query.dueDate === 'string' && query.dueDate.trim()) {
    const dayStart = parseTaskDueDate(query.dueDate.trim());
    const dayEnd = parseTaskDueDate(query.dueDate.trim(), { endOfDay: true });
    filter.dueDate = { $gte: dayStart, $lte: dayEnd };
  } else {
    const dueRange = {};
    if (typeof query.dueFrom === 'string' && query.dueFrom.trim()) {
      dueRange.$gte = parseTaskDueDate(query.dueFrom.trim());
    }
    if (typeof query.dueTo === 'string' && query.dueTo.trim()) {
      dueRange.$lte = parseTaskDueDate(query.dueTo.trim(), { endOfDay: true });
    }
    if (Object.keys(dueRange).length > 0) {
      filter.dueDate = dueRange;
    }
  }

  if (query.overdue === 'true') {
    filter.dueDate = { ...(filter.dueDate || {}), $lt: new Date() };
    filter.status = filter.status || { $ne: 'Completed' };
  }

  if (user.role === 'Sales Representative') {
    if (requestedAssignee && requestedAssignee !== String(user.id)) {
      return {
        items: [],
        pagination: buildPaginationMeta({ page, limit, total: 0 }),
      };
    }
    filter.assignedTo = user.id;
  } else if (user.role !== 'Admin') {
    // Sales Manager fails closed until team mapping exists; Marketing Manager is denied
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  await checkApproachingTaskFollowUps({
    userId: user.role === 'Sales Representative' ? user.id : undefined,
  });

  const [items, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', 'name email role isActive')
      .populate('companyId', 'name industry location status')
      .populate('leadId', 'title status companyId')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getTaskById(user, taskId) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(404, 'Task not found', 'NOT_FOUND');
  }

  if (!canAccessTask(user, task)) {
    throw new ApiError(
      403,
      'You do not have permission to access this task',
      'FORBIDDEN'
    );
  }

  await populateTask(task);
  return task;
}

export async function updateTask(user, taskId, payload = {}) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(404, 'Task not found', 'NOT_FOUND');
  }

  if (!canAccessTask(user, task)) {
    throw new ApiError(
      403,
      'You do not have permission to update this task',
      'FORBIDDEN'
    );
  }

  const updates = pickEditableTaskFields(payload);

  if (
    Object.prototype.hasOwnProperty.call(updates, 'assignedTo') &&
    String(updates.assignedTo) !== String(task.assignedTo)
  ) {
    if (user.role !== 'Admin') {
      throw new ApiError(
        403,
        'Only administrators can reassign tasks',
        'FORBIDDEN'
      );
    }
    const assignee = await validateTaskAssignee(updates.assignedTo);
    updates.assignedTo = assignee._id;
  }

  const hasCompanyChange = Object.prototype.hasOwnProperty.call(
    updates,
    'companyId'
  );
  const hasLeadChange = Object.prototype.hasOwnProperty.call(updates, 'leadId');

  if (hasCompanyChange || hasLeadChange) {
    const nextCompanyId = hasCompanyChange ? updates.companyId : task.companyId;
    const nextLeadId = hasLeadChange ? updates.leadId : task.leadId;
    const refs = await validateTaskCompanyAndLead(user, {
      companyId: nextCompanyId || null,
      leadId: nextLeadId || null,
    });
    updates.companyId = refs.companyId;
    updates.leadId = refs.leadId;
  }

  Object.assign(task, updates);
  if (hasCompanyChange && !updates.companyId) {
    task.companyId = undefined;
  }
  if (hasLeadChange && !updates.leadId) {
    task.leadId = undefined;
  }
  if (
    Object.prototype.hasOwnProperty.call(updates, 'dueDate') &&
    !updates.dueDate
  ) {
    task.dueDate = undefined;
  }

  await task.save();
  await populateTask(task);
  await notifyFollowUpApproaching({ task });
  return task;
}

export async function assignTask(user, taskId, assigneeId) {
  if (user.role !== 'Admin') {
    throw new ApiError(
      403,
      'You do not have permission to assign tasks',
      'FORBIDDEN'
    );
  }

  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(404, 'Task not found', 'NOT_FOUND');
  }

  const assignee = await validateTaskAssignee(assigneeId);
  task.assignedTo = assignee._id;
  await task.save();
  await populateTask(task);
  await notifyFollowUpApproaching({ task });
  return task;
}

export async function updateTaskStatus(user, taskId, status) {
  if (!TASK_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `status must be one of: ${TASK_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(404, 'Task not found', 'NOT_FOUND');
  }

  if (!canAccessTask(user, task)) {
    throw new ApiError(
      403,
      'You do not have permission to update this task status',
      'FORBIDDEN'
    );
  }

  task.status = status;
  await task.save();
  await populateTask(task);
  return task;
}

export async function listEligibleTaskAssignees(user) {
  if (user.role !== 'Admin') {
    throw new ApiError(
      403,
      'You do not have permission to view eligible task assignees',
      'FORBIDDEN'
    );
  }

  return User.find({
    role: { $in: ELIGIBLE_TASK_ASSIGNEE_ROLES },
    isActive: true,
  })
    .select('name email role isActive')
    .sort({ name: 1 });
}
