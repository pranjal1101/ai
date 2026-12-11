const VISITOR_STORAGE_KEY = 'mp_demo_visitor_id';
const LAST_SESSION_STORAGE_KEY = 'mp_demo_last_session_id';
const SESSION_STORAGE_KEY = 'mp_demo_session_id';
const PENDING_REPEAT_FROM_KEY = 'mp_demo_pending_repeat_from';
const COMPANY_SESSION_STORAGE_KEY = 'mp_demo_company_session';

const DEFAULT_API_BASE_URL =
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_API_BASE_URL) ||
  'http://localhost:5000/api';

function generateId(prefix) {
  const randomPart =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${randomPart}`;
}

export function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

export function createActivityTracker({
  apiBaseUrl = DEFAULT_API_BASE_URL,
  localStorage = globalThis.localStorage,
  sessionStorage = globalThis.sessionStorage,
  fetchFn = globalThis.fetch?.bind(globalThis),
  onEventResult,
} = {}) {
  const baseUrl = String(apiBaseUrl).replace(/\/+$/, '');
  const local = localStorage || createMemoryStorage();
  const session = sessionStorage || createMemoryStorage();

  function notify(entry) {
    if (typeof onEventResult === 'function') {
      onEventResult(entry);
    }
  }

  function ensureIdentifiers() {
    let visitorId = local.getItem(VISITOR_STORAGE_KEY);
    if (!visitorId) {
      visitorId = generateId('vis');
      local.setItem(VISITOR_STORAGE_KEY, visitorId);
    }

    let sessionId = session.getItem(SESSION_STORAGE_KEY);
    if (!sessionId) {
      sessionId = generateId('ses');
      session.setItem(SESSION_STORAGE_KEY, sessionId);
    }

    const lastRecordedSessionId = local.getItem(LAST_SESSION_STORAGE_KEY);
    if (!lastRecordedSessionId) {
      local.setItem(LAST_SESSION_STORAGE_KEY, sessionId);
    } else if (lastRecordedSessionId !== sessionId) {
      session.setItem(PENDING_REPEAT_FROM_KEY, lastRecordedSessionId);
      local.setItem(LAST_SESSION_STORAGE_KEY, sessionId);
    }

    return {
      visitorId,
      sessionId,
      previousSessionId: session.getItem(PENDING_REPEAT_FROM_KEY),
    };
  }

  function getSelectedCompany() {
    const raw = session.getItem(COMPANY_SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.token && parsed.demoKey) {
        return parsed;
      }
      return null;
    } catch {
      session.removeItem(COMPANY_SESSION_STORAGE_KEY);
      return null;
    }
  }

  function clearSelectedCompany() {
    session.removeItem(COMPANY_SESSION_STORAGE_KEY);
  }

  async function fetchDemoCompanies() {
    if (typeof fetchFn !== 'function') {
      return { ok: false, companies: [], error: 'Fetch API unavailable' };
    }
    try {
      const res = await fetchFn(`${baseUrl}/activities/demo/companies`);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        return {
          ok: false,
          companies: [],
          error: json?.message || 'Unable to load demonstration companies',
        };
      }
      return {
        ok: true,
        companies: json.data?.companies || [],
        error: '',
      };
    } catch (error) {
      return {
        ok: false,
        companies: [],
        error: error?.message || 'Tracking server unavailable',
      };
    }
  }

  async function trackEvent({
    eventType,
    page,
    eventMetadata = {},
    idempotencyKey,
  }) {
    const { visitorId, sessionId } = ensureIdentifiers();
    const selected = getSelectedCompany();

    if (!selected?.token) {
      const skipped = {
        tracked: false,
        eventType,
        reason: 'NO_COMPANY_SELECTED',
        message: 'Select a seeded demo company to associate activity.',
      };
      notify(skipped);
      return skipped;
    }

    if (typeof fetchFn !== 'function') {
      const unavailable = {
        tracked: false,
        eventType,
        reason: 'FETCH_UNAVAILABLE',
        message: 'Fetch API unavailable; website interaction continued.',
      };
      notify(unavailable);
      return unavailable;
    }

    const effectiveKey =
      idempotencyKey ||
      generateId(`evt-${selected.demoKey}-${sessionId}-${eventType}`);

    try {
      const response = await fetchFn(`${baseUrl}/activities`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companyToken: selected.token,
          visitorId,
          sessionId,
          eventType,
          page,
          eventMetadata,
          idempotencyKey: effectiveKey,
        }),
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (response.status === 401) {
        clearSelectedCompany();
      }

      if (!response.ok || !payload?.success) {
        const failed = {
          tracked: false,
          status: response.status,
          eventType,
          reason: payload?.error?.code || 'API_ERROR',
          message:
            payload?.message ||
            `Activity endpoint returned HTTP ${response.status}`,
        };
        notify(failed);
        return failed;
      }

      const result = {
        tracked: true,
        status: response.status,
        duplicate: Boolean(payload.data?.duplicate),
        eventType,
        page,
        idempotencyKey: effectiveKey,
        companyName: selected.companyName,
      };
      notify(result);
      return result;
    } catch (error) {
      const failed = {
        tracked: false,
        eventType,
        reason: 'NETWORK_ERROR',
        message: error?.message || 'Network request failed cleanly',
      };
      notify(failed);
      return failed;
    }
  }

  async function detectAndTrackRepeatedVisit() {
    const { sessionId, previousSessionId } = ensureIdentifiers();
    const selected = getSelectedCompany();
    if (!selected || !previousSessionId) {
      return null;
    }

    const repeatFlagKey = `mp_demo_repeat_sent:${selected.demoKey}:${sessionId}`;
    if (session.getItem(repeatFlagKey) === '1') {
      return null;
    }

    session.setItem(repeatFlagKey, '1');
    session.removeItem(PENDING_REPEAT_FROM_KEY);

    return trackEvent({
      eventType: 'repeated_visit',
      page: '/return',
      eventMetadata: {
        previousSessionId,
        currentSessionId: sessionId,
      },
      idempotencyKey: `visit-${selected.demoKey}-${sessionId}-repeated_visit`,
    });
  }

  async function selectDemoCompany(demoKey) {
    if (!demoKey) {
      clearSelectedCompany();
      return { ok: true, cleared: true };
    }

    if (typeof fetchFn !== 'function') {
      return { ok: false, error: 'Fetch API unavailable' };
    }

    try {
      const res = await fetchFn(`${baseUrl}/activities/demo/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ demoKey }),
      });

      const json = await res.json();
      if (!res.ok || !json?.success || !json.data?.token) {
        return {
          ok: false,
          error: json?.message || 'Failed to obtain company tracking token',
        };
      }

      const stored = {
        demoKey: json.data.company?.demoKey || demoKey,
        companyName: json.data.company?.name || demoKey,
        industry: json.data.company?.industry || '',
        token: json.data.token,
        expiresAt: json.data.expiresAt,
      };
      session.setItem(COMPANY_SESSION_STORAGE_KEY, JSON.stringify(stored));

      await detectAndTrackRepeatedVisit();
      return { ok: true, company: stored };
    } catch (error) {
      return {
        ok: false,
        error: error?.message || 'Unable to connect to tracking server',
      };
    }
  }

  async function trackPageVisit(eventType, page, eventMetadata = {}) {
    const { sessionId } = ensureIdentifiers();
    const selected = getSelectedCompany();
    if (!selected?.demoKey) {
      return trackEvent({ eventType, page, eventMetadata });
    }

    return trackEvent({
      eventType,
      page,
      eventMetadata,
      idempotencyKey: `visit-${selected.demoKey}-${sessionId}-${eventType}`,
    });
  }

  function startNewSession() {
    const { sessionId: previousSessionId } = ensureIdentifiers();
    const nextSessionId = generateId('ses');
    local.setItem(LAST_SESSION_STORAGE_KEY, nextSessionId);
    session.setItem(SESSION_STORAGE_KEY, nextSessionId);
    session.setItem(PENDING_REPEAT_FROM_KEY, previousSessionId);
    return ensureIdentifiers();
  }

  const initialIds = ensureIdentifiers();

  return {
    initialIds,
    ensureIdentifiers,
    getSelectedCompany,
    clearSelectedCompany,
    fetchDemoCompanies,
    selectDemoCompany,
    detectAndTrackRepeatedVisit,
    trackPageVisit,
    trackEvent,
    startNewSession,
  };
}
