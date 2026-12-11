import mongoose from 'mongoose';
import Campaign from '../models/Campaign.js';
import Lead from '../models/Lead.js';
import Task from '../models/Task.js';

function extractRefId(refValue) {
  if (!refValue) {
    return null;
  }
  if (typeof refValue === 'object' && refValue._id) {
    return refValue._id;
  }
  return refValue.id || refValue;
}

function isSameId(left, right) {
  const leftId = extractRefId(left);
  const rightId = extractRefId(right);
  if (!leftId || !rightId) {
    return false;
  }
  return String(leftId) === String(rightId);
}

function hasIdInSet(idSet, targetId) {
  if (!targetId || !idSet) {
    return false;
  }
  const normalizedTarget = String(targetId);
  if (idSet instanceof Set) {
    return idSet.has(normalizedTarget);
  }
  if (Array.isArray(idSet)) {
    return idSet.some((item) => String(item) === normalizedTarget);
  }
  return false;
}

/**
 * Lead access policy:
 * - Admin: full access
 * - Sales Representative: only leads assigned to the representative
 * - Sales Manager: requires explicit permittedAssigneeIds (team/manager mapping is not yet in User schema; fails closed)
 * - Marketing Manager / others: denied
 */
export function canAccessLead(user, lead, { permittedAssigneeIds } = {}) {
  if (!user || !lead) {
    return false;
  }

  if (user.role === 'Admin') {
    return true;
  }

  if (user.role === 'Sales Representative') {
    return isSameId(lead.assignedTo, user.id);
  }

  if (user.role === 'Sales Manager') {
    return hasIdInSet(permittedAssigneeIds, lead.assignedTo);
  }

  return false;
}

/**
 * Task access policy:
 * - Admin: full access
 * - Sales Representative: only tasks assigned to the representative
 * - Sales Manager: requires explicit permittedAssigneeIds (fails closed until team mapping exists)
 * - Marketing Manager / others: denied
 */
export function canAccessTask(user, task, { permittedAssigneeIds } = {}) {
  if (!user || !task) {
    return false;
  }

  if (user.role === 'Admin') {
    return true;
  }

  if (user.role === 'Sales Representative') {
    return isSameId(task.assignedTo, user.id);
  }

  if (user.role === 'Sales Manager') {
    return hasIdInSet(permittedAssigneeIds, task.assignedTo);
  }

  return false;
}

/**
 * Return distinct Company ObjectIds linked to a user via assigned Lead or Task records.
 */
export async function getAssignedCompanyIds(userId) {
  if (!userId || !mongoose.isValidObjectId(userId)) {
    return [];
  }

  const [leadCompanyIds, taskCompanyIds] = await Promise.all([
    Lead.distinct('companyId', { assignedTo: userId }),
    Task.distinct('companyId', { assignedTo: userId, companyId: { $ne: null } }),
  ]);

  const seen = new Map();
  for (const id of [...leadCompanyIds, ...taskCompanyIds]) {
    if (id) {
      seen.set(String(id), id);
    }
  }
  return Array.from(seen.values());
}

/**
 * Company access policy:
 * - Admin: full access
 * - Sales Representative: only companies linked to the representative via assigned Lead or Task records
 * - Sales Manager / Marketing Manager: fails closed unless explicit permittedCompanyIds are supplied
 */
export async function canAccessCompany(
  user,
  company,
  { permittedCompanyIds } = {}
) {
  if (!user || !company) {
    return false;
  }

  if (user.role === 'Admin') {
    return true;
  }

  const companyId = extractRefId(company);
  if (!companyId || !mongoose.isValidObjectId(companyId)) {
    return false;
  }

  if (user.role === 'Sales Representative') {
    const [hasAssignedLead, hasAssignedTask] = await Promise.all([
      Lead.exists({ companyId, assignedTo: user.id }),
      Task.exists({ companyId, assignedTo: user.id }),
    ]);
    return Boolean(hasAssignedLead || hasAssignedTask);
  }

  if (user.role === 'Sales Manager' || user.role === 'Marketing Manager') {
    return hasIdInSet(permittedCompanyIds, companyId);
  }

  return false;
}

async function canAccessCompanyLinkedRecord(user, record, options = {}) {
  if (!user || !record) {
    return false;
  }

  if (user.role === 'Admin') {
    return true;
  }

  const companyId = extractRefId(record.companyId);
  if (!companyId || !mongoose.isValidObjectId(companyId)) {
    return false;
  }

  return canAccessCompany(user, { _id: companyId }, options);
}

/**
 * Contact access policy:
 * Follows the associated Company access policy.
 */
export function canAccessContact(user, contact, options = {}) {
  return canAccessCompanyLinkedRecord(user, contact, options);
}

/**
 * Activity access policy:
 * Follows the associated Company access policy.
 */
export function canAccessActivity(user, activity, options = {}) {
  return canAccessCompanyLinkedRecord(user, activity, options);
}

/**
 * Campaign access policy:
 * - Admin: full access
 * - Marketing Manager: campaigns created by the manager (or explicitly permitted campaigns)
 * - Sales roles / others: denied
 */
export function canAccessCampaign(user, campaign, { permittedCampaignIds } = {}) {
  if (!user || !campaign) {
    return false;
  }

  if (user.role === 'Admin') {
    return true;
  }

  if (user.role === 'Marketing Manager') {
    return (
      isSameId(campaign.createdBy, user.id) ||
      hasIdInSet(permittedCampaignIds, campaign._id || campaign.id)
    );
  }

  return false;
}

/**
 * CampaignAccount access policy:
 * - Admin: full access
 * - Non-admin roles: requires access to both the associated Campaign and Company
 */
export async function canAccessCampaignAccount(
  user,
  campaignAccount,
  options = {}
) {
  if (!user || !campaignAccount) {
    return false;
  }

  if (user.role === 'Admin') {
    return true;
  }

  const rawCampaign = options.campaign || campaignAccount.campaignId;
  const campaignId = extractRefId(rawCampaign);
  const companyId = extractRefId(options.company || campaignAccount.companyId);

  if (
    !campaignId ||
    !companyId ||
    !mongoose.isValidObjectId(campaignId) ||
    !mongoose.isValidObjectId(companyId)
  ) {
    return false;
  }

  const campaignDoc =
    rawCampaign &&
    typeof rawCampaign === 'object' &&
    rawCampaign.createdBy !== undefined
      ? rawCampaign
      : await Campaign.findById(campaignId).select('_id createdBy');

  if (!campaignDoc || !canAccessCampaign(user, campaignDoc, options)) {
    return false;
  }

  return canAccessCompany(user, { _id: companyId }, options);
}

/**
 * Notification access policy:
 * Users may access only notifications addressed to their own userId.
 */
export function canAccessNotification(user, notification) {
  if (!user || !notification) {
    return false;
  }
  return isSameId(notification.userId, user.id);
}

/**
 * User record access policy:
 * - Admin: all user records
 * - Non-admin roles: self only
 */
export function canAccessUserRecord(user, targetUserId) {
  if (!user || !targetUserId) {
    return false;
  }
  if (user.role === 'Admin') {
    return true;
  }
  return isSameId(user.id, targetUserId);
}
