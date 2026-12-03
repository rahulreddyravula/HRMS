import { useEffect, useRef } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileNavigation from './MobileNavigation';
import { RealtimeProvider, useRealtime } from '../../app/RealtimeContext';
import { getNotifications } from '../../features/notifications/notificationsApi';
import { getCollaborationUnreadSummary } from '../../features/collaboration/collaborationApi';
import { getMeRequest } from '../../features/auth/authApi';
import { setAuthSession } from '../../features/auth/authSlice';
import { useAuth } from '../../hooks/useAuth';
import {
  CHAT_NOTIFICATION_TYPES,
  resolveNotificationTargetPath,
  showWebNotification,
} from '../../utils/webNotifications';

const AppLayoutInner = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { wsConnected } = useRealtime();
  const lastTopIdRef = useRef(undefined);
  const lastUnreadRef = useRef(undefined);

  const { data: notificationData } = useQuery({
    queryKey: ['notifications', 'unread-badge'],
    queryFn: () => getNotifications({ page: 1, limit: 5 }),
    enabled: isAuthenticated,
    staleTime: 5 * 1000,
    refetchInterval: wsConnected ? 60 * 1000 : 12 * 1000,
    refetchOnWindowFocus: true,
  });

  const { data: unreadSummaryData } = useQuery({
    queryKey: ['collaboration', 'unread-summary'],
    queryFn: getCollaborationUnreadSummary,
    enabled: isAuthenticated,
    staleTime: 5 * 1000,
    refetchInterval: wsConnected ? 60 * 1000 : 12 * 1000,
    refetchOnWindowFocus: true,
  });

  const unreadCount = notificationData?.data?.unreadCount || 0;
  const chatUnreadCount = unreadSummaryData?.data?.totalUnreadCount || 0;
  const latestNotification = notificationData?.data?.notifications?.[0] || null;
  const latestNotificationId = latestNotification?._id || null;

  useEffect(() => {
    if (!isAuthenticated) {
      lastTopIdRef.current = undefined;
      lastUnreadRef.current = undefined;
      return;
    }

    if (!notificationData?.data) return;

    if (lastTopIdRef.current === undefined) {
      lastTopIdRef.current = latestNotificationId;
      lastUnreadRef.current = unreadCount;
      return;
    }

    const hasNewNotification =
      Boolean(latestNotificationId) && latestNotificationId !== lastTopIdRef.current;
    const unreadIncreased = unreadCount > (lastUnreadRef.current ?? 0);

    lastTopIdRef.current = latestNotificationId;
    lastUnreadRef.current = unreadCount;

    if (hasNewNotification || unreadIncreased) {
      if (!wsConnected && hasNewNotification && !latestNotification.isRead) {
        const targetPath = resolveNotificationTargetPath(latestNotification);
        const isChat = CHAT_NOTIFICATION_TYPES.has(latestNotification.type);
        toast.info(latestNotification.title, {
          description: latestNotification.message,
          action: {
            label: isChat ? 'Open Chat' : 'View',
            onClick: () => navigate(targetPath),
          },
        });
        showWebNotification({
          title: latestNotification.title,
          body: latestNotification.message,
          tag: latestNotification._id,
          onClick: () => navigate(targetPath),
        });
      }

      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'unread-summary'] });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'channels'] });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'dm-peers'] });
      queryClient.invalidateQueries({ queryKey: ['leaves'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });

      getMeRequest()
        .then((res) => {
          if (res?.data) dispatch(setAuthSession(res.data));
        })
        .catch(() => {});
    }
  }, [
    isAuthenticated,
    wsConnected,
    notificationData,
    latestNotification,
    latestNotificationId,
    unreadCount,
    queryClient,
    dispatch,
    navigate,
  ]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-ink">
      <Sidebar unreadCount={unreadCount} chatUnreadCount={chatUnreadCount} />
      <MobileNavigation unreadCount={unreadCount} chatUnreadCount={chatUnreadCount} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header unreadCount={unreadCount} />
        <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full min-w-0 max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export const AppLayout = () => (
  <RealtimeProvider>
    <AppLayoutInner />
  </RealtimeProvider>
);

export default AppLayout;
