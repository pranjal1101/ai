import Company from '../models/Company.js';
import { ApiError } from '../utils/ApiError.js';
import {
  canAccessCompany,
  getAssignedCompanyIds,
} from '../utils/authorizationPolicies.js';
import { COMPANY_STATUSES, INTENT_CLASSIFICATIONS } from '../utils/crmConstants.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  parseSort,
} from '../utils/queryOptions.js';
import {
  getAuthorizedCompanyIntentBreakdown,
  refreshCompanyIntentScores,
} from './intentScoringService.js';

const ALLOWED_SORT_FIELDS = [
  'name',
  'industry',
  'location',
  'status',
  'intentScore',
  'createdAt',
  'updatedAt',
];

const EDITABLE_COMPANY_FIELDS = [
  'name',
  'website',
  'industry',
  'location',
  'employeeCount',
  'annualRevenue',
  'companySize',
  'status',
];

const PROTECTED_COMPANY_FIELDS = [
  '_id',
  'id',
  'demoKey',
  'intentScore',
  'intentClassification',
  'createdAt',
  'updatedAt',
];

function pickEditableCompanyFields(payload) {
  for (const field of PROTECTED_COMPANY_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      throw new ApiError(
        400,
        `Field "${field}" cannot be modified directly`,
        'VALIDATION_ERROR'
      );
    }
  }

  const data = {};
  for (const field of EDITABLE_COMPANY_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      data[field] = payload[field];
    }
  }
  return data;
}

async function ensureUniqueCompanyName(name, excludeId = null) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) {
    return;
  }

  const query = {
    name: new RegExp(`^${escapeRegex(trimmed)}$`, 'i'),
  };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const duplicate = await Company.exists(query);
  if (duplicate) {
    throw new ApiError(
      409,
      'A company with this name already exists',
      'CONFLICT'
    );
  }
}

export async function createCompany(payload) {
  const data = pickEditableCompanyFields(payload);
  if (data.status === undefined) {
    data.status = 'Prospect';
  } else if (!COMPANY_STATUSES.includes(data.status)) {
    throw new ApiError(
      400,
      `status must be one of: ${COMPANY_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  await ensureUniqueCompanyName(data.name);

  const company = await Company.create(data);
  return company;
}

export async function listCompanies(
  user,
  query = {},
  { referenceTime = new Date() } = {}
) {
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query, ALLOWED_SORT_FIELDS, { createdAt: -1 });

  let requestedIntentClassification = '';
  if (
    typeof query.intentClassification === 'string' &&
    query.intentClassification.trim()
  ) {
    requestedIntentClassification = query.intentClassification.trim();
    if (!INTENT_CLASSIFICATIONS.includes(requestedIntentClassification)) {
      throw new ApiError(
        400,
        `intentClassification filter must be one of: ${INTENT_CLASSIFICATIONS.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
  }

  const baseFilter = {};
  if (typeof query.search === 'string' && query.search.trim()) {
    baseFilter.name = new RegExp(escapeRegex(query.search.trim()), 'i');
  }
  if (typeof query.industry === 'string' && query.industry.trim()) {
    baseFilter.industry = new RegExp(escapeRegex(query.industry.trim()), 'i');
  }
  if (typeof query.location === 'string' && query.location.trim()) {
    baseFilter.location = new RegExp(escapeRegex(query.location.trim()), 'i');
  }
  if (typeof query.status === 'string' && query.status.trim()) {
    const status = query.status.trim();
    if (!COMPANY_STATUSES.includes(status)) {
      throw new ApiError(
        400,
        `status filter must be one of: ${COMPANY_STATUSES.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
    baseFilter.status = status;
  }

  if (user.role === 'Sales Representative') {
    const assignedIds = await getAssignedCompanyIds(user.id);
    if (assignedIds.length === 0) {
      return {
        items: [],
        pagination: buildPaginationMeta({ page, limit, total: 0 }),
      };
    }
    baseFilter._id = { $in: assignedIds };
  } else if (user.role !== 'Admin') {
    // Sales Manager and Marketing Manager fail closed until team/campaign account scopes exist
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  // Refresh scores for accessible base-filtered companies against the rolling 30-day window
  // before applying intentClassification filtering, sorting, and final pagination.
  const scopedCompanies = await Company.find(baseFilter)
    .select('_id intentScore intentClassification')
    .lean();

  if (scopedCompanies.length === 0) {
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  await refreshCompanyIntentScores(scopedCompanies, { referenceTime });

  const finalFilter = { ...baseFilter };
  if (requestedIntentClassification) {
    finalFilter.intentClassification = requestedIntentClassification;
  }

  const [items, total] = await Promise.all([
    Company.find(finalFilter).sort(sort).skip(skip).limit(limit),
    Company.countDocuments(finalFilter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getCompanyById(user, companyId) {
  const company = await Company.findById(companyId);
  if (!company) {
    throw new ApiError(404, 'Company not found', 'NOT_FOUND');
  }

  const allowed = await canAccessCompany(user, company);
  if (!allowed) {
    throw new ApiError(
      403,
      'You do not have permission to access this company',
      'FORBIDDEN'
    );
  }

  return company;
}

export async function getCompanyDetailWithIntent(user, companyId) {
  return getAuthorizedCompanyIntentBreakdown(user, companyId);
}

export async function updateCompany(user, companyId, payload) {
  const company = await getCompanyById(user, companyId);
  const updates = pickEditableCompanyFields(payload);

  if (
    updates.status !== undefined &&
    !COMPANY_STATUSES.includes(updates.status)
  ) {
    throw new ApiError(
      400,
      `status must be one of: ${COMPANY_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  if (
    updates.name !== undefined &&
    updates.name.trim().toLowerCase() !== company.name.toLowerCase()
  ) {
    await ensureUniqueCompanyName(updates.name, company._id);
  }

  Object.assign(company, updates);
  await company.save();
  return company;
}

export async function archiveCompany(user, companyId) {
  const company = await getCompanyById(user, companyId);

  if (company.status !== 'Inactive') {
    company.status = 'Inactive';
    await company.save();
  }

  return company;
}
