import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { AUTH_COOKIE_NAME } from '../config/auth.js';
import Activity from '../models/Activity.js';
import Company from '../models/Company.js';
import Lead from '../models/Lead.js';
import User from '../models/User.js';
import { seedDemoCompanies } from '../scripts/seedDemoCompanies.js';
import { recordActivity } from '../services/activityService.js';
import { listCompanies } from '../services/companyService.js';
import {
  classifyIntentScore,
  computeIntentScoreFromActivities,
  normalizeIntentScore,
  recalculateCompanyIntentScore,
  refreshScopedCompanyIntentScores,
  resolveScoringWindow,
} from '../services/intentScoringService.js';
import { ACTIVITY_EVENT_TYPES } from '../utils/crmConstants.js';
import { resolveSuiteTestUri, safeClearCollections } from './helpers/testDb.js';

const PHASE6_MODELS = [User, Company, Lead, Activity];
const TEST_MONGODB_URI = resolveSuiteTestUri('phase6');
const TEST_JWT_SECRET = 'phase6_test_jwt_secret_at_least_32_characters_long';
const TEST_ACTIVITY_SECRET =
  'phase6_test_activity_secret_at_least_32_characters_long';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function makeAuthCookie(user) {
  const token = jwt.sign(
    { sub: String(user._id), role: user.role },
    TEST_JWT_SECRET,
    { expiresIn: '1h', issuer: 'marketpulse-api' }
  );
  return `${AUTH_COOKIE_NAME}=${token}`;
}

async function apiRequest(baseUrl, routePath, { method = 'GET', cookie, body } = {}) {
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET' && cookie) {
    headers['X-Requested-With'] = 'XMLHttpRequest';
  }

  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, body: json };
}

