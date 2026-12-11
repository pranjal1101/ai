import mongoose from 'mongoose';
import Activity from '../models/Activity.js';
import Company from '../models/Company.js';
import { ApiError } from '../utils/ApiError.js';
import { canAccessCompany } from '../utils/authorizationPolicies.js';
import {
  ACTIVITY_EVENT_TYPES,
  INTENT_ACTIVITY_WEIGHTS,
  INTENT_CLASSIFICATIONS,
  INTENT_WINDOW_DAYS,
  MAX_REPEATED_VISIT_BONUSES_PER_VISITOR,
} from '../utils/crmConstants.js';
import { notifyHighIntentCompany } from './notificationService.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const INTENT_WINDOW_MS = INTENT_WINDOW_DAYS * MS_PER_DAY;
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

/**
 * Resolve a deterministic rolling 30-day [windowStart, windowEnd] pair.
 */
export function resolveScoringWindow(referenceTime = new Date()) {
  const windowEnd =
    referenceTime instanceof Date
      ? new Date(referenceTime.getTime())
      : new Date(referenceTime);

  if (Number.isNaN(windowEnd.getTime())) {
    throw new ApiError(
      400,
      'Invalid scoring referenceTime',
      'VALIDATION_ERROR'
    );
  }

  const windowStart = new Date(windowEnd.getTime() - INTENT_WINDOW_MS);
  return { windowStart, windowEnd };
}

/**
 * Clamp and round a raw weighted total to an integer within [0, 100].
 */
export function normalizeIntentScore(rawScore) {
  if (typeof rawScore !== 'number' || !Number.isFinite(rawScore) || rawScore <= 0) {
    return 0;
  }
  return Math.min(100, Math.round(rawScore));
}

/**
 * Map a normalized [0, 100] integer score onto the approved Company intent classifications:
 * - 0..39  -> Low Intent
 * - 40..69 -> Medium Intent
 * - 70..100 -> High Intent
 */
export function classifyIntentScore(normalizedScore) {
  const score = normalizeIntentScore(normalizedScore);
  if (score >= 70) {
    return INTENT_CLASSIFICATIONS[2];
  }
  if (score >= 40) {
    return INTENT_CLASSIFICATIONS[1];
  }
  return INTENT_CLASSIFICATIONS[0];
}

/**
 * Deterministically aggregate stored Activity records for a single company into a score breakdown.
 *
 * Aggregation and repeated-visit rules:
 * 1. Only activities with timestamps inside [windowStart, windowEnd] are included (no time decay).
 * 2. Events carrying duplicate non-empty idempotencyKey values are ignored defensively.
 * 3. Standard event types (homepage_visit +5, product_page_visit +10, pricing_page_visit +20,
 *    brochure_download +15, contact_form_submission +30) earn their fixed weight per accepted event.
 * 4. repeated_visit (+10) is awarded at most once per distinct (visitorId, sessionId) pair,
 *    and each visitorId is capped independently at MAX_REPEATED_VISIT_BONUSES_PER_VISITOR (3)
 *    bonuses within the rolling 30-day window. Repeated events without a valid sessionId or
 *    exceeding the per-visitor cap are counted in recorded activity counts but earn 0 bonus points.
 * 5. The raw weighted total is normalized to an integer [0, 100] and mapped to Low/Medium/High Intent.
 */
