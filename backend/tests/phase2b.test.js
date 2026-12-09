import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import app from '../app.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { notFoundHandler, errorHandler } from '../middleware/errorMiddleware.js';
import { validateRequest, validateObjectId } from '../middleware/validateMiddleware.js';

function createTestServer(expressApp) {
  return new Promise((resolve) => {
    const server = http.createServer(expressApp);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

function createHarnessApp() {
  const harness = express();
  harness.use(express.json());

  harness.get('/test/success', (_req, res) =>
    sendSuccess(res, { statusCode: 201, message: 'Created', data: { id: '123' } })
  );

  harness.get(
    '/test/api-error-500',
    asyncHandler(async () => {
      throw new ApiError(
        500,
        'Sensitive DB host 10.0.0.5 password=secret',
        'INTERNAL_SERVER_ERROR',
        { host: '10.0.0.5' }
      );
    })
  );

  harness.get(
    '/test/unexpected-500',
    asyncHandler(async () => {
      throw new Error('Unexpected database credentials leak mongodb://admin:pw@host/db');
    })
  );

  harness.get(
    '/test/api-error-422',
    asyncHandler(async () => {
      throw new ApiError(422, 'Business rule failed', 'UNPROCESSABLE', [
        { field: 'status', message: 'Invalid transition' },
      ]);
    })
  );

  harness.post(
    '/test/validate/:id',
    validateObjectId('id'),
    validateRequest({
      query: { page: { required: false, type: 'number', min: 1 } },
      body: {
        name: { required: true, type: 'string', minLength: 2 },
        email: { required: true, type: 'email' },
      },
    }),
    (req, res) => sendSuccess(res, { message: 'Valid', data: { id: req.params.id } })
  );

  harness.get('/test/mongoose-validation', (_req, _res, next) => {
    const err = new mongoose.Error.ValidationError();
    err.addError(
      'email',
      new mongoose.Error.ValidatorError({ path: 'email', message: 'Email is required' })
    );
    next(err);
  });

  harness.get('/test/mongoose-cast', (_req, _res, next) => {
    next(new mongoose.Error.CastError('ObjectId', 'bad-id', 'companyId'));
  });

  harness.get('/test/duplicate-key', (_req, _res, next) => {
    const err = new Error('E11000 duplicate key error');
    err.code = 11000;
    err.keyPattern = { email: 1 };
    err.keyValue = { email: 'user@example.com' };
    next(err);
  });

  harness.use(notFoundHandler);
  harness.use(errorHandler);
  return harness;
}

describe('Phase 2B backend infrastructure', () => {
  const originalEnv = process.env.NODE_ENV;
  let activeServer = null;

  afterEach(async () => {
    process.env.NODE_ENV = originalEnv;
    if (activeServer) {
      await activeServer.close();
      activeServer = null;
    }
  });

  it('preserves exact M1 GET /api/health response', async () => {
    activeServer = await createTestServer(app);
    const res = await fetch(`${activeServer.baseUrl}/api/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.deepEqual(body, {
      success: true,
      message: 'MarketPulse backend is running',
      data: { status: 'healthy' },
    });
  });

  it('hides sensitive ApiError(500) and unexpected 5xx messages, details, and stack in production', async () => {
    process.env.NODE_ENV = 'production';
    activeServer = await createTestServer(createHarnessApp());

    const api500Res = await fetch(`${activeServer.baseUrl}/test/api-error-500`);
    const api500Body = await api500Res.json();
    assert.equal(api500Res.status, 500);
    assert.deepEqual(api500Body, {
      success: false,
      message: 'Internal server error',
      error: { code: 'INTERNAL_SERVER_ERROR' },
    });

    const raw500Res = await fetch(`${activeServer.baseUrl}/test/unexpected-500`);
    const raw500Body = await raw500Res.json();
    assert.equal(raw500Res.status, 500);
    assert.deepEqual(raw500Body, {
      success: false,
      message: 'Internal server error',
      error: { code: 'INTERNAL_SERVER_ERROR' },
    });
  });

  it('preserves useful 4xx client messages and omits stack traces in production', async () => {
    process.env.NODE_ENV = 'production';
    activeServer = await createTestServer(createHarnessApp());

    const r422 = await fetch(`${activeServer.baseUrl}/test/api-error-422`);
    const b422 = await r422.json();
    assert.equal(r422.status, 422);
    assert.equal(b422.message, 'Business rule failed');
    assert.equal(b422.error.code, 'UNPROCESSABLE');
    assert.equal(b422.error.details.length, 1);
    assert.equal(b422.error.stack, undefined);

    const rBadJson = await fetch(
      `${activeServer.baseUrl}/test/validate/507f1f77bcf86cd799439011`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid',
      }
    );
    const bBadJson = await rBadJson.json();
    assert.equal(rBadJson.status, 400);
    assert.equal(bBadJson.message, 'Invalid JSON payload');
    assert.equal(bBadJson.error.code, 'BAD_REQUEST');
    assert.equal(bBadJson.error.stack, undefined);

    const rBadId = await fetch(`${activeServer.baseUrl}/test/validate/not-an-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const bBadId = await rBadId.json();
    assert.equal(rBadId.status, 400);
    assert.equal(bBadId.message, 'Request validation failed');
    assert.equal(bBadId.error.code, 'VALIDATION_ERROR');
    assert.equal(bBadId.error.details[0].field, 'id');
    assert.equal(bBadId.error.stack, undefined);

    const rVal = await fetch(
      `${activeServer.baseUrl}/test/validate/507f1f77bcf86cd799439011?page=0`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'A', email: 'bad' }),
      }
    );
    const bVal = await rVal.json();
    assert.equal(rVal.status, 400);
    assert.equal(bVal.error.code, 'VALIDATION_ERROR');
    assert.equal(bVal.error.details.length, 3);

    const rMongooseVal = await fetch(`${activeServer.baseUrl}/test/mongoose-validation`);
    const bMongooseVal = await rMongooseVal.json();
    assert.equal(rMongooseVal.status, 400);
    assert.equal(bMongooseVal.error.code, 'VALIDATION_ERROR');

    const rMongooseCast = await fetch(`${activeServer.baseUrl}/test/mongoose-cast`);
    const bMongooseCast = await rMongooseCast.json();
    assert.equal(rMongooseCast.status, 400);
    assert.equal(bMongooseCast.message, 'Invalid companyId format');

    const rDup = await fetch(`${activeServer.baseUrl}/test/duplicate-key`);
    const bDup = await rDup.json();
    assert.equal(rDup.status, 409);
    assert.equal(bDup.error.code, 'CONFLICT');
    assert.equal(bDup.message, 'Duplicate value for email');

    const r404 = await fetch(`${activeServer.baseUrl}/test/missing-route`);
    const b404 = await r404.json();
    assert.equal(r404.status, 404);
    assert.equal(b404.error.code, 'NOT_FOUND');
    assert.equal(b404.error.stack, undefined);
  });

  it('returns standardized success responses on valid requests', async () => {
    activeServer = await createTestServer(createHarnessApp());

    const rSuccess = await fetch(`${activeServer.baseUrl}/test/success`);
    const bSuccess = await rSuccess.json();
    assert.equal(rSuccess.status, 201);
    assert.deepEqual(bSuccess, {
      success: true,
      message: 'Created',
      data: { id: '123' },
    });

    const rValid = await fetch(
      `${activeServer.baseUrl}/test/validate/507f1f77bcf86cd799439011?page=1`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Acme', email: 'ops@acme.com' }),
      }
    );
    const bValid = await rValid.json();
    assert.equal(rValid.status, 200);
    assert.equal(bValid.success, true);
    assert.equal(bValid.data.id, '507f1f77bcf86cd799439011');
  });
});
