import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { AUTH_COOKIE_NAME } from '../config/auth.js';
import { DEMO_COMPANIES } from '../config/demoCompanies.js';
import Activity from '../models/Activity.js';
import Company from '../models/Company.js';
import Lead from '../models/Lead.js';
import User from '../models/User.js';
import { seedDemoCompanies } from '../scripts/seedDemoCompanies.js';
import { issueDemoCompanyToken } from '../utils/activityToken.js';
import { ACTIVITY_EVENT_TYPES } from '../utils/crmConstants.js';
import { resolveSuiteTestUri, safeClearCollections } from './helpers/testDb.js';

const PHASE5_MODELS = [User, Company, Lead, Activity];
const TEST_MONGODB_URI = resolveSuiteTestUri('phase5');
const TEST_JWT_SECRET = 'phase5_test_jwt_secret_at_least_32_characters_long';
const TEST_ACTIVITY_SECRET =
  'phase5_test_activity_secret_at_least_32_characters_long';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(CURRENT_DIR, '..');

function makeAuthCookie(user) {
  const token = jwt.sign(
    { sub: String(user._id), role: user.role },
    TEST_JWT_SECRET,
    { expiresIn: '1h', issuer: 'marketpulse-api' }
  );
  return `${AUTH_COOKIE_NAME}=${token}`;
}