export function computeIntentScoreFromActivities(
  companyId,
  activities = [],
  { windowStart, windowEnd }
) {
  const startMs = windowStart.getTime();
  const endMs = windowEnd.getTime();

  const countsByType = {};
  const pointsByType = {};
  for (const eventType of ACTIVITY_EVENT_TYPES) {
    countsByType[eventType] = 0;
    pointsByType[eventType] = 0;
  }

  const seenIdempotencyKeys = new Set();
  const repeatedSessionsByVisitor = new Map();
  let totalActivities = 0;
  let repeatedVisitBonusCount = 0;

  // Deterministic ordering by timestamp then _id string ensures repeatable aggregation.
  const orderedActivities = [...activities].sort((a, b) => {
    const timeDiff =
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return String(a._id || '').localeCompare(String(b._id || ''));
  });

  for (const activity of orderedActivities) {
    if (!activity || !ACTIVITY_EVENT_TYPES.includes(activity.eventType)) {
      continue;
    }

    if (String(activity.companyId) !== String(companyId)) {
      continue;
    }

    const tsMs = new Date(activity.timestamp).getTime();
    if (!Number.isFinite(tsMs) || tsMs < startMs || tsMs > endMs) {
      continue;
    }

    const idempotencyKey =
      typeof activity.idempotencyKey === 'string'
        ? activity.idempotencyKey.trim()
        : '';
    if (idempotencyKey) {
      if (seenIdempotencyKeys.has(idempotencyKey)) {
        continue;
      }
      seenIdempotencyKeys.add(idempotencyKey);
    }

    const eventType = activity.eventType;
    countsByType[eventType] += 1;
    totalActivities += 1;

    if (eventType === 'repeated_visit') {
      const visitorId =
        typeof activity.visitorId === 'string' ? activity.visitorId.trim() : '';
      const sessionId =
        typeof activity.sessionId === 'string' ? activity.sessionId.trim() : '';

      if (visitorId && sessionId) {
        let visitorSessions = repeatedSessionsByVisitor.get(visitorId);
        if (!visitorSessions) {
          visitorSessions = new Set();
          repeatedSessionsByVisitor.set(visitorId, visitorSessions);
        }

        if (
          !visitorSessions.has(sessionId) &&
          visitorSessions.size < MAX_REPEATED_VISIT_BONUSES_PER_VISITOR
        ) {
          visitorSessions.add(sessionId);
          repeatedVisitBonusCount += 1;
          pointsByType.repeated_visit += INTENT_ACTIVITY_WEIGHTS.repeated_visit;
        }
      }
      continue;
    }

    pointsByType[eventType] += INTENT_ACTIVITY_WEIGHTS[eventType];
  }

  const rawScore = ACTIVITY_EVENT_TYPES.reduce(
    (sum, eventType) => sum + pointsByType[eventType],
    0
  );
  const finalScore = normalizeIntentScore(rawScore);
  const classification = classifyIntentScore(finalScore);
  const repeatedVisitPoints = pointsByType.repeated_visit;

  const breakdown = ACTIVITY_EVENT_TYPES.map((eventType) => ({
    eventType,
    weight: INTENT_ACTIVITY_WEIGHTS[eventType],
    count: countsByType[eventType],
    awardedCount:
      eventType === 'repeated_visit'
        ? repeatedVisitBonusCount
        : countsByType[eventType],
    points: pointsByType[eventType],
  }));

  return {
    companyId: String(companyId),
    rawScore,
    finalScore,
    classification,
    windowDays: INTENT_WINDOW_DAYS,
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
    totalActivities,
    repeatedVisitCapPerVisitor: MAX_REPEATED_VISIT_BONUSES_PER_VISITOR,
    repeatedVisitBonusCount,
    repeatedVisitPoints,
    countsByType,
    pointsByType,
    breakdown,
  };
}

function assertValidCompanyId(companyId) {
  const idStr = companyId ? String(companyId).trim() : '';
  if (!OBJECT_ID_REGEX.test(idStr) || !mongoose.isValidObjectId(idStr)) {
    throw new ApiError(400, 'Invalid company ID format', 'BAD_REQUEST');
  }
  return idStr;
}

/**
 * Aggregate a company's stored Activity records over the rolling 30-day window without mutating Company.
 */
export async function calculateCompanyIntentBreakdown(
  companyId,
  { referenceTime = new Date() } = {}
) {
  const idStr = assertValidCompanyId(companyId);
  const { windowStart, windowEnd } = resolveScoringWindow(referenceTime);

  const activities = await Activity.find({
    companyId: idStr,
    timestamp: {
      $gte: windowStart,
      $lte: windowEnd,
    },
  })
    .select('_id companyId visitorId sessionId eventType timestamp idempotencyKey')
    .sort({ timestamp: 1, _id: 1 })
    .lean();

  return computeIntentScoreFromActivities(idStr, activities, {
    windowStart,
    windowEnd,
  });
}

/**
 * Deterministically recalculate a company's intent score from stored Activity records
 * and atomically persist intentScore and intentClassification on Company using optimistic CAS.
 *
 * When `syncLatest` is false (default for fixed reference-time refreshes), a newer Activity
 * timestamp (> windowEnd) or concurrent Company score modification (updatedAt/score mismatch)
 * prevents stale refreshes from overwriting newer scores.
 * When `syncLatest` is true (live ingestion/recovery), a single CAS retry reloads at current time.
 */
