import mongoose from 'mongoose';
import Activity from '../models/Activity.js';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import { ApiError } from '../utils/ApiError.js';
import {
  canAccessCampaign,
  canAccessCampaignAccount,
  canAccessCompany,
} from '../utils/authorizationPolicies.js';
import { CAMPAIGN_STATUSES } from '../utils/crmConstants.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  parseSort,
} from '../utils/queryOptions.js';
import { refreshScopedCompanyIntentScores } from './intentScoringService.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const ALLOWED_SORT_FIELDS = [
  'name',
  'status',
  'minimumIntentScore',
  'startDate',
  'endDate',
  'createdAt',
  'updatedAt',
];

const EDITABLE_CAMPAIGN_FIELDS = [
  'name',
  'description',
  'targetIndustry',
  'targetLocation',
  'targetCompanySize',
  'minimumIntentScore',
  'startDate',
  'endDate',
  'status',
];

const PROTECTED_CAMPAIGN_FIELDS = [
  '_id',
  'id',
  'createdBy',
  'createdAt',
  'updatedAt',
];

function normalizeOptionalString(value) {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return '';
  }
  return typeof value === 'string' ? value.trim() : String(value).trim();
}

function parseCampaignDate(value, fieldName, { expandEndOfDay = false } = {}) {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || value === '') {
    return null;
  }

  const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(
      400,
      `${fieldName} must be a valid date`,
      'VALIDATION_ERROR'
    );
  }

  if (
    expandEndOfDay &&
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
  ) {
    parsed.setUTCHours(23, 59, 59, 999);
  }

  return parsed;
}

