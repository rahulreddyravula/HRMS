import { formatStatusLabel } from '../../utils/formatters';

const STATUS_STYLE_MAP = {
  active: 'ph-badge-success',
  open: 'ph-badge-success',
  hired: 'ph-badge-success',
  public: 'ph-badge-info',
  company: 'ph-badge-info',
  optional: 'ph-badge-neutral',
  asset: 'ph-badge-info',
  liability: 'ph-badge-warning',
  equity: 'ph-badge-neutral',
  revenue: 'ph-badge-success',
  expense: 'ph-badge-danger',
  promotion: 'ph-badge-success',
  salary_revision: 'ph-badge-info',
  transfer: 'ph-badge-warning',
  award: 'ph-badge-success',
  available: 'ph-badge-success',
  assigned: 'ph-badge-info',
  maintenance: 'ph-badge-warning',
  retired: 'ph-badge-neutral',
  expired: 'ph-badge-danger',
  ready_now: 'ph-badge-success',
  ready_1_year: 'ph-badge-info',
  ready_2_years: 'ph-badge-warning',
  developing: 'ph-badge-neutral',
  matched: 'ph-badge-success',
  unmatched: 'ph-badge-warning',
  ignored: 'ph-badge-neutral',
  credit: 'ph-badge-success',
  debit: 'ph-badge-danger',
  scheduled: 'ph-badge-info',
  standup: 'ph-badge-info',
  one_on_one: 'ph-badge-neutral',
  interview: 'ph-badge-warning',
  all_hands: 'ph-badge-success',
  recovering: 'ph-badge-success',
  stable: 'ph-badge-info',
  rising: 'ph-badge-danger',
  approved: 'ph-badge-success',
  present: 'ph-badge-success',
  paid: 'ph-badge-success',
  locked: 'ph-badge-info',
  reimbursed: 'ph-badge-success',
  completed: 'ph-badge-success',
  finalized: 'ph-badge-success',
  done: 'ph-badge-success',
  low: 'ph-badge-success',
  true: 'ph-badge-success',

  pending: 'ph-badge-warning',
  probation: 'ph-badge-warning',
  late: 'ph-badge-warning',
  half_day: 'ph-badge-warning',
  processed: 'ph-badge-info',
  submitted: 'ph-badge-warning',
  in_progress: 'ph-badge-info',
  in_review: 'ph-badge-warning',
  moderate: 'ph-badge-warning',
  medium: 'ph-badge-warning',
  sent: 'ph-badge-info',
  announcement: 'ph-badge-warning',
  on_leave: 'ph-badge-info',

  inactive: 'ph-badge-neutral',
  cancelled: 'ph-badge-neutral',
  draft: 'ph-badge-neutral',
  not_started: 'ph-badge-neutral',
  general: 'ph-badge-neutral',
  project: 'ph-badge-info',
  department: 'ph-badge-info',
  false: 'ph-badge-neutral',

  rejected: 'ph-badge-danger',
  terminated: 'ph-badge-danger',
  absent: 'ph-badge-danger',
  overdue: 'ph-badge-danger',
  at_risk: 'ph-badge-danger',
  high: 'ph-badge-danger',
  urgent: 'ph-badge-danger',
  critical: 'ph-badge-danger',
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