export async function recalculateCompanyIntentScore(
  companyId,
  { referenceTime = new Date(), syncLatest = false, beforePersist } = {}
) {
  const idStr = assertValidCompanyId(companyId);
  const maxAttempts = syncLatest ? 2 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const effectiveRef = attempt === 0 ? referenceTime : new Date();
    const snapshot = await Company.findById(idStr)
      .select('_id intentScore intentClassification updatedAt')
      .lean();
    if (!snapshot) {
      throw new ApiError(404, 'Company not found', 'NOT_FOUND');
    }

    const { windowEnd } = resolveScoringWindow(effectiveRef);
    const hasNewerActivity = Boolean(
      await Activity.exists({
        companyId: idStr,
        timestamp: { $gt: windowEnd },
      })
    );

    if (hasNewerActivity) {
      if (syncLatest && attempt + 1 < maxAttempts) {
        continue;
      }
      const currentCompany = await Company.findById(idStr);
      const currentBreakdown = await calculateCompanyIntentBreakdown(idStr, {
        referenceTime: new Date(),
      });
      return { company: currentCompany, breakdown: currentBreakdown, skippedStale: true };
    }

    const breakdown = await calculateCompanyIntentBreakdown(idStr, {
      referenceTime: effectiveRef,
    });

    if (typeof beforePersist === 'function') {
      await beforePersist(snapshot, breakdown, attempt);
    }

    if (
      snapshot.intentScore === breakdown.finalScore &&
      snapshot.intentClassification === breakdown.classification
    ) {
      const currentCompany = await Company.findById(idStr);
      return { company: currentCompany, breakdown };
    }

    const updated = await Company.findOneAndUpdate(
      {
        _id: idStr,
        intentScore: snapshot.intentScore,
        intentClassification: snapshot.intentClassification,
        updatedAt: snapshot.updatedAt,
      },
      {
        $set: {
          intentScore: breakdown.finalScore,
          intentClassification: breakdown.classification,
        },
      },
      { returnDocument: 'after' }
    );

    if (updated) {
      if (
        snapshot.intentClassification !== 'High Intent' &&
        updated.intentClassification === 'High Intent'
      ) {
        await notifyHighIntentCompany({ company: updated });
      }
      return { company: updated, breakdown };
    }

    if (!syncLatest || attempt + 1 >= maxAttempts) {
      const currentCompany = await Company.findById(idStr);
      return { company: currentCompany, breakdown, skippedStale: true };
    }
  }
}

/**
 * Authorized breakdown lookup for authenticated CRM users.
 * Enforces record-level company permissions and syncs persisted score safely without
 * overwriting concurrent newer updates.
 */
export async function getAuthorizedCompanyIntentBreakdown(
  user,
  companyId,
  { referenceTime = new Date(), recalculate = false, beforePersist } = {}
) {
  const idStr = assertValidCompanyId(companyId);
  const company = await Company.findById(idStr);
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

  const { windowEnd } = resolveScoringWindow(referenceTime);
  const breakdown = await calculateCompanyIntentBreakdown(idStr, {
    referenceTime,
  });

  let updatedCompany = company;
  const needsSync =
    company.intentScore !== breakdown.finalScore ||
    company.intentClassification !== breakdown.classification;

  if (recalculate || needsSync) {
    const hasNewerActivity = Boolean(
      await Activity.exists({
        companyId: idStr,
        timestamp: { $gt: windowEnd },
      })
    );

    if (!hasNewerActivity) {
      if (typeof beforePersist === 'function') {
        await beforePersist(company, breakdown);
      }

      if (needsSync) {
        const casUpdated = await Company.findOneAndUpdate(
          {
            _id: idStr,
            intentScore: company.intentScore,
            intentClassification: company.intentClassification,
            updatedAt: company.updatedAt,
          },
          {
            $set: {
              intentScore: breakdown.finalScore,
              intentClassification: breakdown.classification,
            },
          },
          { returnDocument: 'after' }
        );
        updatedCompany = casUpdated || (await Company.findById(idStr));
      }
    }
  }

  return {
    company: updatedCompany,
    breakdown,
  };
}

const DEFAULT_REFRESH_BATCH_SIZE = 200;

/**
 * Batch-refresh persisted Company intentScore and intentClassification against the
 * current rolling 30-day window in bounded chunks using optimistic CAS and newer-activity
 * guards so stale refreshes never overwrite newer scores.
 */
