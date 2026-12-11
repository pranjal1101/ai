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
import {
  associateCampaignAccounts,
  calculateCampaignPerformance,
  calculateCampaignPerformanceList,
} from '../services/campaignService.js';
import { resolveSuiteTestUri, safeClearCollections } from './helpers/testDb.js';

const PHASE7_MODELS = [
  User,
  Company,
  Contact,
  Lead,
  Activity,
  Campaign,
  CampaignAccount,
];
const TEST_MONGODB_URI = resolveSuiteTestUri('phase7');
const TEST_JWT_SECRET = 'phase7_test_jwt_secret_at_least_32_characters_long';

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

async function seedCompanyScore(company, pointsConfig) {
  const now = new Date();
  const docs = [];
  if (pointsConfig.contactForms) {
    for (let i = 0; i < pointsConfig.contactForms; i += 1) {
      docs.push({
        companyId: company._id,
        visitorId: `v-${company._id}`,
        sessionId: `s-${company._id}-${i}`,
        eventType: 'contact_form_submission',
        page: '/contact',
        timestamp: now,
        idempotencyKey: `p7-${company._id}-cf-${i}-${Math.random()}`,
      });
    }
  }
  if (pointsConfig.pricingVisits) {
    for (let i = 0; i < pointsConfig.pricingVisits; i += 1) {
      docs.push({
        companyId: company._id,
        visitorId: `v-${company._id}`,
        sessionId: `sp-${company._id}-${i}`,
        eventType: 'pricing_page_visit',
        page: '/pricing',
        timestamp: now,
        idempotencyKey: `p7-${company._id}-pr-${i}-${Math.random()}`,
      });
    }
  }
  if (docs.length > 0) {
    await Activity.insertMany(docs);
  }
}

