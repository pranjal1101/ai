const STATUS_TONE = {
  Customer: 'success',
  Converted: 'success',
  Active: 'success',
  'High Intent': 'success',
  Read: 'success',
  Qualified: 'info',
  Proposal: 'info',
  Completed: 'info',
  'In Progress': 'info',
  Contacted: 'warning',
  Prospect: 'warning',
  Paused: 'warning',
  'Medium Intent': 'warning',
  Unread: 'warning',
  New: 'neutral',
  Draft: 'neutral',
  Pending: 'neutral',
  'Low Intent': 'neutral',
  Inactive: 'danger',
  Lost: 'danger',
  Overdue: 'danger',
};

export default function StatusBadge({ status }) {
  const label = status || 'Unset';
  const tone = STATUS_TONE[label] || 'neutral';
  return <span className={`mp-badge mp-badge--${tone}`}>{label}</span>;
}
