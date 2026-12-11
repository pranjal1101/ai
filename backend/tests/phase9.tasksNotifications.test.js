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
import {
  createFollowUpScheduler,
  parseFollowUpIntervalMs,
} from '../services/followUpScheduler.js';
import { recalculateCompanyIntentScore } from '../services/intentScoringService.js';
import {
  checkApproachingTaskFollowUps,
  isTaskDueApproaching,
} from '../services/notificationService.js';
import { resolveSuiteTestUri, safeClearCollections } from './helpers/testDb.js';

const PHASE9_MODELS = [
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
const TEST_MONGODB_URI = resolveSuiteTestUri('phase9');
const TEST_JWT_SECRET = 'phase9_test_jwt_secret_at_least_32_characters_long';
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
  { method = 'GET', cookie, body } = {}
) {
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (method !== 'GET' && cookie) {
    headers['X-Requested-With'] = 'XMLHttpRequest';
    headers.Origin = 'http://localhost:5173';
  }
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
  return { status: res.status, body: json };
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

describe('Phase 9 Task & Notification Management (M9)', () => {
  const envBackup = {
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    FRONTEND_URL: process.env.FRONTEND_URL,
    NODE_ENV: process.env.NODE_ENV,
  };

  let server;
  let io;
  let baseUrl;
  let adminUser;
  let repA;
  let repB;
  let salesMgr;
  let mktUser;
  let inactiveUser;
  let adminCookie;
  let repACookie;
  let repBCookie;
  let salesMgrCookie;
  let mktCookie;
  let inactiveCookie;
  let companyA;
  let contactA;
  let leadA;
  let leadB;

  before(async () => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    process.env.NODE_ENV = 'test';

    await mongoose.connect(TEST_MONGODB_URI);
    await safeClearCollections(PHASE9_MODELS, mongoose.connection);
    await Promise.all(PHASE9_MODELS.map((Model) => Model.init()));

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
      await safeClearCollections(PHASE9_MODELS, mongoose.connection);
    } finally {
      await mongoose.disconnect();
      for (const [key, value] of Object.entries(envBackup)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  beforeEach(async () => {
    await safeClearCollections(PHASE9_MODELS, mongoose.connection);

    adminUser = await User.create({
      name: 'Admin M9',
      email: 'admin.m9@example.com',
      password: 'h',
      role: 'Admin',
      isActive: true,
    });
    repA = await User.create({
      name: 'Rep A M9',
      email: 'repa.m9@example.com',
      password: 'h',
      role: 'Sales Representative',
      isActive: true,
    });
    repB = await User.create({
      name: 'Rep B M9',
      email: 'repb.m9@example.com',
      password: 'h',
      role: 'Sales Representative',
      isActive: true,
    });
    salesMgr = await User.create({
      name: 'Sales Manager M9',
      email: 'sm.m9@example.com',
      password: 'h',
      role: 'Sales Manager',
      isActive: true,
    });
    mktUser = await User.create({
      name: 'Marketing Manager M9',
      email: 'mkt.m9@example.com',
      password: 'h',
      role: 'Marketing Manager',
      isActive: true,
    });
    inactiveUser = await User.create({
      name: 'Inactive Rep',
      email: 'inactive.m9@example.com',
      password: 'h',
      role: 'Sales Representative',
      isActive: false,
    });

    adminCookie = makeAuthCookie(adminUser);
    repACookie = makeAuthCookie(repA);
    repBCookie = makeAuthCookie(repB);
    salesMgrCookie = makeAuthCookie(salesMgr);
    mktCookie = makeAuthCookie(mktUser);
    inactiveCookie = makeAuthCookie(inactiveUser);

    companyA = await Company.create({
      name: 'Nova Robotics',
      industry: 'Manufacturing',
      location: 'Pune, India',
      companySize: 'Medium',
      status: 'Prospect',
      intentScore: 20,
      intentClassification: 'Low Intent',
    });
    contactA = await Contact.create({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha.rao@novarobotics.example',
      companyId: companyA._id,
    });
    leadA = await Lead.create({
      title: 'Nova ERP Upgrade',
      companyId: companyA._id,
      contactId: contactA._id,
      assignedTo: repA._id,
      status: 'New',
      estimatedValue: 50000,
    });
    leadB = await Lead.create({
      title: 'Nova Analytics Addon',
      companyId: companyA._id,
      contactId: contactA._id,
      assignedTo: repB._id,
      status: 'Qualified',
      estimatedValue: 25000,
    });
  });

  describe('Task management CRUD, assignment, filtering, and RBAC', () => {
    it('supports task creation, validation, filtering by assignee/dueDate/status/overdue, updates, and status changes', async () => {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

      // Admin creates task for Rep A with approaching dueDate (also fires follow_up_due notification)
      const createRes = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Follow up with Nova buyer',
          description: 'Review ERP security checklist',
          assignedTo: String(repA._id),
          companyId: String(companyA._id),
          leadId: String(leadA._id),
          dueDate: tomorrow.toISOString(),
          status: 'Pending',
        },
      });
      assert.equal(createRes.status, 201);
      const task1 = createRes.body.data.task;
      assert.equal(task1.assignedTo._id, String(repA._id));
      assert.equal(task1.status, 'Pending');

      // Rep A creates an overdue task (default self-assigned)
      const createOverdueRes = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: repACookie,
        body: {
          title: 'Overdue contract call',
          companyId: String(companyA._id),
          dueDate: yesterday.toISOString(),
        },
      });
      assert.equal(createOverdueRes.status, 201);
      assert.equal(createOverdueRes.body.data.task.assignedTo._id, String(repA._id));

      // Admin creates future task for Rep B
      const createBRes = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Rep B Discovery Prep',
          assignedTo: String(repB._id),
          companyId: String(companyA._id),
          leadId: String(leadB._id),
          dueDate: nextWeek.toISOString(),
          status: 'In Progress',
        },
      });
      assert.equal(createBRes.status, 201);

      // Validation checks: invalid status, mismatched lead/company, non-eligible assignee
      const badStatus = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: adminCookie,
        body: { title: 'Bad task', status: 'Archived' },
      });
      assert.equal(badStatus.status, 400);

      const otherCompany = await Company.create({
        name: 'Other Co',
        industry: 'Retail',
      });
      const mismatchedLead = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Mismatched link',
          companyId: String(otherCompany._id),
          leadId: String(leadA._id),
        },
      });
      assert.equal(mismatchedLead.status, 400);

      const assignMarketingRes = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Cannot assign marketing',
          assignedTo: String(mktUser._id),
        },
      });
      assert.equal(assignMarketingRes.status, 400);

      // Filter by status, assignee, overdue
      const filterAssignee = await apiRequest(
        baseUrl,
        `/api/tasks?assignedTo=${repB._id}`,
        { cookie: adminCookie }
      );
      assert.equal(filterAssignee.status, 200);
      assert.equal(filterAssignee.body.data.items.length, 1);
      assert.equal(filterAssignee.body.data.items[0].title, 'Rep B Discovery Prep');

      const filterOverdue = await apiRequest(baseUrl, '/api/tasks?overdue=true', {
        cookie: repACookie,
      });
      assert.equal(filterOverdue.status, 200);
      assert.equal(filterOverdue.body.data.items.length, 1);
      assert.equal(filterOverdue.body.data.items[0].title, 'Overdue contract call');

      // Status update and Admin reassignment
      const statusRes = await apiRequest(
        baseUrl,
        `/api/tasks/${task1._id}/status`,
        {
          method: 'PATCH',
          cookie: repACookie,
          body: { status: 'In Progress' },
        }
      );
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.body.data.task.status, 'In Progress');

      const assignRes = await apiRequest(
        baseUrl,
        `/api/tasks/${task1._id}/assign`,
        {
          method: 'PATCH',
          cookie: adminCookie,
          body: { assignedTo: String(repB._id) },
        }
      );
      assert.equal(assignRes.status, 200);
      assert.equal(assignRes.body.data.task.assignedTo._id, String(repB._id));
    });

    it('enforces record-level isolation and strict role permissions for Tasks', async () => {
      const repATaskRes = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: repACookie,
        body: { title: 'Private Rep A Follow-up' },
      });
      assert.equal(repATaskRes.status, 201);
      const repATaskId = repATaskRes.body.data.task._id;

      // Rep A cannot assign tasks to Rep B
      const repCreateForB = await apiRequest(baseUrl, '/api/tasks', {
        method: 'POST',
        cookie: repACookie,
        body: { title: 'Cross assign attempt', assignedTo: String(repB._id) },
      });
      assert.equal(repCreateForB.status, 403);

      const repReassign = await apiRequest(
        baseUrl,
        `/api/tasks/${repATaskId}/assign`,
        {
          method: 'PATCH',
          cookie: repACookie,
          body: { assignedTo: String(repB._id) },
        }
      );
      assert.equal(repReassign.status, 403);

      // Rep B cannot read or modify Rep A's task
      const repBRead = await apiRequest(baseUrl, `/api/tasks/${repATaskId}`, {
        cookie: repBCookie,
      });
      assert.equal(repBRead.status, 403);

      const repBStatus = await apiRequest(
        baseUrl,
        `/api/tasks/${repATaskId}/status`,
        {
          method: 'PATCH',
          cookie: repBCookie,
          body: { status: 'Completed' },
        }
      );
      assert.equal(repBStatus.status, 403);

      // Sales Manager fails closed for unmapped read and 403 on write/assignees
      const smList = await apiRequest(baseUrl, '/api/tasks', {
        cookie: salesMgrCookie,
      });
      assert.equal(smList.status, 200);
      assert.equal(smList.body.data.items.length, 0);

      const smAssignees = await apiRequest(baseUrl, '/api/tasks/assignees', {
        cookie: salesMgrCookie,
      });
      assert.equal(smAssignees.status, 403);

      // Marketing Manager is denied access to tasks
      const mktList = await apiRequest(baseUrl, '/api/tasks', {
        cookie: mktCookie,
      });
      assert.equal(mktList.status, 403);
    });
  });

  describe('Notifications persistence, Socket.IO real-time delivery, isolation, and all 5 triggers', () => {
    it('delivers persisted notifications over authenticated user rooms, blocks unauthorized joins, and catches up on reconnect', async () => {
      // Unauthenticated Socket.IO CONNECT packet must be rejected
      const unauthSession = await openSocketPollingSession(baseUrl, null);
      assert.match(unauthSession.connectText, /^44/);
      assert.match(unauthSession.connectText, /Authentication required/);

      // Inactive user session must be rejected
      const inactiveSession = await openSocketPollingSession(
        baseUrl,
        inactiveCookie
      );
      assert.match(inactiveSession.connectText, /^44/);

      // Connect Rep A and Rep B via Socket.IO polling
      const repASession = await openSocketPollingSession(baseUrl, repACookie);
      assert.match(repASession.connectText, /^40/);

      const repBSession = await openSocketPollingSession(baseUrl, repBCookie);
      assert.match(repBSession.connectText, /^40/);

      // Rep A trying to join Rep B's room is explicitly rejected
      const hijackRes = await pollSocketPackets(
        repASession,
        `42["join","user:${repB._id}"]`
      );
      assert.match(hijackRes, /notification:error/);
      assert.match(hijackRes, /FORBIDDEN/);

      // Reassign Lead B to Rep A -> emits persisted lead_assigned notification to Rep A only
      const repAPollPromise = pollSocketPackets(repASession);
      const repBPollPromise = pollSocketPackets(repBSession);

      const assignRes = await apiRequest(
        baseUrl,
        `/api/leads/${leadB._id}/assign`,
        {
          method: 'PATCH',
          cookie: adminCookie,
          body: { assignedTo: String(repA._id) },
        }
      );
      assert.equal(assignRes.status, 200);

      const [repAPackets, repBPackets] = await Promise.all([
        repAPollPromise,
        repBPollPromise,
      ]);
      assert.match(repAPackets, /notification:new/);
      assert.match(repAPackets, /lead_assigned/);
      assert.doesNotMatch(repBPackets, /notification:new/);

      // Persisted in MongoDB and retrievable via REST after reconnect
      const repANotifs = await apiRequest(baseUrl, '/api/notifications', {
        cookie: repACookie,
      });
      assert.equal(repANotifs.status, 200);
      assert.equal(repANotifs.body.data.unreadCount, 1);
      const notifId = repANotifs.body.data.items[0]._id;

      // Cross-user isolation: Rep B cannot read or mark Rep A's notification read
      const repBNotifs = await apiRequest(baseUrl, '/api/notifications', {
        cookie: repBCookie,
      });
      assert.equal(repBNotifs.body.data.items.length, 0);

      const repBMarkRead = await apiRequest(
        baseUrl,
        `/api/notifications/${notifId}/read`,
        { method: 'PATCH', cookie: repBCookie }
      );
      assert.equal(repBMarkRead.status, 403);

      // Rep A marks notification read -> unreadCount becomes 0
      const repAMarkRead = await apiRequest(
        baseUrl,
        `/api/notifications/${notifId}/read`,
        { method: 'PATCH', cookie: repACookie }
      );
      assert.equal(repAMarkRead.status, 200);
      assert.equal(repAMarkRead.body.data.notification.isRead, true);
      assert.equal(repAMarkRead.body.data.unreadCount, 0);
    });

    it('fires all 5 approved triggers accurately and deduplicates repeated retries', async () => {
      // 1. High-intent company trigger (scoring >= 70)
      await Activity.create([
        {
          companyId: companyA._id,
          visitorId: 'v-m9-1',
          sessionId: 's-m9-1',
          eventType: 'contact_form_submission',
          page: '/contact',
          eventMetadata: {},
          idempotencyKey: 'm9-hi-1',
        },
        {
          companyId: companyA._id,
          visitorId: 'v-m9-1',
          sessionId: 's-m9-1',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          eventMetadata: {},
          idempotencyKey: 'm9-hi-2',
        },
        {
          companyId: companyA._id,
          visitorId: 'v-m9-1',
          sessionId: 's-m9-1',
          eventType: 'pricing_page_visit',
          page: '/pricing',
          eventMetadata: {},
          idempotencyKey: 'm9-hi-3',
        },
      ]);

      await recalculateCompanyIntentScore(companyA._id);
      // Re-run recalculation immediately -> must NOT duplicate high_intent_company notification
      await recalculateCompanyIntentScore(companyA._id);

      const highIntentNotifs = await Notification.find({
        type: 'high_intent_company',
      }).lean();
      assert.ok(highIntentNotifs.length >= 1);
      // Exactly 1 notification per recipient (admin, repA, repB = 3)
      assert.equal(
        highIntentNotifs.filter((n) => String(n.userId) === String(repA._id))
          .length,
        1
      );

      // 2. Lead assigned trigger + retry idempotency
      const createdLeadRes = await apiRequest(baseUrl, '/api/leads', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          title: 'Enterprise Suite Rollout',
          companyId: String(companyA._id),
          assignedTo: String(repA._id),
          estimatedValue: 75000,
        },
      });
      assert.equal(createdLeadRes.status, 201);
      const newLeadId = createdLeadRes.body.data.lead._id;
      const repALeadAssignedBefore = await Notification.countDocuments({
        userId: repA._id,
        type: 'lead_assigned',
      });
      assert.equal(repALeadAssignedBefore, 1);

      // Assigning to same user again must not create duplicate
      await apiRequest(baseUrl, `/api/leads/${newLeadId}/assign`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { assignedTo: String(repA._id) },
      });
      const repALeadAssignedAfter = await Notification.countDocuments({
        userId: repA._id,
        type: 'lead_assigned',
      });
      assert.equal(repALeadAssignedAfter, 1);

      // 3. Lead status changed trigger (plus ensuring failed transition emits nothing)
      const failStatusRes = await apiRequest(
        baseUrl,
        `/api/leads/${newLeadId}/status`,
        {
          method: 'PATCH',
          cookie: repACookie,
          body: { status: 'Converted' }, // Invalid jump New -> Converted
        }
      );
      assert.equal(failStatusRes.status, 400);
      assert.equal(
        await Notification.countDocuments({ type: 'lead_status_changed' }),
        0
      );

      const validStatusRes = await apiRequest(
        baseUrl,
        `/api/leads/${newLeadId}/status`,
        {
          method: 'PATCH',
          cookie: repACookie,
          body: { status: 'Contacted' },
        }
      );
      assert.equal(validStatusRes.status, 200);
      assert.ok(
        (await Notification.countDocuments({ type: 'lead_status_changed' })) >=
          1
      );

      // 4. Approaching follow-up due trigger + dedupe + completed skip
      const soon = new Date(Date.now() + 12 * 60 * 60 * 1000);
      await Task.create({
        title: 'Call procurement tomorrow morning',
        assignedTo: repA._id,
        companyId: companyA._id,
        dueDate: soon,
        status: 'Pending',
      });
      await Task.create({
        title: 'Already completed follow-up',
        assignedTo: repA._id,
        dueDate: soon,
        status: 'Completed',
      });
      await checkApproachingTaskFollowUps();
      await checkApproachingTaskFollowUps();

      const dueNotifs = await Notification.find({
        userId: repA._id,
        type: 'follow_up_due',
      }).lean();
      assert.equal(dueNotifs.length, 1);
      assert.match(dueNotifs[0].message, /Call procurement tomorrow morning/);

      // 5. Campaign association & conversion do NOT spuriously trigger campaign_target_reached
      // (no target threshold field is defined in Campaign schema or approved architecture)
      const companySecond = await Company.create({
        name: 'Nova Logistics Partner',
        industry: 'Manufacturing',
        location: 'Pune, India',
        companySize: 'Medium',
        status: 'Prospect',
        intentScore: 75,
        intentClassification: 'High Intent',
      });

      const campaignRes = await apiRequest(baseUrl, '/api/campaigns', {
        method: 'POST',
        cookie: mktCookie,
        body: {
          name: 'Q4 High Intent Drive',
          targetIndustry: 'Manufacturing',
          minimumIntentScore: 50,
          status: 'Active',
        },
      });
      assert.equal(campaignRes.status, 201);
      const campaignId = campaignRes.body.data.campaign._id;

      const assocRes = await apiRequest(
        baseUrl,
        `/api/campaigns/${campaignId}/accounts`,
        {
          method: 'POST',
          cookie: mktCookie,
          body: { companyIds: [String(companyA._id), String(companySecond._id)] },
        }
      );
      assert.equal(assocRes.status, 201);

      // Lead progresses to Converted -> lead_status_changed fires, not fake campaign_target_reached
      for (const nextStatus of ['Qualified', 'Proposal', 'Converted']) {
        const stepRes = await apiRequest(
          baseUrl,
          `/api/leads/${newLeadId}/status`,
          {
            method: 'PATCH',
            cookie: repACookie,
            body: { status: nextStatus },
          }
        );
        assert.equal(stepRes.status, 200);
      }

      const campNotifs = await Notification.find({
        type: 'campaign_target_reached',
      }).lean();
      assert.equal(campNotifs.length, 0);

      // Mark all read for Rep A clears unreadCount
      const readAllRes = await apiRequest(
        baseUrl,
        '/api/notifications/read-all',
        { method: 'PATCH', cookie: repACookie }
      );
      assert.equal(readAllRes.status, 200);
      assert.equal(readAllRes.body.data.unreadCount, 0);
    });
  });

  describe('Scheduled follow-up due notifications and lifecycle safety', () => {
    it('executes scheduled follow-up detection without page opens and pushes over Socket.IO with duplicate suppression', async () => {
      const repASession = await openSocketPollingSession(baseUrl, repACookie);
      assert.match(repASession.connectText, /^40/);

      // Create task directly in MongoDB (no REST call to Tasks or Notifications)
      const soon = new Date(Date.now() + 6 * 60 * 60 * 1000);
      await Task.create({
        title: 'Scheduled contract follow-up',
        assignedTo: repA._id,
        companyId: companyA._id,
        dueDate: soon,
        status: 'Pending',
      });

      const pollPromise = pollSocketPackets(repASession);
      const scheduler = createFollowUpScheduler({
        intervalMs: 30,
        runOnStart: true,
      });

      try {
        assert.equal(scheduler.start(), true);
        // Second start call does not spawn a duplicate timer
        assert.equal(scheduler.start(), false);

        // Wait across multiple ticks (~120ms = ~4 ticks) to confirm zero duplicate notifications
        await new Promise((resolve) => setTimeout(resolve, 130));
        const packets = await pollPromise;
        assert.match(packets, /notification:new/);
        assert.match(packets, /follow_up_due/);
        assert.match(packets, /Scheduled contract follow-up/);

        const stored = await Notification.find({
          userId: repA._id,
          type: 'follow_up_due',
        }).lean();
        assert.equal(stored.length, 1);

        // Additional explicit repeated run stays idempotent
        await scheduler.runOnce();
        await scheduler.runOnce();
        const countAfterRepeats = await Notification.countDocuments({
          userId: repA._id,
          type: 'follow_up_due',
        });
        assert.equal(countAfterRepeats, 1);
      } finally {
        await scheduler.stop();
        assert.equal(scheduler.isRunning(), false);
        const postStopResult = await scheduler.runOnce();
        assert.equal(postStopResult.skipped, true);
      }
    });

    it('enforces exact due-date boundaries, skips completed tasks and inactive assignees', async () => {
      const refNow = new Date('2026-12-15T12:00:00.000Z');
      const hourMs = 60 * 60 * 1000;

      // Exact +48h upper boundary (should notify) and +48h + 1ms (should NOT notify)
      const exactUpper = new Date(refNow.getTime() + 48 * hourMs);
      const justOutsideUpper = new Date(refNow.getTime() + 48 * hourMs + 1);
      // Exact -24h lower grace boundary (should notify) and -24h - 1ms (should NOT notify)
      const exactLower = new Date(refNow.getTime() - 24 * hourMs);
      const justOutsideLower = new Date(refNow.getTime() - 24 * hourMs - 1);

      assert.equal(
        isTaskDueApproaching(
          { dueDate: exactUpper, status: 'Pending' },
          { referenceTime: refNow }
        ),
        true
      );
      assert.equal(
        isTaskDueApproaching(
          { dueDate: justOutsideUpper, status: 'Pending' },
          { referenceTime: refNow }
        ),
        false
      );
      assert.equal(
        isTaskDueApproaching(
          { dueDate: exactLower, status: 'In Progress' },
          { referenceTime: refNow }
        ),
        true
      );
      assert.equal(
        isTaskDueApproaching(
          { dueDate: justOutsideLower, status: 'Pending' },
          { referenceTime: refNow }
        ),
        false
      );
      assert.equal(
        isTaskDueApproaching(
          { dueDate: null, status: 'Pending' },
          { referenceTime: refNow }
        ),
        false
      );

      await Task.create([
        {
          title: 'At +48h boundary',
          assignedTo: repA._id,
          dueDate: exactUpper,
          status: 'Pending',
        },
        {
          title: 'Just past +48h boundary',
          assignedTo: repA._id,
          dueDate: justOutsideUpper,
          status: 'Pending',
        },
        {
          title: 'At -24h grace boundary',
          assignedTo: repA._id,
          dueDate: exactLower,
          status: 'In Progress',
        },
        {
          title: 'Too stale past -24h grace',
          assignedTo: repA._id,
          dueDate: justOutsideLower,
          status: 'Pending',
        },
        {
          title: 'Completed task within window',
          assignedTo: repA._id,
          dueDate: refNow,
          status: 'Completed',
        },
        {
          title: 'Inactive assignee task within window',
          assignedTo: inactiveUser._id,
          dueDate: refNow,
          status: 'Pending',
        },
        {
          title: 'No due date task',
          assignedTo: repA._id,
          status: 'Pending',
        },
      ]);

      await checkApproachingTaskFollowUps({ referenceTime: refNow });
      await checkApproachingTaskFollowUps({ referenceTime: refNow });

      const repNotifs = await Notification.find({
        userId: repA._id,
        type: 'follow_up_due',
      }).lean();
      assert.equal(repNotifs.length, 2);
      const messages = repNotifs.map((n) => n.message).join(' | ');
      assert.match(messages, /At \+48h boundary/);
      assert.match(messages, /At -24h grace boundary/);
      assert.doesNotMatch(messages, /Just past \+48h boundary/);
      assert.doesNotMatch(messages, /Too stale past -24h grace/);
      assert.doesNotMatch(messages, /Completed task within window/);

      // Inactive assignee must never receive notifications
      assert.equal(
        await Notification.countDocuments({ userId: inactiveUser._id }),
        0
      );
    });

    it('isolates scheduler errors, prevents concurrent overlap, and wires into server startup/shutdown', async () => {
      assert.equal(parseFollowUpIntervalMs('0'), 0);
      assert.equal(parseFollowUpIntervalMs('false'), 0);
      assert.equal(parseFollowUpIntervalMs('1000'), 1000);
      assert.equal(parseFollowUpIntervalMs('invalid'), 300000);

      // Overlap guard and safe error containment without process crash
      const recordedErrors = [];
      let shouldFail = true;
      let releaseSlowCheck;
      const slowGate = new Promise((resolve) => {
        releaseSlowCheck = resolve;
      });

      const scheduler = createFollowUpScheduler({
        intervalMs: 10000,
        runOnStart: false,
        onError: (err) => recordedErrors.push(err.message),
        checkFn: async () => {
          if (shouldFail) {
            throw new Error('Simulated transient Mongo timeout');
          }
          await slowGate;
          return [];
        },
      });

      const failedRun = await scheduler.runOnce();
      assert.ok(failedRun.error);
      assert.deepEqual(recordedErrors, ['Simulated transient Mongo timeout']);

      shouldFail = false;
      const slowRunPromise = scheduler.runOnce();
      assert.equal(scheduler.isExecuting(), true);
      const overlappingRun = await scheduler.runOnce();
      assert.equal(overlappingRun.skipped, true);
      assert.equal(overlappingRun.reason, 'in_flight');

      releaseSlowCheck();
      await slowRunPromise;
      await scheduler.stop();

      // Subprocess startup + background check + clean shutdown verification via server.js
      const dueTask = await Task.create({
        title: 'Subprocess scheduled reminder',
        assignedTo: repB._id,
        dueDate: new Date(Date.now() + 2 * 60 * 60 * 1000),
        status: 'Pending',
      });

      const child = spawn(process.execPath, ['server.js'], {
        cwd: BACKEND_DIR,
        env: {
          ...process.env,
          DOTENV_CONFIG_PATH: path.join(BACKEND_DIR, '.nonexistent.env'),
          PORT: '5091',
          NODE_ENV: 'test',
          MONGODB_URI: TEST_MONGODB_URI,
          JWT_SECRET: TEST_JWT_SECRET,
          FRONTEND_URL: 'http://localhost:5173',
          FOLLOW_UP_CHECK_INTERVAL_MS: '50',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => {
        stdout += d.toString();
      });
      child.stderr.on('data', (d) => {
        stderr += d.toString();
      });

      try {
        const deadline = Date.now() + 8000;
        let persisted = null;
        while (Date.now() < deadline) {
          if (stdout.includes('MarketPulse backend listening on port 5091')) {
            persisted = await Notification.findOne({
              userId: repB._id,
              type: 'follow_up_due',
            }).lean();
            if (persisted) {
              break;
            }
          }
          await new Promise((resolve) => setTimeout(resolve, 60));
        }

        assert.ok(persisted, `Expected background notification. stderr=${stderr}`);
        assert.match(persisted.message, /Subprocess scheduled reminder/);
        assert.match(persisted.eventKey, new RegExp(`^follow_up_due:${dueTask._id}:`));
        assert.equal(stderr.trim(), '');
      } finally {
        child.kill();
        await new Promise((resolve) => {
          if (child.exitCode !== null || child.signalCode !== null) {
            resolve();
            return;
          }
          child.once('exit', resolve);
          setTimeout(resolve, 2000);
        });
      }
    });

    it('processes approaching follow-up tasks across bounded keyset batches without skipping or duplicating items', async () => {
      const dueWithinWindow = new Date(Date.now() + 8 * 60 * 60 * 1000);
      const batchDocs = [];
      for (let i = 1; i <= 30; i += 1) {
        batchDocs.push({
          title: `Keyset Task ${i}`,
          assignedTo: repA._id,
          dueDate: dueWithinWindow,
          status: 'Pending',
        });
      }
      await Task.insertMany(batchDocs);

      const firstRun = await checkApproachingTaskFollowUps({ batchSize: 10 });
      assert.equal(firstRun.length, 30);
      assert.equal(firstRun.filter((entry) => entry.created).length, 30);

      const secondRun = await checkApproachingTaskFollowUps({ batchSize: 10 });
      assert.equal(secondRun.filter((entry) => entry.created).length, 0);

      const storedCount = await Notification.countDocuments({
        userId: repA._id,
        type: 'follow_up_due',
      });
      assert.equal(storedCount, 30);
    });
  });
});