describe('Phase 7 Campaign Management (M7)', () => {
  const envBackup = {
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    FRONTEND_URL: process.env.FRONTEND_URL,
    NODE_ENV: process.env.NODE_ENV,
  };

  let server;
  let baseUrl;
  let adminUser;
  let mktA;
  let mktB;
  let salesMgr;
  let salesRep;
  let adminCookie;
  let mktACookie;
  let mktBCookie;
  let salesMgrCookie;
  let salesRepCookie;

  before(async () => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await safeClearCollections(PHASE7_MODELS);
    await Promise.all(PHASE7_MODELS.map((Model) => Model.init()));

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await safeClearCollections(PHASE7_MODELS);

    [adminUser, mktA, mktB, salesMgr, salesRep] = await Promise.all([
      User.create({
        name: 'Campaign Admin',
        email: 'camp-admin@example.com',
        password: 'h',
        role: 'Admin',
      }),
      User.create({
        name: 'Marketing Mgr A',
        email: 'camp-mkta@example.com',
        password: 'h',
        role: 'Marketing Manager',
      }),
      User.create({
        name: 'Marketing Mgr B',
        email: 'camp-mktb@example.com',
        password: 'h',
        role: 'Marketing Manager',
      }),
      User.create({
        name: 'Sales Manager',
        email: 'camp-smgr@example.com',
        password: 'h',
        role: 'Sales Manager',
      }),
      User.create({
        name: 'Sales Rep',
        email: 'camp-rep@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
    ]);

    adminCookie = makeAuthCookie(adminUser);
    mktACookie = makeAuthCookie(mktA);
    mktBCookie = makeAuthCookie(mktB);
    salesMgrCookie = makeAuthCookie(salesMgr);
    salesRepCookie = makeAuthCookie(salesRep);
  });

  after(async () => {
    try {
      if (server && server.listening) {
        await new Promise((resolve) => server.close(() => resolve()));
      }
      if (mongoose.connection.readyState === 1) {
        await safeClearCollections(PHASE7_MODELS);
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

  it('supports campaign CRUD, status transitions, validation, and dynamic audience targeting across all 4 criteria', async () => {
    // Reject invalid campaign inputs & createdBy spoofing
    assert.equal((await apiRequest(baseUrl, '/api/campaigns')).status, 401);
    assert.equal(
      (
        await apiRequest(baseUrl, '/api/campaigns', {
          method: 'POST',
          cookie: mktACookie,
          body: { name: 'X', minimumIntentScore: 150 },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await apiRequest(baseUrl, '/api/campaigns', {
          method: 'POST',
          cookie: mktACookie,
          body: {
            name: 'Invalid Date Range',
            startDate: '2026-06-15',
            endDate: '2026-06-01',
          },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await apiRequest(baseUrl, '/api/campaigns', {
          method: 'POST',
          cookie: mktACookie,
          body: { name: 'Spoofed Owner', createdBy: String(adminUser._id) },
        })
      ).status,
      400
    );

    // Seed varied companies with M6 activities
    const [coExact, coPartial, coBelowScore, coInactive, coMissingOpt] =
      await Promise.all([
        Company.create({
          name: 'Aurum Jewels Pvt Ltd',
          industry: 'Jewellery',
          location: 'Mumbai, India',
          companySize: 'Medium',
          status: 'Prospect',
        }),
        Company.create({
          name: 'Diamond Craft Exports',
          industry: 'Jewellery',
          location: 'Surat, India',
          companySize: 'Large',
          status: 'Prospect',
        }),
        Company.create({
          name: 'Silver Shine Ltd',
          industry: 'Jewellery',
          location: 'Jaipur, India',
          companySize: 'Medium',
          status: 'Prospect',
        }),
        Company.create({
          name: 'Archived Jewels Co',
          industry: 'Jewellery',
          location: 'Mumbai, India',
          companySize: 'Medium',
          status: 'Inactive',
        }),
        Company.create({
          name: 'Minimal Optional Co',
          status: 'Prospect',
        }),
      ]);

    // Give coExact exact boundary score 60 (2 * contact_form_submission)
    // coPartial = 80, coBelowScore = 50 (30 + 20), coInactive = 90 (inactive excluded!)
    await Promise.all([
      seedCompanyScore(coExact, { contactForms: 2 }), // 60
      seedCompanyScore(coPartial, { contactForms: 2, pricingVisits: 1 }), // 80
      seedCompanyScore(coBelowScore, { contactForms: 1, pricingVisits: 1 }), // 50
      seedCompanyScore(coInactive, { contactForms: 3 }), // 90
      seedCompanyScore(coMissingOpt, { contactForms: 2 }), // 60
    ]);

    // Preview matching before creating campaign (combined criteria)
    const previewRes = await apiRequest(
      baseUrl,
      '/api/campaigns/preview-matches?targetIndustry=Jewellery&targetLocation=India&targetCompanySize=Medium&minimumIntentScore=60',
      { cookie: mktACookie }
    );
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.body.data.items.length, 1);
    assert.equal(
      String(previewRes.body.data.items[0]._id),
      String(coExact._id)
    );

    // Create campaign with Mkt A
    const createRes = await apiRequest(baseUrl, '/api/campaigns', {
      method: 'POST',
      cookie: mktACookie,
      body: {
        name: 'India Medium Jewellery ABM',
        description: 'Target high intent medium jewellery brands',
        targetIndustry: 'Jewellery',
        targetLocation: 'India',
        targetCompanySize: 'Medium',
        minimumIntentScore: 60,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      },
    });
    assert.equal(createRes.status, 201);
    const campaignId = createRes.body.data.campaign._id;
    assert.equal(createRes.body.data.campaign.status, 'Draft');

    // Individual criteria checks via matching-companies overrides:
    // Industry only -> matches coExact, coPartial, coBelowScore (excludes inactive and missing-industry)
    const industryOnly = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/matching-companies?targetIndustry=Jewellery&targetLocation=&targetCompanySize=&minimumIntentScore=`,
      { cookie: mktACookie }
    );
    assert.equal(industryOnly.status, 200);
    assert.equal(industryOnly.body.data.items.length, 3);

    // Company size only ('Large') -> matches coPartial
    const sizeLarge = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/matching-companies?targetIndustry=&targetLocation=&targetCompanySize=Large&minimumIntentScore=`,
      { cookie: mktACookie }
    );
    assert.equal(sizeLarge.status, 200);
    assert.equal(sizeLarge.body.data.items.length, 1);
    assert.equal(sizeLarge.body.data.items[0].name, 'Diamond Craft Exports');

    // Minimum score boundary (60) -> matches coExact (60), coPartial (80), coMissingOpt (60)
    const scoreOnly = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/matching-companies?targetIndustry=&targetLocation=&targetCompanySize=&minimumIntentScore=60`,
      { cookie: mktACookie }
    );
    assert.equal(scoreOnly.status, 200);
    assert.equal(scoreOnly.body.data.items.length, 3);

    // Empty matching audience
    const emptyMatches = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/matching-companies?targetIndustry=Aerospace`,
      { cookie: mktACookie }
    );
    assert.equal(emptyMatches.status, 200);
    assert.equal(emptyMatches.body.data.items.length, 0);

    // Update campaign and status
    const updatedRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}`,
      {
        method: 'PUT',
        cookie: mktACookie,
        body: { targetCompanySize: '' },
      }
    );
    assert.equal(updatedRes.status, 200);

    const statusRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/status`,
      {
        method: 'PATCH',
        cookie: mktACookie,
        body: { status: 'Active' },
      }
    );
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.campaign.status, 'Active');

    // Invalid status rejected
    assert.equal(
      (
        await apiRequest(baseUrl, `/api/campaigns/${campaignId}/status`, {
          method: 'PATCH',
          cookie: mktACookie,
          body: { status: 'Archived' },
        })
      ).status,
      400
    );
  });

  it('prevents duplicate associations, computes accurate campaign performance, handles zero-denominator, and enforces RBAC', async () => {
    const [coA, coB, coInactive] = await Promise.all([
      Company.create({
        name: 'Campaign Target A',
        industry: 'Jewellery',
        location: 'Pune, India',
        companySize: 'Medium',
        status: 'Prospect',
      }),
      Company.create({
        name: 'Campaign Target B',
        industry: 'Jewellery',
        location: 'Delhi, India',
        companySize: 'Medium',
        status: 'Prospect',
      }),
      Company.create({
        name: 'Archived Target C',
        status: 'Inactive',
      }),
    ]);

    const campaignRes = await apiRequest(baseUrl, '/api/campaigns', {
      method: 'POST',
      cookie: mktACookie,
      body: {
        name: 'Q3 Growth Campaign',
        targetIndustry: 'Jewellery',
        status: 'Active',
      },
    });
    const campaignId = campaignRes.body.data.campaign._id;

    // Zero-denominator performance check before any associations/leads
    const initialPerf = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/performance`,
      { cookie: mktACookie }
    );
    assert.equal(initialPerf.status, 200);
    assert.deepEqual(initialPerf.body.data.performance, {
      campaignId,
      name: 'Q3 Growth Campaign',
      status: 'Active',
      totalTargetedCompanies: 0,
      totalContactsTargeted: 0,
      enquiriesCount: 0,
      totalLeads: 0,
      convertedLeadsCount: 0,
      conversionRate: 0,
      openRevenuePipeline: 0,
    });

    // Reject associating inactive or missing company
    assert.equal(
      (
        await apiRequest(baseUrl, `/api/campaigns/${campaignId}/accounts`, {
          method: 'POST',
          cookie: mktACookie,
          body: { companyIds: [String(coInactive._id)] },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await apiRequest(baseUrl, `/api/campaigns/${campaignId}/accounts`, {
          method: 'POST',
          cookie: mktACookie,
          body: { companyIds: [String(new mongoose.Types.ObjectId())] },
        })
      ).status,
      404
    );

    // Associate coA + coB cleanly
    const assocRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/accounts`,
      {
        method: 'POST',
        cookie: mktACookie,
        body: { companyIds: [String(coA._id), String(coB._id)] },
      }
    );
    assert.equal(assocRes.status, 201);
    assert.equal(assocRes.body.data.addedCount, 2);

    // Duplicate association rejected with 409 CONFLICT, no duplicate rows created
    const dupAssocRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/accounts`,
      {
        method: 'POST',
        cookie: mktACookie,
        body: { companyIds: [String(coA._id)] },
      }
    );
    assert.equal(dupAssocRes.status, 409);
    assert.equal(
      await CampaignAccount.countDocuments({ campaignId }),
      2
    );

    // Seed contacts, enquiries (contact_form_submission), and leads across coA + coB
    await Promise.all([
      Contact.create({
        firstName: 'Neha',
        lastName: 'Kapoor',
        email: 'neha@targeta.test',
        companyId: coA._id,
      }),
      Contact.create({
        firstName: 'Karan',
        lastName: 'Bhatt',
        email: 'karan@targetb.test',
        companyId: coB._id,
      }),
      Activity.create([
        {
          companyId: coA._id,
          visitorId: 'v-perf-1',
          sessionId: 's-perf-1',
          eventType: 'contact_form_submission',
          page: '/contact',
          idempotencyKey: 'perf-enq-1',
        },
        {
          companyId: coB._id,
          visitorId: 'v-perf-2',
          sessionId: 's-perf-2',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          idempotencyKey: 'perf-visit-only',
        },
      ]),
      Lead.create([
        {
          title: 'Target A Won',
          companyId: coA._id,
          status: 'Converted',
          estimatedValue: 50000,
        },
        {
          title: 'Target B Open Proposal',
          companyId: coB._id,
          status: 'Proposal',
          estimatedValue: 35000,
        },
        {
          title: 'Target B Lost',
          companyId: coB._id,
          status: 'Lost',
          estimatedValue: 20000,
        },
      ]),
    ]);

    // Check performance: 2 companies, 2 contacts, 1 enquiry, 3 leads (1 converted -> 33.3%), open pipeline = 35000
    const perfRes = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/performance`,
      { cookie: mktACookie }
    );
    assert.equal(perfRes.status, 200);
    assert.deepEqual(perfRes.body.data.performance, {
      campaignId,
      name: 'Q3 Growth Campaign',
      status: 'Active',
      totalTargetedCompanies: 2,
      totalContactsTargeted: 2,
      enquiriesCount: 1,
      totalLeads: 3,
      convertedLeadsCount: 1,
      conversionRate: 33.3,
      openRevenuePipeline: 35000,
    });

    // If coB later changes industry so it no longer matches targetIndustry, association persists until removed
    // while dynamic matching excludes coB.
    await Company.findByIdAndUpdate(coB._id, {
      $set: { industry: 'Logistics' },
    });
    const postChangeMatches = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/matching-companies`,
      { cookie: mktACookie }
    );
    assert.equal(postChangeMatches.status, 200);
    assert.equal(postChangeMatches.body.data.items.length, 1);
    assert.equal(postChangeMatches.body.data.items[0].name, 'Campaign Target A');

    // Cross-user and RBAC authorization: Sales Rep, Sales Manager, and Marketing Mgr B blocked (403)
    for (const forbiddenCookie of [salesRepCookie, salesMgrCookie, mktBCookie]) {
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/campaigns/${campaignId}`, {
            cookie: forbiddenCookie,
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/campaigns/${campaignId}/performance`,
            { cookie: forbiddenCookie }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/campaigns/${campaignId}/matching-companies`,
            { cookie: forbiddenCookie }
          )
        ).status,
        403
      );
    }

    // Explicit restricted permittedCompanyIds denies Marketing Manager A if company is outside scope
    const newCo = await Company.create({
      name: 'Outside Scope Co',
      status: 'Prospect',
    });
    await assert.rejects(
      associateCampaignAccounts(
        { id: String(mktA._id), role: mktA.role },
        campaignId,
        { companyIds: [String(newCo._id)] },
        { permittedCompanyIds: [] }
      ),
      (err) => err.statusCode === 403
    );

    // Admin can access & remove association cleanly
    const adminRemove = await apiRequest(
      baseUrl,
      `/api/campaigns/${campaignId}/accounts/${coB._id}`,
      { method: 'DELETE', cookie: adminCookie }
    );
    assert.equal(adminRemove.status, 200);
    assert.equal(
      adminRemove.body.data.performance.totalTargetedCompanies,
      1
    );
  });

  it('computes batched calculateCampaignPerformanceList metrics identically to single-campaign calculation across mixed windows', async () => {
    const [co1, co2] = await Company.create([
      { name: 'Batch Co One', status: 'Prospect', industry: 'Retail' },
      { name: 'Batch Co Two', status: 'Customer', industry: 'Retail' },
    ]);
    await Contact.create([
      {
        firstName: 'Sam',
        lastName: 'Lee',
        email: 'sam.batch1@example.com',
        companyId: co1._id,
      },
      {
        firstName: 'Mia',
        lastName: 'Chen',
        email: 'mia.batch2@example.com',
        companyId: co2._id,
      },
    ]);

    const oldDate = new Date('2026-01-10T10:00:00.000Z');
    const recentDate = new Date('2026-12-01T10:00:00.000Z');

    await Activity.create([
      {
        companyId: co1._id,
        visitorId: 'bv1',
        sessionId: 'bs1',
        eventType: 'contact_form_submission',
        page: '/contact',
        timestamp: oldDate,
        idempotencyKey: 'batch-perf-1',
      },
      {
        companyId: co2._id,
        visitorId: 'bv2',
        sessionId: 'bs2',
        eventType: 'contact_form_submission',
        page: '/contact',
        timestamp: recentDate,
        idempotencyKey: 'batch-perf-2',
      },
    ]);

    await Lead.create([
      {
        title: 'Early Deal',
        companyId: co1._id,
        status: 'Converted',
        estimatedValue: 30000,
        createdAt: oldDate,
      },
      {
        title: 'Recent Open Deal',
        companyId: co2._id,
        status: 'Proposal',
        estimatedValue: 45000,
        createdAt: recentDate,
      },
    ]);

    const [campUnwindowed, campWindowed, campEmpty] = await Campaign.create([
      {
        name: 'Unwindowed Campaign',
        status: 'Active',
        createdBy: mktA._id,
      },
      {
        name: 'December Windowed Campaign',
        status: 'Active',
        startDate: new Date('2026-11-15T00:00:00.000Z'),
        endDate: new Date('2026-12-31T23:59:59.999Z'),
        createdBy: mktA._id,
      },
      {
        name: 'Empty Audience Campaign',
        status: 'Draft',
        createdBy: mktA._id,
      },
    ]);

    await CampaignAccount.create([
      { campaignId: campUnwindowed._id, companyId: co1._id },
      { campaignId: campUnwindowed._id, companyId: co2._id },
      { campaignId: campWindowed._id, companyId: co1._id },
      { campaignId: campWindowed._id, companyId: co2._id },
    ]);

    const campaigns = [campUnwindowed, campWindowed, campEmpty];
    const [batchedResults, singleResults] = await Promise.all([
      calculateCampaignPerformanceList(campaigns),
      Promise.all(campaigns.map((c) => calculateCampaignPerformance(c))),
    ]);

    assert.deepEqual(batchedResults, singleResults);
    assert.equal(batchedResults[0].totalLeads, 2);
    assert.equal(batchedResults[0].openRevenuePipeline, 45000);
    assert.equal(batchedResults[1].totalLeads, 1);
    assert.equal(batchedResults[1].enquiriesCount, 1);
    assert.equal(batchedResults[2].totalTargetedCompanies, 0);
  });
});
