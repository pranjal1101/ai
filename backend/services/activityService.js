import mongoose from 'mongoose';
import {
  DEMO_COMPANIES,
  getDemoCompanySpecByKey,
} from '../config/demoCompanies.js';
import Activity from '../models/Activity.js';
import Company from '../models/Company.js';
import { ApiError } from '../utils/ApiError.js';
import {
  issueDemoCompanyToken,
  verifyDemoCompanyToken,
} from '../utils/activityToken.js';
import {
  canAccessCompany,
  getAssignedCompanyIds,
} from '../utils/authorizationPolicies.js';
import { recalculateCompanyIntentScore } from './intentScoringService.js';
import { ACTIVITY_EVENT_TYPES } from '../utils/crmConstants.js';
import {
  buildPaginationMeta,
  parsePagination,
  parseSort,
} from '../utils/queryOptions.js';

const ALLOWED_SORT_FIELDS = ['timestamp', 'createdAt', 'eventType'];
const MAX_METADATA_BYTES = 8192;

function sanitizeMetadata(value, depth = 0) {
  if (depth > 4) {
    throw new ApiError(
      400,
      'eventMetadata exceeds maximum nesting depth',
      'VALIDATION_ERROR'
    );
  }

  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeMetadata(item, depth + 1));
  }

  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        throw new ApiError(
          400,
          'eventMetadata keys cannot contain "." or start with "$"',
          'VALIDATION_ERROR'
        );
      }
      if (val !== undefined) {
        clean[key] = sanitizeMetadata(val, depth + 1);
      }
    }
    return clean;
  }

  throw new ApiError(
    400,
    'eventMetadata contains unsupported value types',
    'VALIDATION_ERROR'
  );
}

function validateMetadataObject(rawMetadata) {
  if (!rawMetadata || typeof rawMetadata !== 'object' || Array.isArray(rawMetadata)) {
    throw new ApiError(
      400,
      'eventMetadata must be a plain JSON object',
      'VALIDATION_ERROR'
    );
  }

  const sanitized = sanitizeMetadata(rawMetadata);
  const byteSize = Buffer.byteLength(JSON.stringify(sanitized), 'utf8');
  if (byteSize > MAX_METADATA_BYTES) {
    throw new ApiError(
      400,
      `eventMetadata must not exceed ${MAX_METADATA_BYTES} bytes`,
      'VALIDATION_ERROR'
    );
  }

  return sanitized;
}

/**
 * Return active seeded demonstration companies available on the demo website.
 */
export async function listDemoCompanies() {
  const demoKeys = DEMO_COMPANIES.map((item) => item.demoKey);
  const activeRecords = await Company.find({
    demoKey: { $in: demoKeys },
    status: { $ne: 'Inactive' },
  }).select('demoKey name industry location companySize website');

  const byKey = new Map(
    activeRecords.map((company) => [company.demoKey, company])
  );

  return DEMO_COMPANIES.reduce((acc, spec) => {
    const record = byKey.get(spec.demoKey);
    if (record) {
      acc.push({
        demoKey: record.demoKey,
        name: record.name,
        industry: record.industry || spec.industry,
        location: record.location || spec.location,
        companySize: record.companySize || spec.companySize,
        website: record.website || spec.website,
      });
    }
    return acc;
  }, []);
}

/**
 * Issue a time-limited, server-authenticated opaque token only for a seeded demo company.
 */
export async function issueDemoCompanySessionToken(payload = {}) {
  if (Object.prototype.hasOwnProperty.call(payload, 'companyId')) {
    throw new ApiError(
      400,
      'companyId cannot be supplied directly; select a seeded demonstration company',
      'VALIDATION_ERROR'
    );
  }

  const demoSpec = getDemoCompanySpecByKey(payload.demoKey);
  if (!demoSpec) {
    throw new ApiError(
      403,
      'Only seeded demonstration companies are permitted',
      'FORBIDDEN'
    );
  }

  const company = await Company.findOne({
    demoKey: demoSpec.demoKey,
    status: { $ne: 'Inactive' },
  }).select('_id demoKey name industry location companySize');

  if (!company) {
    throw new ApiError(
      404,
      'Selected demonstration company is not available',
      'NOT_FOUND'
    );
  }

  const { token, expiresAt } = issueDemoCompanyToken({
    companyId: company._id,
    demoKey: company.demoKey,
  });

  return {
    token,
    expiresAt,
    company: {
      demoKey: company.demoKey,
      name: company.name,
      industry: company.industry || demoSpec.industry,
      location: company.location || demoSpec.location,
    },
  };
}

/**
 * Validate token, payload, and idempotency key, then persist an accepted website activity.
 */