async function apiRequest(
  baseUrl,
  routePath,
  { method = 'GET', cookie, origin, body } = {}
) {
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (origin) {
    headers.Origin = origin;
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
  return { status: res.status, headers: res.headers, body: json };
}

describe('Phase 5 Website Activity Tracking (M5)', () => {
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
  let adminCookie;
  let repACookie;
  let repBCookie;
  let salesMgrCookie;

  before(async () => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.ACTIVITY_TOKEN_SECRET = TEST_ACTIVITY_SECRET;
    process.env.ACTIVITY_TOKEN_EXPIRES_IN = '2h';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.DEMO_SITE_URL = 'http://localhost:5174';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await safeClearCollections(PHASE5_MODELS);
    await Promise.all(PHASE5_MODELS.map((Model) => Model.init()));

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await safeClearCollections(PHASE5_MODELS);

    [adminUser, repA, repB, salesMgr] = await Promise.all([
      User.create({
        name: 'Activity Admin',
        email: 'act-admin@example.com',
        password: 'h',
        role: 'Admin',
      }),
      User.create({
        name: 'Activity Rep A',
        email: 'act-repa@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Activity Rep B',
        email: 'act-repb@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Activity Sales Mgr',
        email: 'act-mgr@example.com',
        password: 'h',
        role: 'Sales Manager',
      }),
    ]);

    adminCookie = makeAuthCookie(adminUser);
    repACookie = makeAuthCookie(repA);
    repBCookie = makeAuthCookie(repB);
    salesMgrCookie = makeAuthCookie(salesMgr);
  });

  after(async () => {
    try {
      if (server && server.listening) {
        await new Promise((resolve) => server.close(() => resolve()));
      }
      if (mongoose.connection.readyState === 1) {
        await safeClearCollections(PHASE5_MODELS);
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

  describe('Demo seeding and opaque company-token security', () => {
    it('seeds demo companies idempotently and refuses CLI execution in production', async () => {
      const firstRun = await seedDemoCompanies();
      assert.equal(firstRun.length, DEMO_COMPANIES.length);
      assert.ok(firstRun.every((item) => item.created === true));

      const secondRun = await seedDemoCompanies();
      assert.equal(secondRun.length, DEMO_COMPANIES.length);
      assert.ok(secondRun.every((item) => item.created === false));
      assert.equal(await Company.countDocuments({}), DEMO_COMPANIES.length);

      // Guardrail: CLI script refuses production seeding
      const prodCheck = await new Promise((resolve) => {
        const proc = spawn(
          process.execPath,
          ['scripts/seedDemoCompanies.js'],
          {
            cwd: BACKEND_DIR,
            env: {
              ...process.env,
              DOTENV_CONFIG_PATH: path.join(BACKEND_DIR, '.nonexistent.env'),
              NODE_ENV: 'production',
              MONGODB_URI: TEST_MONGODB_URI,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
          }
        );
        let stderr = '';
        proc.stderr.on('data', (chunk) => {
          stderr += chunk.toString();
        });
        proc.on('exit', (code) => resolve({ code, stderr }));
      });
      assert.equal(prodCheck.code, 1);
      assert.match(prodCheck.stderr, /Refusing to seed demonstration companies/i);
    });

    it('lists only active seeded demo companies and issues opaque tokens strictly for them', async () => {
      await seedDemoCompanies();
      const nonDemoCompany = await Company.create({
        name: 'Private Customer Corp',
        status: 'Customer',
      });

      const listRes = await apiRequest(baseUrl, '/api/activities/demo/companies', {
        origin: 'http://localhost:5174',
      });
      assert.equal(listRes.status, 200);
      assert.equal(
        listRes.headers.get('access-control-allow-origin'),
        'http://localhost:5174'
      );
      assert.equal(listRes.body.data.companies.length, DEMO_COMPANIES.length);
      assert.equal(
        listRes.body.data.companies.some((c) => c.name === nonDemoCompany.name),
        false
      );

      // Arbitrary company key or direct companyId is rejected
      const arbitraryKeyRes = await apiRequest(
        baseUrl,
        '/api/activities/demo/token',
        {
          method: 'POST',
          body: { demoKey: 'private-customer-corp' },
        }
      );
      assert.equal(arbitraryKeyRes.status, 403);

      const directIdRes = await apiRequest(baseUrl, '/api/activities/demo/token', {
        method: 'POST',
        body: {
          demoKey: 'apex-manufacturing',
          companyId: String(nonDemoCompany._id),
        },
      });
      assert.equal(directIdRes.status, 400);

      // Valid demo company returns an opaque, non-plaintext token
      const tokenRes = await apiRequest(baseUrl, '/api/activities/demo/token', {
        method: 'POST',
        origin: 'http://localhost:5174',
        body: { demoKey: 'apex-manufacturing' },
      });
      assert.equal(tokenRes.status, 200);
      assert.ok(tokenRes.body.data.token);
      assert.ok(tokenRes.body.data.expiresAt);
      assert.equal(tokenRes.body.data.company.demoKey, 'apex-manufacturing');

      const decodedRaw = Buffer.from(
        tokenRes.body.data.token,
        'base64url'
      ).toString('utf8');
      assert.equal(decodedRaw.includes('apex-manufacturing'), false);
    });

    it('enforces DB uniqueness on demoKey and isolates seeded demo companies from duplicate-named ordinary companies', async () => {
      // Ordinary companies without demoKey (including empty/null) must not collide
      const ordinaryCo1 = await Company.create({
        name: 'Apex Precision Manufacturing (Demo)',
        industry: 'Manufacturing',
        status: 'Customer',
      });
      const ordinaryCo2 = await Company.create({
        name: 'Another Ordinary Company',
        demoKey: '   ',
        status: 'Prospect',
      });
      const ordinaryCo3 = await Company.create({
        name: 'Third Ordinary Company',
        demoKey: null,
        status: 'Prospect',
      });
      assert.equal(ordinaryCo1.demoKey, undefined);
      assert.equal(ordinaryCo2.demoKey, undefined);
      assert.equal(ordinaryCo3.demoKey, undefined);

      // Seeding must NOT hijack ordinaryCo1 despite identical display name
      const firstSeed = await seedDemoCompanies();
      assert.equal(firstSeed.length, DEMO_COMPANIES.length);
      assert.ok(firstSeed.every((item) => item.created === true));

      const apexSeeded = await Company.findOne({ demoKey: 'apex-manufacturing' });
      assert.ok(apexSeeded);
      assert.notEqual(String(apexSeeded._id), String(ordinaryCo1._id));

      const refreshedOrdinary = await Company.findById(ordinaryCo1._id);
      assert.equal(refreshedOrdinary.demoKey, undefined);

      // DB-level unique partial index rejects duplicate demoKey
      await assert.rejects(
        Company.create({
          name: 'Conflicting Demo Clone',
          demoKey: 'apex-manufacturing',
          status: 'Prospect',
        }),
        (err) => err.code === 11000
      );

      // Repeated seeding stays idempotent and keeps resolving the same seeded record
      const secondSeed = await seedDemoCompanies();
      assert.ok(secondSeed.every((item) => item.created === false));
      const seededApexEntry = secondSeed.find(
        (item) => item.demoKey === 'apex-manufacturing'
      );
      assert.equal(seededApexEntry.companyId, String(apexSeeded._id));

      // CRM endpoints cannot forge or modify demoKey on companies
      const createWithDemoKey = await apiRequest(baseUrl, '/api/companies', {
        method: 'POST',
        cookie: adminCookie,
        body: { name: 'Spoofed Demo Co', demoKey: 'custom-demo' },
      });
      assert.equal(createWithDemoKey.status, 400);

      const updateWithDemoKey = await apiRequest(
        baseUrl,
        `/api/companies/${ordinaryCo1._id}`,
        {
          method: 'PUT',
          cookie: adminCookie,
          body: { demoKey: 'apex-manufacturing' },
        }
      );
      assert.equal(updateWithDemoKey.status, 400);

      // Rename seeded demo company via CRM PUT; directory, token, and tracking still resolve by demoKey
      const renamedRes = await apiRequest(
        baseUrl,
        `/api/companies/${apexSeeded._id}`,
        {
          method: 'PUT',
          cookie: adminCookie,
          body: { name: 'Apex Precision Manufacturing Renamed' },
        }
      );
      assert.equal(renamedRes.status, 200);

      const listRes = await apiRequest(baseUrl, '/api/activities/demo/companies');
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.data.companies.length, DEMO_COMPANIES.length);
      const listedApex = listRes.body.data.companies.find(
        (c) => c.demoKey === 'apex-manufacturing'
      );
      assert.equal(listedApex.name, 'Apex Precision Manufacturing Renamed');

      const tokenRes = await apiRequest(baseUrl, '/api/activities/demo/token', {
        method: 'POST',
        body: { demoKey: 'apex-manufacturing' },
      });
      assert.equal(tokenRes.status, 200);

      const trackRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: tokenRes.body.data.token,
          visitorId: 'vis-dup-name-test',
          sessionId: 'ses-dup-name-test',
          eventType: 'homepage_visit',
          page: '/',
          eventMetadata: { check: 'stable-demo-key' },
          idempotencyKey: 'evt-dup-name-stable-001',
        },
      });
      assert.equal(trackRes.status, 201);
      assert.equal(
        String(trackRes.body.data.activity.companyId),
        String(apexSeeded._id)
      );
      assert.equal(
        await Activity.countDocuments({ companyId: ordinaryCo1._id }),
        0
      );
    });
  });

  describe('Activity event ingestion, validation, idempotency, and timestamps', () => {
    it('records all 6 supported event types, deduplicates idempotency keys, and rejects tampering/invalid inputs', async () => {
      await seedDemoCompanies();
      const apexCompany = await Company.findOne({
        name: 'Apex Precision Manufacturing (Demo)',
      });
      const luminaCompany = await Company.findOne({
        name: 'Lumina Fine Jewels (Demo)',
      });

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

      // Record all 6 required event types
      for (const [idx, eventType] of ACTIVITY_EVENT_TYPES.entries()) {
        const beforeSend = Date.now();
        const res = await apiRequest(baseUrl, '/api/activities', {
          method: 'POST',
          origin: 'http://localhost:5174',
          body: {
            companyToken: apexToken,
            visitorId: 'vis-100',
            sessionId: idx === 5 ? 'ses-101' : 'ses-100',
            eventType,
            page: eventType === 'homepage_visit' ? '/' : `/${eventType}`,
            eventMetadata: { source: 'demo-erp', step: idx + 1 },
            idempotencyKey: `evt-apex-${eventType}`,
          },
        });
        const afterSend = Date.now();

        assert.equal(res.status, 201);
        assert.equal(res.body.data.duplicate, false);
        assert.equal(
          String(res.body.data.activity.companyId),
          String(apexCompany._id)
        );
        assert.equal(res.body.data.activity.eventType, eventType);

        const ts = new Date(res.body.data.activity.timestamp).getTime();
        assert.ok(ts >= beforeSend - 5000 && ts <= afterSend + 5000);
      }

      // Company intentScore and classification recalculate immediately upon accepted events (5+10+20+15+30+10 = 90 -> High Intent)
      const refreshedApex = await Company.findById(apexCompany._id);
      assert.equal(refreshedApex.intentScore, 90);
      assert.equal(refreshedApex.intentClassification, 'High Intent');

      // Duplicate idempotency key returns 200 safely without creating a 7th record or double-counting score
      const dupRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: apexToken,
          visitorId: 'vis-100',
          sessionId: 'ses-100',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          eventMetadata: { source: 'retry' },
          idempotencyKey: 'evt-apex-pricing_page_visit',
        },
      });
      assert.equal(dupRes.status, 200);
      assert.equal(dupRes.body.data.duplicate, true);
      assert.equal(
        await Activity.countDocuments({ companyId: apexCompany._id }),
        ACTIVITY_EVENT_TYPES.length
      );
      const afterDupApex = await Company.findById(apexCompany._id);
      assert.equal(afterDupApex.intentScore, 90);

      // Same idempotencyKey sent with another company's token -> 409 CONFLICT
      const crossCompanyDup = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: luminaToken,
          visitorId: 'vis-100',
          sessionId: 'ses-100',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          eventMetadata: {},
          idempotencyKey: 'evt-apex-pricing_page_visit',
        },
      });
      assert.equal(crossCompanyDup.status, 409);

      // Direct companyId bypass attempt rejected (400) even alongside a valid token
      const spoofedCompanyIdRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyId: String(luminaCompany._id),
          companyToken: apexToken,
          visitorId: 'vis-999',
          sessionId: 'ses-999',
          eventType: 'homepage_visit',
          page: '/',
          eventMetadata: {},
          idempotencyKey: 'evt-spoof-company-id',
        },
      });
      assert.equal(spoofedCompanyIdRes.status, 400);

      // Reject unsupported event type and missing/malformed fields
      const invalidEventRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: apexToken,
          visitorId: 'vis-100',
          sessionId: 'ses-100',
          eventType: 'arbitrary_click',
          page: '/',
          eventMetadata: {},
          idempotencyKey: 'evt-invalid-type',
        },
      });
      assert.equal(invalidEventRes.status, 400);

      const badTimestampRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: apexToken,
          visitorId: 'vis-100',
          sessionId: 'ses-100',
          eventType: 'homepage_visit',
          page: '/',
          eventMetadata: {},
          idempotencyKey: 'evt-bad-ts',
          timestamp: 'not-a-valid-date',
        },
      });
      assert.equal(badTimestampRes.status, 400);

      const missingTokenRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          visitorId: 'vis-100',
          sessionId: 'ses-100',
          eventType: 'homepage_visit',
          page: '/',
          eventMetadata: {},
          idempotencyKey: 'evt-missing-token',
        },
      });
      assert.equal(missingTokenRes.status, 400);

      // Reject tampered and expired tokens
      const tamperedToken = `${apexToken.slice(0, -2)}AA`;
      const tamperedRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: tamperedToken,
          visitorId: 'vis-100',
          sessionId: 'ses-100',
          eventType: 'homepage_visit',
          page: '/',
          eventMetadata: {},
          idempotencyKey: 'evt-tampered-token',
        },
      });
      assert.equal(tamperedRes.status, 401);

      const { token: expiredToken } = issueDemoCompanyToken({
        companyId: apexCompany._id,
        demoKey: 'apex-manufacturing',
        ttlMsOverride: -1000,
      });
      const expiredRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: expiredToken,
          visitorId: 'vis-100',
          sessionId: 'ses-100',
          eventType: 'homepage_visit',
          page: '/',
          eventMetadata: {},
          idempotencyKey: 'evt-expired-token',
        },
      });
      assert.equal(expiredRes.status, 401);
      assert.equal(expiredRes.body.error.code, 'COMPANY_TOKEN_EXPIRED');
    });
  });

  describe('Authenticated activity history and record-level authorization', () => {
    it('returns actual company activity history to authorized users and blocks unauthorized access', async () => {
      await seedDemoCompanies();
      const apexCompany = await Company.findOne({
        name: 'Apex Precision Manufacturing (Demo)',
      });
      const luminaCompany = await Company.findOne({
        name: 'Lumina Fine Jewels (Demo)',
      });

      // Assign Rep A only to Apex via Lead
      await Lead.create({
        title: 'Apex ERP Deal',
        companyId: apexCompany._id,
        assignedTo: repA._id,
        status: 'New',
      });

      const apexToken = (
        await apiRequest(baseUrl, '/api/activities/demo/token', {
          method: 'POST',
          body: { demoKey: 'apex-manufacturing' },
        })
      ).body.data.token;
      const luminaToken = (
        await apiRequest(baseUrl, '/api/activities/demo/token', {
          method: 'POST',
          body: { demoKey: 'lumina-jewels' },
        })
      ).body.data.token;

      await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: apexToken,
          visitorId: 'vis-apex',
          sessionId: 'ses-apex',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          eventMetadata: { tier: 'Enterprise' },
          idempotencyKey: 'evt-hist-apex-1',
        },
      });
      await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken: luminaToken,
          visitorId: 'vis-lumina',
          sessionId: 'ses-lumina',
          eventType: 'brochure_download',
          page: '/brochure',
          eventMetadata: { asset: 'brochure.txt' },
          idempotencyKey: 'evt-hist-lumina-1',
        },
      });

      // Unauthenticated history queries return 401
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${apexCompany._id}/activities`
          )
        ).status,
        401
      );
      assert.equal((await apiRequest(baseUrl, '/api/activities')).status, 401);

      // Admin retrieves all activities or filtered by company
      const adminCompanyRes = await apiRequest(
        baseUrl,
        `/api/companies/${apexCompany._id}/activities`,
        { cookie: adminCookie }
      );
      assert.equal(adminCompanyRes.status, 200);
      assert.equal(adminCompanyRes.body.data.items.length, 1);
      assert.equal(
        adminCompanyRes.body.data.items[0].eventType,
        'pricing_page_visit'
      );

      const adminFilteredRes = await apiRequest(
        baseUrl,
        '/api/activities?eventType=brochure_download',
        { cookie: adminCookie }
      );
      assert.equal(adminFilteredRes.status, 200);
      assert.equal(adminFilteredRes.body.data.items.length, 1);

      // Rep A can view Apex activity history, denied on Lumina (403)
      const repAApexRes = await apiRequest(
        baseUrl,
        `/api/companies/${apexCompany._id}/activities`,
        { cookie: repACookie }
      );
      assert.equal(repAApexRes.status, 200);
      assert.equal(repAApexRes.body.data.items.length, 1);

      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${luminaCompany._id}/activities`,
            { cookie: repACookie }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/activities?companyId=${luminaCompany._id}`,
            { cookie: repACookie }
          )
        ).status,
        403
      );

      // Rep B and unmapped Sales Manager fail closed on Apex
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${apexCompany._id}/activities`,
            { cookie: repBCookie }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${apexCompany._id}/activities`,
            { cookie: salesMgrCookie }
          )
        ).status,
        403
      );
    });
  });
});
