export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'primary',
}) => {
  const TONE_MAP = {
    primary: 'bg-primary-light text-primary ring-primary/15',
    success: 'bg-success-light text-success ring-success/15',
    warning: 'bg-warning-light text-amber-700 ring-amber-500/20 dark:text-amber-200',
    danger: 'bg-danger-light text-danger ring-danger/15',
    neutral: 'bg-surface-hover text-muted ring-border',
  };

  return (
    <div className="ph-card-padded">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold uppercase tracking-wider text-muted">
            {title}
          </p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight tabular-nums text-ink">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 truncate text-xs text-muted">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${TONE_MAP[tone] || TONE_MAP.primary}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
