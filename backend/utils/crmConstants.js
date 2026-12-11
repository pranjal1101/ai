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
