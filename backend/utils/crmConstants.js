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
