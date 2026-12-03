import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  User as UserIcon,
  ChevronDown,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { toggleMobileNav, toggleThemeMode } from '../../app/uiSlice';
import { useRealtime } from '../../app/RealtimeContext';
import { resolveThemeMode } from '../../styles/theme';
import { clearAuthSession } from '../../features/auth/authSlice';
import { logoutRequest } from '../../features/auth/authApi';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/constants';
import { formatFullName, getInitials } from '../../utils/formatters';
import Breadcrumbs from './Breadcrumbs';

export const Header = ({ unreadCount = 0 }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const themeMode = useSelector((state) => state.ui.themeMode);
  const resolvedTheme = resolveThemeMode(themeMode);
  const { wsConnected, onlineCount } = useRealtime();
  const { user, employee, role } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutRequest();
    } catch {
      // Clear local session regardless
    } finally {
      dispatch(clearAuthSession());
      queryClient.clear();
      toast.success('Signed out successfully');
      navigate('/login', { replace: true });
      setLoggingOut(false);
    }
  };

  const displayName = formatFullName(employee || user);
  const initials = getInitials(employee || user);

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => dispatch(toggleMobileNav())}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-muted hover:bg-surface-hover hover:text-ink lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Breadcrumbs />
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <span
          title={
            wsConnected
              ? `Real-time WebSocket active (${onlineCount} online)`
              : 'Connecting to real-time WebSocket...'
          }
          className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
            wsConnected
              ? 'border-green-200 bg-success-light text-success dark:border-green-800/70'
              : 'border-border bg-surface-subtle text-muted'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              wsConnected ? 'animate-pulse bg-success' : 'bg-amber-400'
            }`}
          />
          {wsConnected ? `Live (${onlineCount})` : 'Syncing'}
        </span>

        <button
          type="button"
          onClick={() => dispatch(toggleThemeMode())}
          aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-hover hover:text-ink"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>

        <Link
          to="/notifications"
          aria-label="Notifications"
          className="relative rounded-lg p-2 text-muted transition-colors hover:bg-surface-hover hover:text-ink"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-left transition-colors hover:bg-surface-subtle"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-light text-xs font-semibold text-primary">
              {initials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[180px] truncate text-sm font-medium text-ink md:max-w-[220px]">
                {displayName}
              </p>
              <p className="text-xs text-muted">{ROLE_LABELS[role] || role}</p>
            </div>
            <ChevronDown className="h-4 w-4 text-muted" />
          </button>

          {menuOpen && (
            <div className="ph-card absolute right-0 mt-2 w-56 py-1.5 shadow-lg">
              <div className="border-b border-border px-4 py-2.5">
                <p className="truncate text-sm font-semibold text-ink">{displayName}</p>
                <p className="truncate text-xs text-muted">{user?.email}</p>
              </div>
              {employee?._id && (
                <Link
                  to={`/employees/${employee._id}`}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink hover:bg-surface-subtle"
                >
                  <UserIcon className="h-4 w-4 text-muted" />
                  <span>My Profile</span>
                </Link>
              )}
              <Link
                to="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink hover:bg-surface-subtle"
              >
                <Settings className="h-4 w-4 text-muted" />
                <span>Settings</span>
              </Link>
              <div className="my-1 border-t border-border" />
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-danger hover:bg-danger-light/60"
              >
                <LogOut className="h-4 w-4" />
                <span>{loggingOut ? 'Signing out...' : 'Sign out'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
