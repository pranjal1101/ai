import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { AUTH_COOKIE_NAME } from '../config/auth.js';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import User from '../models/User.js';
import { resolveSuiteTestUri, safeClearCollections } from './helpers/testDb.js';

const PHASE4_MODELS = [User, Company, Contact, Lead];
const TEST_MONGODB_URI = resolveSuiteTestUri('phase4');
const TEST_JWT_SECRET = 'phase4_test_jwt_secret_at_least_32_characters_long';

function makeAuthCookie(user) {
  const token = jwt.sign(
    { sub: String(user._id), role: user.role },
    TEST_JWT_SECRET,
    { expiresIn: '1h', issuer: 'marketpulse-api' }
  );
  return `${AUTH_COOKIE_NAME}=${token}`;
}

async function apiRequest(baseUrl, path, { method = 'GET', cookie, body } = {}) {
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET') {
    headers['X-Requested-With'] = 'XMLHttpRequest';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, body: json };
}

describe('Phase 4 Core CRM Modules (Companies, Contacts, Leads)', () => {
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
  let inactiveRep;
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
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await safeClearCollections(PHASE4_MODELS);
    await Promise.all(PHASE4_MODELS.map((Model) => Model.init()));

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await safeClearCollections(PHASE4_MODELS);

    [adminUser, repA, repB, inactiveRep, salesMgr, mktMgr] = await Promise.all([
      User.create({
        name: 'CRM Admin',
        email: 'crm-admin@example.com',
        password: 'h',
        role: 'Admin',
      }),
      User.create({
        name: 'Rep Alpha',
        email: 'crm-repa@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Rep Beta',
        email: 'crm-repb@example.com',
        password: 'h',
        role: 'Sales Representative',
      }),
      User.create({
        name: 'Inactive Rep',
        email: 'crm-inactive@example.com',
        password: 'h',
        role: 'Sales Representative',
        isActive: false,
      }),
      User.create({
        name: 'Sales Manager',
        email: 'crm-mgr@example.com',
        password: 'h',
        role: 'Sales Manager',
      }),
      User.create({
        name: 'Marketing Manager',
        email: 'crm-mkt@example.com',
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
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
      if (mongoose.connection.readyState === 1) {
        await safeClearCollections(PHASE4_MODELS);
      }
    } finally {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      for (const [k, v] of Object.entries(envBackup)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  describe('Company Management API', () => {
    it('creates, validates, prevents duplicates, lists/searches/filters/sorts/paginates, updates, and archives companies', async () => {
      // Unauthenticated rejected
      assert.equal((await apiRequest(baseUrl, '/api/companies')).status, 401);

      // Non-admin create rejected
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/companies', {
            method: 'POST',
            cookie: repACookie,
            body: { name: 'Rep Attempt Co' },
          })
        ).status,
        403
      );

      // Admin creates companies
      const c1 = await apiRequest(baseUrl, '/api/companies', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          name: '  Aurum Jewellery  ',
          industry: 'Jewellery',
          location: 'Mumbai',
          employeeCount: 150,
          annualRevenue: 5000000,
          companySize: 'Medium',
          status: 'Prospect',
        },
      });
      assert.equal(c1.status, 201);
      assert.equal(c1.body.data.company.name, 'Aurum Jewellery');
      assert.equal(c1.body.data.company.status, 'Prospect');
      assert.equal(c1.body.data.company.intentScore, 0);

      // Duplicate name rejected (case-insensitive)
      const dup = await apiRequest(baseUrl, '/api/companies', {
        method: 'POST',
        cookie: adminCookie,
        body: { name: 'aurum jewellery' },
      });
      assert.equal(dup.status, 409);

      // Invalid input & protected field rejection
      const invalidInput = await apiRequest(baseUrl, '/api/companies', {
        method: 'POST',
        cookie: adminCookie,
        body: { name: 'X', employeeCount: -5 },
      });
      assert.equal(invalidInput.status, 400);

      const protectedAttempt = await apiRequest(baseUrl, '/api/companies', {
        method: 'POST',
        cookie: adminCookie,
        body: { name: 'Protected Test', intentScore: 99 },
      });
      assert.equal(protectedAttempt.status, 400);

      await apiRequest(baseUrl, '/api/companies', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          name: 'Boreal Logistics',
          industry: 'Logistics',
          location: 'Delhi',
          status: 'Customer',
        },
      });
      await apiRequest(baseUrl, '/api/companies', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          name: 'Cinder Retail',
          industry: 'Retail',
          location: 'Bengaluru',
          status: 'Prospect',
        },
      });

      // Pagination & sorting
      const page1 = await apiRequest(
        baseUrl,
        '/api/companies?page=1&limit=2&sortBy=name&sortOrder=asc',
        { cookie: adminCookie }
      );
      assert.equal(page1.status, 200);
      assert.equal(page1.body.data.items.length, 2);
      assert.equal(page1.body.data.items[0].name, 'Aurum Jewellery');
      assert.equal(page1.body.data.pagination.total, 3);
      assert.equal(page1.body.data.pagination.totalPages, 2);

      // Search & filters
      const filtered = await apiRequest(
        baseUrl,
        '/api/companies?search=boreal&industry=Logistics&location=Delhi&status=Customer',
        { cookie: adminCookie }
      );
      assert.equal(filtered.status, 200);
      assert.equal(filtered.body.data.items.length, 1);
      assert.equal(filtered.body.data.items[0].name, 'Boreal Logistics');

      // Invalid sort & pagination
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/companies?sortBy=invalidField', {
            cookie: adminCookie,
          })
        ).status,
        400
      );
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/companies?page=0', {
            cookie: adminCookie,
          })
        ).status,
        400
      );

      // Retrieve individual & missing & invalid ObjectId
      const companyId = c1.body.data.company._id;
      const fetched = await apiRequest(baseUrl, `/api/companies/${companyId}`, {
        cookie: adminCookie,
      });
      assert.equal(fetched.status, 200);
      assert.equal(fetched.body.data.company.name, 'Aurum Jewellery');

      assert.equal(
        (
          await apiRequest(
            baseUrl,
            `/api/companies/${new mongoose.Types.ObjectId()}`,
            { cookie: adminCookie }
          )
        ).status,
        404
      );
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/companies/bad-id', {
            cookie: adminCookie,
          })
        ).status,
        400
      );

      // Update & protected field check
      const updated = await apiRequest(baseUrl, `/api/companies/${companyId}`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { location: 'Pune', status: 'Customer' },
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.data.company.location, 'Pune');
      assert.equal(updated.body.data.company.status, 'Customer');

      const protectedUpdate = await apiRequest(
        baseUrl,
        `/api/companies/${companyId}`,
        {
          method: 'PUT',
          cookie: adminCookie,
          body: { intentClassification: 'High Intent' },
        }
      );
      assert.equal(protectedUpdate.status, 400);

      // Create a linked Contact before archiving to confirm relationship integrity is preserved
      const contact = await Contact.create({
        firstName: 'Dev',
        lastName: 'Kapoor',
        email: 'dev@aurum.test',
        companyId,
      });

      const archived = await apiRequest(
        baseUrl,
        `/api/companies/${companyId}`,
        { method: 'DELETE', cookie: adminCookie }
      );
      assert.equal(archived.status, 200);
      assert.equal(archived.body.data.company.status, 'Inactive');
      assert.ok(await Contact.findById(contact._id));
    });

    it('enforces record-level company scope for Sales Rep and fails closed for unmapped Manager roles', async () => {
      const [companyA, companyB] = await Promise.all([
        Company.create({ name: 'Assigned Co', status: 'Prospect' }),
        Company.create({ name: 'Unassigned Co', status: 'Prospect' }),
      ]);
      await Lead.create({
        title: 'Rep A Lead',
        companyId: companyA._id,
        assignedTo: repA._id,
        status: 'New',
      });

      const repList = await apiRequest(baseUrl, '/api/companies', {
        cookie: repACookie,
      });
      assert.equal(repList.status, 200);
      assert.equal(repList.body.data.items.length, 1);
      assert.equal(repList.body.data.items[0].name, 'Assigned Co');

      assert.equal(
        (
          await apiRequest(baseUrl, `/api/companies/${companyA._id}`, {
            cookie: repACookie,
          })
        ).status,
        200
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/companies/${companyB._id}`, {
            cookie: repACookie,
          })
        ).status,
        403
      );

      // Sales Manager & Marketing Manager fail closed
      const mgrList = await apiRequest(baseUrl, '/api/companies', {
        cookie: salesMgrCookie,
      });
      assert.equal(mgrList.status, 200);
      assert.equal(mgrList.body.data.items.length, 0);
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/companies/${companyA._id}`, {
            cookie: salesMgrCookie,
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/companies/${companyA._id}`, {
            cookie: mktMgrCookie,
          })
        ).status,
        403
      );
    });
  });

  describe('Contact Management API', () => {
    it('supports full Contact CRUD, search/filtering, company reassignment permissions, and Lead integrity protection', async () => {
      const [companyA, companyB, inactiveCo] = await Promise.all([
        Company.create({ name: 'Alpha Co', status: 'Prospect' }),
        Company.create({ name: 'Beta Co', status: 'Prospect' }),
        Company.create({ name: 'Archived Co', status: 'Inactive' }),
      ]);

      await Lead.create({
        title: 'Alpha Opportunity',
        companyId: companyA._id,
        assignedTo: repA._id,
        status: 'New',
      });

      // Invalid/missing/inactive company refs
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/contacts', {
            method: 'POST',
            cookie: adminCookie,
            body: {
              firstName: 'Bad',
              lastName: 'Ref',
              email: 'bad@test.com',
              companyId: 'invalid-id',
            },
          })
        ).status,
        400
      );
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/contacts', {
            method: 'POST',
            cookie: adminCookie,
            body: {
              firstName: 'Missing',
              lastName: 'Co',
              email: 'missing@test.com',
              companyId: String(new mongoose.Types.ObjectId()),
            },
          })
        ).status,
        404
      );
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/contacts', {
            method: 'POST',
            cookie: adminCookie,
            body: {
              firstName: 'Inactive',
              lastName: 'Co',
              email: 'inactive@test.com',
              companyId: String(inactiveCo._id),
            },
          })
        ).status,
        400
      );

      // Rep A cannot create contact on unassigned Company B
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/contacts', {
            method: 'POST',
            cookie: repACookie,
            body: {
              firstName: 'Blocked',
              lastName: 'Rep',
              email: 'blocked@beta.test',
              companyId: String(companyB._id),
            },
          })
        ).status,
        403
      );

      // Rep A creates contact on authorized Company A
      const createdA = await apiRequest(baseUrl, '/api/contacts', {
        method: 'POST',
        cookie: repACookie,
        body: {
          firstName: 'Meera',
          lastName: 'Nair',
          email: 'Meera.Nair@Alpha.test',
          phone: '+91-9000000001',
          designation: 'VP Ops',
          companyId: String(companyA._id),
        },
      });
      assert.equal(createdA.status, 201);
      assert.equal(createdA.body.data.contact.email, 'meera.nair@alpha.test');
      assert.equal(createdA.body.data.contact.companyId.name, 'Alpha Co');

      // Admin creates contact on Company B
      const createdB = await apiRequest(baseUrl, '/api/contacts', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          firstName: 'Kabir',
          lastName: 'Sen',
          email: 'kabir@beta.test',
          companyId: String(companyB._id),
        },
      });
      assert.equal(createdB.status, 201);

      const contactAId = createdA.body.data.contact._id;
      const contactBId = createdB.body.data.contact._id;

      // Search & filter
      const adminSearch = await apiRequest(
        baseUrl,
        `/api/contacts?search=meera&companyId=${companyA._id}`,
        { cookie: adminCookie }
      );
      assert.equal(adminSearch.status, 200);
      assert.equal(adminSearch.body.data.items.length, 1);

      // Rep A list sees only Company A contacts; Rep A denied on Contact B
      const repList = await apiRequest(baseUrl, '/api/contacts', {
        cookie: repACookie,
      });
      assert.equal(repList.body.data.items.length, 1);
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/contacts/${contactBId}`, {
            cookie: repACookie,
          })
        ).status,
        403
      );

      // Rep A cannot reassign Contact A to unauthorized Company B
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/contacts/${contactAId}`, {
            method: 'PUT',
            cookie: repACookie,
            body: { companyId: String(companyB._id) },
          })
        ).status,
        403
      );

      // Admin updates Contact A designation
      const updatedA = await apiRequest(baseUrl, `/api/contacts/${contactAId}`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { designation: 'Chief Operating Officer' },
      });
      assert.equal(updatedA.status, 200);
      assert.equal(
        updatedA.body.data.contact.designation,
        'Chief Operating Officer'
      );

      // Contact company change WITHOUT any referencing Lead succeeds
      const movedBToA = await apiRequest(
        baseUrl,
        `/api/contacts/${contactBId}`,
        {
          method: 'PUT',
          cookie: adminCookie,
          body: { companyId: String(companyA._id) },
        }
      );
      assert.equal(movedBToA.status, 200);
      assert.equal(
        String(movedBToA.body.data.contact.companyId._id),
        String(companyA._id)
      );
      const movedBBack = await apiRequest(
        baseUrl,
        `/api/contacts/${contactBId}`,
        {
          method: 'PUT',
          cookie: adminCookie,
          body: { companyId: String(companyB._id) },
        }
      );
      assert.equal(movedBBack.status, 200);
      assert.equal(
        String(movedBBack.body.data.contact.companyId._id),
        String(companyB._id)
      );

      // Linking Contact A to a Lead blocks deleting AND changing companyId (409 CONFLICT)
      const linkedLead = await Lead.create({
        title: 'Linked Lead',
        companyId: companyA._id,
        contactId: contactAId,
        assignedTo: repA._id,
        status: 'New',
      });

      const blockedCompanyMove = await apiRequest(
        baseUrl,
        `/api/contacts/${contactAId}`,
        {
          method: 'PUT',
          cookie: adminCookie,
          body: { companyId: String(companyB._id) },
        }
      );
      assert.equal(blockedCompanyMove.status, 409);
      assert.equal(blockedCompanyMove.body.error.code, 'CONFLICT');
      assert.match(
        blockedCompanyMove.body.message,
        /Cannot change contact company while leads reference this contact/
      );
      assert.equal(
        String((await Contact.findById(contactAId)).companyId),
        String(companyA._id)
      );
      assert.equal(
        String((await Lead.findById(linkedLead._id)).companyId),
        String(companyA._id)
      );

      // Updating other Contact fields while a Lead references it succeeds
      const updatedLinkedPhone = await apiRequest(
        baseUrl,
        `/api/contacts/${contactAId}`,
        {
          method: 'PUT',
          cookie: repACookie,
          body: { phone: '+91-9000000099' },
        }
      );
      assert.equal(updatedLinkedPhone.status, 200);
      assert.equal(updatedLinkedPhone.body.data.contact.phone, '+91-9000000099');

      // Submitting unchanged companyId while a Lead references Contact A succeeds
      const unchangedCompanyMove = await apiRequest(
        baseUrl,
        `/api/contacts/${contactAId}`,
        {
          method: 'PUT',
          cookie: repACookie,
          body: {
            companyId: String(companyA._id).toUpperCase(),
            designation: 'COO',
          },
        }
      );
      assert.equal(unchangedCompanyMove.status, 200);
      assert.equal(unchangedCompanyMove.body.data.contact.designation, 'COO');
      assert.equal(
        String(unchangedCompanyMove.body.data.contact.companyId._id),
        String(companyA._id)
      );

      // Unauthorized users cannot bypass contact-company protection
      for (const unauthorizedCookie of [
        repBCookie,
        salesMgrCookie,
        mktMgrCookie,
        repACookie,
      ]) {
        const deniedMove = await apiRequest(
          baseUrl,
          `/api/contacts/${contactAId}`,
          {
            method: 'PUT',
            cookie: unauthorizedCookie,
            body: { companyId: String(companyB._id) },
          }
        );
        assert.equal(deniedMove.status, 403);
      }
      assert.equal(
        String((await Contact.findById(contactAId)).companyId),
        String(companyA._id)
      );

      assert.equal(
        (
          await apiRequest(baseUrl, `/api/contacts/${contactAId}`, {
            method: 'DELETE',
            cookie: adminCookie,
          })
        ).status,
        409
      );

      // Unlinked Contact B can be deleted by Admin
      const delB = await apiRequest(baseUrl, `/api/contacts/${contactBId}`, {
        method: 'DELETE',
        cookie: adminCookie,
      });
      assert.equal(delB.status, 200);
      assert.equal(await Contact.findById(contactBId), null);
      assert.ok(await Lead.findById(linkedLead._id));
    });
  });

  describe('Lead Management API', () => {
    it('enforces Lead creation, contact-company match, assignment rules, status transitions, and cross-user isolation', async () => {
      const [companyA, companyB] = await Promise.all([
        Company.create({ name: 'Lead Co A', status: 'Prospect' }),
        Company.create({ name: 'Lead Co B', status: 'Customer' }),
      ]);
      const [contactA, contactB] = await Promise.all([
        Contact.create({
          firstName: 'Ananya',
          lastName: 'Roy',
          email: 'ananya@leadcoa.test',
          companyId: companyA._id,
        }),
        Contact.create({
          firstName: 'Vikram',
          lastName: 'Gill',
          email: 'vikram@leadcob.test',
          companyId: companyB._id,
        }),
      ]);

      // Marketing Manager cannot access Leads
      assert.equal(
        (await apiRequest(baseUrl, '/api/leads', { cookie: mktMgrCookie }))
          .status,
        403
      );

      // Contact-company mismatch rejected
      const mismatch = await apiRequest(baseUrl, '/api/leads', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Mismatch Deal',
          companyId: String(companyA._id),
          contactId: String(contactB._id),
        },
      });
      assert.equal(mismatch.status, 400);
      assert.match(mismatch.body.message, /does not belong/);

      // Reject inactive or non-Sales-Rep assignee on create
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/leads', {
            method: 'POST',
            cookie: adminCookie,
            body: {
              title: 'Inactive Assignee',
              companyId: String(companyA._id),
              assignedTo: String(inactiveRep._id),
            },
          })
        ).status,
        400
      );
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/leads', {
            method: 'POST',
            cookie: adminCookie,
            body: {
              title: 'Wrong Role Assignee',
              companyId: String(companyA._id),
              assignedTo: String(mktMgr._id),
            },
          })
        ).status,
        400
      );

      // Reject client-supplied statusHistory on lead creation
      const injectedHistoryCreate = await apiRequest(baseUrl, '/api/leads', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Spoofed History Lead',
          companyId: String(companyA._id),
          statusHistory: [
            {
              previousStatus: 'New',
              newStatus: 'Converted',
              changedBy: String(adminUser._id),
            },
          ],
        },
      });
      assert.equal(injectedHistoryCreate.status, 400);

      // Admin creates lead on Company A + Contact A assigned to Rep A (default status 'New')
      const leadRes = await apiRequest(baseUrl, '/api/leads', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Enterprise Suite Rollout',
          companyId: String(companyA._id),
          contactId: String(contactA._id),
          assignedTo: String(repA._id),
          estimatedValue: 85000,
          notes: 'Inbound enterprise inquiry',
        },
      });
      assert.equal(leadRes.status, 201);
      const leadId = leadRes.body.data.lead._id;
      assert.equal(leadRes.body.data.lead.status, 'New');
      assert.equal(leadRes.body.data.lead.assignedTo.email, repA.email);
      assert.deepEqual(leadRes.body.data.lead.statusHistory, []);

      // List, search, filter, sort
      const listFiltered = await apiRequest(
        baseUrl,
        `/api/leads?search=rollout&status=New&companyId=${companyA._id}&assignedTo=${repA._id}&sortBy=estimatedValue&sortOrder=desc`,
        { cookie: adminCookie }
      );
      assert.equal(listFiltered.status, 200);
      assert.equal(listFiltered.body.data.items.length, 1);

      // Cross-user isolation: Rep B cannot view, edit, or change status of Rep A's lead
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}`, {
            cookie: repBCookie,
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}`, {
            method: 'PUT',
            cookie: repBCookie,
            body: { title: 'Tampered' },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/status`, {
            method: 'PATCH',
            cookie: repBCookie,
            body: { status: 'Contacted' },
          })
        ).status,
        403
      );

      // Rep A and Sales Manager cannot assign leads or list eligible assignees (Admin only -> 403)
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/assign`, {
            method: 'PATCH',
            cookie: repACookie,
            body: { assignedTo: String(repB._id) },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/assign`, {
            method: 'PATCH',
            cookie: salesMgrCookie,
            body: { assignedTo: String(repB._id) },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(baseUrl, '/api/leads/assignees', {
            cookie: salesMgrCookie,
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/assign`, {
            method: 'PATCH',
            cookie: adminCookie,
            body: { assignedTo: String(inactiveRep._id) },
          })
        ).status,
        400
      );
      const reassigned = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}/assign`,
        {
          method: 'PATCH',
          cookie: adminCookie,
          body: { assignedTo: String(repB._id) },
        }
      );
      assert.equal(reassigned.status, 200);
      assert.equal(reassigned.body.data.lead.assignedTo.email, repB.email);

      // Direct status/assignedTo/statusHistory tampering on PUT /api/leads/:id is rejected
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}`, {
            method: 'PUT',
            cookie: repBCookie,
            body: { status: 'Converted' },
          })
        ).status,
        400
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}`, {
            method: 'PUT',
            cookie: repBCookie,
            body: {
              statusHistory: [
                {
                  previousStatus: 'New',
                  newStatus: 'Converted',
                  changedBy: String(repB._id),
                },
              ],
            },
          })
        ).status,
        400
      );

      // Failed status transition: New -> Converted invalid (400) and records no history entry
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/status`, {
            method: 'PATCH',
            cookie: repBCookie,
            body: { status: 'Converted' },
          })
        ).status,
        400
      );
      const afterFailedTransition = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}`,
        { cookie: repBCookie }
      );
      assert.equal(afterFailedTransition.body.data.lead.statusHistory.length, 0);

      const toLost = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}/status`,
        {
          method: 'PATCH',
          cookie: repBCookie,
          body: { status: 'Lost' },
        }
      );
      assert.equal(toLost.status, 200);
      assert.equal(toLost.body.data.lead.status, 'Lost');
      assert.equal(toLost.body.data.lead.notes, 'Inbound enterprise inquiry');
      assert.equal(toLost.body.data.lead.statusHistory.length, 1);
      assert.equal(toLost.body.data.lead.statusHistory[0].previousStatus, 'New');
      assert.equal(toLost.body.data.lead.statusHistory[0].newStatus, 'Lost');
      assert.equal(
        String(toLost.body.data.lead.statusHistory[0].changedBy),
        String(repB._id)
      );
      assert.equal(toLost.body.data.lead.statusHistory[0].changedByName, repB.name);
      assert.equal(toLost.body.data.lead.statusHistory[0].changedByRole, repB.role);
      assert.ok(toLost.body.data.lead.statusHistory[0].changedAt);

      // Reopening Lost lead without reason fails (400) without adding history; with reason succeeds (200) and records durable statusHistory without altering notes
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/status`, {
            method: 'PATCH',
            cookie: repBCookie,
            body: { status: 'Contacted' },
          })
        ).status,
        400
      );
      const afterMissingReason = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}`,
        { cookie: repBCookie }
      );
      assert.equal(afterMissingReason.body.data.lead.statusHistory.length, 1);

      const reopened = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}/status`,
        {
          method: 'PATCH',
          cookie: repBCookie,
          body: {
            status: 'Contacted',
            reason: 'Customer requested revised proposal',
          },
        }
      );
      assert.equal(reopened.status, 200);
      assert.equal(reopened.body.data.lead.status, 'Contacted');
      assert.equal(reopened.body.data.lead.notes, 'Inbound enterprise inquiry');
      assert.equal(reopened.body.data.lead.statusHistory.length, 2);
      assert.equal(reopened.body.data.lead.statusHistory[1].previousStatus, 'Lost');
      assert.equal(reopened.body.data.lead.statusHistory[1].newStatus, 'Contacted');
      assert.equal(
        reopened.body.data.lead.statusHistory[1].reason,
        'Customer requested revised proposal'
      );

      // Progress Contacted -> Qualified -> Proposal -> Converted
      for (const nextStatus of ['Qualified', 'Proposal', 'Converted']) {
        const step = await apiRequest(baseUrl, `/api/leads/${leadId}/status`, {
          method: 'PATCH',
          cookie: repBCookie,
          body: { status: nextStatus },
        });
        assert.equal(step.status, 200);
        assert.equal(step.body.data.lead.status, nextStatus);
      }

      // Converted is terminal for ordinary users (Rep B -> 403), while Admin can override with reason (200)
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/status`, {
            method: 'PATCH',
            cookie: repBCookie,
            body: { status: 'Lost', reason: 'Should be blocked' },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiRequest(baseUrl, `/api/leads/${leadId}/status`, {
            method: 'PATCH',
            cookie: adminCookie,
            body: { status: 'Lost' },
          })
        ).status,
        400
      );
      const afterFailedOverride = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}`,
        { cookie: adminCookie }
      );
      assert.equal(afterFailedOverride.body.data.lead.statusHistory.length, 5);

      const adminOverride = await apiRequest(
        baseUrl,
        `/api/leads/${leadId}/status`,
        {
          method: 'PATCH',
          cookie: adminCookie,
          body: { status: 'Lost', reason: 'Contract cancelled before signing' },
        }
      );
      assert.equal(adminOverride.status, 200);
      assert.equal(adminOverride.body.data.lead.status, 'Lost');
      assert.equal(
        adminOverride.body.data.lead.notes,
        'Inbound enterprise inquiry'
      );
      assert.equal(adminOverride.body.data.lead.statusHistory.length, 6);
      const overrideEntry = adminOverride.body.data.lead.statusHistory[5];
      assert.equal(overrideEntry.previousStatus, 'Converted');
      assert.equal(overrideEntry.newStatus, 'Lost');
      assert.equal(String(overrideEntry.changedBy), String(adminUser._id));
      assert.equal(overrideEntry.changedByName, adminUser.name);
      assert.equal(overrideEntry.changedByRole, 'Admin');
      assert.equal(overrideEntry.reason, 'Contract cancelled before signing');

      // Editing notes does not erase or modify durable statusHistory
      const updatedNotes = await apiRequest(baseUrl, `/api/leads/${leadId}`, {
        method: 'PUT',
        cookie: repBCookie,
        body: { notes: 'Updated commercial summary notes' },
      });
      assert.equal(updatedNotes.status, 200);
      assert.equal(
        updatedNotes.body.data.lead.notes,
        'Updated commercial summary notes'
      );
      assert.equal(updatedNotes.body.data.lead.statusHistory.length, 6);
      assert.equal(
        updatedNotes.body.data.lead.statusHistory[1].reason,
        'Customer requested revised proposal'
      );
      assert.equal(
        updatedNotes.body.data.lead.statusHistory[5].reason,
        'Contract cancelled before signing'
      );

      // Eligible assignees endpoint returns only active Sales Reps for Admin
      const assigneesRes = await apiRequest(baseUrl, '/api/leads/assignees', {
        cookie: adminCookie,
      });
      assert.equal(assigneesRes.status, 200);
      assert.equal(assigneesRes.body.data.assignees.length, 2);
      assert.ok(
        assigneesRes.body.data.assignees.every(
          (u) => u.role === 'Sales Representative' && u.isActive === true
        )
      );
    });
  });
});
