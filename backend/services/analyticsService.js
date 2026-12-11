import mongoose from 'mongoose';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import { getAssignedCompanyIds } from '../utils/authorizationPolicies.js';
import { LEAD_STATUSES } from '../utils/crmConstants.js';
import { calculateCampaignPerformanceList } from './campaignService.js';
import { refreshScopedCompanyIntentScores } from './intentScoringService.js';

function toObjectIdList(ids = []) {
  return ids
    .filter((id) => id && mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(String(id)));
}

async function resolveAnalyticsScope(user, options = {}) {
  if (user.role === 'Admin') {
    return {
      isUnmappedManager: false,
      companyMatch: {},
      contactMatch: {},
      leadMatch: {},
      campaignMatch: {},
      canViewLeads: true,
      canViewCampaigns: true,
      canViewSalesRepPerf: true,
    };
  }

  if (user.role === 'Sales Representative') {
    const assignedCompanyIds = toObjectIdList(await getAssignedCompanyIds(user.id));
    const repObjectId = new mongoose.Types.ObjectId(String(user.id));

    return {
      isUnmappedManager: false,
      companyMatch: { _id: { $in: assignedCompanyIds } },
      contactMatch: { companyId: { $in: assignedCompanyIds } },
      leadMatch: { assignedTo: repObjectId },
      campaignMatch: null,
      canViewLeads: true,
      canViewCampaigns: false,
      canViewSalesRepPerf: true,
    };
  }

  if (user.role === 'Marketing Manager') {
    const managerId = new mongoose.Types.ObjectId(String(user.id));
    const ownedCampaigns = await Campaign.find({ createdBy: managerId })
      .select('_id')
      .lean();
    const ownedCampaignIds = ownedCampaigns.map((c) => c._id);

    const targetedAccountRows =
      ownedCampaignIds.length > 0
        ? await CampaignAccount.aggregate([
            { $match: { campaignId: { $in: ownedCampaignIds } } },
            { $group: { _id: null, companyIds: { $addToSet: '$companyId' } } },
          ])
        : [];
    const marketingCompanyIds = toObjectIdList(
      targetedAccountRows[0]?.companyIds || []
    );

    return {
      isUnmappedManager: false,
      companyMatch: { _id: { $in: marketingCompanyIds } },
      contactMatch: { companyId: { $in: marketingCompanyIds } },
      leadMatch: null,
      campaignMatch: { createdBy: managerId },
      canViewLeads: false,
      canViewCampaigns: true,
      canViewSalesRepPerf: false,
    };
  }

  if (user.role === 'Sales Manager') {
    const permittedAssigneeIds = toObjectIdList(options.permittedAssigneeIds || []);
    const permittedCompanyIds = toObjectIdList(options.permittedCompanyIds || []);

    if (permittedAssigneeIds.length === 0 && permittedCompanyIds.length === 0) {
      // Fail closed until explicit Sales Manager -> team/rep mapping exists in User schema.
      return {
        isUnmappedManager: true,
        companyMatch: null,
        contactMatch: null,
        leadMatch: null,
        campaignMatch: null,
        canViewLeads: false,
        canViewCampaigns: false,
        canViewSalesRepPerf: false,
      };
    }

    return {
      isUnmappedManager: false,
      companyMatch: { _id: { $in: permittedCompanyIds } },
      contactMatch: { companyId: { $in: permittedCompanyIds } },
      leadMatch: { assignedTo: { $in: permittedAssigneeIds } },
      campaignMatch: null,
      canViewLeads: true,
      canViewCampaigns: false,
      canViewSalesRepPerf: true,
    };
  }

  return {
    isUnmappedManager: false,
    companyMatch: null,
    contactMatch: null,
    leadMatch: null,
    campaignMatch: null,
    canViewLeads: false,
    canViewCampaigns: false,
    canViewSalesRepPerf: false,
  };
}

/**
 * Compute all M8 summary metrics and chart datasets using MongoDB aggregation pipelines
 * strictly scoped to the authenticated user's permitted records.
 */
