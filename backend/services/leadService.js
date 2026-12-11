import mongoose from 'mongoose';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  canAccessCompany,
  canAccessLead,
} from '../utils/authorizationPolicies.js';
import {
  ADMIN_CONVERTED_TRANSITIONS,
  LEAD_STATUSES,
  LEAD_TRANSITIONS,
} from '../utils/crmConstants.js';
import {
  notifyConvertedCampaignsForLead,
  notifyLeadAssigned,
  notifyLeadStatusChanged,
} from './notificationService.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  parseSort,
} from '../utils/queryOptions.js';

const ALLOWED_SORT_FIELDS = [
  'title',
  'status',
  'estimatedValue',
  'createdAt',
  'updatedAt',
];

const EDITABLE_LEAD_FIELDS = [
  'title',
  'companyId',
  'contactId',
  'estimatedValue',
  'notes',
];

const PROTECTED_LEAD_FIELDS = ['_id', 'id', 'createdAt', 'updatedAt', 'statusHistory'];

function isValidObjectIdString(value) {
  return (
    typeof value === 'string' &&
    /^[a-fA-F0-9]{24}$/.test(value) &&
    mongoose.isValidObjectId(value)
  );
}

async function populateLead(lead) {
  return lead.populate([
    { path: 'companyId', select: 'name industry location status' },
    { path: 'contactId', select: 'firstName lastName email designation companyId' },
    { path: 'assignedTo', select: 'name email role isActive' },
  ]);
}

async function validateCompanyAccess(user, companyId, { checkActive = true } = {}) {
  const company = await Company.findById(companyId);
  if (!company) {
    throw new ApiError(404, 'Referenced company not found', 'NOT_FOUND');
  }
  if (checkActive && company.status === 'Inactive') {
    throw new ApiError(
      400,
      'Cannot associate leads with an inactive company',
      'VALIDATION_ERROR'
    );
  }

  const allowed = await canAccessCompany(user, company);
  if (!allowed) {
    throw new ApiError(
      403,
      'You do not have permission to associate leads with this company',
      'FORBIDDEN'
    );
  }

  return company;
}

async function validateContactBelongsToCompany(contactId, companyId) {
  if (!contactId) {
    return null;
  }

  const contact = await Contact.findById(contactId);
  if (!contact) {
    throw new ApiError(404, 'Referenced contact not found', 'NOT_FOUND');
  }

  if (String(contact.companyId) !== String(companyId)) {
    throw new ApiError(
      400,
      'Selected contact does not belong to the selected company',
      'VALIDATION_ERROR'
    );
  }

  return contact;
}

async function validateSalesRepAssignee(assigneeId) {
  const user = await User.findById(assigneeId);
  if (!user) {
    throw new ApiError(404, 'Assignee user not found', 'NOT_FOUND');
  }
  if (!user.isActive || user.role !== 'Sales Representative') {
    throw new ApiError(
      400,
      'Lead assignee must be an active Sales Representative',
      'VALIDATION_ERROR'
    );
  }
  return user;
}

export async function createLead(user, payload) {
  for (const field of PROTECTED_LEAD_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      throw new ApiError(
        400,
        `Field "${field}" cannot be modified directly`,
        'VALIDATION_ERROR'
      );
    }
  }

  if (payload.status !== undefined && payload.status !== 'New') {
    throw new ApiError(
      400,
      'New leads must start with status "New"',
      'VALIDATION_ERROR'
    );
  }

  if (user.role !== 'Admin' && user.role !== 'Sales Representative') {
    throw new ApiError(
      403,
      'You do not have permission to create leads',
      'FORBIDDEN'
    );
  }

  await validateCompanyAccess(user, payload.companyId, { checkActive: true });
  await validateContactBelongsToCompany(payload.contactId, payload.companyId);

  let assignedTo = null;
  if (user.role === 'Sales Representative') {
    if (payload.assignedTo && String(payload.assignedTo) !== String(user.id)) {
      throw new ApiError(
        403,
        'Sales Representatives cannot assign leads to other users',
        'FORBIDDEN'
      );
    }
    assignedTo = user.id;
  } else if (payload.assignedTo) {
    const assignee = await validateSalesRepAssignee(payload.assignedTo);
    assignedTo = assignee._id;
  }

  const lead = await Lead.create({
    title: payload.title,
    companyId: payload.companyId,
    ...(payload.contactId ? { contactId: payload.contactId } : {}),
    ...(assignedTo ? { assignedTo } : {}),
    status: 'New',
    ...(payload.estimatedValue !== undefined
      ? { estimatedValue: payload.estimatedValue }
      : {}),
    ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
  });

  await populateLead(lead);
  if (assignedTo && String(assignedTo) !== String(user.id)) {
    await notifyLeadAssigned({
      lead,
      assigneeId: assignedTo,
      assignmentVersion: 'create',
    });
  }
  return lead;
}

