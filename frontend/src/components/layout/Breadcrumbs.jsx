import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultDashboardPath } from '../../utils/permissions';

const SEGMENT_LABELS = {
  dashboard: 'Dashboard',
  admin: 'Admin',
  hr: 'HR',
  manager: 'Manager',
  employee: 'Employee',
  employees: 'Employees',
  departments: 'Departments',
  attendance: 'Attendance',
  my: 'My Attendance',
  leaves: 'Leaves',
  shifts: 'Shifts & Holidays',
  talent: 'Talent & Onboarding',
  apply: 'Apply Leave',
  payroll: 'Payroll',
  performance: 'Org & Performance',
  finance: 'Finance',
  workspace: 'Team Hub',
  radar: 'Burnout Radar',
  reports: 'Reports',
  notifications: 'Notifications',
  settings: 'Settings',
  new: 'New',
  edit: 'Edit',
};

export const Breadcrumbs = () => {
  const { pathname } = useLocation();
  const { role } = useAuth();
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm sm:flex">
      <Link
        to={getDefaultDashboardPath(role)}
        className="text-muted transition-colors hover:text-ink"
        aria-label="Home"
      >
        <Home className="h-4 w-4" />
      </Link>
      {segments.map((seg, index) => {
        const path = `/${segments.slice(0, index + 1).join('/')}`;
        const isLast = index === segments.length - 1;
        const isObjectId = /^[0-9a-fA-F]{24}$/.test(seg);
        const label = isObjectId ? 'Details' : SEGMENT_LABELS[seg] || seg;

        return (
          <span key={path} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {isLast ? (
              <span className="font-medium text-ink">{label}</span>
            ) : (
              <Link to={path} className="text-muted transition-colors hover:text-ink">
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
};

export default Breadcrumbs;