export async function refreshCompanyIntentScores(
  companies = [],
  {
    referenceTime = new Date(),
    chunkSize = DEFAULT_REFRESH_BATCH_SIZE,
    beforePersist,
  } = {}
) {
  if (!Array.isArray(companies) || companies.length === 0) {
    return { updatedCount: 0, skippedStaleCount: 0 };
  }

  const boundedChunkSize = Math.min(
    DEFAULT_REFRESH_BATCH_SIZE,
    Math.max(1, Number.isInteger(chunkSize) ? chunkSize : DEFAULT_REFRESH_BATCH_SIZE)
  );
  const { windowStart, windowEnd } = resolveScoringWindow(referenceTime);
  const endMs = windowEnd.getTime();
  let updatedCount = 0;
  let skippedStaleCount = 0;

  for (let offset = 0; offset < companies.length; offset += boundedChunkSize) {
    const chunk = companies.slice(offset, offset + boundedChunkSize);
    const chunkIds = chunk.map((company) => company._id);

    // Fetch from windowStart without upper bound so any newer activity (> windowEnd)
    // is detected in the same batched query.
    const chunkActivities = await Activity.find({
      companyId: { $in: chunkIds },
      timestamp: { $gte: windowStart },
    })
      .select('_id companyId visitorId sessionId eventType timestamp idempotencyKey')
      .sort({ timestamp: 1, _id: 1 })
      .lean();

    const activitiesByCompany = new Map();
    const companiesWithNewerActivity = new Set();

    for (const activity of chunkActivities) {
      const key = String(activity.companyId);
      const tsMs = new Date(activity.timestamp).getTime();
      if (tsMs > endMs) {
        companiesWithNewerActivity.add(key);
        continue;
      }

      const list = activitiesByCompany.get(key);
      if (list) {
        list.push(activity);
      } else {
        activitiesByCompany.set(key, [activity]);
      }
    }

    const bulkOperations = [];
    for (const company of chunk) {
      const key = String(company._id);
      if (companiesWithNewerActivity.has(key)) {
        skippedStaleCount += 1;
        continue;
      }

      const breakdown = computeIntentScoreFromActivities(
        company._id,
        activitiesByCompany.get(key) || [],
        { windowStart, windowEnd }
      );

      if (
        company.intentScore !== breakdown.finalScore ||
        company.intentClassification !== breakdown.classification
      ) {
        bulkOperations.push({
          updateOne: {
            filter: {
              _id: company._id,
              intentScore: company.intentScore,
              intentClassification: company.intentClassification,
              updatedAt: company.updatedAt,
            },
            update: {
              $set: {
                intentScore: breakdown.finalScore,
                intentClassification: breakdown.classification,
              },
              $currentDate: { updatedAt: true },
            },
          },
        });
      }
    }

    if (typeof beforePersist === 'function') {
      await beforePersist(chunk, bulkOperations);
    }

    if (bulkOperations.length > 0) {
      const writeResult = await Company.bulkWrite(bulkOperations, {
        ordered: false,
      });
      const modified = writeResult.modifiedCount ?? 0;
      updatedCount += modified;
      if (modified < bulkOperations.length) {
        skippedStaleCount += bulkOperations.length - modified;
      }
    }
  }

  return { updatedCount, skippedStaleCount };
}

/**
 * Stream and refresh accessible companies matching `baseFilter` in strictly bounded
 * keyset (_id) batches so peak memory stays O(batchSize) regardless of total CRM companies.
 */
export async function refreshScopedCompanyIntentScores(
  baseFilter = {},
  {
    referenceTime = new Date(),
    batchSize = DEFAULT_REFRESH_BATCH_SIZE,
    beforePersist,
  } = {}
) {
  const boundedBatchSize = Math.min(
    DEFAULT_REFRESH_BATCH_SIZE,
    Math.max(1, Number.isInteger(batchSize) ? batchSize : DEFAULT_REFRESH_BATCH_SIZE)
  );

  let lastId = null;
  let matchedCompanies = 0;
  let batchesProcessed = 0;
  let updatedCount = 0;
  let skippedStaleCount = 0;

  while (true) {
    const batchFilter = { ...baseFilter };
    if (lastId) {
      batchFilter._id = baseFilter._id
        ? { ...baseFilter._id, $gt: lastId }
        : { $gt: lastId };
    }

    const batch = await Company.find(batchFilter)
      .sort({ _id: 1 })
      .limit(boundedBatchSize)
      .select('_id intentScore intentClassification updatedAt')
      .lean();

    if (batch.length === 0) {
      break;
    }

    matchedCompanies += batch.length;
    batchesProcessed += 1;
    lastId = batch[batch.length - 1]._id;

    const batchResult = await refreshCompanyIntentScores(batch, {
      referenceTime,
      chunkSize: boundedBatchSize,
      beforePersist,
    });
    updatedCount += batchResult.updatedCount;
    skippedStaleCount += batchResult.skippedStaleCount;

    if (batch.length < boundedBatchSize) {
      break;
    }
  }

  return {
    matchedCompanies,
    batchesProcessed,
    updatedCount,
    skippedStaleCount,
  };
}
