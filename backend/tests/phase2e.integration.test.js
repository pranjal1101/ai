import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import mongoose from 'mongoose';
import app, { getAllowedOrigins } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { initializeSocket } from '../config/socket.js';
import User from '../models/User.js';
import Company from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';
import Activity from '../models/Activity.js';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';
import { resolveSuiteTestUri, safeClearCollections } from './helpers/testDb.js';

const BACKEND_DIR = path.resolve(import.meta.dirname, '..');
const TEST_MONGODB_URI = resolveSuiteTestUri('phase2e');

const ALL_MODELS = [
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

function spawnBackendProcess(envOverrides) {
  const child = spawn('node', ['server.js'], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      ...envOverrides,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  return {
    child,
    getStdout: () => stdout,
    getStderr: () => stderr,
  };
}

function waitForServerReadyOrExit(proc, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (
        proc.getStdout().includes('MarketPulse backend listening') ||
        proc.child.exitCode !== null ||
        Date.now() - start > timeoutMs
      ) {
        clearInterval(timer);
        resolve();
      }
    }, 100);
  });
}

function waitForProcessExit(child, timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (child.exitCode !== null) {
      return resolve(child.exitCode);
    }
    const timer = setTimeout(() => {
      child.kill();
      resolve(null);
    }, timeoutMs);
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
}

