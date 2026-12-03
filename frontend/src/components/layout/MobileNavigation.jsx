import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { setMobileNavOpen } from '../../app/uiSlice';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultDashboardPath } from '../../utils/permissions';
import { getNavItemsForRole } from './Sidebar';

export const MobileNavigation = ({ unreadCount = 0, chatUnreadCount = 0 }) => {
  const dispatch = useDispatch();
  const isOpen = useSelector((state) => state.ui.mobileNavOpen);
  const { role } = useAuth();
  const navItems = getNavItemsForRole(role, unreadCount, chatUnreadCount);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') dispatch(setMobileNavOpen(false));
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, dispatch]);

  if (!isOpen) return null;

  const close = () => dispatch(setMobileNavOpen(false));

  return createPortal(
    <div className="fixed inset-0 z-[100] flex lg:hidden" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px]" onClick={close} />
      <aside className="relative z-10 flex w-72 max-w-[90vw] min-w-0 flex-col overflow-hidden border-r border-border bg-surface shadow-2xl sm:max-w-[85vw]">
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-3 sm:px-4">
          <NavLink
            to={getDefaultDashboardPath(role)}
            onClick={close}
            className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white sm:h-9 sm:w-9 sm:text-base">
              P
            </div>
            <div className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold tracking-tight text-ink sm:text-base">
                PeopleHub
              </span>
              <span className="block truncate text-[10px] font-medium text-muted sm:text-[11px]">
                HRMS Platform
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={close}
            aria-label="Close navigation menu"
            className="shrink-0 rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Mobile Navigation" className="flex-1 space-y-1 overflow-y-auto p-2.5 sm:p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={close}
                className={({ isActive }) =>
                  `ph-nav-link ${
                    isActive ? 'ph-nav-link-active' : 'ph-nav-link-inactive'
                  }`
                }
              >
                <span className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <Icon className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white sm:px-2 sm:text-xs">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>
      </aside>
    </div>,
    document.body
  );
};

export default MobileNavigation;
