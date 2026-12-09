import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Company from '../models/Company.js';
import {
  assertSafeTestConnection,
  assertSafeTestDatabaseName,
  resolveSuiteTestUri,
  safeClearCollections,
} from './helpers/testDb.js';

describe('Test database safety and suite isolation', () => {
  it('rejects normal marketpulse and non-test database names', () => {
    for (const unsafe of [
      'marketpulse',
      'MarketPulse',
      '',
      '   ',
      'admin',
      'local',
      'config',
      'production',
      'marketpulse_dev',
      'contest',
    ]) {
      assert.throws(() => assertSafeTestDatabaseName(unsafe), /Refusing|non-empty/);
    }

    for (const safe of [
      'marketpulse_test',
      'marketpulse_test_phase2c',
      'marketpulse-test-db',
      'test',
    ]) {
      assert.equal(assertSafeTestDatabaseName(safe), safe);
    }
  });

  it('derives distinct suite-specific URIs even when a shared TEST_MONGODB_URI is supplied', () => {
    assert.throws(
      () => resolveSuiteTestUri('phase2c', 'mongodb://127.0.0.1:27017/marketpulse'),
      /Refusing destructive test operation/
    );
    assert.throws(
      () => resolveSuiteTestUri('phase2c', 'mongodb://127.0.0.1:27017/'),
      /non-empty/
    );

    const sharedUri = 'mongodb://127.0.0.1:27017/marketpulse_test?retryWrites=true';
    const uri2c = resolveSuiteTestUri('phase2c', sharedUri);
    const uri2d = resolveSuiteTestUri('phase2d', sharedUri);
    const uri2e = resolveSuiteTestUri('phase2e', sharedUri);

    assert.equal(
      uri2c,
      'mongodb://127.0.0.1:27017/marketpulse_test_phase2c?retryWrites=true'
    );
    assert.equal(
      uri2d,
      'mongodb://127.0.0.1:27017/marketpulse_test_phase2d?retryWrites=true'
    );
    assert.equal(
      uri2e,
      'mongodb://127.0.0.1:27017/marketpulse_test_phase2e?retryWrites=true'
    );
    assert.equal(new Set([uri2c, uri2d, uri2e]).size, 3);

    // Even if TEST_MONGODB_URI already contains a suite suffix, other suites stay isolated
    const preSuffixed = 'mongodb://127.0.0.1:27017/marketpulse_test_phase2c';
    assert.notEqual(
      resolveSuiteTestUri('phase2c', preSuffixed),
      resolveSuiteTestUri('phase2d', preSuffixed)
    );
    assert.notEqual(
      resolveSuiteTestUri('phase2d', preSuffixed),
      resolveSuiteTestUri('phase2e', preSuffixed)
    );
  });

  it('refuses destructive cleanup when connected to marketpulse or inactive connection', async () => {
    const unsafeConn = { readyState: 1, name: 'marketpulse' };
    const safeConn = { readyState: 1, name: 'marketpulse_test_unit' };

    let deleteCalled = false;
    const mockModel = {
      modelName: 'MockModel',
      db: safeConn,
      deleteMany: async () => {
        deleteCalled = true;
      },
    };

    await assert.rejects(
      safeClearCollections([mockModel], unsafeConn),
      /Refusing destructive test operation/
    );
    assert.equal(deleteCalled, false);

    assert.throws(
      () => assertSafeTestConnection({ readyState: 0, name: 'marketpulse_test' }),
      /active Mongoose connection/
    );

    await safeClearCollections([mockModel], safeConn);
    assert.equal(deleteCalled, true);
  });

  it('rejects models attached to a different connection before calling deleteMany', async () => {
    const verifiedConn = { readyState: 1, name: 'marketpulse_test_verified' };
    const otherConn = { readyState: 1, name: 'marketpulse' };

    let validDeleteCount = 0;
    let foreignDeleteCount = 0;

    const validModel = {
      modelName: 'ValidModel',
      db: verifiedConn,
      deleteMany: async () => {
        validDeleteCount += 1;
      },
    };
    const foreignModel = {
      modelName: 'ForeignModel',
      db: otherConn,
      deleteMany: async () => {
        foreignDeleteCount += 1;
      },
    };

    await assert.rejects(
      safeClearCollections([validModel, foreignModel], verifiedConn),
      /does not belong to the verified test connection/
    );
    assert.equal(validDeleteCount, 0);
    assert.equal(foreignDeleteCount, 0);

    await safeClearCollections([validModel], verifiedConn);
    assert.equal(validDeleteCount, 1);
    assert.equal(foreignDeleteCount, 0);
  });

  it('keeps suite databases isolated under concurrent cleanup with shared TEST_MONGODB_URI', async () => {
    const sharedBase = 'mongodb://127.0.0.1:27017/marketpulse_test';
    const connA = mongoose.createConnection(
      resolveSuiteTestUri('isolation_a', sharedBase),
      { serverSelectionTimeoutMS: 5000 }
    );
    const connB = mongoose.createConnection(
      resolveSuiteTestUri('isolation_b', sharedBase),
      { serverSelectionTimeoutMS: 5000 }
    );

    try {
      await Promise.all([connA.asPromise(), connB.asPromise()]);
      assert.notEqual(connA.name, connB.name);

      const CompanyA = connA.model('Company', Company.schema);
      const CompanyB = connB.model('Company', Company.schema);

      await safeClearCollections([CompanyA], connA);
      await safeClearCollections([CompanyB], connB);

      await CompanyA.create({ name: 'Suite A Isolated Account' });
      await CompanyB.create({ name: 'Suite B Isolated Account' });

      // Clearing Suite B must never remove Suite A's record
      await safeClearCollections([CompanyB], connB);

      const remainingInA = await CompanyA.countDocuments({});
      const remainingInB = await CompanyB.countDocuments({});
      assert.equal(remainingInA, 1);
      assert.equal(remainingInB, 0);

      await safeClearCollections([CompanyA], connA);
    } finally {
      await Promise.all([
        connA.readyState !== 0 ? connA.close() : Promise.resolve(),
        connB.readyState !== 0 ? connB.close() : Promise.resolve(),
      ]);
    }
  });
});