function pickEditableCampaignFields(payload = {}) {
  for (const field of PROTECTED_CAMPAIGN_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      throw new ApiError(
        400,
        `Field "${field}" cannot be modified directly`,
        'VALIDATION_ERROR'
      );
    }
  }

  const data = {};
  for (const field of EDITABLE_CAMPAIGN_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      data[field] = payload[field];
    }
  }

  if (data.status !== undefined && !CAMPAIGN_STATUSES.includes(data.status)) {
    throw new ApiError(
      400,
      `status must be one of: ${CAMPAIGN_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  if (data.minimumIntentScore !== undefined) {
    if (data.minimumIntentScore === null || data.minimumIntentScore === '') {
      data.minimumIntentScore = undefined;
    } else {
      const score = Number(data.minimumIntentScore);
      if (!Number.isFinite(score) || score < 0 || score > 100) {
        throw new ApiError(
          400,
          'minimumIntentScore must be a number between 0 and 100',
          'VALIDATION_ERROR'
        );
      }
      data.minimumIntentScore = score;
    }
  }

  for (const textField of [
    'description',
    'targetIndustry',
    'targetLocation',
    'targetCompanySize',
  ]) {
    if (data[textField] !== undefined) {
      data[textField] = normalizeOptionalString(data[textField]);
    }
  }

  if (data.startDate !== undefined) {
    data.startDate = parseCampaignDate(data.startDate, 'startDate');
  }
  if (data.endDate !== undefined) {
    data.endDate = parseCampaignDate(data.endDate, 'endDate', {
      expandEndOfDay: true,
    });
  }

  return data;
}

function validateDateRange(startDate, endDate) {
  if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
    throw new ApiError(
      400,
      'endDate must be on or after startDate',
      'VALIDATION_ERROR'
    );
  }
}

function buildTargetCompanyFilter(criteria = {}) {
  const filter = { status: { $ne: 'Inactive' } };

  const industry = normalizeOptionalString(criteria.targetIndustry);
  if (industry) {
    filter.industry = new RegExp(escapeRegex(industry), 'i');
  }

  const location = normalizeOptionalString(criteria.targetLocation);
  if (location) {
    filter.location = new RegExp(escapeRegex(location), 'i');
  }

  const companySize = normalizeOptionalString(criteria.targetCompanySize);
  if (companySize) {
    filter.companySize = new RegExp(`^${escapeRegex(companySize)}$`, 'i');
  }

  if (
    criteria.minimumIntentScore !== undefined &&
    criteria.minimumIntentScore !== null &&
    criteria.minimumIntentScore !== ''
  ) {
    const minScore = Number(criteria.minimumIntentScore);
    if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) {
      throw new ApiError(
        400,
        'minimumIntentScore must be a number between 0 and 100',
        'VALIDATION_ERROR'
      );
    }
    filter.intentScore = { $gte: minScore };
  }

  return filter;
}

function buildDateWindowMatch(fieldName, campaign) {
  const bounds = {};
  if (campaign.startDate) {
    bounds.$gte = new Date(campaign.startDate);
  }
  if (campaign.endDate) {
    const end = new Date(campaign.endDate);
    if (
      end.getUTCHours() === 0 &&
      end.getUTCMinutes() === 0 &&
      end.getUTCSeconds() === 0 &&
      end.getUTCMilliseconds() === 0
    ) {
      end.setUTCHours(23, 59, 59, 999);
    }
    bounds.$lte = end;
  }
  return Object.keys(bounds).length > 0 ? { [fieldName]: bounds } : {};
}

async function getPermittedCampaignOrThrow(user, campaignId) {
  const campaign = await Campaign.findById(campaignId);
  if (!campaign) {
    throw new ApiError(404, 'Campaign not found', 'NOT_FOUND');
  }

  if (!canAccessCampaign(user, campaign)) {
    throw new ApiError(
      403,
      'You do not have permission to access this campaign',
      'FORBIDDEN'
    );
  }

  await campaign.populate('createdBy', 'name email role');
  return campaign;
}

/**
 * Compute campaign performance metrics from CampaignAccount, Contact, Activity, and Lead collections
 * using MongoDB aggregation pipelines. Shared by M7 campaign views and M8 analytics dashboard.
 */
export async function calculateCampaignPerformance(campaign) {
  const accountRows = await CampaignAccount.aggregate([
    { $match: { campaignId: new mongoose.Types.ObjectId(campaign._id) } },
    { $group: { _id: '$campaignId', companyIds: { $addToSet: '$companyId' } } },
  ]);

  const companyIds = accountRows[0]?.companyIds || [];
  if (companyIds.length === 0) {
    return {
      campaignId: String(campaign._id),
      name: campaign.name,
      status: campaign.status || 'Draft',
      totalTargetedCompanies: 0,
      totalContactsTargeted: 0,
      enquiriesCount: 0,
      totalLeads: 0,
      convertedLeadsCount: 0,
      conversionRate: 0,
      openRevenuePipeline: 0,
    };
  }

  const activityMatch = {
    companyId: { $in: companyIds },
    eventType: 'contact_form_submission',
    ...buildDateWindowMatch('timestamp', campaign),
  };
  const leadMatch = {
    companyId: { $in: companyIds },
    ...buildDateWindowMatch('createdAt', campaign),
  };

  const [contactStats, activityStats, leadStats] = await Promise.all([
    Contact.aggregate([
      { $match: { companyId: { $in: companyIds } } },
      { $count: 'count' },
    ]),
    Activity.aggregate([
      { $match: activityMatch },
      { $count: 'count' },
    ]),
    Lead.aggregate([
      { $match: leadMatch },
      {
        $group: {
          _id: null,
          totalLeads: { $sum: 1 },
          convertedLeadsCount: {
            $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
          },
          openRevenuePipeline: {
            $sum: {
              $cond: [
                { $in: ['$status', ['Converted', 'Lost']] },
                0,
                { $ifNull: ['$estimatedValue', 0] },
              ],
            },
          },
        },
      },
    ]),
  ]);

  const totalContactsTargeted = contactStats[0]?.count || 0;
  const enquiriesCount = activityStats[0]?.count || 0;
  const totalLeads = leadStats[0]?.totalLeads || 0;
  const convertedLeadsCount = leadStats[0]?.convertedLeadsCount || 0;
  const openRevenuePipeline = leadStats[0]?.openRevenuePipeline || 0;
  const conversionRate =
    totalLeads === 0
      ? 0
      : Number(((convertedLeadsCount / totalLeads) * 100).toFixed(1));

  return {
    campaignId: String(campaign._id),
    name: campaign.name,
    status: campaign.status || 'Draft',
    totalTargetedCompanies: companyIds.length,
    totalContactsTargeted,
    enquiriesCount,
    totalLeads,
    convertedLeadsCount,
    conversionRate,
    openRevenuePipeline,
  };
}

/**
 * Compute campaign performance across multiple campaigns using batched MongoDB aggregations
 * instead of 4N separate per-campaign queries.
 */
export async function calculateCampaignPerformanceList(campaigns = []) {
  if (!Array.isArray(campaigns) || campaigns.length === 0) {
    return [];
  }

  const campaignIds = campaigns.map((c) => new mongoose.Types.ObjectId(c._id));
  const accountRows = await CampaignAccount.aggregate([
    { $match: { campaignId: { $in: campaignIds } } },
    { $group: { _id: '$campaignId', companyIds: { $addToSet: '$companyId' } } },
  ]);

  const companyIdsByCampaign = new Map(
    accountRows.map((row) => [String(row._id), row.companyIds || []])
  );

  const unionCompanyMap = new Map();
  for (const companyIds of companyIdsByCampaign.values()) {
    for (const companyId of companyIds) {
      unionCompanyMap.set(String(companyId), companyId);
    }
  }
  const unionCompanyIds = Array.from(unionCompanyMap.values());

  if (unionCompanyIds.length === 0) {
    return campaigns.map((campaign) => ({
      campaignId: String(campaign._id),
      name: campaign.name,
      status: campaign.status || 'Draft',
      totalTargetedCompanies: 0,
      totalContactsTargeted: 0,
      enquiriesCount: 0,
      totalLeads: 0,
      convertedLeadsCount: 0,
      conversionRate: 0,
      openRevenuePipeline: 0,
    }));
  }

  const contactRows = await Contact.aggregate([
    { $match: { companyId: { $in: unionCompanyIds } } },
    { $group: { _id: '$companyId', count: { $sum: 1 } } },
  ]);
  const contactCountByCompany = new Map(
    contactRows.map((row) => [String(row._id), row.count])
  );

  // Batch unwindowed campaigns (no startDate and no endDate) into one Activity + Lead aggregation
  const hasUnwindowed = campaigns.some(
    (c) => !c.startDate && !c.endDate && (companyIdsByCampaign.get(String(c._id))?.length || 0) > 0
  );

  const [unwindowedActivities, unwindowedLeads] = hasUnwindowed
    ? await Promise.all([
        Activity.aggregate([
          {
            $match: {
              companyId: { $in: unionCompanyIds },
              eventType: 'contact_form_submission',
            },
          },
          { $group: { _id: '$companyId', count: { $sum: 1 } } },
        ]),
        Lead.aggregate([
          { $match: { companyId: { $in: unionCompanyIds } } },
          {
            $group: {
              _id: '$companyId',
              totalLeads: { $sum: 1 },
              convertedLeadsCount: {
                $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
              },
              openRevenuePipeline: {
                $sum: {
                  $cond: [
                    { $in: ['$status', ['Converted', 'Lost']] },
                    0,
                    { $ifNull: ['$estimatedValue', 0] },
                  ],
                },
              },
            },
          },
        ]),
      ])
    : [[], []];

  const unwindowedActivityByCompany = new Map(
    unwindowedActivities.map((row) => [String(row._id), row.count])
  );
  const unwindowedLeadByCompany = new Map(
    unwindowedLeads.map((row) => [String(row._id), row])
  );

  return Promise.all(
    campaigns.map(async (campaign) => {
      const companyIds = companyIdsByCampaign.get(String(campaign._id)) || [];
      if (companyIds.length === 0) {
        return {
          campaignId: String(campaign._id),
          name: campaign.name,
          status: campaign.status || 'Draft',
          totalTargetedCompanies: 0,
          totalContactsTargeted: 0,
          enquiriesCount: 0,
          totalLeads: 0,
          convertedLeadsCount: 0,
          conversionRate: 0,
          openRevenuePipeline: 0,
        };
      }

      const companyIdKeys = companyIds.map((id) => String(id));
      const totalContactsTargeted = companyIdKeys.reduce(
        (sum, idKey) => sum + (contactCountByCompany.get(idKey) || 0),
        0
      );

      let enquiriesCount = 0;
      let totalLeads = 0;
      let convertedLeadsCount = 0;
      let openRevenuePipeline = 0;

      if (!campaign.startDate && !campaign.endDate) {
        for (const idKey of companyIdKeys) {
          enquiriesCount += unwindowedActivityByCompany.get(idKey) || 0;
          const leadStat = unwindowedLeadByCompany.get(idKey);
          if (leadStat) {
            totalLeads += leadStat.totalLeads || 0;
            convertedLeadsCount += leadStat.convertedLeadsCount || 0;
            openRevenuePipeline += leadStat.openRevenuePipeline || 0;
          }
        }
      } else {
        const [activityStats, leadStats] = await Promise.all([
          Activity.aggregate([
            {
              $match: {
                companyId: { $in: companyIds },
                eventType: 'contact_form_submission',
                ...buildDateWindowMatch('timestamp', campaign),
              },
            },
            { $count: 'count' },
          ]),
          Lead.aggregate([
            {
              $match: {
                companyId: { $in: companyIds },
                ...buildDateWindowMatch('createdAt', campaign),
              },
            },
            {
              $group: {
                _id: null,
                totalLeads: { $sum: 1 },
                convertedLeadsCount: {
                  $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
                },
                openRevenuePipeline: {
                  $sum: {
                    $cond: [
                      { $in: ['$status', ['Converted', 'Lost']] },
                      0,
                      { $ifNull: ['$estimatedValue', 0] },
                    ],
                  },
                },
              },
            },
          ]),
        ]);
        enquiriesCount = activityStats[0]?.count || 0;
        totalLeads = leadStats[0]?.totalLeads || 0;
        convertedLeadsCount = leadStats[0]?.convertedLeadsCount || 0;
        openRevenuePipeline = leadStats[0]?.openRevenuePipeline || 0;
      }

      const conversionRate =
        totalLeads === 0
          ? 0
          : Number(((convertedLeadsCount / totalLeads) * 100).toFixed(1));

      return {
        campaignId: String(campaign._id),
        name: campaign.name,
        status: campaign.status || 'Draft',
        totalTargetedCompanies: companyIds.length,
        totalContactsTargeted,
        enquiriesCount,
        totalLeads,
        convertedLeadsCount,
        conversionRate,
        openRevenuePipeline,
      };
    })
  );
}

export async function createCampaign(user, payload) {
  const data = pickEditableCampaignFields(payload);
  if (!data.status) {
    data.status = 'Draft';
  }
  validateDateRange(data.startDate, data.endDate);

  const campaign = await Campaign.create({
    ...data,
    createdBy: user.id,
  });
  await campaign.populate('createdBy', 'name email role');
  return campaign;
}

export async function listCampaigns(user, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query, ALLOWED_SORT_FIELDS, { createdAt: -1 });

  const filter = {};
  if (user.role === 'Marketing Manager') {
    filter.createdBy = user.id;
  } else if (user.role !== 'Admin') {
    return {
      items: [],
      pagination: buildPaginationMeta({ page, limit, total: 0 }),
    };
  }

  if (typeof query.search === 'string' && query.search.trim()) {
    filter.name = new RegExp(escapeRegex(query.search.trim()), 'i');
  }
  if (typeof query.status === 'string' && query.status.trim()) {
    const status = query.status.trim();
    if (!CAMPAIGN_STATUSES.includes(status)) {
      throw new ApiError(
        400,
        `status filter must be one of: ${CAMPAIGN_STATUSES.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
    filter.status = status;
  }
  if (typeof query.targetIndustry === 'string' && query.targetIndustry.trim()) {
    filter.targetIndustry = new RegExp(
      escapeRegex(query.targetIndustry.trim()),
      'i'
    );
  }

  const [items, total] = await Promise.all([
    Campaign.find(filter)
      .populate('createdBy', 'name email role')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Campaign.countDocuments(filter),
  ]);

  const campaignIds = items.map((item) => item._id);
  const accountCounts =
    campaignIds.length > 0
      ? await CampaignAccount.aggregate([
          { $match: { campaignId: { $in: campaignIds } } },
          { $group: { _id: '$campaignId', count: { $sum: 1 } } },
        ])
      : [];

  const countMap = new Map(
    accountCounts.map((row) => [String(row._id), row.count])
  );

  const enrichedItems = items.map((item) => ({
    ...item.toObject(),
    associatedCompaniesCount: countMap.get(String(item._id)) || 0,
  }));

  return {
    items: enrichedItems,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getCampaignById(user, campaignId) {
  const campaign = await getPermittedCampaignOrThrow(user, campaignId);

  const [associations, performance] = await Promise.all([
    CampaignAccount.find({ campaignId: campaign._id })
      .populate(
        'companyId',
        'name website industry location companySize status intentScore intentClassification'
      )
      .sort({ createdAt: -1 }),
    calculateCampaignPerformance(campaign),
  ]);

  const associatedCompanies = associations
    .filter((assoc) => assoc.companyId)
    .map((assoc) => ({
      associationId: String(assoc._id),
      associatedAt: assoc.createdAt,
      company: assoc.companyId,
    }));

  return {
    campaign,
    associatedCompanies,
    performance,
  };
}

export async function updateCampaign(user, campaignId, payload) {
  const campaign = await getPermittedCampaignOrThrow(user, campaignId);
  const updates = pickEditableCampaignFields(payload);

  const nextStart =
    updates.startDate !== undefined ? updates.startDate : campaign.startDate;
  const nextEnd = updates.endDate !== undefined ? updates.endDate : campaign.endDate;
  validateDateRange(nextStart, nextEnd);

  Object.assign(campaign, updates);
  await campaign.save();
  await campaign.populate('createdBy', 'name email role');
  return campaign;
}

export async function updateCampaignStatus(user, campaignId, status) {
  if (!CAMPAIGN_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `status must be one of: ${CAMPAIGN_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  const campaign = await getPermittedCampaignOrThrow(user, campaignId);
  campaign.status = status;
  await campaign.save();
  await campaign.populate('createdBy', 'name email role');
  return campaign;
}

async function queryMatchingCompaniesForCriteria(
  criteria,
  { associatedCompanyIds = new Set(), query = {} } = {}
) {
  const { page, limit, skip } = parsePagination(query, {
    defaultLimit: 25,
    maxLimit: 100,
  });

  // Refresh M6 rolling 30-day scores on non-inactive companies matching non-score filters
  // before evaluating minimumIntentScore threshold.
  const baseRefreshFilter = buildTargetCompanyFilter({
    targetIndustry: criteria.targetIndustry,
    targetLocation: criteria.targetLocation,
    targetCompanySize: criteria.targetCompanySize,
  });
  await refreshScopedCompanyIntentScores(baseRefreshFilter);

  const targetFilter = buildTargetCompanyFilter(criteria);

  const [companies, total] = await Promise.all([
    Company.find(targetFilter)
      .sort({ intentScore: -1, name: 1 })
      .skip(skip)
      .limit(limit)
      .select(
        'name website industry location companySize status intentScore intentClassification'
      ),
    Company.countDocuments(targetFilter),
  ]);

  const items = companies.map((company) => ({
    ...company.toObject(),
    isAssociated: associatedCompanyIds.has(String(company._id)),
  }));

  return {
    criteria: {
      targetIndustry: normalizeOptionalString(criteria.targetIndustry) || '',
      targetLocation: normalizeOptionalString(criteria.targetLocation) || '',
      targetCompanySize: normalizeOptionalString(criteria.targetCompanySize) || '',
      minimumIntentScore:
        criteria.minimumIntentScore !== undefined &&
        criteria.minimumIntentScore !== null &&
        criteria.minimumIntentScore !== ''
          ? Number(criteria.minimumIntentScore)
          : null,
    },
    items,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function previewMatchingCompanies(query = {}) {
  return queryMatchingCompaniesForCriteria(query, { query });
}

export async function getCampaignMatchingCompanies(user, campaignId, query = {}) {
  const campaign = await getPermittedCampaignOrThrow(user, campaignId);

  const criteria = {
    targetIndustry:
      query.targetIndustry !== undefined
        ? query.targetIndustry
        : campaign.targetIndustry,
    targetLocation:
      query.targetLocation !== undefined
        ? query.targetLocation
        : campaign.targetLocation,
    targetCompanySize:
      query.targetCompanySize !== undefined
        ? query.targetCompanySize
        : campaign.targetCompanySize,
    minimumIntentScore:
      query.minimumIntentScore !== undefined
        ? query.minimumIntentScore
        : campaign.minimumIntentScore,
  };

  const existingAssociations = await CampaignAccount.find({
    campaignId: campaign._id,
  })
    .select('companyId')
    .lean();
  const associatedSet = new Set(
    existingAssociations.map((row) => String(row.companyId))
  );

  return queryMatchingCompaniesForCriteria(criteria, {
    associatedCompanyIds: associatedSet,
    query,
  });
}

export async function getCampaignAccounts(user, campaignId) {
  const campaign = await getPermittedCampaignOrThrow(user, campaignId);
  const associations = await CampaignAccount.find({ campaignId: campaign._id })
    .populate(
      'companyId',
      'name website industry location companySize status intentScore intentClassification'
    )
    .sort({ createdAt: -1 });

  return associations
    .filter((assoc) => assoc.companyId)
    .map((assoc) => ({
      associationId: String(assoc._id),
      associatedAt: assoc.createdAt,
      company: assoc.companyId,
    }));
}

export async function associateCampaignAccounts(
  user,
  campaignId,
  payload = {},
  options = {}
) {
  const campaign = await getPermittedCampaignOrThrow(user, campaignId);

  const rawIds = Array.isArray(payload.companyIds)
    ? payload.companyIds
    : payload.companyId
      ? [payload.companyId]
      : [];

  const uniqueCompanyIds = Array.from(
    new Set(
      rawIds
        .filter((id) => typeof id === 'string' && id.trim() !== '')
        .map((id) => id.trim())
    )
  );

  if (uniqueCompanyIds.length === 0) {
    throw new ApiError(
      400,
      'At least one companyId is required',
      'VALIDATION_ERROR'
    );
  }

  for (const companyId of uniqueCompanyIds) {
    if (!OBJECT_ID_REGEX.test(companyId) || !mongoose.isValidObjectId(companyId)) {
      throw new ApiError(
        400,
        'Each companyId must be a valid ObjectId',
        'VALIDATION_ERROR'
      );
    }
  }

  const companies = await Company.find({ _id: { $in: uniqueCompanyIds } });
  const companyMap = new Map(companies.map((c) => [String(c._id), c]));

  if (companyMap.size !== uniqueCompanyIds.length) {
    throw new ApiError(404, 'One or more companies not found', 'NOT_FOUND');
  }

  // Enforce access to both Campaign and Company records for every association.
  const permittedMarketingCompanyIds =
    options.permittedCompanyIds ||
    (user.role === 'Marketing Manager'
      ? companies.filter((c) => c.status !== 'Inactive').map((c) => c._id)
      : undefined);

  for (const companyId of uniqueCompanyIds) {
    const company = companyMap.get(companyId);
    if (company.status === 'Inactive') {
      throw new ApiError(
        400,
        `Cannot associate inactive company "${company.name}" with a campaign`,
        'VALIDATION_ERROR'
      );
    }

    const canCompany = await canAccessCompany(user, company, {
      permittedCompanyIds: permittedMarketingCompanyIds,
    });
    const canAssociation = await canAccessCampaignAccount(
      user,
      { campaignId: campaign._id, companyId: company._id },
      {
        campaign,
        company,
        permittedCompanyIds: permittedMarketingCompanyIds,
      }
    );

    if (!canCompany || !canAssociation) {
      throw new ApiError(
        403,
        'You do not have permission to associate one or more selected companies with this campaign',
        'FORBIDDEN'
      );
    }
  }

  const existing = await CampaignAccount.find({
    campaignId: campaign._id,
    companyId: { $in: uniqueCompanyIds },
  }).lean();

  if (existing.length > 0) {
    throw new ApiError(
      409,
      'One or more selected companies are already associated with this campaign',
      'CONFLICT'
    );
  }

  try {
    const created = await CampaignAccount.insertMany(
      uniqueCompanyIds.map((companyId) => ({
        campaignId: campaign._id,
        companyId,
      })),
      { ordered: true }
    );

    const associatedCompanies = await getCampaignAccounts(user, campaign._id);
    const performance = await calculateCampaignPerformance(campaign);

    return {
      addedCount: created.length,
      associatedCompanies,
      performance,
    };
  } catch (error) {
    const mongoCode = error?.code ?? error?.cause?.code;
    if (mongoCode === 11000) {
      throw new ApiError(
        409,
        'One or more selected companies are already associated with this campaign',
        'CONFLICT'
      );
    }
    throw error;
  }
}

export async function removeCampaignAccount(user, campaignId, companyId) {
  const campaign = await getPermittedCampaignOrThrow(user, campaignId);

  const deleted = await CampaignAccount.findOneAndDelete({
    campaignId: campaign._id,
    companyId,
  });

  if (!deleted) {
    throw new ApiError(
      404,
      'Campaign-company association not found',
      'NOT_FOUND'
    );
  }

  const [associatedCompanies, performance] = await Promise.all([
    getCampaignAccounts(user, campaign._id),
    calculateCampaignPerformance(campaign),
  ]);

  return {
    removedCompanyId: String(companyId),
    associatedCompanies,
    performance,
  };
}

export async function getCampaignPerformance(user, campaignId) {
  const campaign = await getPermittedCampaignOrThrow(user, campaignId);
  return calculateCampaignPerformance(campaign);
}
