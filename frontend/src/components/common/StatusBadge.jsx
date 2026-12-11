const STATUS_TONE = {
  Customer: 'success',
  Converted: 'success',
  Active: 'success',
  'High Intent': 'success',
  Qualified: 'info',
  Proposal: 'info',
  Completed: 'info',
  Contacted: 'warning',
  Prospect: 'warning',
  Paused: 'warning',
  'Medium Intent': 'warning',
  New: 'neutral',
  Draft: 'neutral',
  'Low Intent': 'neutral',
  Inactive: 'danger',
  Lost: 'danger',
};

export default function StatusBadge({ status }) {
  const label = status || 'Unset';
  const tone = STATUS_TONE[label] || 'neutral';
  return <span className={`mp-badge mp-badge--${tone}`}>{label}</span>;
}