export async function getDashboardAnalytics(user, options = {}) {
  const scope = await resolveAnalyticsScope(user, options);
  const referenceTime = options.referenceTime || new Date();

  if (scope.companyMatch) {
    await refreshScopedCompanyIntentScores(scope.companyMatch, { referenceTime });
  }

  const companyAggregationPromise = scope.companyMatch
    ? Promise.all([
        Company.aggregate([
          { $match: scope.companyMatch },
          {
            $facet: {
              summary: [
                {
                  $group: {
                    _id: null,
                    totalCompanies: { $sum: 1 },
                    highIntentCompanies: {
                      $sum: {
                        $cond: [
                          { $eq: ['$intentClassification', 'High Intent'] },
                          1,
                          0,
                        ],
                      },
                    },
                  },
                },
              ],
              byIndustry: [
                {
                  $project: {
                    industryLabel: {
                      $let: {
                        vars: {
                          trimmed: {
                            $trim: { input: { $ifNull: ['$industry', ''] } },
                          },
                        },
                        in: {
                          $cond: [
                            { $eq: ['$$trimmed', ''] },
                            'Unspecified',
                            '$$trimmed',
                          ],
                        },
                      },
                    },
                  },
                },
                { $group: { _id: '$industryLabel', count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } },
                { $project: { _id: 0, industry: '$_id', count: 1 } },
              ],
            },
          },
        ]),
        Company.find({
          ...scope.companyMatch,
          intentClassification: 'High Intent',
        })
          .sort({ intentScore: -1, name: 1 })
          .limit(10)
          .select(
            '_id name industry location companySize status intentScore intentClassification'
          )
          .lean(),
      ])
    : Promise.resolve([[{ summary: [], byIndustry: [] }], []]);

  const contactCountPromise = scope.contactMatch
    ? Contact.countDocuments(scope.contactMatch)
    : Promise.resolve(0);

  const leadAggregationPromise = scope.leadMatch
    ? Lead.aggregate([
        { $match: scope.leadMatch },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  totalLeads: { $sum: 1 },
                  convertedLeads: {
                    $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
                  },
                  revenuePipeline: {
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
            ],
            byStatus: [
              {
                $group: {
                  _id: { $ifNull: ['$status', 'Unknown'] },
                  count: { $sum: 1 },
                  totalValue: { $sum: { $ifNull: ['$estimatedValue', 0] } },
                },
              },
            ],
            monthly: [
              {
                $group: {
                  _id: {
                    $dateToString: { format: '%Y-%m', date: '$createdAt' },
                  },
                  count: { $sum: 1 },
                  totalValue: { $sum: { $ifNull: ['$estimatedValue', 0] } },
                },
              },
              { $sort: { _id: 1 } },
              {
                $project: {
                  _id: 0,
                  month: '$_id',
                  count: 1,
                  totalValue: 1,
                },
              },
            ],
            byRep: scope.canViewSalesRepPerf
              ? [
                  { $match: { assignedTo: { $ne: null } } },
                  {
                    $group: {
                      _id: '$assignedTo',
                      totalAssignedLeads: { $sum: 1 },
                      convertedLeads: {
                        $sum: {
                          $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0],
                        },
                      },
                      openPipelineValue: {
                        $sum: {
                          $cond: [
                            { $in: ['$status', ['Converted', 'Lost']] },
                            0,
                            { $ifNull: ['$estimatedValue', 0] },
                          ],
                        },
                      },
                      totalLeadValue: {
                        $sum: { $ifNull: ['$estimatedValue', 0] },
                      },
                    },
                  },
                  {
                    $lookup: {
                      from: 'users',
                      localField: '_id',
                      foreignField: '_id',
                      as: 'rep',
                    },
                  },
                  {
                    $unwind: {
                      path: '$rep',
                      preserveNullAndEmptyArrays: true,
                    },
                  },
                  {
                    $project: {
                      _id: 0,
                      repId: { $toString: '$_id' },
                      name: { $ifNull: ['$rep.name', 'Unknown Representative'] },
                      email: { $ifNull: ['$rep.email', ''] },
                      totalAssignedLeads: 1,
                      convertedLeads: 1,
                      openPipelineValue: 1,
                      totalLeadValue: 1,
                    },
                  },
                  { $sort: { convertedLeads: -1, openPipelineValue: -1, name: 1 } },
                ]
              : [{ $limit: 0 }],
          },
        },
      ])
    : Promise.resolve([{ summary: [], byStatus: [], monthly: [], byRep: [] }]);

  const MAX_ANALYTICS_CAMPAIGNS = 50;

  const campaignAggregationPromise = scope.campaignMatch
    ? Promise.all([
        Campaign.countDocuments({ ...scope.campaignMatch, status: 'Active' }),
        Campaign.find(scope.campaignMatch)
          .sort({ createdAt: -1 })
          .limit(MAX_ANALYTICS_CAMPAIGNS)
          .lean(),
      ])
    : Promise.resolve([0, []]);

  const [
    [companyFacetRows, highIntentCompaniesList],
    totalContacts,
    leadFacetRows,
    [activeCampaigns, scopedCampaigns],
  ] = await Promise.all([
    companyAggregationPromise,
    contactCountPromise,
    leadAggregationPromise,
    campaignAggregationPromise,
  ]);

  const companySummary = companyFacetRows?.[0]?.summary?.[0] || {};
  const companiesByIndustry = companyFacetRows?.[0]?.byIndustry || [];

  const leadSummary = leadFacetRows?.[0]?.summary?.[0] || {};
  const rawLeadStatuses = leadFacetRows?.[0]?.byStatus || [];
  const monthlyLeadGeneration = leadFacetRows?.[0]?.monthly || [];
  const rawByRep = leadFacetRows?.[0]?.byRep || [];

  const totalCompanies = companySummary.totalCompanies || 0;
  const highIntentCompanies = companySummary.highIntentCompanies || 0;
  const totalLeads = leadSummary.totalLeads || 0;
  const convertedLeads = leadSummary.convertedLeads || 0;
  const revenuePipeline = leadSummary.revenuePipeline || 0;
  const conversionRate =
    totalLeads === 0
      ? 0
      : Number(((convertedLeads / totalLeads) * 100).toFixed(1));

  // Normalize lead statuses in canonical order when lead scope is accessible
  const statusMap = new Map(
    rawLeadStatuses.map((item) => [item._id, item])
  );
  const leadsByStatus = scope.canViewLeads && totalLeads > 0
    ? LEAD_STATUSES.map((status) => ({
        status,
        count: statusMap.get(status)?.count || 0,
        totalValue: statusMap.get(status)?.totalValue || 0,
      }))
    : [];

  const salesRepPerformance = rawByRep.map((rep) => ({
    ...rep,
    conversionRate:
      rep.totalAssignedLeads === 0
        ? 0
        : Number(((rep.convertedLeads / rep.totalAssignedLeads) * 100).toFixed(1)),
  }));

  const campaignPerformance = scope.canViewCampaigns
    ? await calculateCampaignPerformanceList(scopedCampaigns)
    : [];

  return {
    scope: {
      role: user.role,
      isUnmappedManager: scope.isUnmappedManager,
      canViewLeads: scope.canViewLeads,
      canViewCampaigns: scope.canViewCampaigns,
      canViewSalesRepPerf: scope.canViewSalesRepPerf,
    },
    summary: {
      totalCompanies,
      totalContacts,
      totalLeads,
      highIntentCompanies,
      activeCampaigns,
      convertedLeads,
      conversionRate,
      revenuePipeline,
    },
    charts: {
      leadsByStatus,
      companiesByIndustry,
      monthlyLeadGeneration,
      campaignPerformance,
      highIntentCompanies: highIntentCompaniesList,
      salesRepPerformance,
    },
  };
}
