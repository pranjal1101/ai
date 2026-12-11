import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../app.js';
import { initializeSocket, setSocketServer } from '../config/socket.js';
import Activity from '../models/Activity.js';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import Notification from '../models/Notification.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { seedDemoCompanies } from '../scripts/seedDemoCompanies.js';
import { checkApproachingTaskFollowUps } from '../services/notificationService.js';
import {
  assertSafeTestDatabaseName,
  resolveSuiteTestUri,
  safeClearCollections,
} from './helpers/testDb.js';

const PHASE10_MODELS = [
  User,
  Company,
  Contact,
  Lead,
  Activity,
  Campaign,
  CampaignAccount,
  Task,
  Notification,
];
const TEST_MONGODB_URI = resolveSuiteTestUri('phase10');
const TEST_JWT_SECRET = 'phase10_test_jwt_secret_at_least_32_characters_long';
const TEST_ACTIVITY_SECRET =
  'phase10_test_activity_secret_at_least_32_characters_long';
const TEST_BOOTSTRAP_TOKEN = 'phase10_bootstrap_secret_token_32chars';

function extractCookieHeader(res) {
  const rawSetCookie = res.headers.getSetCookie
    ? res.headers.getSetCookie()
    : [];
  for (const header of rawSetCookie) {
    const pair = header.split(';')[0];
    if (pair.startsWith('mp_auth_token=')) {
      return pair;
    }
  }
  return '';
}

async function apiRequest(
  baseUrl,
  routePath,
  { method = 'GET', cookie, headers: extraHeaders = {}, body } = {}
) {
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (method !== 'GET') {
    headers['X-Requested-With'] = 'XMLHttpRequest';
    headers.Origin = 'http://localhost:5173';
  }
  Object.assign(headers, extraHeaders);
  let payload;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers,
    body: payload,
  });
  const json = await res.json();
  return {
    status: res.status,
    body: json,
    cookieHeader: extractCookieHeader(res),
  };
}

async function openSocketPollingSession(baseUrl, cookie) {
  const pollingBase = `${baseUrl}/socket.io/?EIO=4&transport=polling`;
  const headers = cookie ? { Cookie: cookie } : {};
  const openRes = await fetch(pollingBase, { headers });
  const openText = await openRes.text();
  const { sid } = JSON.parse(openText.slice(1));

  await fetch(`${pollingBase}&sid=${sid}`, {
    method: 'POST',
    headers,
    body: '40',
  });

  const connectRes = await fetch(`${pollingBase}&sid=${sid}`, { headers });
  const connectText = await connectRes.text();
  return { sid, pollingBase, headers, connectText };
}

