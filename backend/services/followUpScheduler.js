import { checkApproachingTaskFollowUps } from './notificationService.js';

export const DEFAULT_FOLLOW_UP_INTERVAL_MS = 5 * 60 * 1000;
const MIN_FOLLOW_UP_INTERVAL_MS = 25;

/**
 * Parse follow-up polling interval from FOLLOW_UP_CHECK_INTERVAL_MS.
 * Returns 0 only when explicitly disabled ("0" or "false").
 */
export function parseFollowUpIntervalMs(
  rawValue = process.env.FOLLOW_UP_CHECK_INTERVAL_MS
) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return DEFAULT_FOLLOW_UP_INTERVAL_MS;
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === '0' || normalized === 'false') {
    return 0;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < MIN_FOLLOW_UP_INTERVAL_MS) {
    return DEFAULT_FOLLOW_UP_INTERVAL_MS;
  }
  return Math.floor(parsed);
}

/**
 * Create an isolated, overlap-safe follow-up due notification scheduler
 * backed solely by Node timers and MongoDB-persisted notification idempotency.
 */
export function createFollowUpScheduler({
  intervalMs = parseFollowUpIntervalMs(),
  checkFn = checkApproachingTaskFollowUps,
  runOnStart = true,
  onError,
} = {}) {
  let timer = null;
  let stopped = false;
  let activePromise = null;

  async function runOnce(options = {}) {
    if (stopped) {
      return { skipped: true, reason: 'stopped', notifications: [] };
    }
    if (activePromise) {
      return { skipped: true, reason: 'in_flight', notifications: [] };
    }

    const execution = (async () => {
      try {
        const notifications = await checkFn(options);
        return {
          skipped: false,
          notifications: Array.isArray(notifications) ? notifications : [],
        };
      } catch (error) {
        if (typeof onError === 'function') {
          onError(error);
        } else {
          console.error(
            `Follow-up due check failed: ${error?.message || 'Unknown error'}`
          );
        }
        return {
          skipped: false,
          error,
          notifications: [],
        };
      } finally {
        activePromise = null;
      }
    })();

    activePromise = execution;
    return execution;
  }

  function start() {
    if (timer || intervalMs <= 0) {
      return false;
    }
    stopped = false;
    timer = setInterval(() => {
      void runOnce();
    }, intervalMs);

    if (typeof timer.unref === 'function') {
      timer.unref();
    }

    if (runOnStart) {
      void runOnce();
    }

    return true;
  }

  async function stop() {
    stopped = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (activePromise) {
      try {
        await activePromise;
      } catch {
        // Errors are handled inside runOnce
      }
    }
  }

  return {
    start,
    stop,
    runOnce,
    isRunning: () => timer !== null && !stopped,
    isExecuting: () => activePromise !== null,
  };
}

let defaultScheduler = null;

export function startFollowUpScheduler(options = {}) {
  if (!defaultScheduler) {
    defaultScheduler = createFollowUpScheduler(options);
  }
  defaultScheduler.start();
  return defaultScheduler;
}

export async function stopFollowUpScheduler() {
  if (!defaultScheduler) {
    return;
  }
  const instance = defaultScheduler;
  defaultScheduler = null;
  await instance.stop();
}

export async function runFollowUpCheckOnce(options = {}) {
  if (defaultScheduler) {
    return defaultScheduler.runOnce(options);
  }
  const notifications = await checkApproachingTaskFollowUps(options);
  return { skipped: false, notifications };
}