describe('Phase 6 Buying Intent Scoring Engine (M6)', () => {
  const envBackup = {
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    ACTIVITY_TOKEN_SECRET: process.env.ACTIVITY_TOKEN_SECRET,
    ACTIVITY_TOKEN_EXPIRES_IN: process.env.ACTIVITY_TOKEN_EXPIRES_IN,
    FRONTEND_URL: process.env.FRONTEND_URL,
    DEMO_SITE_URL: process.env.DEMO_SITE_URL,
    NODE_ENV: process.env.NODE_ENV,
  };

  let server;
  let baseUrl;
  let adminUser;
  let repA;
  let repB;
  let salesMgr;
  let mktMgr;
  let adminCookie;
  let repACookie;
  let repBCookie;
  let salesMgrCookie;
  let mktMgrCookie;

  before(async () => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.ACTIVITY_TOKEN_SECRET = TEST_ACTIVITY_SECRET;
    process.env.ACTIVITY_TOKEN_EXPIRES_IN = '2h';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.DEMO_SITE_URL = 'http://localhost:5174';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await safeClearCollections(PHASE6_MODELS);
    await Promise.all(PHASE6_MODELS.map((Model) => Model.init()));

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await safeClearCollections(PHASE6_MODELS);

    [adminUser, repA, repB, salesMgr, mktMgr] = await Promise.all([
      User.create({
        name: 'Scoring Admin',
        email: 'score-admin@example.com',
        password: 'h',
        role: 'Admin',
      }),
      User.create({
        name: 'Scoring Rep A',
        email: 'score-repa@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Scoring Rep B',
        email: 'score-repb@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Scoring Sales Mgr',
        email: 'score-smgr@example.com',
        password: 'h',
        role: 'Sales Manager',
      }),
      User.create({
        name: 'Scoring Marketing Mgr',
        email: 'score-mmgr@example.com',
        password: 'h',
        role: 'Marketing Manager',
      }),
    ]);

    adminCookie = makeAuthCookie(adminUser);
    repACookie = makeAuthCookie(repA);
    repBCookie = makeAuthCookie(repB);
    salesMgrCookie = makeAuthCookie(salesMgr);
    mktMgrCookie = makeAuthCookie(mktMgr);
  });

  after(async () => {
    try {
      if (server && server.listening) {
        await new Promise((resolve) => server.close(() => resolve()));
      }
      if (mongoose.connection.readyState === 1) {
        await safeClearCollections(PHASE6_MODELS);
      }
    } finally {
      for (const [key, val] of Object.entries(envBackup)) {
        if (val === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = val;
        }
      }
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });

  describe('Pure scoring weights, normalization, classification, window, and repeated-visit rules', () => {
    const referenceTime = new Date('2026-12-10T12:00:00.000Z');
    const window = resolveScoringWindow(referenceTime);
    const companyId = new mongoose.Types.ObjectId();

    it('awards exact weights individually for each of the 6 supported event types', () => {
      const expectedWeights = {
        homepage_visit: 5,
        product_page_visit: 10,
        pricing_page_visit: 20,
        brochure_download: 15,
        contact_form_submission: 30,
        repeated_visit: 10,
      };

      for (const eventType of ACTIVITY_EVENT_TYPES) {
        const result = computeIntentScoreFromActivities(
          companyId,
          [
            {
              _id: new mongoose.Types.ObjectId(),
              companyId,
              visitorId: 'vis-single',
              sessionId: 'ses-single',
              eventType,
              timestamp: referenceTime,
              idempotencyKey: `key-${eventType}`,
            },
          ],
          window
        );

        assert.equal(result.rawScore, expectedWeights[eventType]);
        assert.equal(result.finalScore, expectedWeights[eventType]);
        assert.equal(result.countsByType[eventType], 1);
        assert.equal(result.pointsByType[eventType], expectedWeights[eventType]);
        assert.equal(result.classification, 'Low Intent');
        assert.equal(result.totalActivities, 1);
      }
    });

    it('enforces distinct-session, per-visitor cap (3), independent visitor caps, and duplicate protection on repeated_visit', () => {
      const otherCompanyId = new mongoose.Types.ObjectId();

      const activities = [
        // Visitor A: same session repeated twice -> 1 bonus (+10)
        {
          _id: 'a1',
          companyId,
          visitorId: 'vis-A',
          sessionId: 'ses-1',
          eventType: 'repeated_visit',
          timestamp: new Date(referenceTime.getTime() - 5 * MS_PER_DAY),
          idempotencyKey: 'k-a1',
        },
        {
          _id: 'a2',
          companyId,
          visitorId: 'vis-A',
          sessionId: 'ses-1',
          eventType: 'repeated_visit',
          timestamp: new Date(referenceTime.getTime() - 4 * MS_PER_DAY),
          idempotencyKey: 'k-a2',
        },
        // Visitor A: two more distinct sessions -> 2 more bonuses (total 3 for vis-A)
        {
          _id: 'a3',
          companyId,
          visitorId: 'vis-A',
          sessionId: 'ses-2',
          eventType: 'repeated_visit',
          timestamp: new Date(referenceTime.getTime() - 3 * MS_PER_DAY),
          idempotencyKey: 'k-a3',
        },
        {
          _id: 'a4',
          companyId,
          visitorId: 'vis-A',
          sessionId: 'ses-3',
          eventType: 'repeated_visit',
          timestamp: new Date(referenceTime.getTime() - 2 * MS_PER_DAY),
          idempotencyKey: 'k-a4',
        },
        // Visitor A: 4th distinct session -> exceeds cap of 3 -> 0 points
        {
          _id: 'a5',
          companyId,
          visitorId: 'vis-A',
          sessionId: 'ses-4',
          eventType: 'repeated_visit',
          timestamp: new Date(referenceTime.getTime() - 1 * MS_PER_DAY),
          idempotencyKey: 'k-a5',
        },
        // Visitor B: independent cap -> 2 distinct sessions -> +20
        {
          _id: 'b1',
          companyId,
          visitorId: 'vis-B',
          sessionId: 'ses-b1',
          eventType: 'repeated_visit',
          timestamp: referenceTime,
          idempotencyKey: 'k-b1',
        },
        {
          _id: 'b2',
          companyId,
          visitorId: 'vis-B',
          sessionId: 'ses-b2',
          eventType: 'repeated_visit',
          timestamp: referenceTime,
          idempotencyKey: 'k-b2',
        },
        // Defensive duplicate idempotencyKey -> ignored completely
        {
          _id: 'b2-dup',
          companyId,
          visitorId: 'vis-B',
          sessionId: 'ses-b3',
          eventType: 'repeated_visit',
          timestamp: referenceTime,
          idempotencyKey: 'k-b2',
        },
        // Missing sessionId -> counted as activity but 0 repeated_visit bonus
        {
          _id: 'c1',
          companyId,
          visitorId: 'vis-C',
          sessionId: '',
          eventType: 'repeated_visit',
          timestamp: referenceTime,
          idempotencyKey: 'k-c1',
        },
        // Ordinary page visits do not affect repeated_visit cap
        {
          _id: 'p1',
          companyId,
          visitorId: 'vis-A',
          sessionId: 'ses-5',
          eventType: 'homepage_visit',
          timestamp: referenceTime,
          idempotencyKey: 'k-p1',
        },
        // Belongs to another company -> must be ignored
        {
          _id: 'other1',
          companyId: otherCompanyId,
          visitorId: 'vis-D',
          sessionId: 'ses-d1',
          eventType: 'contact_form_submission',
          timestamp: referenceTime,
          idempotencyKey: 'k-other1',
        },
      ];

      const result = computeIntentScoreFromActivities(companyId, activities, window);

      assert.equal(result.repeatedVisitBonusCount, 5); // 3 from vis-A + 2 from vis-B
      assert.equal(result.repeatedVisitPoints, 50);
      assert.equal(result.countsByType.repeated_visit, 8); // a1..a5, b1, b2, c1 (b2-dup skipped)
      assert.equal(result.countsByType.homepage_visit, 1);
      assert.equal(result.countsByType.contact_form_submission, 0);
      assert.equal(result.pointsByType.homepage_visit, 5);
      assert.equal(result.rawScore, 55);
      assert.equal(result.finalScore, 55);
      assert.equal(result.classification, 'Medium Intent');
      assert.equal(result.totalActivities, 9);
    });

    it('filters strictly by rolling 30-day window boundaries without time decay', () => {
      const exactStart = new Date(window.windowStart.getTime());
      const justBeforeStart = new Date(window.windowStart.getTime() - 1);
      const justAfterEnd = new Date(window.windowEnd.getTime() + 1);

      const activities = [
        {
          _id: 'w1',
          companyId,
          visitorId: 'vis-w',
          sessionId: 'ses-w1',
          eventType: 'contact_form_submission', // +30 (exact windowStart included)
          timestamp: exactStart,
          idempotencyKey: 'w-1',
        },
        {
          _id: 'w2',
          companyId,
          visitorId: 'vis-w',
          sessionId: 'ses-w2',
          eventType: 'pricing_page_visit', // +20 (exact windowEnd included)
          timestamp: window.windowEnd,
          idempotencyKey: 'w-2',
        },
        {
          _id: 'w3',
          companyId,
          visitorId: 'vis-w',
          sessionId: 'ses-w3',
          eventType: 'contact_form_submission', // outside start -> excluded
          timestamp: justBeforeStart,
          idempotencyKey: 'w-3',
        },
        {
          _id: 'w4',
          companyId,
          visitorId: 'vis-w',
          sessionId: 'ses-w4',
          eventType: 'contact_form_submission', // future relative to referenceTime -> excluded
          timestamp: justAfterEnd,
          idempotencyKey: 'w-4',
        },
      ];

      const result = computeIntentScoreFromActivities(companyId, activities, window);
      assert.equal(result.totalActivities, 2);
      assert.equal(result.rawScore, 50);
      assert.equal(result.finalScore, 50);
      assert.equal(result.classification, 'Medium Intent');
    });

    it('normalizes scores to [0, 100] integers and respects exact 39/40 and 69/70 boundaries', () => {
      const emptyResult = computeIntentScoreFromActivities(companyId, [], window);
      assert.equal(emptyResult.rawScore, 0);
      assert.equal(emptyResult.finalScore, 0);
      assert.equal(emptyResult.classification, 'Low Intent');

      assert.equal(normalizeIntentScore(-10), 0);
      assert.equal(normalizeIntentScore(65), 65);
      assert.equal(normalizeIntentScore(155), 100);

      assert.equal(classifyIntentScore(0), 'Low Intent');
      assert.equal(classifyIntentScore(39), 'Low Intent');
      assert.equal(classifyIntentScore(40), 'Medium Intent');
      assert.equal(classifyIntentScore(69), 'Medium Intent');
      assert.equal(classifyIntentScore(70), 'High Intent');
      assert.equal(classifyIntentScore(100), 'High Intent');

      // Raw score > 100 (e.g., 4 * contact_form_submission = 120) caps finalScore at 100
      const highActivities = Array.from({ length: 4 }, (_, i) => ({
        _id: `cap-${i}`,
        companyId,
        visitorId: 'vis-cap',
        sessionId: `ses-cap-${i}`,
        eventType: 'contact_form_submission',
        timestamp: referenceTime,
        idempotencyKey: `cap-key-${i}`,
      }));
      const capped = computeIntentScoreFromActivities(companyId, highActivities, window);
      assert.equal(capped.rawScore, 120);
      assert.equal(capped.finalScore, 100);
      assert.equal(capped.classification, 'High Intent');
    });
  });

  describe('Database recalculation, API endpoints, filtering, and authorization', () => {
    it('updates Company score on ingested activities, produces identical deterministic recalculations, and isolates companies', async () => {
      await seedDemoCompanies();
      const apex = await Company.findOne({ demoKey: 'apex-manufacturing' });
      const lumina = await Company.findOne({ demoKey: 'lumina-jewels' });

      // Company with no activities -> score 0, Low Intent
      const refTime = new Date();
      const emptyRecalc = await recalculateCompanyIntentScore(lumina._id, {
        referenceTime: refTime,
      });
      assert.equal(emptyRecalc.company.intentScore, 0);
      assert.equal(emptyRecalc.company.intentClassification, 'Low Intent');
      assert.equal(emptyRecalc.breakdown.totalActivities, 0);

      // Issue demo token for Apex and ingest events: homepage (+5) + pricing (+20) + brochure (+15) = 40 (Medium Intent)
      const tokenRes = await apiRequest(baseUrl, '/api/activities/demo/token', {
        method: 'POST',
        body: { demoKey: 'apex-manufacturing' },
      });
      const apexToken = tokenRes.body.data.token;

      for (const [idx, evt] of [
        'homepage_visit',
        'pricing_page_visit',
        'brochure_download',
      ].entries()) {
        const res = await apiRequest(baseUrl, '/api/activities', {
          method: 'POST',
          body: {
            companyToken: apexToken,
            visitorId: 'vis-flow',
            sessionId: 'ses-flow-1',
            eventType: evt,
            page: `/${evt}`,
            eventMetadata: {},
            idempotencyKey: `m6-flow-${idx}`,
          },
        });
        assert.equal(res.status, 201);
      }

      let updatedApex = await Company.findById(apex._id);
      assert.equal(updatedApex.intentScore, 40);
      assert.equal(updatedApex.intentClassification, 'Medium Intent');

      // Replaying an idempotencyKey leaves score untouched
      const replay = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: apexToken,
          visitorId: 'vis-flow',
          sessionId: 'ses-flow-1',
          eventType: 'pricing_page_visit',
          page: '/pricing_page_visit',
          eventMetadata: {},
          idempotencyKey: 'm6-flow-1',
        },
      });
      assert.equal(replay.status, 200);
      assert.equal(replay.body.data.duplicate, true);
      updatedApex = await Company.findById(apex._id);
      assert.equal(updatedApex.intentScore, 40);

      // Add aged-out activity (45 days old) directly in DB -> must NOT affect score when recalculated at refTime
      await Activity.create({
        companyId: apex._id,
        visitorId: 'vis-old',
        sessionId: 'ses-old',
        eventType: 'contact_form_submission',
        page: '/contact',
        timestamp: new Date(Date.now() - 45 * MS_PER_DAY),
        idempotencyKey: 'm6-aged-out-evt',
      });

      const recalcTime = new Date();
      const firstRecalc = await recalculateCompanyIntentScore(apex._id, {
        referenceTime: recalcTime,
      });
      const secondRecalc = await recalculateCompanyIntentScore(apex._id, {
        referenceTime: recalcTime,
      });
      assert.deepEqual(firstRecalc.breakdown, secondRecalc.breakdown);
      assert.equal(firstRecalc.company.intentScore, 40);
      assert.equal(firstRecalc.company.intentClassification, 'Medium Intent');

      // Add contact_form_submission (+30) -> pushes score to 70 (High Intent)
      await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: apexToken,
          visitorId: 'vis-flow',
          sessionId: 'ses-flow-1',
          eventType: 'contact_form_submission',
          page: '/contact',
          eventMetadata: {},
          idempotencyKey: 'm6-flow-contact',
        },
      });
      updatedApex = await Company.findById(apex._id);
      assert.equal(updatedApex.intentScore, 70);
      assert.equal(updatedApex.intentClassification, 'High Intent');

      // Lumina remains completely isolated at 0 / Low Intent
      const luminaAfter = await Company.findById(lumina._id);
      assert.equal(luminaAfter.intentScore, 0);
      assert.equal(luminaAfter.intentClassification, 'Low Intent');
    });

    it('exposes authenticated Company breakdown, server-side intentClassification filtering, and strict authorization', async () => {
      const [coHigh, coMed, coLow] = await Promise.all([
        Company.create({
          name: 'High Intent Corp',
          industry: 'SaaS',
          location: 'Pune',
          status: 'Prospect',
        }),
        Company.create({
          name: 'Medium Intent Corp',
          industry: 'SaaS',
          location: 'Mumbai',
          status: 'Prospect',
        }),
        Company.create({
          name: 'Low Intent Corp',
          industry: 'Retail',
          location: 'Delhi',
          status: 'Customer',
        }),
      ]);

      const now = new Date();
      await Activity.create([
        {
          companyId: coHigh._id,
          visitorId: 'v1',
          sessionId: 's1',
          eventType: 'contact_form_submission',
          page: '/contact',
          timestamp: now,
          idempotencyKey: 'cohigh-1',
        },
        {
          companyId: coHigh._id,
          visitorId: 'v1',
          sessionId: 's2',
          eventType: 'contact_form_submission',
          page: '/contact',
          timestamp: now,
          idempotencyKey: 'cohigh-2',
        },
        {
          companyId: coHigh._id,
          visitorId: 'v1',
          sessionId: 's3',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          timestamp: now,
          idempotencyKey: 'cohigh-3',
        },
        {
          companyId: coMed._id,
          visitorId: 'v2',
          sessionId: 's1',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          timestamp: now,
          idempotencyKey: 'comed-1',
        },
        {
          companyId: coMed._id,
          visitorId: 'v2',
          sessionId: 's1',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          timestamp: now,
          idempotencyKey: 'comed-2',
        },
      ]);

      await Promise.all([
        recalculateCompanyIntentScore(coHigh._id, { referenceTime: now }),
        recalculateCompanyIntentScore(coMed._id, { referenceTime: now }),
        recalculateCompanyIntentScore(coLow._id, { referenceTime: now }),
      ]);

      // Assign Rep A only to coHigh via Lead
      await Lead.create({
        title: 'High Intent Deal',
        companyId: coHigh._id,
        assignedTo: repA._id,
        status: 'Qualified',
      });

      // Server-side intentClassification filtering across companies
      const highList = await apiRequest(
        baseUrl,
        '/api/companies?intentClassification=High%20Intent',
        { cookie: adminCookie }
      );
      assert.equal(highList.status, 200);
      assert.equal(highList.body.data.items.length, 1);
      assert.equal(highList.body.data.items[0].name, 'High Intent Corp');
      assert.equal(highList.body.data.items[0].intentScore, 80);

      const medList = await apiRequest(
        baseUrl,
        '/api/companies?intentClassification=Medium%20Intent',
        { cookie: adminCookie }
      );
      assert.equal(medList.status, 200);
      assert.equal(medList.body.data.items.length, 1);
      assert.equal(medList.body.data.items[0].name, 'Medium Intent Corp');
      assert.equal(medList.body.data.items[0].intentScore, 40);

      const lowList = await apiRequest(
        baseUrl,
        '/api/companies?intentClassification=Low%20Intent&sortBy=intentScore&sortOrder=asc',
        { cookie: adminCookie }
      );
      assert.equal(lowList.status, 200);
      assert.equal(lowList.body.data.items.length, 1);
      assert.equal(lowList.body.data.items[0].name, 'Low Intent Corp');

      // Invalid intentClassification filter rejected (400)
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            '/api/companies?intentClassification=Super%20Hot',
            { cookie: adminCookie }
          )
        ).status,
        400
      );

      // GET /api/companies/:id includes intentBreakdown alongside company
      const detailRes = await apiRequest(
        baseUrl,
        `/api/companies/${coHigh._id}`,
        { cookie: adminCookie }
      );
      assert.equal(detailRes.status, 200);
      assert.equal(detailRes.body.data.company.intentScore, 80);
      assert.equal(detailRes.body.data.intentBreakdown.rawScore, 80);
      assert.equal(detailRes.body.data.intentBreakdown.finalScore, 80);
      assert.equal(detailRes.body.data.intentBreakdown.classification, 'High Intent');
      assert.equal(detailRes.body.data.intentBreakdown.totalActivities, 3);
      assert.equal(
        detailRes.body.data.intentBreakdown.countsByType.contact_form_submission,
        2
      );
      assert.equal(
        detailRes.body.data.intentBreakdown.pointsByType.contact_form_submission,
        60
      );

      // Dedicated breakdown endpoint
      const breakdownRes = await apiRequest(
        baseUrl,
        `/api/companies/${coHigh._id}/intent-score`,
        { cookie: repACookie }
      );
      assert.equal(breakdownRes.status, 200);
      assert.equal(breakdownRes.body.data.breakdown.finalScore, 80);

      // Authorization enforcement: unauthenticated (401), unassigned Rep/Managers (403)
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${coHigh._id}/intent-score`
          )
        ).status,
        401
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${coMed._id}/intent-score`,
            { cookie: repACookie }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${coHigh._id}/intent-score`,
            { cookie: repBCookie }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${coHigh._id}/intent-score`,
            { cookie: salesMgrCookie }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${coHigh._id}/intent-score`,
            { cookie: mktMgrCookie }
          )
        ).status,
        403
      );

      // Recalculate endpoint is Admin-only
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${coHigh._id}/intent-score/recalculate`,
            { method: 'POST', cookie: repACookie }
          )
        ).status,
        403
      );
      const adminRecalc = await apiRequest(
        baseUrl,
        `/api/companies/${coHigh._id}/intent-score/recalculate`,
        { method: 'POST', cookie: adminCookie }
      );
      assert.equal(adminRecalc.status, 200);
      assert.equal(adminRecalc.body.data.company.intentScore, 80);
    });

    it('keeps rolling 30-day scores fresh in Company listings before intent filtering and pagination without touching inaccessible companies', async () => {
      const t0 = new Date('2026-10-01T12:00:00.000Z');
      const t0Plus20 = new Date(t0.getTime() + 20 * MS_PER_DAY);
      const t0Plus10 = new Date(t0.getTime() + 10 * MS_PER_DAY);
      const t0Plus31 = new Date(t0.getTime() + 31 * MS_PER_DAY);

      const [coAlpha, coBeta, coGamma, coDelta, coUnassigned] = await Promise.all([
        Company.create({
          name: 'Alpha Freshness Corp',
          industry: 'Tech',
          status: 'Prospect',
          intentScore: 80,
          intentClassification: 'High Intent',
        }),
        Company.create({
          name: 'Beta Aged Out Corp',
          industry: 'Tech',
          status: 'Prospect',
          intentScore: 75,
          intentClassification: 'High Intent',
        }),
        Company.create({
          name: 'Gamma Steady Corp',
          industry: 'Tech',
          status: 'Customer',
          intentScore: 45,
          intentClassification: 'Medium Intent',
        }),
        Company.create({
          name: 'Delta Zero Corp',
          industry: 'Tech',
          status: 'Prospect',
        }),
        Company.create({
          name: 'Unassigned Stale Corp',
          industry: 'Finance',
          status: 'Prospect',
          intentScore: 85,
          intentClassification: 'High Intent',
        }),
      ]);

      await Activity.create([
        // Alpha: 60 pts at T0 (expires by T0+31) + 20 pts at T0+20 (still inside window at T0+31)
        {
          companyId: coAlpha._id,
          visitorId: 'v-a',
          sessionId: 's-a1',
          eventType: 'contact_form_submission',
          page: '/contact',
          timestamp: t0,
          idempotencyKey: 'fresh-a1',
        },
        {
          companyId: coAlpha._id,
          visitorId: 'v-a',
          sessionId: 's-a2',
          eventType: 'contact_form_submission',
          page: '/contact',
          timestamp: t0,
          idempotencyKey: 'fresh-a2',
        },
        {
          companyId: coAlpha._id,
          visitorId: 'v-a',
          sessionId: 's-a3',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          timestamp: t0Plus20,
          idempotencyKey: 'fresh-a3',
        },
        // Beta: 75 pts at T0 only -> expires completely by T0+31 -> 0 / Low Intent
        {
          companyId: coBeta._id,
          visitorId: 'v-b',
          sessionId: 's-b1',
          eventType: 'contact_form_submission',
          page: '/contact',
          timestamp: t0,
          idempotencyKey: 'fresh-b1',
        },
        {
          companyId: coBeta._id,
          visitorId: 'v-b',
          sessionId: 's-b2',
          eventType: 'contact_form_submission',
          page: '/contact',
          timestamp: t0,
          idempotencyKey: 'fresh-b2',
        },
        {
          companyId: coBeta._id,
          visitorId: 'v-b',
          sessionId: 's-b3',
          eventType: 'brochure_download',
          page: '/brochure',
          timestamp: t0,
          idempotencyKey: 'fresh-b3',
        },
        // Gamma: 45 pts at T0+10 -> still valid at T0+31
        {
          companyId: coGamma._id,
          visitorId: 'v-g',
          sessionId: 's-g1',
          eventType: 'contact_form_submission',
          page: '/contact',
          timestamp: t0Plus10,
          idempotencyKey: 'fresh-g1',
        },
        {
          companyId: coGamma._id,
          visitorId: 'v-g',
          sessionId: 's-g2',
          eventType: 'brochure_download',
          page: '/brochure',
          timestamp: t0Plus10,
          idempotencyKey: 'fresh-g2',
        },
      ]);

      // Rep A is assigned only to coAlpha (Finance unassigned company stays inaccessible)
      await Lead.create({
        title: 'Rep A Fresh Deal',
        companyId: coAlpha._id,
        assignedTo: repA._id,
        status: 'New',
      });

      const repUserObj = { id: String(repA._id), role: 'Sales Representative' };
      const adminUserObj = { id: String(adminUser._id), role: 'Admin' };

      // Rep A calls listCompanies: only coAlpha is refreshed and returned; inaccessible coUnassigned is NOT refreshed
      const repListAt31 = await listCompanies(
        repUserObj,
        { intentClassification: 'Low Intent' },
        { referenceTime: t0Plus31 }
      );
      assert.equal(repListAt31.items.length, 1);
      assert.equal(String(repListAt31.items[0]._id), String(coAlpha._id));
      assert.equal(repListAt31.items[0].intentScore, 20);
      assert.equal(repListAt31.items[0].intentClassification, 'Low Intent');
      const untouchedInaccessible = await Company.findById(coUnassigned._id);
      assert.equal(untouchedInaccessible.intentScore, 85);

      // Admin at T0+31: High Intent filter on industry=Tech matches 0 companies (both Alpha and Beta expired)
      const adminHighAt31 = await listCompanies(
        adminUserObj,
        { industry: 'Tech', intentClassification: 'High Intent' },
        { referenceTime: t0Plus31 }
      );
      assert.equal(adminHighAt31.items.length, 0);
      assert.equal(adminHighAt31.pagination.total, 0);

      // Admin at T0+31: Low Intent filter on industry=Tech finds Alpha (20), Beta (0), Delta (0) across pages
      const adminLowPage1 = await listCompanies(
        adminUserObj,
        {
          industry: 'Tech',
          intentClassification: 'Low Intent',
          sortBy: 'name',
          sortOrder: 'asc',
          page: 1,
          limit: 2,
        },
        { referenceTime: t0Plus31 }
      );
      assert.equal(adminLowPage1.items.length, 2);
      assert.equal(adminLowPage1.pagination.total, 3);
      assert.equal(adminLowPage1.pagination.totalPages, 2);
      assert.equal(adminLowPage1.items[0].name, 'Alpha Freshness Corp');
      assert.equal(adminLowPage1.items[0].intentScore, 20);
      assert.equal(adminLowPage1.items[1].name, 'Beta Aged Out Corp');
      assert.equal(adminLowPage1.items[1].intentScore, 0);

      // Admin at T0+31: search + Medium Intent finds Gamma (45)
      const adminMedSearch = await listCompanies(
        adminUserObj,
        { search: 'Gamma', intentClassification: 'Medium Intent' },
        { referenceTime: t0Plus31 }
      );
      assert.equal(adminMedSearch.items.length, 1);
      assert.equal(adminMedSearch.items[0].intentScore, 45);

      // End-to-end HTTP GET /api/companies against real current clock also refreshes aged scores cleanly
      await Company.findByIdAndUpdate(coUnassigned._id, {
        $set: { intentScore: 95, intentClassification: 'High Intent' },
      });
      const httpHighRes = await apiRequest(
        baseUrl,
        '/api/companies?industry=Finance&intentClassification=High%20Intent',
        { cookie: adminCookie }
      );
      assert.equal(httpHighRes.status, 200);
      assert.equal(httpHighRes.body.data.items.length, 0);
      const httpLowRes = await apiRequest(
        baseUrl,
        '/api/companies?industry=Finance&intentClassification=Low%20Intent',
        { cookie: adminCookie }
      );
      assert.equal(httpLowRes.status, 200);
      assert.equal(httpLowRes.body.data.items.length, 1);
      assert.equal(httpLowRes.body.data.items[0].intentScore, 0);
    });

    it('recovers Company intent score on duplicate idempotency retry and concurrent 11000 conflict without double-counting', async () => {
      await seedDemoCompanies();
      const apex = await Company.findOne({ demoKey: 'apex-manufacturing' });

      const [apexTokenRes, luminaTokenRes] = await Promise.all([
        apiRequest(baseUrl, '/api/activities/demo/token', {
          method: 'POST',
          body: { demoKey: 'apex-manufacturing' },
        }),
        apiRequest(baseUrl, '/api/activities/demo/token', {
          method: 'POST',
          body: { demoKey: 'lumina-jewels' },
        }),
      ]);
      const apexToken = apexTokenRes.body.data.token;
      const luminaToken = luminaTokenRes.body.data.token;

      // Simulate scoring failure after Activity persistence on first submission
      const firstPayload = {
        companyToken: apexToken,
        visitorId: 'vis-retry',
        sessionId: 'ses-retry-1',
        eventType: 'contact_form_submission',
        page: '/contact',
        eventMetadata: { source: 'retry-test' },
        idempotencyKey: 'retry-recover-001',
      };

      await assert.rejects(
        recordActivity(firstPayload, {
          recalculateScore: async () => {
            throw new Error('Simulated scoring outage');
          },
        }),
        /Simulated scoring outage/
      );

      // Activity exists in DB, but Company score is still stale (0)
      assert.equal(await Activity.countDocuments({ companyId: apex._id }), 1);
      assert.equal((await Company.findById(apex._id)).intentScore, 0);

      // Retry over HTTP with the same idempotencyKey recovers Company score cleanly
      const retryHttp = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: firstPayload,
      });
      assert.equal(retryHttp.status, 200);
      assert.equal(retryHttp.body.data.duplicate, true);
      assert.equal(await Activity.countDocuments({ companyId: apex._id }), 1);
      assert.equal((await Company.findById(apex._id)).intentScore, 30);

      // Cross-company idempotency conflict still rejected (409) without altering other company
      const conflictHttp = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          ...firstPayload,
          companyToken: luminaToken,
        },
      });
      assert.equal(conflictHttp.status, 409);

      // Simulate concurrent duplicate 11000 race where Activity persisted without score update
      const concurrentPayload = {
        companyToken: apexToken,
        visitorId: 'vis-retry',
        sessionId: 'ses-retry-2',
        eventType: 'pricing_page_visit',
        page: '/pricing',
        eventMetadata: { source: 'concurrent-race' },
        idempotencyKey: 'retry-recover-concurrent-002',
      };
      await Activity.create({
        companyId: apex._id,
        visitorId: concurrentPayload.visitorId,
        sessionId: concurrentPayload.sessionId,
        eventType: concurrentPayload.eventType,
        page: concurrentPayload.page,
        eventMetadata: concurrentPayload.eventMetadata,
        idempotencyKey: concurrentPayload.idempotencyKey,
        timestamp: new Date(),
      });
      // Company score is still 30 before concurrent duplicate handler executes
      assert.equal((await Company.findById(apex._id)).intentScore, 30);

      const raceDupError = new Error('E11000 duplicate key error');
      raceDupError.code = 11000;
      const raceResult = await recordActivity(concurrentPayload, {
        createActivity: async () => {
          throw raceDupError;
        },
      });
      assert.equal(raceResult.duplicate, true);
      assert.equal((await Company.findById(apex._id)).intentScore, 50);
      assert.equal(
        (await Company.findById(apex._id)).intentClassification,
        'Medium Intent'
      );

      // Explicit catch(11000) branch exercise: fresh key inserted concurrently mid-create
      const exactRacePayload = {
        companyToken: apexToken,
        visitorId: 'vis-retry',
        sessionId: 'ses-retry-3',
        eventType: 'pricing_page_visit',
        page: '/pricing',
        eventMetadata: { source: 'exact-11000-race' },
        idempotencyKey: 'retry-recover-exact-race-003',
      };
      const exactRaceResult = await recordActivity(exactRacePayload, {
        createActivity: async (doc) => {
          await Activity.create(doc);
          const dupErr = new Error('E11000 duplicate key error');
          dupErr.code = 11000;
          throw dupErr;
        },
      });
      assert.equal(exactRaceResult.duplicate, true);
      assert.equal(await Activity.countDocuments({ companyId: apex._id }), 3);
      assert.equal((await Company.findById(apex._id)).intentScore, 70);
      assert.equal(
        (await Company.findById(apex._id)).intentClassification,
        'High Intent'
      );
    });

    it('processes Company refreshes in strictly bounded keyset batches and prevents stale refreshes from overwriting newer scores', async () => {
      // Create 5 companies and verify bounded batchSize=2 processes in 3 keyset batches (2 + 2 + 1)
      const createdCompanies = await Company.create([
        { name: 'Batch Co 1', status: 'Prospect', intentScore: 99, intentClassification: 'High Intent' },
        { name: 'Batch Co 2', status: 'Prospect', intentScore: 99, intentClassification: 'High Intent' },
        { name: 'Batch Co 3', status: 'Prospect', intentScore: 99, intentClassification: 'High Intent' },
        { name: 'Batch Co 4', status: 'Prospect', intentScore: 99, intentClassification: 'High Intent' },
        { name: 'Batch Co 5', status: 'Prospect', intentScore: 99, intentClassification: 'High Intent' },
      ]);

      // Give Batch Co 1..3 Lead assignments for Rep A; Co 4..5 remain unassigned
      await Lead.create(
        createdCompanies.slice(0, 3).map((company, idx) => ({
          title: `Batch Lead ${idx + 1}`,
          companyId: company._id,
          assignedTo: repA._id,
          status: 'New',
        }))
      );

      // Rep A bounded refresh across 3 assigned companies with batchSize=2 -> 2 batches (2 + 1)
      const repAssignedIds = createdCompanies.slice(0, 3).map((c) => c._id);
      const repBatchStats = await refreshScopedCompanyIntentScores(
        { _id: { $in: repAssignedIds } },
        { referenceTime: new Date(), batchSize: 2 }
      );
      assert.equal(repBatchStats.matchedCompanies, 3);
      assert.equal(repBatchStats.batchesProcessed, 2);
      assert.equal(repBatchStats.updatedCount, 3);

      // Admin bounded refresh across all 5 companies with batchSize=2 -> 3 batches (2 + 2 + 1)
      const adminBatchStats = await refreshScopedCompanyIntentScores(
        {},
        { referenceTime: new Date(), batchSize: 2 }
      );
      assert.equal(adminBatchStats.matchedCompanies, 5);
      assert.equal(adminBatchStats.batchesProcessed, 3);
      assert.equal(adminBatchStats.updatedCount, 2); // Only Co 4 and Co 5 remained stale

      // Stale-overwrite guard #1: newer Activity committed after referenceTime prevents older refresh overwrite
      const raceCo = createdCompanies[0];
      const tOlder = new Date('2026-11-15T12:00:00.000Z');
      const tNewer = new Date('2026-11-16T12:00:00.000Z');
      await Activity.create([
        {
          companyId: raceCo._id,
          visitorId: 'v-stale',
          sessionId: 's-stale-1',
          eventType: 'pricing_page_visit', // +20 at tOlder
          page: '/pricing',
          timestamp: tOlder,
          idempotencyKey: 'stale-guard-older',
        },
        {
          companyId: raceCo._id,
          visitorId: 'v-stale',
          sessionId: 's-stale-2',
          eventType: 'contact_form_submission', // +30 at tNewer (total 50 / Medium Intent)
          page: '/contact',
          timestamp: tNewer,
          idempotencyKey: 'stale-guard-newer',
        },
      ]);
      await recalculateCompanyIntentScore(raceCo._id, { referenceTime: tNewer });
      assert.equal((await Company.findById(raceCo._id)).intentScore, 50);

      // Older referenceTime refresh (tOlder) must NOT overwrite the newer 50 / Medium Intent score back to 20
      const staleRecalc = await recalculateCompanyIntentScore(raceCo._id, {
        referenceTime: tOlder,
      });
      assert.equal(staleRecalc.skippedStale, true);
      assert.equal((await Company.findById(raceCo._id)).intentScore, 50);
      assert.equal(
        (await Company.findById(raceCo._id)).intentClassification,
        'Medium Intent'
      );

      const staleListStats = await refreshScopedCompanyIntentScores(
        { _id: raceCo._id },
        { referenceTime: tOlder, batchSize: 2 }
      );
      assert.equal(staleListStats.skippedStaleCount, 1);
      assert.equal((await Company.findById(raceCo._id)).intentScore, 50);

      // Stale-overwrite guard #2: concurrent live Activity update during in-flight bulkWrite CAS check
      const casCo = createdCompanies[1];
      // Simulate casCo having an aged-out activity (so stale refresh tries to set 0),
      // while a new live event commits mid-flight (raising score to 70 / High Intent) before bulkWrite!
      await Company.findByIdAndUpdate(casCo._id, {
        $set: { intentScore: 20, intentClassification: 'Low Intent' },
      });
      let injectedMidFlight = false;
      const casRes = await listCompanies(
        { id: String(adminUser._id), role: 'Admin' },
        { search: 'Batch Co 2' },
        {
          referenceTime: tNewer,
          batchSize: 2,
          beforePersist: async () => {
            if (injectedMidFlight) return;
            injectedMidFlight = true;
            await Activity.create([
              {
                companyId: casCo._id,
                visitorId: 'v-cas',
                sessionId: 's-cas-1',
                eventType: 'contact_form_submission',
                page: '/contact',
                timestamp: tNewer,
                idempotencyKey: 'cas-midflight-1',
              },
              {
                companyId: casCo._id,
                visitorId: 'v-cas',
                sessionId: 's-cas-2',
                eventType: 'contact_form_submission',
                page: '/contact',
                timestamp: tNewer,
                idempotencyKey: 'cas-midflight-2',
              },
              {
                companyId: casCo._id,
                visitorId: 'v-cas',
                sessionId: 's-cas-3',
                eventType: 'product_page_visit',
                page: '/products',
                timestamp: tNewer,
                idempotencyKey: 'cas-midflight-3',
              },
            ]);
            await recalculateCompanyIntentScore(casCo._id, {
              referenceTime: tNewer,
              syncLatest: true,
            });
          },
        }
      );
      // Even though the in-flight list refresh computed 0 before beforePersist ran,
      // optimistic CAS refused to overwrite the concurrent 70 / High Intent update!
      assert.equal(casRes.items.length, 1);
      assert.equal(casRes.items[0].intentScore, 70);
      assert.equal(casRes.items[0].intentClassification, 'High Intent');
      assert.equal((await Company.findById(casCo._id)).intentScore, 70);
    });
  });
});
