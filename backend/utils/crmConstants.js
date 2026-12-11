export const COMPANY_STATUSES = ['Prospect', 'Customer', 'Inactive'];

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

// Converted leads are terminal for ordinary users; Admin may reopen/adjust with an audit reason.
export const ADMIN_CONVERTED_TRANSITIONS = ['Qualified', 'Proposal', 'Lost'];

export const ACTIVITY_EVENT_TYPES = [
  'homepage_visit',
  'product_page_visit',
  'pricing_page_visit',
  'brochure_download',
  'contact_form_submission',
  'repeated_visit',
];

export const INTENT_CLASSIFICATIONS = [
  'Low Intent',
  'Medium Intent',
  'High Intent',
];

export const INTENT_ACTIVITY_WEIGHTS = Object.freeze({
  homepage_visit: 5,
  product_page_visit: 10,
  pricing_page_visit: 20,
  brochure_download: 15,
  contact_form_submission: 30,
  repeated_visit: 10,
});

export const INTENT_WINDOW_DAYS = 30;
export const MAX_REPEATED_VISIT_BONUSES_PER_VISITOR = 3;

export const CAMPAIGN_STATUSES = ['Draft', 'Active', 'Paused', 'Completed'];

export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];

export const NOTIFICATION_TYPES = [
  'high_intent_company',
  'lead_assigned',
  'follow_up_due',
  'lead_status_changed',
  'campaign_target_reached',
];

export const TASK_FOLLOWUP_WINDOW_HOURS = 48;
