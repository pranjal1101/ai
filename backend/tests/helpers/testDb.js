import mongoose from 'mongoose';

export const DEFAULT_TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017/marketpulse_test';

const RESERVED_NON_TEST_DBS = new Set([
  'marketpulse',
  'admin',
  'local',
  'config',
  'production',
  'prod',
  'development',
  'dev',
  'staging',
]);

const TEST_DB_TOKEN_REGEX = /(?:^|[_-])test(?:$|[_-])/i;
const SUITE_ID_REGEX = /^[a-z0-9_-]+$/i;
const MONGO_URI_REGEX = /^(mongodb(?:\+srv)?:\/\/[^/?#]+)(?:\/([^?#]*))?(\?[^#]*)?$/i;

/**
 * Verify that a database name clearly identifies a dedicated test database
 * and is never the normal `marketpulse` or system database.
 */
export function assertSafeTestDatabaseName(dbName) {
  if (typeof dbName !== 'string' || dbName.trim() === '') {
    throw new Error('Test database name must be a non-empty string');
  }

  const normalized = dbName.trim();
  const lower = normalized.toLowerCase();

  if (RESERVED_NON_TEST_DBS.has(lower) || !TEST_DB_TOKEN_REGEX.test(normalized)) {
    throw new Error(
      `Refusing destructive test operation on non-test database "${normalized}". ` +
        'Database name must include a dedicated "test" token (for example, "marketpulse_test").'
    );
  }

  return normalized;
}

/**
 * Derive an isolated, suite-specific test MongoDB URI from TEST_MONGODB_URI (or the default test URI).
 */
export function resolveSuiteTestUri(suiteId, baseUri = process.env.TEST_MONGODB_URI) {
  if (typeof suiteId !== 'string' || !SUITE_ID_REGEX.test(suiteId.trim())) {
    throw new Error('suiteId must be a non-empty alphanumeric/hyphen/underscore identifier');
  }

  const normalizedSuite = suiteId.trim();
  const rawUri = (baseUri && baseUri.trim()) || DEFAULT_TEST_MONGODB_URI;
  const match = MONGO_URI_REGEX.exec(rawUri);

  if (!match) {
    throw new Error('TEST_MONGODB_URI must be a valid mongodb:// or mongodb+srv:// URI');
  }

  const [, prefix, rawDbName = '', query = ''] = match;
  const baseDbName = assertSafeTestDatabaseName(rawDbName);
  const suffix = `_${normalizedSuite}`;
  const suiteDbName = baseDbName.endsWith(suffix)
    ? baseDbName
    : `${baseDbName}${suffix}`;

  assertSafeTestDatabaseName(suiteDbName);

  return `${prefix}/${suiteDbName}${query}`;
}

/**
 * Verify that an active Mongoose connection points to a dedicated test database before cleanup.
 */
export function assertSafeTestConnection(connection = mongoose.connection) {
  if (!connection || connection.readyState !== 1) {
    throw new Error('Cannot perform test cleanup without an active Mongoose connection');
  }

  return assertSafeTestDatabaseName(connection.name);
}

/**
 * Safely clear only the specified Mongoose model collections on a verified dedicated test database.
 * Never drops an entire database.
 */
export async function safeClearCollections(models, connection = mongoose.connection) {
  assertSafeTestConnection(connection);

  if (!Array.isArray(models) || models.length === 0) {
    throw new Error('safeClearCollections requires a non-empty array of Mongoose models');
  }

  for (const Model of models) {
    if (!Model || Model.db !== connection) {
      throw new Error(
        `Refusing destructive test cleanup: model "${Model?.modelName || 'unknown'}" does not belong to the verified test connection "${connection.name}"`
      );
    }
  }

  await Promise.all(models.map((Model) => Model.deleteMany({})));
}
