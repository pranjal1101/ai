const STATUS_TONE = {
  Customer: 'success',
  Converted: 'success',
  'High Intent': 'success',
  Qualified: 'info',
  Proposal: 'info',
  Contacted: 'warning',
  Prospect: 'warning',
  'Medium Intent': 'warning',
  New: 'neutral',
  'Low Intent': 'neutral',
  Inactive: 'danger',
  Lost: 'danger',
};

export default function StatusBadge({ status }) {
  const label = status || 'Unset';
  const tone = STATUS_TONE[label] || 'neutral';
  return <span className={`mp-badge mp-badge--${tone}`}>{label}</span>;
}
