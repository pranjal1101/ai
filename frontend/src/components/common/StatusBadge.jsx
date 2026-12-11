const STATUS_TONE = {
  Customer: 'success',
  Converted: 'success',
  Qualified: 'info',
  Proposal: 'info',
  Contacted: 'warning',
  Prospect: 'warning',
  New: 'neutral',
  Inactive: 'danger',
  Lost: 'danger',
};

export default function StatusBadge({ status }) {
  const label = status || 'Unset';
  const tone = STATUS_TONE[label] || 'neutral';
  return <span className={`mp-badge mp-badge--${tone}`}>{label}</span>;
}
