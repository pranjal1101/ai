import api from './api';

// Share in-flight dashboard requests and briefly reuse fresh data between visits.
let dashboardRequest = null;
let dashboardCache = null;
let dashboardCachedAt = 0;
const DASHBOARD_CACHE_MS = 15000;

export async function fetchDashboardAnalytics({ force = false } = {}) {
  const now = Date.now();
  if (!force && dashboardCache && now - dashboardCachedAt < DASHBOARD_CACHE_MS) {
    return dashboardCache;
  }
  if (!force && dashboardRequest) return dashboardRequest;

  dashboardRequest = api.get('/analytics/dashboard')
    .then((response) => {
      dashboardCache = response.data;
      dashboardCachedAt = Date.now();
      return dashboardCache;
    })
    .finally(() => {
      dashboardRequest = null;
    });

  return dashboardRequest;
}
