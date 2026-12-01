import { formatStatusLabel } from '../../utils/formatters';

const STATUS_STYLE_MAP = {
  active: 'ph-badge-success',
  approved: 'ph-badge-success',
  present: 'ph-badge-success',
  true: 'ph-badge-success',

  pending: 'ph-badge-warning',
  probation: 'ph-badge-warning',
  late: 'ph-badge-warning',
  half_day: 'ph-badge-warning',
  on_leave: 'ph-badge-info',

  inactive: 'ph-badge-neutral',
  cancelled: 'ph-badge-neutral',
  false: 'ph-badge-neutral',

  rejected: 'ph-badge-danger',
  terminated: 'ph-badge-danger',
  absent: 'ph-badge-danger',
};

export const StatusBadge = ({ status, label }) => {
  const key = String(status ?? '').toLowerCase();
  const classes = STATUS_STYLE_MAP[key] || 'ph-badge-neutral';
  const text = label || formatStatusLabel(status);

  return (
    <span className={`ph-badge ${classes}`}>
      {text}
    </span>
  );
};

export default StatusBadge;