describe('Phase 2E M2 integration and regression verification', () => {
  describe('Server startup, failure handling, HTTP middleware, and shutdown', () => {
    it('starts HTTP server only after MongoDB connects and serves M1 health response', async () => {
      const proc = spawnBackendProcess({
        PORT: '5055',
        NODE_ENV: 'development',
        FRONTEND_URL: 'http://localhost:5173',
        MONGODB_URI: TEST_MONGODB_URI,
        JWT_SECRET: 'test_only_jwt_secret_minimum_32_characters_long',
      });

      try {
        await waitForServerReadyOrExit(proc);
        assert.equal(proc.child.exitCode, null, proc.getStderr());

        const out = proc.getStdout();
        const dbIdx = out.indexOf('MongoDB connected');
        const listenIdx = out.indexOf('MarketPulse backend listening on port 5055');
        assert.ok(dbIdx !== -1 && listenIdx !== -1 && dbIdx < listenIdx);

        const res = await fetch('http://127.0.0.1:5055/api/health', {
          headers: { Origin: 'http://localhost:5173' },
        });
        const body = await res.json();
        assert.equal(res.status, 200);
        assert.equal(
          res.headers.get('access-control-allow-origin'),
          'http://localhost:5173'
        );
        assert.deepEqual(body, {
          success: true,
          message: 'MarketPulse backend is running',
          data: { status: 'healthy' },
        });
      } finally {
        proc.child.kill();
        await waitForProcessExit(proc.child, 2000);
      }
    });

    it('fails startup cleanly when MONGODB_URI is missing or MongoDB is unreachable without leaking credentials', async () => {
      const missingProc = spawnBackendProcess({
        PORT: '5056',
        DOTENV_CONFIG_PATH: path.join(BACKEND_DIR, '.nonexistent.env'),
        MONGODB_URI: '',
      });
      const missingCode = await waitForProcessExit(missingProc.child, 6000);
      assert.equal(missingCode, 1);
      assert.match(missingProc.getStderr(), /MONGODB_URI environment variable is required/);

      const unreachableProc = spawnBackendProcess({
        PORT: '5057',
        DOTENV_CONFIG_PATH: path.join(BACKEND_DIR, '.nonexistent.env'),
        MONGODB_URI: 'mongodb://secretuser:secretpass@127.0.0.1:27999/marketpulse_test_phase2e',
      });
      const unreachableCode = await waitForProcessExit(unreachableProc.child, 8000);
      assert.equal(unreachableCode, 1);
      const combinedOutput =
        unreachableProc.getStdout() + '\n' + unreachableProc.getStderr();
      assert.match(combinedOutput, /MongoDB connection failed/);
      assert.equal(combinedOutput.includes('secretuser'), false);
      assert.equal(combinedOutput.includes('secretpass'), false);
    });

    it('enforces CORS, JSON parsing, 404, malformed JSON, and production error masking end-to-end', async () => {
      const proc = spawnBackendProcess({
        PORT: '5058',
        NODE_ENV: 'production',
        FRONTEND_URL: 'http://localhost:5173',
        MONGODB_URI: TEST_MONGODB_URI,
        JWT_SECRET: 'test_only_jwt_secret_minimum_32_characters_long',
      });

      try {
        await waitForServerReadyOrExit(proc);
        assert.equal(proc.child.exitCode, null, proc.getStderr());

        // Allowed origin
        const healthRes = await fetch('http://127.0.0.1:5058/api/health', {
          headers: { Origin: 'http://localhost:5173' },
        });
        assert.equal(healthRes.status, 200);
        assert.equal(
          healthRes.headers.get('access-control-allow-origin'),
          'http://localhost:5173'
        );

        // Disallowed origin -> 403 FORBIDDEN without stack trace
        const corsRes = await fetch('http://127.0.0.1:5058/api/health', {
          headers: { Origin: 'https://untrusted.example.com' },
        });
        const corsBody = await corsRes.json();
        assert.equal(corsRes.status, 403);
        assert.equal(corsBody.success, false);
        assert.equal(corsBody.error.code, 'FORBIDDEN');
        assert.equal(corsBody.error.stack, undefined);

        // Unknown route -> 404 NOT_FOUND without stack trace
        const nfRes = await fetch('http://127.0.0.1:5058/api/does-not-exist');
        const nfBody = await nfRes.json();
        assert.equal(nfRes.status, 404);
        assert.equal(nfBody.success, false);
        assert.equal(nfBody.error.code, 'NOT_FOUND');
        assert.equal(nfBody.error.stack, undefined);

        // Malformed JSON -> 400 BAD_REQUEST without stack trace
        const badJsonRes = await fetch('http://127.0.0.1:5058/api/health', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{broken-json',
        });
        const badJsonBody = await badJsonRes.json();
        assert.equal(badJsonRes.status, 400);
        assert.equal(badJsonBody.success, false);
        assert.equal(badJsonBody.error.code, 'BAD_REQUEST');
        assert.equal(badJsonBody.message, 'Invalid JSON payload');
        assert.equal(badJsonBody.error.stack, undefined);
      } finally {
        proc.child.kill();
        await waitForProcessExit(proc.child, 2000);
      }
    });

    it('gracefully closes HTTP server, Socket.IO, and MongoDB connection on teardown', async () => {
      const prevUri = process.env.MONGODB_URI;
      process.env.MONGODB_URI = TEST_MONGODB_URI;
      let httpServer;
      let io;

      try {
        await connectDB();
        assert.equal(mongoose.connection.readyState, 1);

        httpServer = http.createServer(app);
        io = initializeSocket(httpServer, getAllowedOrigins());
        await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
        assert.equal(httpServer.listening, true);

        await new Promise((resolve) => io.close(resolve));
        if (httpServer.listening) {
          await new Promise((resolve) => httpServer.close(resolve));
        }
        await disconnectDB();

        assert.equal(httpServer.listening, false);
        assert.equal(mongoose.connection.readyState, 0);
      } finally {
        if (io) {
          await new Promise((resolve) => io.close(() => resolve()));
        }
        if (httpServer?.listening) {
          await new Promise((resolve) => httpServer.close(() => resolve()));
        }
        await disconnectDB();
        process.env.MONGODB_URI = prevUri;
      }
    });
  });

  describe('All nine Mongoose models and cross-model relationships', () => {
    before(async () => {
      await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      await safeClearCollections(ALL_MODELS);
      await Promise.all(ALL_MODELS.map((Model) => Model.init()));
    });

    beforeEach(async () => {
      await safeClearCollections(ALL_MODELS);
    });

    after(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          await safeClearCollections(ALL_MODELS);
        }
      } finally {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect();
        }
      }
    });

    it('initializes all 9 model schemas and indexes in MongoDB', async () => {
      assert.equal(ALL_MODELS.length, 9);
      const indexCounts = await Promise.all(
        ALL_MODELS.map(async (Model) => (await Model.collection.indexes()).length)
      );
      for (const count of indexCounts) {
        assert.ok(count >= 2, 'Expected _id index plus schema-defined indexes');
      }
    });

    it('persists and populates relationships consistently across all 9 models', async () => {
      const [salesRep, marketingMgr] = await Promise.all([
        User.create({
          name: 'Priya Sharma',
          email: 'priya@marketpulse.test',
          password: 'placeholder-password-hash',
          role: 'Sales Representative',
        }),
        User.create({
          name: 'Arjun Rao',
          email: 'arjun@marketpulse.test',
          password: 'placeholder-password-hash',
          role: 'Marketing Manager',
        }),
      ]);

      const company = await Company.create({
        name: 'Aurum Jewels Pvt Ltd',
        industry: 'Jewellery',
        location: 'Jaipur, India',
        companySize: 'Medium',
        status: 'Prospect',
        intentScore: 75,
        intentClassification: 'High Intent',
      });

      const contact = await Contact.create({
        firstName: 'Kavita',
        lastName: 'Joshi',
        email: 'kavita@aurum.test',
        companyId: company._id,
      });

      const lead = await Lead.create({
        title: 'Multi-store ERP Deployment',
        companyId: company._id,
        contactId: contact._id,
        assignedTo: salesRep._id,
        status: 'Qualified',
        estimatedValue: 45000,
      });

      const activity = await Activity.create({
        companyId: company._id,
        visitorId: 'vis-aurum-1',
        eventType: 'pricing_page_visit',
        page: '/pricing',
        sessionId: 'sess-aurum-1',
        idempotencyKey: 'evt-aurum-001',
      });

      const campaign = await Campaign.create({
        name: 'High-Intent Jewellery Q2',
        targetIndustry: 'Jewellery',
        targetLocation: 'India',
        minimumIntentScore: 60,
        status: 'Active',
        createdBy: marketingMgr._id,
      });

      const campaignAccount = await CampaignAccount.create({
        campaignId: campaign._id,
        companyId: company._id,
      });

      const task = await Task.create({
        title: 'Follow up with Aurum Jewels',
        assignedTo: salesRep._id,
        companyId: company._id,
        leadId: lead._id,
        dueDate: new Date('2026-04-01T10:00:00Z'),
        status: 'Pending',
      });

      const notification = await Notification.create({
        userId: salesRep._id,
        message: 'Aurum Jewels reached High Intent',
        type: 'high_intent',
      });

      const populatedLead = await Lead.findById(lead._id)
        .populate('companyId')
        .populate('contactId')
        .populate('assignedTo');
      assert.equal(populatedLead.companyId.name, 'Aurum Jewels Pvt Ltd');
      assert.equal(populatedLead.contactId.email, 'kavita@aurum.test');
      assert.equal(populatedLead.assignedTo.email, 'priya@marketpulse.test');

      const populatedActivity = await Activity.findById(activity._id).populate('companyId');
      assert.equal(populatedActivity.companyId.name, 'Aurum Jewels Pvt Ltd');

      const populatedCampaignAccount = await CampaignAccount.findById(
        campaignAccount._id
      )
        .populate('campaignId')
        .populate('companyId');
      assert.equal(
        populatedCampaignAccount.campaignId.name,
        'High-Intent Jewellery Q2'
      );
      assert.equal(populatedCampaignAccount.companyId.name, 'Aurum Jewels Pvt Ltd');

      const populatedTask = await Task.findById(task._id)
        .populate('assignedTo')
        .populate('companyId')
        .populate('leadId');
      assert.equal(populatedTask.assignedTo.name, 'Priya Sharma');
      assert.equal(populatedTask.companyId.name, 'Aurum Jewels Pvt Ltd');
      assert.equal(populatedTask.leadId.title, 'Multi-store ERP Deployment');

      const populatedNotification = await Notification.findById(
        notification._id
      ).populate('userId');
      assert.equal(populatedNotification.userId.name, 'Priya Sharma');
      assert.equal(populatedNotification.isRead, false);
    });
  });
});
