export const COMPANY_STATUSES = ['Prospect', 'Customer', 'Inactive'];

export const INTENT_CLASSIFICATIONS = [
  'Low Intent',
  'Medium Intent',
  'High Intent',
];

export const CAMPAIGN_STATUSES = ['Draft', 'Active', 'Paused', 'Completed'];

export const ACTIVITY_EVENT_TYPES = [
  'homepage_visit',
  'product_page_visit',
  'pricing_page_visit',
  'brochure_download',
  'contact_form_submission',
  'repeated_visit',
];

export const ACTIVITY_EVENT_LABELS = {
  homepage_visit: 'Homepage Visit',
  product_page_visit: 'Product Page Visit',
  pricing_page_visit: 'Pricing Page Visit',
  brochure_download: 'Brochure Download',
  contact_form_submission: 'Contact Form Submission',
  repeated_visit: 'Repeated Visit',
};

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Converted',
  'Lost',
];

export const LEAD_TRANSITIONS = {
  New: ['Contacted', 'Qualified', 'Lost'],
  Contacted: ['Qualified', 'Proposal', 'Lost'],
  Qualified: ['Proposal', 'Converted', 'Lost'],
  Proposal: ['Converted', 'Lost'],
  Converted: [],
  Lost: ['New', 'Contacted', 'Qualified', 'Proposal'],
};

export const ADMIN_CONVERTED_TRANSITIONS = ['Qualified', 'Proposal', 'Lost'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getAvailableLeadTransitions(currentStatus, userRole) {
  if (!currentStatus) {
    return [];
  }
  if (currentStatus === 'Converted') {
    return userRole === 'Admin' ? ADMIN_CONVERTED_TRANSITIONS : [];
  }
  return LEAD_TRANSITIONS[currentStatus] || [];
}

export function requiresStatusChangeReason(fromStatus, toStatus) {
  if (!fromStatus || !toStatus) {
    return false;
  }
  return fromStatus === 'Lost' || fromStatus === 'Converted';
}

export function validateCompanyForm(values = {}) {
  const errors = {};
  const name = (values.name || '').trim();
  if (name.length < 2 || name.length > 150) {
    errors.name = 'Company name must be between 2 and 150 characters.';
  }

  if (values.employeeCount !== '' && values.employeeCount !== undefined && values.employeeCount !== null) {
    const count = Number(values.employeeCount);
    if (!Number.isFinite(count) || count < 0) {
      errors.employeeCount = 'Employee count must be 0 or greater.';
    }
  }

  if (values.annualRevenue !== '' && values.annualRevenue !== undefined && values.annualRevenue !== null) {
    const revenue = Number(values.annualRevenue);
    if (!Number.isFinite(revenue) || revenue < 0) {
      errors.annualRevenue = 'Annual revenue must be 0 or greater.';
    }
  }

  if (values.status && !COMPANY_STATUSES.includes(values.status)) {
    errors.status = `Status must be one of: ${COMPANY_STATUSES.join(', ')}.`;
  }

  return errors;
}

export function validateContactForm(values = {}) {
  const errors = {};

  if (!(values.firstName || '').trim()) {
    errors.firstName = 'First name is required.';
  }
  if (!(values.lastName || '').trim()) {
    errors.lastName = 'Last name is required.';
  }

  const email = (values.email || '').trim();
  if (!email) {
    errors.email = 'Email is required.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!(values.companyId || '').trim()) {
    errors.companyId = 'Please select a company.';
  }

  return errors;
}

export function validateLeadForm(values = {}) {
  const errors = {};
  const title = (values.title || '').trim();

  if (title.length < 2 || title.length > 150) {
    errors.title = 'Lead title must be between 2 and 150 characters.';
  }

  if (!(values.companyId || '').trim()) {
    errors.companyId = 'Please select a company.';
  }

  if (values.estimatedValue !== '' && values.estimatedValue !== undefined && values.estimatedValue !== null) {
    const amount = Number(values.estimatedValue);
    if (!Number.isFinite(amount) || amount < 0) {
      errors.estimatedValue = 'Estimated value must be 0 or greater.';
    }
  }

  return errors;
}

export function validateLeadStatusUpdate({
  fromStatus,
  toStatus,
  reason = '',
  userRole,
}) {
  const allowed = getAvailableLeadTransitions(fromStatus, userRole);
  if (!toStatus || !allowed.includes(toStatus)) {
    return 'Select a valid status transition.';
  }

  if (requiresStatusChangeReason(fromStatus, toStatus) && reason.trim().length < 3) {
    return 'A reason of at least 3 characters is required for this status change.';
  }

  return '';
}

export function extractApiErrorMessage(error, fallback = 'Request failed.') {
  const details = error?.response?.data?.error?.details;
  if (Array.isArray(details) && details.length > 0) {
    return details.map((d) => d.message).join(' ');
  }
  return error?.response?.data?.message || error?.message || fallback;
}

export function formatActivityEventLabel(eventType) {
  if (!eventType || typeof eventType !== 'string') {
    return 'Unknown Activity';
  }
  return ACTIVITY_EVENT_LABELS[eventType] || eventType;
}

export function formatActivityMetadataSummary(metadata) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return '—';
  }
  const entries = Object.entries(metadata).filter(
    ([, value]) => value !== undefined && value !== null && value !== ''
  );
  if (entries.length === 0) {
    return '—';
  }
  return entries
    .map(([key, value]) =>
      `${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`
    )
    .join(' · ');
}

