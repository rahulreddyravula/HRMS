import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  CalendarDays,
  BarChart3,
  Bell,
  Settings,
  Banknote,
  Network,
  Wallet,
  MessageSquare,
  Activity,
  CalendarRange,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  canViewEmployeeDirectory,
  canViewReports,
  getDefaultDashboardPath,
} from '../../utils/permissions';

export const getNavItemsForRole = (role, unreadCount = 0, chatUnreadCount = 0) => {
  const items = [
    {
      label: 'Dashboard',
      to: getDefaultDashboardPath(role),
      icon: LayoutDashboard,
    },
  ];

  if (canViewEmployeeDirectory(role)) {
    items.push({
      label: 'Employees',
      to: '/employees',
      icon: Users,
    });
  }

  items.push({
    label: 'Departments',
    to: '/departments',
    icon: Building2,
  });

  items.push({
    label: 'Attendance',
    to: role === 'employee' ? '/attendance/my' : '/attendance',
    icon: Clock,
  });

  items.push({
    label: 'Leaves',
    to: '/leaves',
    icon: CalendarDays,
  });

  items.push({
    label: 'Shifts & Holidays',
    to: '/shifts',
    icon: CalendarRange,
  });

  items.push({
    label: 'Talent & Onboarding',
    to: '/talent',
    icon: Briefcase,
  });

  items.push({
    label: 'Payroll',
    to: '/payroll',
    icon: Banknote,
  });

  items.push({
    label: 'Org & Performance',
    to: '/performance',
    icon: Network,
  });

  items.push({
    label: 'Finance',
    to: '/finance',
    icon: Wallet,
  });

  items.push({
    label: 'Team Hub',
    to: '/workspace',
    icon: MessageSquare,
    badge: chatUnreadCount > 0 ? chatUnreadCount : null,
  });

  items.push({
    label: 'Burnout Radar',
    to: '/radar',
    icon: Activity,
  });

  if (canViewReports(role)) {
    items.push({
      label: 'Reports',
      to: '/reports',
      icon: BarChart3,
    });
  }

  items.push({
    label: 'Notifications',
    to: '/notifications',
    icon: Bell,
    badge: unreadCount > 0 ? unreadCount : null,
  });

  items.push({
    label: 'Settings',
    to: '/settings',
    icon: Settings,
  });

  return items;
};

export const Sidebar = ({ unreadCount = 0, chatUnreadCount = 0 }) => {
  const { role } = useAuth();
  const navItems = getNavItemsForRole(role, unreadCount, chatUnreadCount);

  return (
    <aside className="hidden h-full w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
      <div className="flex h-16 shrink-0 items-center border-b border-border px-4">
        <NavLink
          to={getDefaultDashboardPath(role)}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary font-bold text-white">
            P
          </div>
          <div className="truncate">
            <span className="block text-base font-bold tracking-tight text-ink">
              PeopleHub
            </span>
            <span className="block text-[11px] font-medium text-muted">
              HRMS Platform
            </span>
          </div>
        </NavLink>
      </div>

      <nav aria-label="Primary Navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `ph-nav-link ${
                  isActive ? 'ph-nav-link-active' : 'ph-nav-link-inactive'
                }`
              }
            >
              <span className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge ? (
                <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold leading-none text-white">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};

export default Sidebar;
