import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { AUTH_COOKIE_NAME } from '../config/auth.js';
import Activity from '../models/Activity.js';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import User from '../models/User.js';
import { getDashboardAnalytics } from '../services/analyticsService.js';
import { resolveSuiteTestUri, safeClearCollections } from './helpers/testDb.js';

const PHASE8_MODELS = [
  User,
  Company,
  Contact,
  Lead,
  Activity,
  Campaign,
  CampaignAccount,
];
const TEST_MONGODB_URI = resolveSuiteTestUri('phase8');
const TEST_JWT_SECRET = 'phase8_test_jwt_secret_at_least_32_characters_long';

function makeAuthCookie(user) {
  const token = jwt.sign(
    { sub: String(user._id), role: user.role },
    TEST_JWT_SECRET,
    { expiresIn: '1h', issuer: 'marketpulse-api' }
  );
  return `${AUTH_COOKIE_NAME}=${token}`;
}

async function apiRequest(baseUrl, routePath, { method = 'GET', cookie } = {}) {
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }
  const res = await fetch(`${baseUrl}${routePath}`, { method, headers });
  const json = await res.json();
  return { status: res.status, body: json };
}

describe('Phase 8 Analytics Dashboard (M8)', () => {
  const envBackup = {
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    FRONTEND_URL: process.env.FRONTEND_URL,
    NODE_ENV: process.env.NODE_ENV,
  };

  let server;
  let baseUrl;
  let adminUser;
  let repA;
  let repB;
  let mktA;
  let mktB;
  let salesMgr;
  let adminCookie;
  let repACookie;
  let mktACookie;
  let salesMgrCookie;

  before(async () => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await safeClearCollections(PHASE8_MODELS);
    await Promise.all(PHASE8_MODELS.map((Model) => Model.init()));

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await safeClearCollections(PHASE8_MODELS);

    [adminUser, repA, repB, mktA, mktB, salesMgr] = await Promise.all([
      User.create({
        name: 'Analytics Admin',
        email: 'ana-admin@example.com',
        password: 'h',
        role: 'Admin',
      }),
      User.create({
        name: 'Analytics Rep A',
        email: 'ana-repa@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Analytics Rep B',
        email: 'ana-repb@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Analytics Mkt A',
        email: 'ana-mkta@example.com',
        password: 'h',
        role: 'Marketing Manager',
      }),
      User.create({
        name: 'Analytics Mkt B',
        email: 'ana-mktb@example.com',
        password: 'h',
        role: 'Marketing Manager',
      }),
      User.create({
        name: 'Analytics Sales Mgr',
        email: 'ana-smgr@example.com',
        password: 'h',
        role: 'Sales Manager',
      }),
    ]);

    adminCookie = makeAuthCookie(adminUser);
    repACookie = makeAuthCookie(repA);
    mktACookie = makeAuthCookie(mktA);
    salesMgrCookie = makeAuthCookie(salesMgr);
  });

  after(async () => {
    try {
      if (server && server.listening) {
        await new Promise((resolve) => server.close(() => resolve()));
      }
      if (mongoose.connection.readyState === 1) {
        await safeClearCollections(PHASE8_MODELS);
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

  it('handles unauthenticated requests and empty databases cleanly', async () => {
    assert.equal(
      (await apiRequest(baseUrl, '/api/analytics/dashboard')).status,
      401
    );

    const emptyAdmin = await apiRequest(baseUrl, '/api/analytics/dashboard', {
      cookie: adminCookie,
    });
    assert.equal(emptyAdmin.status, 200);
    assert.deepEqual(emptyAdmin.body.data.summary, {
      totalCompanies: 0,
      totalContacts: 0,
      totalLeads: 0,
      highIntentCompanies: 0,
      activeCampaigns: 0,
      convertedLeads: 0,
      conversionRate: 0,
      revenuePipeline: 0,
    });
    assert.deepEqual(emptyAdmin.body.data.charts, {
      leadsByStatus: [],
      companiesByIndustry: [],
      monthlyLeadGeneration: [],
      campaignPerformance: [],
      highIntentCompanies: [],
      salesRepPerformance: [],
    });
  });

  it('computes accurate summary metrics, all 6 aggregations, M6/M7 integration, and strict role-based data scopes', async () => {
    const [coJewelHigh, coLogMed, coUnspecifiedLow] = await Promise.all([
      Company.create({
        name: 'Apex Jewels Co',
        industry: 'Jewellery',
        location: 'Mumbai',
        status: 'Prospect',
      }),
      Company.create({
        name: 'Boreal Logistics Co',
        industry: 'Logistics',
        location: 'Delhi',
        status: 'Customer',
      }),
      Company.create({
        name: 'Stealth Startup Co',
        status: 'Prospect',
      }),
    ]);

    const now = new Date();
    // Give coJewelHigh 80 pts (High Intent) via M6 activities, coLogMed 40 pts (Medium Intent)
    await Activity.create([
      {
        companyId: coJewelHigh._id,
        visitorId: 'v-a1',
        sessionId: 's-a1',
        eventType: 'contact_form_submission',
        page: '/contact',
        timestamp: now,
        idempotencyKey: 'm8-act-1',
      },
      {
        companyId: coJewelHigh._id,
        visitorId: 'v-a1',
        sessionId: 's-a2',
        eventType: 'contact_form_submission',
        page: '/contact',
        timestamp: now,
        idempotencyKey: 'm8-act-2',
      },
      {
        companyId: coJewelHigh._id,
        visitorId: 'v-a1',
        sessionId: 's-a3',
        eventType: 'pricing_page_visit',
        page: '/pricing',
        timestamp: now,
        idempotencyKey: 'm8-act-3',
      },
      {
        companyId: coLogMed._id,
        visitorId: 'v-b1',
        sessionId: 's-b1',
        eventType: 'pricing_page_visit',
        page: '/pricing',
        timestamp: now,
        idempotencyKey: 'm8-act-4',
      },
      {
        companyId: coLogMed._id,
        visitorId: 'v-b1',
        sessionId: 's-b2',
        eventType: 'pricing_page_visit',
        page: '/pricing',
        timestamp: now,
        idempotencyKey: 'm8-act-5',
      },
    ]);

    await Contact.create([
      {
        firstName: 'Asha',
        lastName: 'Mehta',
        email: 'asha@apex.test',
        companyId: coJewelHigh._id,
      },
      {
        firstName: 'Dev',
        lastName: 'Roy',
        email: 'dev@apex.test',
        companyId: coJewelHigh._id,
      },
      {
        firstName: 'Kabir',
        lastName: 'Sen',
        email: 'kabir@boreal.test',
        companyId: coLogMed._id,
      },
    ]);

    // Leads across two different months and two reps
    await Lead.create([
      {
        title: 'Apex Deal Won',
        companyId: coJewelHigh._id,
        assignedTo: repA._id,
        status: 'Converted',
        estimatedValue: 60000,
        createdAt: new Date('2026-10-15T10:00:00.000Z'),
      },
      {
        title: 'Apex Open Proposal',
        companyId: coJewelHigh._id,
        assignedTo: repA._id,
        status: 'Proposal',
        estimatedValue: 40000,
        createdAt: new Date('2026-11-10T10:00:00.000Z'),
      },
      {
        title: 'Boreal Qualified',
        companyId: coLogMed._id,
        assignedTo: repB._id,
        status: 'Qualified',
        estimatedValue: 25000,
        createdAt: new Date('2026-11-20T10:00:00.000Z'),
      },
      {
        title: 'Stealth Lost',
        companyId: coUnspecifiedLow._id,
        assignedTo: repB._id,
        status: 'Lost',
        estimatedValue: 15000,
        createdAt: new Date('2026-11-25T10:00:00.000Z'),
      },
    ]);

    const [campMktA, campMktB] = await Promise.all([
      Campaign.create({
        name: 'Mkt A Active Campaign',
        targetIndustry: 'Jewellery',
        status: 'Active',
        createdBy: mktA._id,
      }),
      Campaign.create({
        name: 'Mkt B Draft Campaign',
        targetIndustry: 'Logistics',
        status: 'Draft',
        createdBy: mktB._id,
      }),
    ]);

    await CampaignAccount.create([
      { campaignId: campMktA._id, companyId: coJewelHigh._id },
      { campaignId: campMktB._id, companyId: coLogMed._id },
    ]);

    // 1. Admin dashboard: full system-wide metrics & all 6 visualizations
    const adminRes = await apiRequest(baseUrl, '/api/analytics/dashboard', {
      cookie: adminCookie,
    });
    assert.equal(adminRes.status, 200);
    assert.deepEqual(adminRes.body.data.summary, {
      totalCompanies: 3,
      totalContacts: 3,
      totalLeads: 4,
      highIntentCompanies: 1,
      activeCampaigns: 1,
      convertedLeads: 1,
      conversionRate: 25,
      revenuePipeline: 65000, // 40000 (Proposal) + 25000 (Qualified)
    });

    const { charts } = adminRes.body.data;
    assert.equal(charts.leadsByStatus.length, 6);
    assert.equal(
      charts.leadsByStatus.find((s) => s.status === 'Converted').count,
      1
    );
    assert.equal(
      charts.leadsByStatus.find((s) => s.status === 'Proposal').count,
      1
    );
    assert.deepEqual(charts.companiesByIndustry, [
      { industry: 'Jewellery', count: 1 },
      { industry: 'Logistics', count: 1 },
      { industry: 'Unspecified', count: 1 },
    ]);
    assert.deepEqual(charts.monthlyLeadGeneration, [
      { month: '2026-10', count: 1, totalValue: 60000 },
      { month: '2026-11', count: 3, totalValue: 80000 },
    ]);
    assert.equal(charts.highIntentCompanies.length, 1);
    assert.equal(charts.highIntentCompanies[0].name, 'Apex Jewels Co');
    assert.equal(charts.highIntentCompanies[0].intentScore, 80);

    assert.equal(charts.campaignPerformance.length, 2);
    const campAPerf = charts.campaignPerformance.find(
      (c) => c.name === 'Mkt A Active Campaign'
    );
    assert.equal(campAPerf.totalTargetedCompanies, 1);
    assert.equal(campAPerf.totalContactsTargeted, 2);
    assert.equal(campAPerf.enquiriesCount, 2);
    assert.equal(campAPerf.convertedLeadsCount, 1);
    assert.equal(campAPerf.openRevenuePipeline, 40000);

    assert.equal(charts.salesRepPerformance.length, 2);
    assert.equal(charts.salesRepPerformance[0].name, 'Analytics Rep A');
    assert.equal(charts.salesRepPerformance[0].conversionRate, 50);
    assert.equal(charts.salesRepPerformance[0].openPipelineValue, 40000);

    // 2. Sales Representative A: scoped ONLY to coJewelHigh and Rep A leads (never sees Rep B or campaigns)
    const repRes = await apiRequest(baseUrl, '/api/analytics/dashboard', {
      cookie: repACookie,
    });
    assert.equal(repRes.status, 200);
    assert.deepEqual(repRes.body.data.summary, {
      totalCompanies: 1,
      totalContacts: 2,
      totalLeads: 2,
      highIntentCompanies: 1,
      activeCampaigns: 0,
      convertedLeads: 1,
      conversionRate: 50,
      revenuePipeline: 40000,
    });
    assert.deepEqual(repRes.body.data.charts.campaignPerformance, []);
    assert.equal(repRes.body.data.charts.salesRepPerformance.length, 1);
    assert.equal(
      repRes.body.data.charts.salesRepPerformance[0].repId,
      String(repA._id)
    );

    // 3. Marketing Manager A: scoped ONLY to own campaign & its associated company (coJewelHigh), no sales leads or Mkt B campaign
    const mktRes = await apiRequest(baseUrl, '/api/analytics/dashboard', {
      cookie: mktACookie,
    });
    assert.equal(mktRes.status, 200);
    assert.deepEqual(mktRes.body.data.summary, {
      totalCompanies: 1,
      totalContacts: 2,
      totalLeads: 0,
      highIntentCompanies: 1,
      activeCampaigns: 1,
      convertedLeads: 0,
      conversionRate: 0,
      revenuePipeline: 0,
    });
    assert.equal(mktRes.body.data.charts.campaignPerformance.length, 1);
    assert.equal(
      mktRes.body.data.charts.campaignPerformance[0].name,
      'Mkt A Active Campaign'
    );
    assert.deepEqual(mktRes.body.data.charts.leadsByStatus, []);
    assert.deepEqual(mktRes.body.data.charts.salesRepPerformance, []);

    // 4. Sales Manager without mapped scope fails closed cleanly
    const mgrRes = await apiRequest(baseUrl, '/api/analytics/dashboard', {
      cookie: salesMgrCookie,
    });
    assert.equal(mgrRes.status, 200);
    assert.equal(mgrRes.body.data.scope.isUnmappedManager, true);
    assert.equal(mgrRes.body.data.summary.totalCompanies, 0);
    assert.equal(mgrRes.body.data.summary.totalLeads, 0);
    assert.deepEqual(mgrRes.body.data.charts.salesRepPerformance, []);

    // Explicit team scope on Sales Manager returns only permitted team data
    const mappedMgr = await getDashboardAnalytics(
      { id: String(salesMgr._id), role: 'Sales Manager' },
      {
        permittedAssigneeIds: [repB._id],
        permittedCompanyIds: [coLogMed._id],
      }
    );
    assert.equal(mappedMgr.scope.isUnmappedManager, false);
    assert.equal(mappedMgr.summary.totalCompanies, 1);
    assert.equal(mappedMgr.summary.totalLeads, 2);
    assert.equal(mappedMgr.summary.revenuePipeline, 25000);
    assert.equal(mappedMgr.charts.salesRepPerformance.length, 1);
    assert.equal(
      mappedMgr.charts.salesRepPerformance[0].repId,
      String(repB._id)
    );
  });
});