export function getIntentTone(classification) {
  if (classification === 'High Intent') {
    return 'high';
  }
  if (classification === 'Medium Intent') {
    return 'medium';
  }
  return 'low';
}

export function buildCompanyListQuery(filters = {}) {
  const params = {
    page: filters.page || 1,
    limit: filters.limit || 10,
    sortBy: filters.sortBy || 'createdAt',
    sortOrder: filters.sortOrder || 'desc',
  };
  if (typeof filters.search === 'string' && filters.search.trim()) {
    params.search = filters.search.trim();
  }
  if (typeof filters.industry === 'string' && filters.industry.trim()) {
    params.industry = filters.industry.trim();
  }
  if (typeof filters.location === 'string' && filters.location.trim()) {
    params.location = filters.location.trim();
  }
  if (filters.status) {
    params.status = filters.status;
  }
  if (filters.intentClassification) {
    params.intentClassification = filters.intentClassification;
  }
  return params;
}

export function formatIntentWindow(windowStart, windowEnd) {
  if (!windowStart || !windowEnd) {
    return 'Rolling 30-day window';
  }
  const startDate = new Date(windowStart);
  const endDate = new Date(windowEnd);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return 'Rolling 30-day window';
  }
  return `${startDate.toLocaleDateString()} – ${endDate.toLocaleDateString()}`;
}

export function validateCampaignForm(values = {}) {
  const errors = {};
  const name = (values.name || '').trim();
  if (name.length < 2 || name.length > 150) {
    errors.name = 'Campaign name must be between 2 and 150 characters.';
  }

  if (
    values.minimumIntentScore !== '' &&
    values.minimumIntentScore !== undefined &&
    values.minimumIntentScore !== null
  ) {
    const score = Number(values.minimumIntentScore);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      errors.minimumIntentScore =
        'Minimum intent score must be between 0 and 100.';
    }
  }

  if (values.status && !CAMPAIGN_STATUSES.includes(values.status)) {
    errors.status = `Status must be one of: ${CAMPAIGN_STATUSES.join(', ')}.`;
  }

  if (values.startDate && values.endDate) {
    const startMs = new Date(values.startDate).getTime();
    const endMs = new Date(values.endDate).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs < startMs) {
      errors.endDate = 'End date must be on or after the start date.';
    }
  }

  return errors;
}

export function buildCampaignListQuery(filters = {}) {
  const params = {
    page: filters.page || 1,
    limit: filters.limit || 10,
    sortBy: filters.sortBy || 'createdAt',
    sortOrder: filters.sortOrder || 'desc',
  };
  if (typeof filters.search === 'string' && filters.search.trim()) {
    params.search = filters.search.trim();
  }
  if (filters.status) {
    params.status = filters.status;
  }
  if (
    typeof filters.targetIndustry === 'string' &&
    filters.targetIndustry.trim()
  ) {
    params.targetIndustry = filters.targetIndustry.trim();
  }
  return params;
}

export function buildCampaignMatchingQuery(criteria = {}) {
  const params = {};
  if (
    typeof criteria.targetIndustry === 'string' &&
    criteria.targetIndustry.trim()
  ) {
    params.targetIndustry = criteria.targetIndustry.trim();
  }
  if (
    typeof criteria.targetLocation === 'string' &&
    criteria.targetLocation.trim()
  ) {
    params.targetLocation = criteria.targetLocation.trim();
  }
  if (
    typeof criteria.targetCompanySize === 'string' &&
    criteria.targetCompanySize.trim()
  ) {
    params.targetCompanySize = criteria.targetCompanySize.trim();
  }
  if (
    criteria.minimumIntentScore !== '' &&
    criteria.minimumIntentScore !== undefined &&
    criteria.minimumIntentScore !== null
  ) {
    params.minimumIntentScore = Number(criteria.minimumIntentScore);
  }
  return params;
}

