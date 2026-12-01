export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'primary',
}) => {
  const TONE_MAP = {
    primary: 'bg-primary-light text-primary',
    success: 'bg-success-light text-success',
    warning: 'bg-warning-light text-amber-700 dark:text-amber-200',
    danger: 'bg-danger-light text-danger',
    neutral: 'bg-surface-hover text-muted',
  };

  return (
    <div className="ph-card-padded">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${TONE_MAP[tone] || TONE_MAP.primary}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
