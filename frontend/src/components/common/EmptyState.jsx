import { Inbox } from 'lucide-react';

export const EmptyState = ({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'There are no items matching your current view.',
  action = null,
}) => {
  return (
    <div className="ph-empty-state">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-light text-primary ring-4 ring-primary/10">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
};

export default EmptyState;