export async function listLeads(user, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query, ALLOWED_SORT_FIELDS, { createdAt: -1 });

  const filter = {};
  if (typeof query.search === 'string' && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: regex }, { notes: regex }];
  }

  if (typeof query.status === 'string' && query.status.trim()) {
    const status = query.status.trim();
    if (!LEAD_STATUSES.includes(status)) {
      throw new ApiError(
        400,
        `status filter must be one of: ${LEAD_STATUSES.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
    filter.status = status;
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

  let requestedAssignee = null;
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

  if (user.role === 'Sales Representative') {
    if (requestedAssignee && requestedAssignee !== String(user.id)) {
      return {
        items: [],
        pagination: buildPaginationMeta({ page, limit, total: 0 }),
      };
    }
    filter.assignedTo = user.id;
  } else if (user.role !== 'Admin') {
    // Sales Manager fails closed until team/manager mapping exists in User schema
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  const [items, total] = await Promise.all([
    Lead.find(filter)
      .populate('companyId', 'name industry location status')
      .populate('contactId', 'firstName lastName email designation companyId')
      .populate('assignedTo', 'name email role isActive')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Lead.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getLeadById(user, leadId) {
  const lead = await Lead.findById(leadId)
    .populate('companyId', 'name industry location status')
    .populate('contactId', 'firstName lastName email designation companyId')
    .populate('assignedTo', 'name email role isActive');

  if (!lead) {
    throw new ApiError(404, 'Lead not found', 'NOT_FOUND');
  }

  const allowed = canAccessLead(user, {
    ...lead.toObject(),
    assignedTo: lead.assignedTo?._id || lead.assignedTo,
  });
  if (!allowed) {
    throw new ApiError(
      403,
      'You do not have permission to access this lead',
      'FORBIDDEN'
    );
  }

  return lead;
}

export async function updateLead(user, leadId, payload) {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found', 'NOT_FOUND');
  }

  if (!canAccessLead(user, lead)) {
    throw new ApiError(
      403,
      'You do not have permission to update this lead',
      'FORBIDDEN'
    );
  }

  for (const field of PROTECTED_LEAD_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      throw new ApiError(
        400,
        `Field "${field}" cannot be modified directly`,
        'VALIDATION_ERROR'
      );
    }
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'assignedTo')) {
    throw new ApiError(
      400,
      'Use the lead assignment endpoint to change lead assignment',
      'VALIDATION_ERROR'
    );
  }

  if (
    Object.prototype.hasOwnProperty.call(payload, 'status') &&
    payload.status !== lead.status
  ) {
    throw new ApiError(
      400,
      'Use the lead status endpoint to change lead status',
      'VALIDATION_ERROR'
    );
  }

  const updates = {};
  for (const field of EDITABLE_LEAD_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      updates[field] = payload[field];
    }
  }

  const targetCompanyId =
    updates.companyId !== undefined ? updates.companyId : lead.companyId;
  if (
    updates.companyId !== undefined &&
    String(updates.companyId) !== String(lead.companyId)
  ) {
    await validateCompanyAccess(user, targetCompanyId, { checkActive: true });
  }

  const targetContactId = Object.prototype.hasOwnProperty.call(
    updates,
    'contactId'
  )
    ? updates.contactId
    : lead.contactId;

  if (targetContactId) {
    await validateContactBelongsToCompany(targetContactId, targetCompanyId);
  }

  Object.assign(lead, updates);
  if (Object.prototype.hasOwnProperty.call(updates, 'contactId') && !updates.contactId) {
    lead.contactId = undefined;
  }

  await lead.save();
  await populateLead(lead);
  return lead;
}

export async function assignLead(user, leadId, assigneeId) {
  if (user.role !== 'Admin') {
    throw new ApiError(
      403,
      'You do not have permission to assign leads',
      'FORBIDDEN'
    );
  }

  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found', 'NOT_FOUND');
  }

  const previousAssignedTo = lead.assignedTo ? String(lead.assignedTo) : '';
  const assignee = await validateSalesRepAssignee(assigneeId);
  lead.assignedTo = assignee._id;
  await lead.save();
  await populateLead(lead);

  if (previousAssignedTo !== String(assignee._id)) {
    await notifyLeadAssigned({
      lead,
      assigneeId: assignee._id,
      assignmentVersion: lead.updatedAt
        ? new Date(lead.updatedAt).getTime()
        : Date.now(),
    });
  }
  return lead;
}

export async function updateLeadStatus(user, leadId, { status: targetStatus, reason }) {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found', 'NOT_FOUND');
  }

  if (!canAccessLead(user, lead)) {
    throw new ApiError(
      403,
      'You do not have permission to update this lead status',
      'FORBIDDEN'
    );
  }

  if (!LEAD_STATUSES.includes(targetStatus)) {
    throw new ApiError(
      400,
      `status must be one of: ${LEAD_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  const previousStatus = lead.status || 'New';
  if (targetStatus === previousStatus) {
    throw new ApiError(
      400,
      `Lead is already in status "${previousStatus}"`,
      'VALIDATION_ERROR'
    );
  }

  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';

  if (previousStatus === 'Converted') {
    if (user.role !== 'Admin') {
      throw new ApiError(
        403,
        'Converted leads are terminal for non-admin users',
        'FORBIDDEN'
      );
    }
    if (!ADMIN_CONVERTED_TRANSITIONS.includes(targetStatus)) {
      throw new ApiError(
        400,
        `Cannot transition Converted lead to ${targetStatus}`,
        'VALIDATION_ERROR'
      );
    }
    if (trimmedReason.length < 3) {
      throw new ApiError(
        400,
        'A reason (at least 3 characters) is required to modify a Converted lead',
        'VALIDATION_ERROR'
      );
    }
  } else {
    const allowedTargets = LEAD_TRANSITIONS[previousStatus] || [];
    if (!allowedTargets.includes(targetStatus)) {
      throw new ApiError(
        400,
        `Invalid status transition from ${previousStatus} to ${targetStatus}`,
        'VALIDATION_ERROR'
      );
    }

    if (previousStatus === 'Lost' && trimmedReason.length < 3) {
      throw new ApiError(
        400,
        'A reason (at least 3 characters) is required to reopen a Lost lead',
        'VALIDATION_ERROR'
      );
    }
  }

  lead.status = targetStatus;
  lead.statusHistory.push({
    previousStatus,
    newStatus: targetStatus,
    changedBy: user.id,
    changedByName: user.name,
    changedByRole: user.role,
    ...(trimmedReason ? { reason: trimmedReason } : {}),
    changedAt: new Date(),
  });

  await lead.save();
  await populateLead(lead);

  await notifyLeadStatusChanged({
    lead,
    previousStatus,
    newStatus: targetStatus,
    actor: user,
  });

  if (targetStatus === 'Converted') {
    await notifyConvertedCampaignsForLead(lead);
  }

  return lead;
}

export async function listEligibleAssignees(user) {
  if (user.role !== 'Admin') {
    throw new ApiError(
      403,
      'You do not have permission to view eligible assignees',
      'FORBIDDEN'
    );
  }

  return User.find({ role: 'Sales Representative', isActive: true })
    .select('name email role isActive')
    .sort({ name: 1 });
}
