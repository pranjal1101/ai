import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../app.js';
import { AUTH_COOKIE_NAME } from '../config/auth.js';
import { authenticateSocket, initializeSocket } from '../config/socket.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from '../middleware/errorMiddleware.js';
import { authorizeRecord, authorizeRoles } from '../middleware/roleMiddleware.js';
import Activity from '../models/Activity.js';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import Notification from '../models/Notification.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import {
  canAccessActivity,
  canAccessCampaign,
  canAccessCampaignAccount,
  canAccessCompany,
  canAccessContact,
  canAccessLead,
  canAccessNotification,
  canAccessTask,
  canAccessUserRecord,
} from '../utils/authorizationPolicies.js';
import {
  assertSafeTestConnection,
  resolveSuiteTestUri,
  safeClearCollections,
} from './helpers/testDb.js';

const PHASE3_MODELS = [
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
const TEST_MONGODB_URI = resolveSuiteTestUri('phase3');
const TEST_JWT_SECRET = 'phase3_test_jwt_secret_at_least_32_characters_long';
const TEST_BOOTSTRAP_TOKEN = 'phase3_test_bootstrap_secret_token';

async function clearPhase3Data() {
  await safeClearCollections(PHASE3_MODELS);
  assertSafeTestConnection(mongoose.connection);
  await mongoose.connection.collection('bootstrap_locks').deleteMany({});
}

function startExpressServer(expressApp) {
  return new Promise((resolve) => {
    const server = http.createServer(expressApp);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

function extractSetCookiePair(res) {
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [res.headers.get('set-cookie')].filter(Boolean);
  const authHeader = setCookies.find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`));
  if (!authHeader) {
    return null;
  }
  return {
    raw: authHeader,
    cookiePair: authHeader.split(';')[0],
  };
}

function createRecordPolicyTestApp() {
  const testApp = express();
  testApp.use(express.json());

  testApp.get(
    '/test/roles/sales-leadership',
    authenticate,
    authorizeRoles('Admin', 'Sales Manager'),
    (req, res) => res.json({ success: true, data: { role: req.user.role } })
  );

  testApp.get(
    '/test/records/leads/:id',
    authenticate,
    authorizeRecord(async (req) => {
      const lead = await Lead.findById(req.params.id);
      if (!lead) return false;
      return canAccessLead(req.user, lead);
    }),
    (req, res) => res.json({ success: true, data: { id: req.params.id } })
  );

  testApp.get(
    '/test/records/companies/:id',
    authenticate,
    authorizeRecord(async (req) => {
      const company = await Company.findById(req.params.id);
      if (!company) return false;
      return canAccessCompany(req.user, company);
    }),
    (req, res) => res.json({ success: true, data: { id: req.params.id } })
  );

  testApp.get(
    '/test/records/tasks/:id',
    authenticate,
    authorizeRecord(async (req) => {
      const task = await Task.findById(req.params.id);
      if (!task) return false;
      return canAccessTask(req.user, task);
    }),
    (req, res) => res.json({ success: true, data: { id: req.params.id } })
  );

  testApp.get(
    '/test/records/campaigns/:id',
    authenticate,
    authorizeRecord(async (req) => {
      const campaign = await Campaign.findById(req.params.id);
      if (!campaign) return false;
      return canAccessCampaign(req.user, campaign);
    }),
    (req, res) => res.json({ success: true, data: { id: req.params.id } })
  );

  testApp.get(
    '/test/records/contacts/:id',
    authenticate,
    authorizeRecord(async (req) => {
      const contact = await Contact.findById(req.params.id);
      if (!contact) return false;
      return canAccessContact(req.user, contact);
    }),
    (req, res) => res.json({ success: true, data: { id: req.params.id } })
  );

  testApp.get(
    '/test/records/activities/:id',
    authenticate,
    authorizeRecord(async (req) => {
      const activity = await Activity.findById(req.params.id);
      if (!activity) return false;
      return canAccessActivity(req.user, activity);
    }),
    (req, res) => res.json({ success: true, data: { id: req.params.id } })
  );

  testApp.get(
    '/test/records/campaign-accounts/:id',
    authenticate,
    authorizeRecord(async (req) => {
      const ca = await CampaignAccount.findById(req.params.id);
      if (!ca) return false;
      return canAccessCampaignAccount(req.user, ca);
    }),
    (req, res) => res.json({ success: true, data: { id: req.params.id } })
  );

  testApp.use(notFoundHandler);
  testApp.use(errorHandler);
  return testApp;
}

describe('Phase 3 Authentication and Authorization', () => {
  const envBackup = {
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    ADMIN_BOOTSTRAP_TOKEN: process.env.ADMIN_BOOTSTRAP_TOKEN,
    FRONTEND_URL: process.env.FRONTEND_URL,
    NODE_ENV: process.env.NODE_ENV,
  };

  let appServer;
  let policyServer;

  before(async () => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.ADMIN_BOOTSTRAP_TOKEN = TEST_BOOTSTRAP_TOKEN;
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await clearPhase3Data();
    await Promise.all(PHASE3_MODELS.map((Model) => Model.init()));

    appServer = await startExpressServer(app);
    policyServer = await startExpressServer(createRecordPolicyTestApp());
  });

  beforeEach(async () => {
    await clearPhase3Data();
  });

  after(async () => {
    try {
      if (appServer) await appServer.close();
      if (policyServer) await policyServer.close();
      if (mongoose.connection.readyState === 1) {
        await clearPhase3Data();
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

  describe('Registration, password hashing, and privilege escalation prevention', () => {
    it('registers a Sales Representative, hashes password, normalizes email, sets HttpOnly cookie, and hides password hash', async () => {
      const res = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '  Riya Kapoor  ',
          email: '  Riya.Kapoor@Example.COM ',
          password: 'Password123!',
        }),
      });
      const body = await res.json();

      assert.equal(res.status, 201);
      assert.equal(body.success, true);
      assert.equal(body.data.user.name, 'Riya Kapoor');
      assert.equal(body.data.user.email, 'riya.kapoor@example.com');
      assert.equal(body.data.user.role, 'Sales Representative');
      assert.equal(body.data.user.password, undefined);
      assert.equal(body.data.token, undefined);

      const serialized = JSON.stringify(body);
      assert.equal(serialized.includes('$2b$'), false);
      assert.equal(serialized.includes(TEST_JWT_SECRET), false);

      const cookie = extractSetCookiePair(res);
      assert.ok(cookie);
      assert.match(cookie.raw, /HttpOnly/i);
      assert.match(cookie.raw, /SameSite=Lax/i);

      const stored = await User.findOne({ email: 'riya.kapoor@example.com' }).select(
        '+password'
      );
      assert.ok(stored.password.startsWith('$2b$'));
      assert.notEqual(stored.password, 'Password123!');
      assert.equal(await bcrypt.compare('Password123!', stored.password), true);
    });

    it('hashes even bcrypt-shaped client password strings rather than trusting them', async () => {
      const prehashedInput =
        '$2b$10$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234';
      const res = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Hash Test',
          email: 'hashtest@example.com',
          password: prehashedInput,
        }),
      });
      assert.equal(res.status, 201);

      const stored = await User.findOne({ email: 'hashtest@example.com' }).select(
        '+password'
      );
      assert.notEqual(stored.password, prehashedInput);
      assert.equal(await bcrypt.compare(prehashedInput, stored.password), true);
    });

    it('rejects duplicate email, invalid email, missing fields, and weak password', async () => {
      await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'First User',
          email: 'dup@example.com',
          password: 'Password123!',
        }),
      });

      const dupRes = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Second User',
          email: '  DUP@Example.COM ',
          password: 'Password123!',
        }),
      });
      assert.equal(dupRes.status, 409);

      const badEmailRes = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Bad Email',
          email: 'not-an-email',
          password: 'Password123!',
        }),
      });
      assert.equal(badEmailRes.status, 400);

      const missingRes = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'missing@example.com' }),
      });
      assert.equal(missingRes.status, 400);

      const shortPwRes = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Short Pw',
          email: 'short@example.com',
          password: '123',
        }),
      });
      assert.equal(shortPwRes.status, 400);
    });

    it('blocks public users from registering as Admin or privileged roles', async () => {
      for (const privilegedRole of ['Admin', 'Sales Manager', 'Marketing Manager']) {
        const res = await fetch(`${appServer.baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Attacker',
            email: `${privilegedRole.toLowerCase().replace(/\s+/g, '')}@example.com`,
            password: 'Password123!',
            role: privilegedRole,
          }),
        });
        const body = await res.json();
        assert.equal(res.status, 403);
        assert.equal(body.error.code, 'FORBIDDEN');
      }
      assert.equal(await User.countDocuments({}), 0);
    });

    it('allows one-time Admin bootstrap with valid token and prevents concurrent first-admin races', async () => {
      const badTokenRes = await fetch(
        `${appServer.baseUrl}/api/auth/bootstrap-admin`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-bootstrap-token': 'wrong-token',
          },
          body: JSON.stringify({
            name: 'Fake Admin',
            email: 'fakeadmin@example.com',
            password: 'Password123!',
          }),
        }
      );
      assert.equal(badTokenRes.status, 403);

      // Fire two concurrent bootstrap requests with valid token; only 1 may succeed
      const [resA, resB] = await Promise.all([
        fetch(`${appServer.baseUrl}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-bootstrap-token': TEST_BOOTSTRAP_TOKEN,
          },
          body: JSON.stringify({
            name: 'Admin One',
            email: 'admin1@example.com',
            password: 'Password123!',
          }),
        }),
        fetch(`${appServer.baseUrl}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-bootstrap-token': TEST_BOOTSTRAP_TOKEN,
          },
          body: JSON.stringify({
            name: 'Admin Two',
            email: 'admin2@example.com',
            password: 'Password123!',
          }),
        }),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409]);
      assert.equal(await User.countDocuments({ role: 'Admin' }), 1);
    });
  });

  describe('Login, current-user endpoint, JWT lifecycle, and logout', () => {
    it('logs in validly, returns generic 401 on wrong email/password, and rejects inactive user', async () => {
      await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Login User',
          email: 'login@example.com',
          password: 'Password123!',
        }),
      });

      const okRes = await fetch(`${appServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: '  LOGIN@Example.com ',
          password: 'Password123!',
        }),
      });
      const okBody = await okRes.json();
      assert.equal(okRes.status, 200);
      assert.equal(okBody.data.user.email, 'login@example.com');
      assert.equal(okBody.data.user.password, undefined);
      const cookie = extractSetCookiePair(okRes);
      assert.ok(cookie);

      // Authenticated /api/auth/me works
      const meRes = await fetch(`${appServer.baseUrl}/api/auth/me`, {
        headers: { Cookie: cookie.cookiePair },
      });
      const meBody = await meRes.json();
      assert.equal(meRes.status, 200);
      assert.equal(meBody.data.user.email, 'login@example.com');
      assert.equal(meBody.data.user.password, undefined);

      // Wrong password vs unknown email must return identical generic message
      const wrongPwRes = await fetch(`${appServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'login@example.com',
          password: 'WrongPassword!',
        }),
      });
      const wrongEmailRes = await fetch(`${appServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nobody@example.com',
          password: 'WrongPassword!',
        }),
      });
      const wrongPwBody = await wrongPwRes.json();
      const wrongEmailBody = await wrongEmailRes.json();
      assert.equal(wrongPwRes.status, 401);
      assert.equal(wrongEmailRes.status, 401);
      assert.equal(wrongPwBody.message, wrongEmailBody.message);
      assert.equal(wrongPwBody.error.code, 'INVALID_CREDENTIALS');

      // Inactive user rejected on login
      await User.updateOne({ email: 'login@example.com' }, { isActive: false });
      const inactiveLoginRes = await fetch(`${appServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'login@example.com',
          password: 'Password123!',
        }),
      });
      assert.equal(inactiveLoginRes.status, 403);
    });

    it('rejects missing, invalid, expired JWTs and deleted/inactive users on protected routes', async () => {
      // Missing token
      const missingRes = await fetch(`${appServer.baseUrl}/api/auth/me`);
      assert.equal(missingRes.status, 401);

      // Invalid token
      const invalidRes = await fetch(`${appServer.baseUrl}/api/auth/me`, {
        headers: { Cookie: `${AUTH_COOKIE_NAME}=not.a.valid.jwt` },
      });
      assert.equal(invalidRes.status, 401);
      assert.equal((await invalidRes.json()).error.code, 'INVALID_TOKEN');

      // Expired token
      const user = await User.create({
        name: 'Token User',
        email: 'token@example.com',
        password: await bcrypt.hash('Password123!', 10),
        role: 'Sales Representative',
      });
      const expiredToken = jwt.sign(
        { sub: String(user._id), role: user.role },
        TEST_JWT_SECRET,
        { expiresIn: -10, issuer: 'marketpulse-api' }
      );
      const expiredRes = await fetch(`${appServer.baseUrl}/api/auth/me`, {
        headers: { Cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
      });
      assert.equal(expiredRes.status, 401);
      assert.equal((await expiredRes.json()).error.code, 'TOKEN_EXPIRED');

      // Valid token for active user works, then fails when inactive or deleted
      const validToken = jwt.sign(
        { sub: String(user._id), role: user.role },
        TEST_JWT_SECRET,
        { expiresIn: '1h', issuer: 'marketpulse-api' }
      );

      await User.updateOne({ _id: user._id }, { isActive: false });
      const inactiveRes = await fetch(`${appServer.baseUrl}/api/auth/me`, {
        headers: { Cookie: `${AUTH_COOKIE_NAME}=${validToken}` },
      });
      assert.equal(inactiveRes.status, 401);
      assert.equal((await inactiveRes.json()).error.code, 'ACCOUNT_INACTIVE');

      await User.deleteOne({ _id: user._id });
      const deletedRes = await fetch(`${appServer.baseUrl}/api/auth/me`, {
        headers: { Cookie: `${AUTH_COOKIE_NAME}=${validToken}` },
      });
      assert.equal(deletedRes.status, 401);
    });

    it('clears HttpOnly auth cookie on logout and enforces CSRF protection on cookie-backed state changes', async () => {
      const regRes = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Logout User',
          email: 'logout@example.com',
          password: 'Password123!',
        }),
      });
      const cookie = extractSetCookiePair(regRes);

      // Cookie-authenticated POST without trusted Origin or X-Requested-With is blocked by CSRF guard
      const csrfBlocked = await fetch(`${appServer.baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Cookie: cookie.cookiePair },
      });
      assert.equal(csrfBlocked.status, 403);

      // Trusted Origin succeeds and clears cookie
      const logoutRes = await fetch(`${appServer.baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: cookie.cookiePair,
          Origin: 'http://localhost:5173',
        },
      });
      assert.equal(logoutRes.status, 200);
      const clearedCookie = extractSetCookiePair(logoutRes);
      assert.ok(clearedCookie);
      assert.match(clearedCookie.raw, /Expires=Thu, 01 Jan 1970/i);
      assert.match(clearedCookie.raw, /HttpOnly/i);
    });
  });

  describe('Role-based and record-level authorization', () => {
    it('enforces Admin-only and multi-role route access', async () => {
      const bootstrapRes = await fetch(
        `${appServer.baseUrl}/api/auth/bootstrap-admin`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-bootstrap-token': TEST_BOOTSTRAP_TOKEN,
          },
          body: JSON.stringify({
            name: 'Root Admin',
            email: 'root@example.com',
            password: 'Password123!',
          }),
        }
      );
      const adminCookie = extractSetCookiePair(bootstrapRes).cookiePair;

      // Admin creates Sales Manager and Sales Representative
      const createMgrRes = await fetch(`${appServer.baseUrl}/api/auth/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: adminCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          name: 'Manager User',
          email: 'manager@example.com',
          password: 'Password123!',
          role: 'Sales Manager',
        }),
      });
      assert.equal(createMgrRes.status, 201);

      // Login as Manager and verify Manager cannot access Admin-only POST /api/auth/users
      const mgrLoginRes = await fetch(`${appServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'manager@example.com',
          password: 'Password123!',
        }),
      });
      const mgrCookie = extractSetCookiePair(mgrLoginRes).cookiePair;

      const mgrCreateUserRes = await fetch(`${appServer.baseUrl}/api/auth/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: mgrCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          name: 'Blocked User',
          email: 'blocked@example.com',
          password: 'Password123!',
          role: 'Sales Representative',
        }),
      });
      assert.equal(mgrCreateUserRes.status, 403);

      // Multi-role route: Admin + Sales Manager allowed; Sales Rep denied; unauthenticated 401
      assert.equal(
        (await fetch(`${policyServer.baseUrl}/test/roles/sales-leadership`)).status,
        401
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/roles/sales-leadership`, {
            headers: { Cookie: adminCookie },
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/roles/sales-leadership`, {
            headers: { Cookie: mgrCookie },
          })
        ).status,
        200
      );

      const repRegRes = await fetch(`${appServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Rep User',
          email: 'rep@example.com',
          password: 'Password123!',
        }),
      });
      const repCookie = extractSetCookiePair(repRegRes).cookiePair;
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/roles/sales-leadership`, {
            headers: { Cookie: repCookie },
          })
        ).status,
        403
      );
    });

    it('prevents Sales Rep from accessing another rep record by ID and fails closed for unmapped Sales Manager scope', async () => {
      const [adminUser, mgrUser, repA, repB, mktUser] = await Promise.all([
        User.create({
          name: 'Admin',
          email: 'pol-admin@example.com',
          password: 'h',
          role: 'Admin',
        }),
        User.create({
          name: 'Sales Mgr',
          email: 'pol-mgr@example.com',
          password: 'h',
          role: 'Sales Manager',
        }),
        User.create({
          name: 'Rep A',
          email: 'pol-repa@example.com',
          password: 'h',
          role: 'Sales Representative',
        }),
        User.create({
          name: 'Rep B',
          email: 'pol-repb@example.com',
          password: 'h',
          role: 'Sales Representative',
        }),
        User.create({
          name: 'Mkt Mgr',
          email: 'pol-mkt@example.com',
          password: 'h',
          role: 'Marketing Manager',
        }),
      ]);

      const [companyA, companyB] = await Promise.all([
        Company.create({ name: 'Company A' }),
        Company.create({ name: 'Company B' }),
      ]);

      const [leadA, leadB] = await Promise.all([
        Lead.create({ title: 'Lead A', companyId: companyA._id, assignedTo: repA._id }),
        Lead.create({ title: 'Lead B', companyId: companyB._id, assignedTo: repB._id }),
      ]);

      const taskB = await Task.create({
        title: 'Rep B Task',
        assignedTo: repB._id,
        companyId: companyB._id,
      });

      const campaignMkt = await Campaign.create({
        name: 'Q1 Campaign',
        createdBy: mktUser._id,
      });

      const signFor = (u) =>
        `${AUTH_COOKIE_NAME}=${jwt.sign(
          { sub: String(u._id), role: u.role },
          TEST_JWT_SECRET,
          { expiresIn: '1h', issuer: 'marketpulse-api' }
        )}`;

      const repACookie = signFor(repA);
      const mgrCookie = signFor(mgrUser);
      const adminCookie = signFor(adminUser);
      const mktCookie = signFor(mktUser);

      // Rep A can access Lead A and Company A, but NOT Lead B, Company B, or Task B
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/leads/${leadA._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/leads/${leadB._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/companies/${companyA._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/companies/${companyB._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/tasks/${taskB._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        403
      );

      // Sales Manager fails closed on unmapped team scope (403), while Admin accesses all (200)
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/leads/${leadB._id}`, {
            headers: { Cookie: mgrCookie },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/leads/${leadB._id}`, {
            headers: { Cookie: adminCookie },
          })
        ).status,
        200
      );

      // Marketing Manager accesses own campaign (200) but not Lead (403)
      assert.equal(
        (
          await fetch(
            `${policyServer.baseUrl}/test/records/campaigns/${campaignMkt._id}`,
            { headers: { Cookie: mktCookie } }
          )
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/leads/${leadA._id}`, {
            headers: { Cookie: mktCookie },
          })
        ).status,
        403
      );

      // Policy helper checks for Notification & User record
      assert.equal(
        canAccessNotification({ id: String(repA._id) }, { userId: repA._id }),
        true
      );
      assert.equal(
        canAccessNotification({ id: String(adminUser._id) }, { userId: repA._id }),
        false
      );
      assert.equal(
        canAccessUserRecord({ id: String(repA._id), role: 'Sales Representative' }, repB._id),
        false
      );
      assert.equal(
        canAccessUserRecord({ id: String(adminUser._id), role: 'Admin' }, repB._id),
        true
      );
    });

    it('enforces Contact, Activity, and CampaignAccount record-level policies and fails closed on missing/invalid refs', async () => {
      const [adminUser, mgrUser, repA, mktA, mktB] = await Promise.all([
        User.create({
          name: 'Admin CA',
          email: 'ca-admin@example.com',
          password: 'h',
          role: 'Admin',
        }),
        User.create({
          name: 'Sales Mgr CA',
          email: 'ca-mgr@example.com',
          password: 'h',
          role: 'Sales Manager',
        }),
        User.create({
          name: 'Rep A CA',
          email: 'ca-repa@example.com',
          password: 'h',
          role: 'Sales Representative',
        }),
        User.create({
          name: 'Mkt A',
          email: 'ca-mkta@example.com',
          password: 'h',
          role: 'Marketing Manager',
        }),
        User.create({
          name: 'Mkt B',
          email: 'ca-mktb@example.com',
          password: 'h',
          role: 'Marketing Manager',
        }),
      ]);

      const [companyA, companyB] = await Promise.all([
        Company.create({ name: 'Authorized Co' }),
        Company.create({ name: 'Unauthorized Co' }),
      ]);

      await Lead.create({
        title: 'Rep A Lead on Company A',
        companyId: companyA._id,
        assignedTo: repA._id,
      });

      const [contactA, contactB] = await Promise.all([
        Contact.create({
          firstName: 'Ava',
          lastName: 'Rao',
          email: 'ava@companya.test',
          companyId: companyA._id,
        }),
        Contact.create({
          firstName: 'Ben',
          lastName: 'Das',
          email: 'ben@companyb.test',
          companyId: companyB._id,
        }),
      ]);

      const [activityA, activityB] = await Promise.all([
        Activity.create({
          companyId: companyA._id,
          visitorId: 'vis-a',
          eventType: 'pricing_page_visit',
        }),
        Activity.create({
          companyId: companyB._id,
          visitorId: 'vis-b',
          eventType: 'homepage_visit',
        }),
      ]);

      const [campaignA, campaignB] = await Promise.all([
        Campaign.create({ name: 'Mkt A Campaign', createdBy: mktA._id }),
        Campaign.create({ name: 'Mkt B Campaign', createdBy: mktB._id }),
      ]);

      const campaignAccountAB = await CampaignAccount.create({
        campaignId: campaignA._id,
        companyId: companyA._id,
      });

      const signFor = (u) =>
        `${AUTH_COOKIE_NAME}=${jwt.sign(
          { sub: String(u._id), role: u.role },
          TEST_JWT_SECRET,
          { expiresIn: '1h', issuer: 'marketpulse-api' }
        )}`;

      const adminCookie = signFor(adminUser);
      const mgrCookie = signFor(mgrUser);
      const repACookie = signFor(repA);
      const mktACookie = signFor(mktA);

      // Contact: Rep A accesses contactA (linked Company A) but not contactB; unmapped Manager fails closed; Admin accesses both
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/contacts/${contactA._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/contacts/${contactB._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/contacts/${contactA._id}`, {
            headers: { Cookie: mgrCookie },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/contacts/${contactB._id}`, {
            headers: { Cookie: adminCookie },
          })
        ).status,
        200
      );

      // Activity: Rep A accesses activityA (linked Company A) but not activityB; unmapped Manager fails closed; Admin accesses both
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/activities/${activityA._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/activities/${activityB._id}`, {
            headers: { Cookie: repACookie },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/activities/${activityA._id}`, {
            headers: { Cookie: mgrCookie },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${policyServer.baseUrl}/test/records/activities/${activityB._id}`, {
            headers: { Cookie: adminCookie },
          })
        ).status,
        200
      );

      // CampaignAccount over HTTP without permittedCompanyIds: Admin -> 200; Marketing Manager (missing company scope), Sales Rep, Sales Manager -> 403
      assert.equal(
        (
          await fetch(
            `${policyServer.baseUrl}/test/records/campaign-accounts/${campaignAccountAB._id}`,
            { headers: { Cookie: adminCookie } }
          )
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(
            `${policyServer.baseUrl}/test/records/campaign-accounts/${campaignAccountAB._id}`,
            { headers: { Cookie: mktACookie } }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(
            `${policyServer.baseUrl}/test/records/campaign-accounts/${campaignAccountAB._id}`,
            { headers: { Cookie: repACookie } }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(
            `${policyServer.baseUrl}/test/records/campaign-accounts/${campaignAccountAB._id}`,
            { headers: { Cookie: mgrCookie } }
          )
        ).status,
        403
      );

      // CampaignAccount direct helper: authorized only when BOTH Campaign AND Company are authorized
      const mktAUser = { id: String(mktA._id), role: mktA.role };
      const mktBUser = { id: String(mktB._id), role: mktB.role };
      const adminActor = { id: String(adminUser._id), role: adminUser.role };
      const unknownRoleUser = { id: String(repA._id), role: 'Guest' };

      assert.equal(
        await canAccessCampaignAccount(mktAUser, campaignAccountAB, {
          permittedCompanyIds: [companyA._id],
        }),
        true
      );
      // Campaign authorized (Mkt A), Company NOT authorized (only companyB permitted)
      assert.equal(
        await canAccessCampaignAccount(mktAUser, campaignAccountAB, {
          permittedCompanyIds: [companyB._id],
        }),
        false
      );
      // Company authorized (companyA permitted), Campaign NOT authorized (Mkt B does not own campaignA)
      assert.equal(
        await canAccessCampaignAccount(mktBUser, campaignAccountAB, {
          permittedCompanyIds: [companyA._id],
        }),
        false
      );
      // Admin allowed
      assert.equal(
        await canAccessCampaignAccount(adminActor, campaignAccountAB),
        true
      );

      // Missing references, invalid ObjectId refs, non-existent refs, and unmapped roles fail closed safely
      assert.equal(await canAccessContact(null, contactA), false);
      assert.equal(await canAccessContact(mktAUser, null), false);
      assert.equal(await canAccessContact(mktAUser, { companyId: null }), false);
      assert.equal(
        await canAccessContact(mktAUser, { companyId: 'invalid-object-id' }),
        false
      );
      assert.equal(
        await canAccessActivity(
          { id: String(repA._id), role: repA.role },
          { companyId: 'invalid-object-id' }
        ),
        false
      );
      assert.equal(
        await canAccessActivity(unknownRoleUser, activityA),
        false
      );
      assert.equal(await canAccessCampaignAccount(mktAUser, null), false);
      assert.equal(
        await canAccessCampaignAccount(mktAUser, {
          campaignId: 'bad-id',
          companyId: companyA._id,
        }),
        false
      );
      assert.equal(
        await canAccessCampaignAccount(mktAUser, {
          campaignId: campaignB._id,
          companyId: 'bad-id',
        }),
        false
      );
      assert.equal(
        await canAccessCampaignAccount(
          mktAUser,
          {
            campaignId: new mongoose.Types.ObjectId(),
            companyId: companyA._id,
          },
          { permittedCompanyIds: [companyA._id] }
        ),
        false
      );
      assert.equal(
        await canAccessCampaignAccount(unknownRoleUser, campaignAccountAB, {
          permittedCompanyIds: [companyA._id],
        }),
        false
      );
    });
  });

  describe('Socket.IO handshake authentication guard', () => {
    it('rejects unauthenticated socket handshakes and accepts valid authenticated cookies without password hash', async () => {
      // 1. Direct authenticateSocket middleware checks
      const unauthSocket = { handshake: { headers: {}, auth: {} }, data: {} };
      const unauthErr = await new Promise((resolve) =>
        authenticateSocket(unauthSocket, resolve)
      );
      assert.match(unauthErr.message, /Authentication required/);
      assert.equal(unauthSocket.data.user, undefined);

      const user = await User.create({
        name: 'Socket User',
        email: 'socket@example.com',
        password: 'h',
        role: 'Sales Representative',
      });
      const validToken = jwt.sign(
        { sub: String(user._id), role: user.role },
        TEST_JWT_SECRET,
        { expiresIn: '1h', issuer: 'marketpulse-api' }
      );

      const authSocket = {
        handshake: {
          headers: { cookie: `${AUTH_COOKIE_NAME}=${validToken}` },
          auth: {},
        },
        data: {},
      };
      const authErr = await new Promise((resolve) =>
        authenticateSocket(authSocket, resolve)
      );
      assert.equal(authErr, undefined);
      assert.equal(authSocket.data.user.email, 'socket@example.com');
      assert.equal(authSocket.data.user.password, undefined);

      // 2. Live Socket.IO server Engine.IO polling handshake check (zero extra deps)
      const dummyServer = http.createServer();
      const io = initializeSocket(dummyServer, ['http://localhost:5173']);
      await new Promise((resolve) => dummyServer.listen(0, '127.0.0.1', resolve));
      const { port } = dummyServer.address();
      const pollingBase = `http://127.0.0.1:${port}/socket.io/?EIO=4&transport=polling`;

      try {
        const openRes = await fetch(pollingBase);
        const openText = await openRes.text();
        const sid = JSON.parse(openText.slice(1)).sid;

        // Send Socket.IO namespace CONNECT packet ('40') without auth cookie -> server rejects ('44...')
        await fetch(`${pollingBase}&sid=${sid}`, { method: 'POST', body: '40' });
        const rejectRes = await fetch(`${pollingBase}&sid=${sid}`);
        const rejectText = await rejectRes.text();
        assert.match(rejectText, /^44/);
        assert.match(rejectText, /Authentication required/);

        // Connect with valid auth cookie -> server accepts ('40...')
        const openAuthRes = await fetch(pollingBase, {
          headers: { Cookie: `${AUTH_COOKIE_NAME}=${validToken}` },
        });
        const openAuthText = await openAuthRes.text();
        const authSid = JSON.parse(openAuthText.slice(1)).sid;

        await fetch(`${pollingBase}&sid=${authSid}`, {
          method: 'POST',
          headers: { Cookie: `${AUTH_COOKIE_NAME}=${validToken}` },
          body: '40',
        });
        const acceptRes = await fetch(`${pollingBase}&sid=${authSid}`, {
          headers: { Cookie: `${AUTH_COOKIE_NAME}=${validToken}` },
        });
        const acceptText = await acceptRes.text();
        assert.match(acceptText, /^40/);
      } finally {
        await new Promise((resolve) => io.close(() => resolve()));
        await new Promise((resolve) => dummyServer.close(resolve));
      }
    });
  });
});
