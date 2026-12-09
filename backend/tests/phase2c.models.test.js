import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../models/User.js';
import Company, { INTENT_CLASSIFICATIONS } from '../models/Company.js';
import Contact from '../models/Contact.js';
import Lead from '../models/Lead.js';

const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/marketpulse_test_phase2c';

function hasIndexKey(indexes, field) {
  return indexes.some(
    ([spec]) => Object.prototype.hasOwnProperty.call(spec, field)
  );
}

async function clearTestCollections() {
  await Promise.all([
    User.deleteMany({}),
    Company.deleteMany({}),
    Contact.deleteMany({}),
    Lead.deleteMany({}),
  ]);
}

describe('Phase 2C initial Mongoose models', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await clearTestCollections();
    await Promise.all([
      User.init(),
      Company.init(),
      Contact.init(),
      Lead.init(),
    ]);
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  after(async () => {
    try {
      if (mongoose.connection.readyState === 1) {
        await clearTestCollections();
      }
    } finally {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });

  describe('User model', () => {
    it('validates required fields and valid roles', async () => {
      const emptyUser = new User({});
      await assert.rejects(emptyUser.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.name);
        assert.ok(err.errors.email);
        assert.ok(err.errors.password);
        assert.ok(err.errors.role);
        return true;
      });

      const invalidRoleUser = new User({
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'placeholder-value',
        role: 'SuperAdmin',
      });
      await assert.rejects(invalidRoleUser.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.role);
        return true;
      });

      for (const role of USER_ROLES) {
        const validUser = new User({
          name: `User ${role}`,
          email: `${role.toLowerCase().replace(/\s+/g, '.')}@example.com`,
          password: 'placeholder-value',
          role,
        });
        await validUser.validate();
      }
    });

    it('normalizes email and enforces unique email index in MongoDB', async () => {
      const created = await User.create({
        name: '  Alice Smith  ',
        email: '  Alice.Smith@Example.COM ',
        password: 'placeholder-value',
        role: 'Admin',
      });

      assert.equal(created.name, 'Alice Smith');
      assert.equal(created.email, 'alice.smith@example.com');
      assert.equal(created.isActive, true);
      assert.ok(created.createdAt instanceof Date);
      assert.ok(created.updatedAt instanceof Date);

      const queried = await User.findById(created._id);
      assert.equal(queried.password, undefined);

      await assert.rejects(
        User.create({
          name: 'Alice Duplicate',
          email: 'alice.smith@example.com',
          password: 'placeholder-value',
          role: 'Sales Manager',
        }),
        (err) => err.code === 11000
      );
    });

    it('defines required indexes for email (unique) and role', async () => {
      const schemaIndexes = User.schema.indexes();
      assert.ok(hasIndexKey(schemaIndexes, 'email'));
      assert.ok(hasIndexKey(schemaIndexes, 'role'));

      const dbIndexes = await User.collection.indexes();
      const emailIdx = dbIndexes.find((idx) => idx.key?.email === 1);
      const roleIdx = dbIndexes.find((idx) => idx.key?.role === 1);
      assert.ok(emailIdx && emailIdx.unique === true);
      assert.ok(roleIdx);
    });
  });

  describe('Company model', () => {
    it('validates required name, numeric constraints, and intent classification enum', async () => {
      const missingName = new Company({});
      await assert.rejects(missingName.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.name);
        return true;
      });

      const invalidData = new Company({
        name: 'Acme Corp',
        employeeCount: 'not-a-number',
        intentScore: 150,
        intentClassification: 'High',
      });
      await assert.rejects(invalidData.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.employeeCount);
        assert.ok(err.errors.intentScore);
        assert.ok(err.errors.intentClassification);
        return true;
      });

      for (const classification of INTENT_CLASSIFICATIONS) {
        const company = new Company({
          name: 'Acme Corp',
          intentClassification: classification,
        });
        await company.validate();
      }
    });

    it('creates valid company documents with defaults and defines architecture indexes', async () => {
      const company = await Company.create({
        name: '  BlueRidge Jewellery  ',
        website: 'https://blueridge.example.com',
        industry: 'Jewellery',
        location: 'Mumbai, India',
        employeeCount: 120,
        annualRevenue: 5000000,
        companySize: 'Medium',
        status: 'Prospect',
      });

      assert.equal(company.name, 'BlueRidge Jewellery');
      assert.equal(company.intentScore, 0);
      assert.equal(company.intentClassification, 'Low Intent');
      assert.ok(company.createdAt instanceof Date);

      const schemaIndexes = Company.schema.indexes();
      for (const field of ['name', 'industry', 'location', 'intentScore', 'status']) {
        assert.ok(hasIndexKey(schemaIndexes, field), `Missing index for ${field}`);
      }
    });
  });

  describe('Contact model', () => {
    it('validates required fields, email normalization, invalid ObjectId, and company reference', async () => {
      const missingFields = new Contact({});
      await assert.rejects(missingFields.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.firstName);
        assert.ok(err.errors.lastName);
        assert.ok(err.errors.email);
        assert.ok(err.errors.companyId);
        return true;
      });

      const badRef = new Contact({
        firstName: 'Rohan',
        lastName: 'Mehta',
        email: 'rohan@example.com',
        companyId: 'invalid-object-id',
      });
      await assert.rejects(badRef.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.companyId);
        return true;
      });

      const company = await Company.create({ name: 'Apex Traders' });
      const contact = await Contact.create({
        firstName: '  Rohan ',
        lastName: ' Mehta ',
        email: '  Rohan.Mehta@Apex.COM ',
        phone: '+91-9876543210',
        designation: 'Procurement Head',
        companyId: company._id,
      });

      assert.equal(contact.firstName, 'Rohan');
      assert.equal(contact.lastName, 'Mehta');
      assert.equal(contact.email, 'rohan.mehta@apex.com');
      assert.equal(String(contact.companyId), String(company._id));

      const populated = await Contact.findById(contact._id).populate('companyId');
      assert.equal(populated.companyId.name, 'Apex Traders');

      const schemaIndexes = Contact.schema.indexes();
      assert.ok(hasIndexKey(schemaIndexes, 'companyId'));
      assert.ok(hasIndexKey(schemaIndexes, 'email'));
    });
  });

  describe('Lead model', () => {
    it('validates required fields, data types, ObjectId refs, indexes, and creation', async () => {
      const missingFields = new Lead({});
      await assert.rejects(missingFields.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.title);
        assert.ok(err.errors.companyId);
        return true;
      });

      const invalidTypes = new Lead({
        title: 'Enterprise ERP Deal',
        companyId: 'bad-company-id',
        contactId: 'bad-contact-id',
        assignedTo: 'bad-user-id',
        estimatedValue: -100,
      });
      await assert.rejects(invalidTypes.validate(), (err) => {
        assert.equal(err.name, 'ValidationError');
        assert.ok(err.errors.companyId);
        assert.ok(err.errors.contactId);
        assert.ok(err.errors.assignedTo);
        assert.ok(err.errors.estimatedValue);
        return true;
      });

      const [rep, company] = await Promise.all([
        User.create({
          name: 'Sales Rep',
          email: 'rep@example.com',
          password: 'placeholder-value',
          role: 'Sales Representative',
        }),
        Company.create({ name: 'Kiran Exports' }),
      ]);

      const contact = await Contact.create({
        firstName: 'Neha',
        lastName: 'Patel',
        email: 'neha@kiran.com',
        companyId: company._id,
      });

      const lead = await Lead.create({
        title: '  Q4 CRM Expansion  ',
        companyId: company._id,
        contactId: contact._id,
        assignedTo: rep._id,
        status: 'New',
        estimatedValue: 25000,
        notes: 'Initial discovery scheduled',
      });

      assert.equal(lead.title, 'Q4 CRM Expansion');
      assert.equal(lead.estimatedValue, 25000);
      assert.ok(lead.createdAt instanceof Date);

      const populated = await Lead.findById(lead._id)
        .populate('companyId')
        .populate('contactId')
        .populate('assignedTo');
      assert.equal(populated.companyId.name, 'Kiran Exports');
      assert.equal(populated.contactId.email, 'neha@kiran.com');
      assert.equal(populated.assignedTo.role, 'Sales Representative');

      const schemaIndexes = Lead.schema.indexes();
      assert.ok(hasIndexKey(schemaIndexes, 'companyId'));
      assert.ok(hasIndexKey(schemaIndexes, 'assignedTo'));
      assert.ok(hasIndexKey(schemaIndexes, 'status'));
    });
  });
});
