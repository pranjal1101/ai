import Lead from '../models/Lead.js';
import Task from '../models/Task.js';

function isSameId(left, right) {
  if (!left || !right) {
    return false;
  }
  return String(left) === String(right);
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

  const companyId = company._id || company.id;
  if (!companyId) {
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
