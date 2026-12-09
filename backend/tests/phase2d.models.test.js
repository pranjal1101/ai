import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Activity from '../models/Activity.js';
import Campaign from '../models/Campaign.js';
import CampaignAccount from '../models/CampaignAccount.js';
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';

const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/marketpulse_test_phase2d';

async function clearPhase2DCollections() {
  await Promise.all([
    Activity.deleteMany({}),
    Campaign.deleteMany({}),
    CampaignAccount.deleteMany({}),
    Task.deleteMany({}),
    Notification.deleteMany({}),
  ]);
}

function hasIndexSpec(indexes, expectedKeys) {
  return indexes.some(([spec]) =>
    Object.entries(expectedKeys).every(([k, v]) => spec[k] === v)
  );
}

describe('Phase 2D remaining Mongoose models', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await clearPhase2DCollections();
    await Promise.all([
      Activity.init(),
      Campaign.init(),
      CampaignAccount.init(),
      Task.init(),
      Notification.init(),
    ]);
  });

  beforeEach(async () => {
    await clearPhase2DCollections();
  });

  after(async () => {
    try {
      if (mongoose.connection.readyState === 1) {
        await clearPhase2DCollections();
      }
    } finally {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });

  describe('Activity model', () => {
    it('validates required fields and data types', async () => {
      const empty = new Activity({});
      await assert.rejects(empty.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.companyId);
        assert.ok(err.errors.visitorId);
        assert.ok(err.errors.eventType);
        return true;
      });

      const invalid = new Activity({
        companyId: 'invalid-id',
        visitorId: 'vis-1',
        eventType: 'pricing_page_visit',
        timestamp: 'not-a-date',
      });
      await assert.rejects(invalid.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.companyId);
        assert.ok(err.errors.timestamp);
        return true;
      });

      assert.equal(Activity.schema.path('companyId').options.ref, 'Company');
    });

    it('creates valid activity documents, manages timestamps, and enforces optional unique idempotencyKey', async () => {
      const companyId = new mongoose.Types.ObjectId();

      const withoutKeyA = await Activity.create({
        companyId,
        visitorId: 'visitor-1',
        eventType: 'homepage_visit',
        page: '/',
        sessionId: 'sess-1',
        eventMetadata: { referrer: 'direct' },
      });
      assert.ok(withoutKeyA.timestamp instanceof Date);
      assert.ok(withoutKeyA.createdAt instanceof Date);
      assert.ok(withoutKeyA.updatedAt instanceof Date);
      assert.equal(withoutKeyA.eventMetadata.referrer, 'direct');

      // Optional / null / empty idempotencyKey values must not collide
      const withoutKeyB = await Activity.create({
        companyId,
        visitorId: 'visitor-2',
        eventType: 'product_page_visit',
        idempotencyKey: null,
      });
      const withoutKeyC = await Activity.create({
        companyId,
        visitorId: 'visitor-3',
        eventType: 'brochure_download',
        idempotencyKey: '   ',
      });
      assert.ok(withoutKeyB._id);
      assert.ok(withoutKeyC._id);

      await Activity.create({
        companyId,
        visitorId: 'visitor-4',
        eventType: 'pricing_page_visit',
        idempotencyKey: 'evt-unique-001',
      });

      await assert.rejects(
        Activity.create({
          companyId,
          visitorId: 'visitor-4',
          eventType: 'pricing_page_visit',
          idempotencyKey: 'evt-unique-001',
        }),
        (err) => err.code === 11000
      );
    });

    it('declares compound companyId+timestamp and unique partial idempotencyKey indexes', async () => {
      const schemaIndexes = Activity.schema.indexes();
      assert.ok(hasIndexSpec(schemaIndexes, { companyId: 1, timestamp: -1 }));

      const idemIdx = schemaIndexes.find(
        ([spec]) => spec.idempotencyKey === 1
      );
      assert.ok(idemIdx);
      assert.equal(idemIdx[1].unique, true);
      assert.deepEqual(idemIdx[1].partialFilterExpression, {
        idempotencyKey: { $type: 'string' },
      });

      const dbIndexes = await Activity.collection.indexes();
      assert.ok(
        dbIndexes.some(
          (idx) => idx.key?.companyId === 1 && idx.key?.timestamp === -1
        )
      );
      assert.ok(
        dbIndexes.some(
          (idx) => idx.key?.idempotencyKey === 1 && idx.unique === true
        )
      );
    });
  });

  describe('Campaign model', () => {
    it('validates required fields, data types, refs, indexes, and creation', async () => {
      const empty = new Campaign({});
      await assert.rejects(empty.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.name);
        assert.ok(err.errors.createdBy);
        return true;
      });

      const invalid = new Campaign({
        name: 'Q1 Outreach',
        createdBy: 'bad-user-id',
        minimumIntentScore: 120,
        startDate: 'not-a-date',
      });
      await assert.rejects(invalid.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.createdBy);
        assert.ok(err.errors.minimumIntentScore);
        assert.ok(err.errors.startDate);
        return true;
      });

      assert.equal(Campaign.schema.path('createdBy').options.ref, 'User');

      const creatorId = new mongoose.Types.ObjectId();
      const campaign = await Campaign.create({
        name: '  Jewellery High-Intent Q1  ',
        description: 'Target high-intent jewellery accounts',
        targetIndustry: 'Jewellery',
        targetLocation: 'India',
        minimumIntentScore: 60,
        startDate: new Date('2026-01-01T00:00:00Z'),
        endDate: new Date('2026-03-31T00:00:00Z'),
        status: 'Active',
        createdBy: creatorId,
      });

      assert.equal(campaign.name, 'Jewellery High-Intent Q1');
      assert.equal(String(campaign.createdBy), String(creatorId));
      assert.ok(campaign.createdAt instanceof Date);
      assert.ok(campaign.updatedAt instanceof Date);

      const schemaIndexes = Campaign.schema.indexes();
      assert.ok(hasIndexSpec(schemaIndexes, { status: 1 }));
      assert.ok(hasIndexSpec(schemaIndexes, { createdBy: 1 }));
    });
  });

  describe('CampaignAccount model', () => {
    it('validates required refs, compound unique index, and document creation', async () => {
      const empty = new CampaignAccount({});
      await assert.rejects(empty.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.campaignId);
        assert.ok(err.errors.companyId);
        return true;
      });

      const invalid = new CampaignAccount({
        campaignId: 'bad-campaign-id',
        companyId: 'bad-company-id',
      });
      await assert.rejects(invalid.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.campaignId);
        assert.ok(err.errors.companyId);
        return true;
      });

      assert.equal(
        CampaignAccount.schema.path('campaignId').options.ref,
        'Campaign'
      );
      assert.equal(
        CampaignAccount.schema.path('companyId').options.ref,
        'Company'
      );

      const campaignId = new mongoose.Types.ObjectId();
      const companyIdA = new mongoose.Types.ObjectId();
      const companyIdB = new mongoose.Types.ObjectId();

      const assocA = await CampaignAccount.create({
        campaignId,
        companyId: companyIdA,
      });
      const assocB = await CampaignAccount.create({
        campaignId,
        companyId: companyIdB,
      });
      assert.ok(assocA.createdAt instanceof Date);
      assert.ok(assocB._id);

      await assert.rejects(
        CampaignAccount.create({ campaignId, companyId: companyIdA }),
        (err) => err.code === 11000
      );

      const schemaIndexes = CampaignAccount.schema.indexes();
      const compoundIdx = schemaIndexes.find(
        ([spec]) => spec.campaignId === 1 && spec.companyId === 1
      );
      assert.ok(compoundIdx);
      assert.equal(compoundIdx[1].unique, true);

      const dbIndexes = await CampaignAccount.collection.indexes();
      assert.ok(
        dbIndexes.some(
          (idx) =>
            idx.key?.campaignId === 1 &&
            idx.key?.companyId === 1 &&
            idx.unique === true
        )
      );
    });
  });

  describe('Task model', () => {
    it('validates required fields, types, refs, indexes, and creation', async () => {
      const empty = new Task({});
      await assert.rejects(empty.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.title);
        assert.ok(err.errors.assignedTo);
        return true;
      });

      const invalid = new Task({
        title: 'Follow up',
        assignedTo: 'bad-user-id',
        companyId: 'bad-company-id',
        leadId: 'bad-lead-id',
        dueDate: 'not-a-date',
      });
      await assert.rejects(invalid.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.assignedTo);
        assert.ok(err.errors.companyId);
        assert.ok(err.errors.leadId);
        assert.ok(err.errors.dueDate);
        return true;
      });

      assert.equal(Task.schema.path('assignedTo').options.ref, 'User');
      assert.equal(Task.schema.path('companyId').options.ref, 'Company');
      assert.equal(Task.schema.path('leadId').options.ref, 'Lead');

      const task = await Task.create({
        title: '  Schedule pricing call  ',
        description: 'Follow up on pricing page activity',
        assignedTo: new mongoose.Types.ObjectId(),
        companyId: new mongoose.Types.ObjectId(),
        leadId: new mongoose.Types.ObjectId(),
        dueDate: new Date('2026-02-15T10:00:00Z'),
        status: 'Pending',
      });

      assert.equal(task.title, 'Schedule pricing call');
      assert.ok(task.createdAt instanceof Date);
      assert.ok(task.updatedAt instanceof Date);

      const schemaIndexes = Task.schema.indexes();
      assert.ok(hasIndexSpec(schemaIndexes, { assignedTo: 1 }));
      assert.ok(hasIndexSpec(schemaIndexes, { dueDate: 1 }));
      assert.ok(hasIndexSpec(schemaIndexes, { status: 1 }));
    });
  });

  describe('Notification model', () => {
    it('validates required fields, types, refs, timestamps, indexes, and creation', async () => {
      const empty = new Notification({});
      await assert.rejects(empty.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.userId);
        assert.ok(err.errors.message);
        assert.ok(err.errors.type);
        return true;
      });

      const invalid = new Notification({
        userId: 'bad-user-id',
        message: 'High intent detected',
        type: 'high_intent',
        isRead: 'not-a-boolean',
      });
      await assert.rejects(invalid.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.userId);
        assert.ok(err.errors.isRead);
        return true;
      });

      assert.equal(Notification.schema.path('userId').options.ref, 'User');

      const userId = new mongoose.Types.ObjectId();
      const notification = await Notification.create({
        userId,
        message: '  Company reached High Intent  ',
        type: 'high_intent',
      });

      assert.equal(notification.message, 'Company reached High Intent');
      assert.equal(notification.isRead, false);
      assert.ok(notification.createdAt instanceof Date);
      assert.ok(notification.updatedAt instanceof Date);

      const schemaIndexes = Notification.schema.indexes();
      assert.ok(hasIndexSpec(schemaIndexes, { userId: 1 }));
      assert.ok(hasIndexSpec(schemaIndexes, { isRead: 1 }));
      assert.ok(hasIndexSpec(schemaIndexes, { createdAt: -1 }));
    });
  });
});