export async function recordActivity(payload = {}, options = {}) {
  const recalculateScore =
    typeof options.recalculateScore === 'function'
      ? options.recalculateScore
      : recalculateCompanyIntentScore;
  const createActivity =
    typeof options.createActivity === 'function'
      ? options.createActivity
      : (doc) => Activity.create(doc);

  if (Object.prototype.hasOwnProperty.call(payload, 'companyId')) {
    throw new ApiError(
      400,
      'Direct companyId assignment is not permitted; provide a valid companyToken',
      'VALIDATION_ERROR'
    );
  }

  const verifiedToken = verifyDemoCompanyToken(payload.companyToken);
  const demoSpec = getDemoCompanySpecByKey(verifiedToken.demoKey);
  if (!demoSpec || !mongoose.isValidObjectId(verifiedToken.companyId)) {
    throw new ApiError(
      401,
      'Invalid company activity token',
      'INVALID_COMPANY_TOKEN'
    );
  }

  const company = await Company.findOne({
    _id: verifiedToken.companyId,
    demoKey: demoSpec.demoKey,
    status: { $ne: 'Inactive' },
  }).select('_id demoKey name');

  if (!company) {
    throw new ApiError(
      401,
      'Company associated with activity token is not active',
      'INVALID_COMPANY_TOKEN'
    );
  }

  const visitorId =
    typeof payload.visitorId === 'string' ? payload.visitorId.trim() : '';
  const sessionId =
    typeof payload.sessionId === 'string' ? payload.sessionId.trim() : '';
  const eventType =
    typeof payload.eventType === 'string' ? payload.eventType.trim() : '';
  const page = typeof payload.page === 'string' ? payload.page.trim() : '';
  const idempotencyKey =
    typeof payload.idempotencyKey === 'string'
      ? payload.idempotencyKey.trim()
      : '';

  if (!visitorId || !sessionId || !eventType || !page || !idempotencyKey) {
    throw new ApiError(
      400,
      'visitorId, sessionId, eventType, page, and idempotencyKey are required',
      'VALIDATION_ERROR'
    );
  }

  if (!ACTIVITY_EVENT_TYPES.includes(eventType)) {
    throw new ApiError(
      400,
      `eventType must be one of: ${ACTIVITY_EVENT_TYPES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  if (payload.timestamp !== undefined) {
    const parsedTimestamp = new Date(payload.timestamp);
    if (Number.isNaN(parsedTimestamp.getTime())) {
      throw new ApiError(
        400,
        'timestamp must be a valid date',
        'VALIDATION_ERROR'
      );
    }
  }

  const cleanMetadata = validateMetadataObject(payload.eventMetadata);

  const existing = await Activity.findOne({ idempotencyKey });
  if (existing) {
    if (String(existing.companyId) !== String(company._id)) {
      throw new ApiError(
        409,
        'Idempotency key conflicts with another company activity',
        'CONFLICT'
      );
    }
    await recalculateScore(company._id, {
      referenceTime: new Date(),
      syncLatest: true,
    });
    return { activity: existing, duplicate: true };
  }

  const serverTimestamp = new Date();

  try {
    const activity = await createActivity({
      companyId: company._id,
      visitorId,
      sessionId,
      eventType,
      page,
      eventMetadata: cleanMetadata,
      timestamp: serverTimestamp,
      idempotencyKey,
    });
    await recalculateScore(company._id, {
      referenceTime: serverTimestamp,
      syncLatest: true,
    });
    return { activity, duplicate: false };
  } catch (error) {
    const mongoCode = error?.code ?? error?.cause?.code;
    if (mongoCode === 11000) {
      const concurrentExisting = await Activity.findOne({ idempotencyKey });
      if (concurrentExisting) {
        if (String(concurrentExisting.companyId) !== String(company._id)) {
          throw new ApiError(
            409,
            'Idempotency key conflicts with another company activity',
            'CONFLICT'
          );
        }
        await recalculateScore(company._id, {
          referenceTime: new Date(),
          syncLatest: true,
        });
        return { activity: concurrentExisting, duplicate: true };
      }
    }
    throw error;
  }
}

async function resolveScopedCompanyFilter(user, rawCompanyId) {
  if (typeof rawCompanyId === 'string' && rawCompanyId.trim()) {
    const companyId = rawCompanyId.trim();
    if (!/^[a-fA-F0-9]{24}$/.test(companyId) || !mongoose.isValidObjectId(companyId)) {
      throw new ApiError(
        400,
        'companyId must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }

    const company = await Company.findById(companyId).select(
      '_id name industry location status'
    );
    if (!company) {
      throw new ApiError(404, 'Company not found', 'NOT_FOUND');
    }

    const allowed = await canAccessCompany(user, company);
    if (!allowed) {
      throw new ApiError(
        403,
        'You do not have permission to view activities for this company',
        'FORBIDDEN'
      );
    }

    return { filterCompanyId: company._id, company };
  }

  if (user.role === 'Admin') {
    return { filterCompanyId: undefined, company: null };
  }

  if (user.role === 'Sales Representative') {
    const assignedCompanyIds = await getAssignedCompanyIds(user.id);
    return { filterCompanyId: { $in: assignedCompanyIds }, company: null };
  }

  // Sales Manager and Marketing Manager fail closed until team/campaign scoping exists.
  return { emptyScope: true, company: null };
}

export async function listActivities(user, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query, ALLOWED_SORT_FIELDS, {
    timestamp: -1,
    createdAt: -1,
  });

  const scope = await resolveScopedCompanyFilter(user, query.companyId);
  if (scope.emptyScope) {
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  const filter = {};
  if (scope.filterCompanyId !== undefined) {
    filter.companyId = scope.filterCompanyId;
  }

  if (typeof query.eventType === 'string' && query.eventType.trim()) {
    const eventType = query.eventType.trim();
    if (!ACTIVITY_EVENT_TYPES.includes(eventType)) {
      throw new ApiError(
        400,
        `eventType must be one of: ${ACTIVITY_EVENT_TYPES.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
    filter.eventType = eventType;
  }

  const [items, total] = await Promise.all([
    Activity.find(filter)
      .populate('companyId', 'name industry location status')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Activity.countDocuments(filter),
  ]);

  return {
    ...(scope.company ? { company: scope.company } : {}),
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getCompanyActivities(user, companyId, query = {}) {
  return listActivities(user, { ...query, companyId: String(companyId) });
}
