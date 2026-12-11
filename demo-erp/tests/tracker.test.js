import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createActivityTracker,
  createMemoryStorage,
} from '../src/tracker.js';

function createMockFetch(routes = {}) {
  const calls = [];
  const fetchFn = async (url, options = {}) => {
    calls.push({ url, options });
    const handler = routes[`${options.method || 'GET'} ${url}`];
    if (handler) {
      return handler(url, options);
    }
    return {
      ok: true,
      status: 201,
      async json() {
        return {
          success: true,
          message: 'Activity recorded successfully',
          data: { duplicate: false },
        };
      },
    };
  };
  return { fetchFn, calls };
}

describe('Demo ERP activity tracker integration', () => {
  it('generates persistent visitorId, per-session sessionId, acquires opaque token, and tracks all 6 event types', async () => {
    const localStorage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    const { fetchFn, calls } = createMockFetch({
      'GET http://localhost:5000/api/activities/demo/companies': async () => ({
        ok: true,
        status: 200,
        async json() {
          return {
            success: true,
            data: {
              companies: [
                {
                  demoKey: 'apex-manufacturing',
                  name: 'Apex Precision Manufacturing (Demo)',
                },
              ],
            },
          };
        },
      }),
      'POST http://localhost:5000/api/activities/demo/token': async () => ({
        ok: true,
        status: 200,
        async json() {
          return {
            success: true,
            data: {
              token: 'opaque_server_token_value',
              expiresAt: new Date(Date.now() + 3600_000).toISOString(),
              company: {
                demoKey: 'apex-manufacturing',
                name: 'Apex Precision Manufacturing (Demo)',
              },
            },
          };
        },
      }),
    });

    const tracker = createActivityTracker({
      apiBaseUrl: 'http://localhost:5000/api',
      localStorage,
      sessionStorage,
      fetchFn,
    });

    const ids1 = tracker.ensureIdentifiers();
    assert.ok(ids1.visitorId.startsWith('vis-'));
    assert.ok(ids1.sessionId.startsWith('ses-'));
    assert.equal(ids1.previousSessionId, null);

    const companiesRes = await tracker.fetchDemoCompanies();
    assert.equal(companiesRes.ok, true);
    assert.equal(companiesRes.companies.length, 1);

    const tokenRes = await tracker.selectDemoCompany('apex-manufacturing');
    assert.equal(tokenRes.ok, true);
    assert.equal(tracker.getSelectedCompany().token, 'opaque_server_token_value');

    await tracker.trackPageVisit('homepage_visit', '/', { pageTitle: 'Home' });
    await tracker.trackPageVisit('product_page_visit', '/products', {
      pageTitle: 'Products',
    });
    await tracker.trackPageVisit('pricing_page_visit', '/pricing', {
      pageTitle: 'Pricing',
    });
    await tracker.trackEvent({
      eventType: 'brochure_download',
      page: '/brochure',
      eventMetadata: { asset: 'ApexERP-Enterprise-Brochure.txt' },
    });
    await tracker.trackEvent({
      eventType: 'contact_form_submission',
      page: '/contact',
      eventMetadata: {
        contactName: 'Rohan Kulkarni',
        workEmail: 'rohan@apex.example',
      },
    });

    // Simulate returning visitor in a new browser session (persistent visitorId, new sessionId)
    const freshSessionStorage = createMemoryStorage();
    freshSessionStorage.setItem(
      'mp_demo_company_session',
      sessionStorage.getItem('mp_demo_company_session')
    );

    const returningTracker = createActivityTracker({
      apiBaseUrl: 'http://localhost:5000/api',
      localStorage,
      sessionStorage: freshSessionStorage,
      fetchFn,
    });
    const ids2 = returningTracker.ensureIdentifiers();
    assert.equal(ids2.visitorId, ids1.visitorId);
    assert.notEqual(ids2.sessionId, ids1.sessionId);
    assert.equal(ids2.previousSessionId, ids1.sessionId);

    const repeatRes = await returningTracker.detectAndTrackRepeatedVisit();
    assert.equal(repeatRes.tracked, true);

    const activityPosts = calls
      .filter((c) => c.url.endsWith('/api/activities') && c.options.method === 'POST')
      .map((c) => JSON.parse(c.options.body));

    assert.deepEqual(
      activityPosts.map((p) => p.eventType),
      [
        'homepage_visit',
        'product_page_visit',
        'pricing_page_visit',
        'brochure_download',
        'contact_form_submission',
        'repeated_visit',
      ]
    );

    for (const payload of activityPosts) {
      assert.equal(payload.companyToken, 'opaque_server_token_value');
      assert.equal('companyId' in payload, false);
      assert.equal(payload.visitorId, ids1.visitorId);
      assert.ok(payload.sessionId);
      assert.ok(payload.idempotencyKey);
    }
  });

  it('handles network and HTTP failures gracefully without crashing website interactions', async () => {
    const localStorage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    sessionStorage.setItem(
      'mp_demo_company_session',
      JSON.stringify({
        demoKey: 'apex-manufacturing',
        companyName: 'Apex Precision Manufacturing (Demo)',
        token: 'opaque_token',
      })
    );

    const trackerNetworkDown = createActivityTracker({
      apiBaseUrl: 'http://localhost:5000/api',
      localStorage,
      sessionStorage,
      fetchFn: async () => {
        throw new Error('ECONNREFUSED');
      },
    });

    const netResult = await trackerNetworkDown.trackEvent({
      eventType: 'contact_form_submission',
      page: '/contact',
      eventMetadata: { contactName: 'Test' },
    });
    assert.equal(netResult.tracked, false);
    assert.equal(netResult.reason, 'NETWORK_ERROR');

    const trackerHttpErr = createActivityTracker({
      apiBaseUrl: 'http://localhost:5000/api',
      localStorage,
      sessionStorage,
      fetchFn: async () => ({
        ok: false,
        status: 401,
        async json() {
          return {
            success: false,
            message: 'Company activity token has expired',
            error: { code: 'COMPANY_TOKEN_EXPIRED' },
          };
        },
      }),
    });

    const errResult = await trackerHttpErr.trackEvent({
      eventType: 'brochure_download',
      page: '/brochure',
      eventMetadata: { asset: 'brochure' },
    });
    assert.equal(errResult.tracked, false);
    assert.equal(errResult.status, 401);
    assert.equal(trackerHttpErr.getSelectedCompany(), null);
  });
});