export function formatCurrencyInr(amount) {
  const numeric = Number(amount ?? 0);
  if (!Number.isFinite(numeric)) {
    return '₹0';
  }
  return `₹${numeric.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export const formatCurrencyUsd = formatCurrencyInr;

export function normalizeDashboardAnalytics(data = {}) {
  const summary = data.summary || {};
  const charts = data.charts || {};
  return {
    scope: {
      role: data.scope?.role || '',
      isUnmappedManager: Boolean(data.scope?.isUnmappedManager),
      canViewLeads: Boolean(data.scope?.canViewLeads),
      canViewCampaigns: Boolean(data.scope?.canViewCampaigns),
      canViewSalesRepPerf: Boolean(data.scope?.canViewSalesRepPerf),
    },
    summary: {
      totalCompanies: summary.totalCompanies ?? 0,
      totalContacts: summary.totalContacts ?? 0,
      totalLeads: summary.totalLeads ?? 0,
      highIntentCompanies: summary.highIntentCompanies ?? 0,
      activeCampaigns: summary.activeCampaigns ?? 0,
      convertedLeads: summary.convertedLeads ?? 0,
      conversionRate: summary.conversionRate ?? 0,
      revenuePipeline: summary.revenuePipeline ?? 0,
    },
    charts: {
      leadsByStatus: Array.isArray(charts.leadsByStatus)
        ? charts.leadsByStatus
        : [],
      companiesByIndustry: Array.isArray(charts.companiesByIndustry)
        ? charts.companiesByIndustry
        : [],
      monthlyLeadGeneration: Array.isArray(charts.monthlyLeadGeneration)
        ? charts.monthlyLeadGeneration
        : [],
      campaignPerformance: Array.isArray(charts.campaignPerformance)
        ? charts.campaignPerformance
        : [],
      highIntentCompanies: Array.isArray(charts.highIntentCompanies)
        ? charts.highIntentCompanies
        : [],
      salesRepPerformance: Array.isArray(charts.salesRepPerformance)
        ? charts.salesRepPerformance
        : [],
    },
  };
}

export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];

export const NOTIFICATION_TYPES = [
  'high_intent_company',
  'lead_assigned',
  'follow_up_due',
  'lead_status_changed',
  'campaign_target_reached',
];

const NOTIFICATION_TYPE_LABELS = {
  high_intent_company: 'High-Intent Company',
  lead_assigned: 'Lead Assigned',
  follow_up_due: 'Follow-Up Due',
  lead_status_changed: 'Lead Status Changed',
  campaign_target_reached: 'Campaign Target Reached',
};

export function formatNotificationTypeLabel(type) {
  return NOTIFICATION_TYPE_LABELS[type] || type || 'Notification';
}

export function isTaskOverdue(task, referenceTime = new Date()) {
  if (!task || !task.dueDate || task.status === 'Completed') {
    return false;
  }
  const dueMs = new Date(task.dueDate).getTime();
  if (Number.isNaN(dueMs)) {
    return false;
  }
  return dueMs < referenceTime.getTime();
}

export function validateTaskForm(values = {}, { requireAssignee = false } = {}) {
  const errors = {};
  if (!values.title || !String(values.title).trim()) {
    errors.title = 'Task title is required.';
  } else if (String(values.title).trim().length > 200) {
    errors.title = 'Task title cannot exceed 200 characters.';
  }
  if (values.description && String(values.description).length > 2000) {
    errors.description = 'Description cannot exceed 2000 characters.';
  }
  if (values.status && !TASK_STATUSES.includes(values.status)) {
    errors.status = 'Invalid task status selected.';
  }
  if (values.dueDate) {
    const parsed = new Date(values.dueDate);
    if (Number.isNaN(parsed.getTime())) {
      errors.dueDate = 'Please enter a valid due date.';
    }
  }
  if (requireAssignee && (!values.assignedTo || !String(values.assignedTo).trim())) {
    errors.assignedTo = 'Please select an assignee.';
  }
  return errors;
}

export function buildTaskListQuery(filters = {}) {
  const params = {};
  if (filters.page) {
    params.page = filters.page;
  }
  if (filters.limit) {
    params.limit = filters.limit;
  }
  if (filters.search && filters.search.trim()) {
    params.search = filters.search.trim();
  }
  if (filters.status) {
    params.status = filters.status;
  }
  if (filters.assignedTo) {
    params.assignedTo = filters.assignedTo;
  }
  if (filters.companyId) {
    params.companyId = filters.companyId;
  }
  if (filters.leadId) {
    params.leadId = filters.leadId;
  }
  if (filters.dueFrom) {
    params.dueFrom = filters.dueFrom;
  }
  if (filters.dueTo) {
    params.dueTo = filters.dueTo;
  }
  if (filters.overdue === true || filters.overdue === 'true') {
    params.overdue = 'true';
  }
  if (filters.sortBy) {
    params.sortBy = filters.sortBy;
  }
  if (filters.sortOrder) {
    params.sortOrder = filters.sortOrder;
  }
  return params;
}

export function upsertDedupedNotification(list = [], incoming) {
  if (!incoming || !incoming._id) {
    return Array.isArray(list) ? list : [];
  }
  const incomingId = String(incoming._id);
  const existing = Array.isArray(list) ? list : [];
  const next = existing.filter((item) => String(item?._id) !== incomingId);
  return [incoming, ...next].sort((a, b) => {
    const aMs = new Date(a?.createdAt || 0).getTime();
    const bMs = new Date(b?.createdAt || 0).getTime();
    return bMs - aMs;
  });
}

export function extractUserId(user) {
  if (!user) {
    return null;
  }
  const raw = user.id || user._id;
  return raw ? String(raw) : null;
}

export function extractSocketBaseUrl(apiBaseUrl = '') {
  const raw = String(apiBaseUrl || '').trim();
  if (!raw || raw.startsWith('/')) {
    return undefined;
  }
  try {
    const parsed = new URL(raw);
    return parsed.origin;
  } catch {
    return undefined;
  }
}