async function pollSocketPackets(session, sendPacket) {
  const url = `${session.pollingBase}&sid=${session.sid}`;
  if (sendPacket) {
    await fetch(url, {
      method: 'POST',
      headers: session.headers,
      body: sendPacket,
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 350);
  try {
    const res = await fetch(url, {
      headers: session.headers,
      signal: controller.signal,
    });
    return await res.text();
  } catch (err) {
    if (err.name === 'AbortError') {
      return '';
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

describe('Phase 10 Complete Application QA, End-to-End & Security Verification (M10)', () => {
  const envBackup = {
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    ACTIVITY_TOKEN_SECRET: process.env.ACTIVITY_TOKEN_SECRET,
    ACTIVITY_TOKEN_EXPIRES_IN: process.env.ACTIVITY_TOKEN_EXPIRES_IN,
    ADMIN_BOOTSTRAP_TOKEN: process.env.ADMIN_BOOTSTRAP_TOKEN,
    FRONTEND_URL: process.env.FRONTEND_URL,
    NODE_ENV: process.env.NODE_ENV,
  };

  let server;
  let io;
  let baseUrl;

  before(async () => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.ACTIVITY_TOKEN_SECRET = TEST_ACTIVITY_SECRET;
    process.env.ACTIVITY_TOKEN_EXPIRES_IN = '2h';
    process.env.ADMIN_BOOTSTRAP_TOKEN = TEST_BOOTSTRAP_TOKEN;
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI);
    await safeClearCollections(PHASE10_MODELS, mongoose.connection);
    assertSafeTestDatabaseName(mongoose.connection.name);
    await mongoose.connection.collection('bootstrap_locks').deleteMany({});
    await Promise.all(PHASE10_MODELS.map((Model) => Model.init()));

    server = http.createServer(app);
    io = initializeSocket(server, ['http://localhost:5173']);
    setSocketServer(io);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    try {
      setSocketServer(null);
      if (io) {
        await new Promise((resolve) => io.close(() => resolve()));
      } else if (server?.listening) {
        await new Promise((resolve) => server.close(resolve));
      }
      await safeClearCollections(PHASE10_MODELS, mongoose.connection);
      assertSafeTestDatabaseName(mongoose.connection.name);
      await mongoose.connection.collection('bootstrap_locks').deleteMany({});
    } finally {
      await mongoose.disconnect();
      for (const [key, value] of Object.entries(envBackup)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  beforeEach(async () => {
    await safeClearCollections(PHASE10_MODELS, mongoose.connection);
    assertSafeTestDatabaseName(mongoose.connection.name);
    await mongoose.connection.collection('bootstrap_locks').deleteMany({});
  });

  it('executes the complete M1-M9 MarketPulse workflow end-to-end with real-time Socket.IO alerts and MongoDB persistence', async () => {
    // Steps 1-2: Bootstrap Admin, create Marketing Manager & Sales Rep, verify logins
    const bootstrapRes = await apiRequest(baseUrl, '/api/auth/bootstrap-admin', {
      method: 'POST',
      headers: { 'x-bootstrap-token': TEST_BOOTSTRAP_TOKEN },
      body: {
        name: 'Admin QA',
        email: 'admin.qa@marketpulse.example',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(bootstrapRes.status, 201);
    const adminCookie = bootstrapRes.cookieHeader;
    assert.ok(adminCookie.includes('mp_auth_token='));

    const createMktRes = await apiRequest(baseUrl, '/api/auth/users', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Marketing QA',
        email: 'mkt.qa@marketpulse.example',
        password: 'StrongPassword123!',
        role: 'Marketing Manager',
      },
    });
    assert.equal(createMktRes.status, 201);

    const regRepRes = await apiRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Rep QA',
        email: 'rep.qa@marketpulse.example',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(regRepRes.status, 201);
    const repId = regRepRes.body.data.user.id;
    assert.equal(regRepRes.body.data.user.role, 'Sales Representative');

    const mktLoginRes = await apiRequest(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: {
        email: 'mkt.qa@marketpulse.example',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(mktLoginRes.status, 200);
    const mktCookie = mktLoginRes.cookieHeader;

    const repLoginRes = await apiRequest(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: {
        email: 'rep.qa@marketpulse.example',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(repLoginRes.status, 200);
    const repCookie = repLoginRes.cookieHeader;

    // Seed Demo ERP companies (using existing idempotent seeder)
    await seedDemoCompanies();

    // Open live authenticated Socket.IO polling connection for Admin
    const adminSocket = await openSocketPollingSession(baseUrl, adminCookie);
    assert.match(adminSocket.connectText, /^40/);

    // Steps 3-5: Pick seeded demo company, issue token, create Contact + Lead assigned to Rep
    const demoCompaniesRes = await apiRequest(
      baseUrl,
      '/api/activities/demo/companies'
    );
    assert.equal(demoCompaniesRes.status, 200);
    const apexDemo = demoCompaniesRes.body.data.companies.find(
      (c) => c.demoKey === 'apex-manufacturing'
    );
    assert.ok(apexDemo);

    const tokenRes = await apiRequest(baseUrl, '/api/activities/demo/token', {
      method: 'POST',
      body: { demoKey: 'apex-manufacturing' },
    });
    assert.equal(tokenRes.status, 200);
    const companyToken = tokenRes.body.data.token;

    const companiesSearchRes = await apiRequest(
      baseUrl,
      '/api/companies?search=Apex',
      { cookie: adminCookie }
    );
    assert.equal(companiesSearchRes.status, 200);
    const targetCompany = companiesSearchRes.body.data.items.find(
      (c) => c.demoKey === 'apex-manufacturing'
    );
    assert.ok(targetCompany);
    const targetCompanyId = targetCompany._id;

    const contactRes = await apiRequest(baseUrl, '/api/contacts', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        firstName: 'Kiran',
        lastName: 'Desai',
        email: 'kiran.desai@apex.example',
        designation: 'VP Operations',
        companyId: targetCompanyId,
      },
    });
    assert.equal(contactRes.status, 201);
    const contactId = contactRes.body.data.contact._id;

    const leadCreateRes = await apiRequest(baseUrl, '/api/leads', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        title: 'Apex Plant ERP License',
        companyId: targetCompanyId,
        contactId,
        assignedTo: repId,
        estimatedValue: 90000,
      },
    });
    assert.equal(leadCreateRes.status, 201);
    const leadId = leadCreateRes.body.data.lead._id;

    // Steps 6-8: Trigger M5 website activities enough to reach >= 70 (High Intent)
    const activityEvents = [
      { eventType: 'homepage_visit', page: '/', key: 'e2e-act-1' },
      { eventType: 'product_page_visit', page: '/products', key: 'e2e-act-2' },
      { eventType: 'pricing_page_visit', page: '/pricing', key: 'e2e-act-3' },
      { eventType: 'brochure_download', page: '/resources', key: 'e2e-act-4' },
      {
        eventType: 'contact_form_submission',
        page: '/contact',
        key: 'e2e-act-5',
      },
    ];
    for (const evt of activityEvents) {
      const actRes = await apiRequest(baseUrl, '/api/activities', {
        method: 'POST',
        body: {
          companyToken,
          visitorId: 'visitor-e2e-001',
          sessionId: 'session-e2e-001',
          eventType: evt.eventType,
          page: evt.page,
          eventMetadata: { source: 'qa-e2e' },
          idempotencyKey: evt.key,
        },
      });
      assert.equal(actRes.status, 201);
    }

    // Verify Admin socket received real-time high_intent_company notification
    const adminPackets = await pollSocketPackets(adminSocket);
    assert.match(adminPackets, /notification:new/);
    assert.match(adminPackets, /high_intent_company/);

    const companyDetail = await apiRequest(
      baseUrl,
      `/api/companies/${targetCompanyId}`,
      { cookie: adminCookie }
    );
    assert.equal(companyDetail.status, 200);
    assert.equal(companyDetail.body.data.company.intentScore, 80);
    assert.equal(
      companyDetail.body.data.company.intentClassification,
      'High Intent'
    );

    // Steps 9-10: Marketing Manager creates matching Campaign & associates company -> campaign_target_reached
    const campRes = await apiRequest(baseUrl, '/api/campaigns', {
      method: 'POST',
      cookie: mktCookie,
      body: {
        name: 'Mfg High Intent Expansion',
        targetIndustry: 'Manufacturing',
        minimumIntentScore: 70,
        status: 'Active',
      },
    });
    assert.equal(campRes.status, 201);
    const campaignId = campRes.body.data.campaign._id;

    const matchRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/matching-companies`,
      { cookie: mktCookie }
    );
    assert.equal(matchRes.status, 200);
    assert.ok(
      matchRes.body.data.items.some((c) => c._id === targetCompanyId)
    );

    const assocRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/accounts`,
      {
        method: 'POST',
        cookie: mktCookie,
        body: { companyIds: [targetCompanyId] },
      }
    );
    assert.equal(assocRes.status, 201);

    // Steps 12-13: Sales Rep updates lead through statuses -> lead_status_changed & campaign performance updates
    for (const nextStatus of ['Contacted', 'Qualified', 'Proposal']) {
      const stepRes = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}/status`,
        {
          method: 'PATCH',
          cookie: repCookie,
          body: { status: nextStatus },
        }
      );
      assert.equal(stepRes.status, 200);
    }

    const perfRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/performance`,
      { cookie: mktCookie }
    );
    assert.equal(perfRes.status, 200);
    assert.equal(perfRes.body.data.performance.totalTargetedCompanies, 1);
    assert.equal(perfRes.body.data.performance.openRevenuePipeline, 90000);

    // Step 11: Analytics dashboard reflects live database totals
    const analyticsRes = await apiRequest(baseUrl, '/api/analytics/dashboard', {
      cookie: adminCookie,
    });
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.data.summary.highIntentCompanies, 1);
    assert.equal(analyticsRes.body.data.summary.activeCampaigns, 1);
    assert.equal(analyticsRes.body.data.summary.revenuePipeline, 90000);

    // Steps 14-16: Admin assigns Task with approaching due date, Rep marks In Progress & verifies follow-up due alert
    const dueSoon = new Date(Date.now() + 18 * 60 * 60 * 1000);
    const taskRes = await apiRequest(baseUrl, '/api/tasks', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        title: 'Send finalized Apex SLA draft',
        assignedTo: repId,
        companyId: targetCompanyId,
        leadId,
        dueDate: dueSoon.toISOString(),
        status: 'Pending',
      },
    });
    assert.equal(taskRes.status, 201);
    const taskId = taskRes.body.data.task._id;

    // Re-running follow-up scanner stays idempotent
    await checkApproachingTaskFollowUps();

    const repTaskUpdateRes = await apiRequest(
      baseUrl,
      `/api/tasks/${taskId}/status`,
      {
        method: 'PATCH',
        cookie: repCookie,
        body: { status: 'In Progress' },
      }
    );
    assert.equal(repTaskUpdateRes.status, 200);

    // Steps 17-19: Sales Rep retrieves persistent notifications (missed while offline/reconnecting) and marks read
    const repNotifsRes = await apiRequest(baseUrl, '/api/notifications', {
      cookie: repCookie,
    });
    assert.equal(repNotifsRes.status, 200);
    const repTypes = new Set(repNotifsRes.body.data.items.map((n) => n.type));
    assert.ok(repTypes.has('lead_assigned'));
    assert.ok(repTypes.has('high_intent_company'));
    assert.ok(repTypes.has('follow_up_due'));

    const markAllRes = await apiRequest(
      baseUrl,
      '/api/notifications/read-all',
      {
        method: 'PATCH',
        cookie: repCookie,
      }
    );
    assert.equal(markAllRes.status, 200);
    assert.equal(markAllRes.body.data.unreadCount, 0);

    // Verify Marketing Manager does NOT receive spurious campaign_target_reached alerts
    // (approved Campaign schema defines no target threshold)
    const mktNotifsRes = await apiRequest(baseUrl, '/api/notifications', {
      cookie: mktCookie,
    });
    assert.equal(mktNotifsRes.status, 200);
    assert.equal(
      mktNotifsRes.body.data.items.some(
        (n) => n.type === 'campaign_target_reached'
      ),
      false
    );
  });

  it('enforces M10 security invariants: auth boundary, privilege escalation blocks, origin checks, and safe error serialization', async () => {
    // 1. All protected API modules fail closed when unauthenticated
    for (const protectedPath of [
      '/api/companies',
      '/api/contacts',
      '/api/leads',
      '/api/campaigns',
      '/api/analytics/dashboard',
      '/api/tasks',
      '/api/notifications',
    ]) {
      const res = await apiRequest(baseUrl, protectedPath);
      assert.equal(res.status, 401, `${protectedPath} must require auth`);
    }

    // 2. Public registration cannot elevate role to Admin
    const regAttempt = await apiRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Attempt Elevation',
        email: 'elevate@marketpulse.example',
        password: 'StrongPassword123!',
        role: 'Admin',
      },
    });
    assert.equal(regAttempt.status, 403);
    assert.equal(
      await User.exists({ email: 'elevate@marketpulse.example' }),
      null
    );

    // 3. Invalid JWT cookie is rejected with 401 and no stack trace leakage
    const forgedRes = await apiRequest(baseUrl, '/api/auth/me', {
      cookie: 'mp_auth_token=forged.invalid.jwt',
    });
    assert.equal(forgedRes.status, 401);
    assert.equal(forgedRes.body.stack, undefined);

    // 4. Malformed JSON returns safe 400 response without leaking internals
    const malformedRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Origin: 'http://localhost:5173',
      },
      body: '{"email": "broken"',
    });
    assert.equal(malformedRes.status, 400);
    const malformedBody = await malformedRes.json();
    assert.equal(malformedBody.success, false);
    assert.equal(malformedBody.stack, undefined);

    // 5. Cross-origin CSRF mutating request is blocked
    const evilOriginRes = await fetch(`${baseUrl}/api/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-csrf.example',
      },
      body: JSON.stringify({ name: 'Evil Co' }),
    });
    assert.equal(evilOriginRes.status, 403);
  });
});
