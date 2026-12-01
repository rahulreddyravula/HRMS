import { Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileNavigation from './MobileNavigation';
import { getNotifications } from '../../features/notifications/notificationsApi';
import { useAuth } from '../../hooks/useAuth';

export const AppLayout = () => {
  const { isAuthenticated } = useAuth();

  const { data: notificationData } = useQuery({
    queryKey: ['notifications', 'unread-badge'],
    queryFn: () => getNotifications({ page: 1, limit: 5 }),
    enabled: isAuthenticated,
    staleTime: 30 * 1000,
  });

  const unreadCount = notificationData?.data?.unreadCount || 0;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-ink">
      <Sidebar unreadCount={unreadCount} />
      <MobileNavigation unreadCount={unreadCount} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header unreadCount={unreadCount} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
