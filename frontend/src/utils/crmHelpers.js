export const COMPANY_STATUSES = ['Prospect', 'Customer', 'Inactive'];

export const INTENT_CLASSIFICATIONS = [
  'Low Intent',
  'Medium Intent',
  'High Intent',
];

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
