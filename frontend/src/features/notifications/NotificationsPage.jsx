import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, Check, CheckCheck, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Pagination from '../../components/common/Pagination';
import Select from '../../components/common/Select';
import { useRealtime } from '../../app/RealtimeContext';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notificationsApi';
import { formatDateTime } from '../../utils/dateUtils';
import { extractApiErrorMessage } from '../../utils/formatters';
import {
  CHAT_NOTIFICATION_TYPES,
  resolveNotificationTargetPath,
} from '../../utils/webNotifications';

export const NotificationsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { webNotificationPermission, enableWebNotifications } = useRealtime();
  const [page, setPage] = useState(1);
  const [isReadFilter, setIsReadFilter] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['notifications', { page, isRead: isReadFilter }],
    queryFn: () =>
      getNotifications({
        page,
        limit: 15,
        ...(isReadFilter !== '' ? { isRead: isReadFilter } : {}),
      }),
    refetchInterval: 15 * 1000,
  });

  const invalidateAfterRead = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['collaboration', 'unread-summary'] });
    queryClient.invalidateQueries({ queryKey: ['collaboration', 'channels'] });
    queryClient.invalidateQueries({ queryKey: ['collaboration', 'dm-peers'] });
  };

  const markOneMutation = useMutation({
    mutationFn: (id) => markNotificationRead(id),
    onSuccess: invalidateAfterRead,
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const markAllMutation = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      invalidateAfterRead();
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const handleEnableDesktopAlerts = async () => {
    const result = await enableWebNotifications();
    if (result === 'granted') {
      toast.success('Desktop browser notifications enabled');
    } else if (result === 'denied') {
      toast.error('Desktop notifications are blocked in your browser site settings');
    }
  };

  const notifications = data?.data?.notifications || [];
  const unreadCount = data?.data?.unreadCount || 0;
  const pagination = data?.data?.pagination;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="ph-page-title">
              Notifications
            </h1>
            <p className="ph-page-subtitle mt-0.5">
              {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-2.5 min-[320px]:w-auto">
            {webNotificationPermission === 'default' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleEnableDesktopAlerts}
                leftIcon={<BellRing className="h-4 w-4" />}
              >
                Enable Desktop Alerts
              </Button>
            )}
            <div className="w-full min-[320px]:w-28 sm:w-36">
              <Select
                value={isReadFilter}
                onChange={(e) => {
                  setIsReadFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: 'false', label: 'Unread' },
                  { value: 'true', label: 'Read' },
                ]}
                placeholder="All"
                aria-label="Filter notifications"
              />
            </div>
            {unreadCount > 0 && (
              <Button
                variant="secondary"
                onClick={() => markAllMutation.mutate()}
                isLoading={markAllMutation.isPending}
                leftIcon={<CheckCheck className="h-4 w-4" />}
                className="hidden sm:inline-flex"
              >
                Mark All Read
              </Button>
            )}
          </div>
        </div>

        {unreadCount > 0 && (
          <div className="flex justify-end sm:hidden">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => markAllMutation.mutate()}
              isLoading={markAllMutation.isPending}
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
            >
              Mark All Read
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : isError ? (
        <ErrorState
          message={extractApiErrorMessage(error, 'Failed to load notifications.')}
          onRetry={refetch}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="No notifications match your current filter."
        />
      ) : (
        <div className="ph-card overflow-hidden">
          <ul className="divide-y divide-border">
            {notifications.map((item) => {
              const isMarkingThis =
                markOneMutation.isPending && markOneMutation.variables === item._id;

              return (
                <li
                  key={item._id}
                  className={`flex flex-col justify-between gap-3 border-l-2 p-4 transition-colors sm:flex-row sm:items-center sm:px-5 ${
                    item.isRead
                      ? 'border-l-transparent bg-surface hover:bg-surface-subtle/60'
                      : 'border-l-primary bg-primary/[0.04] hover:bg-primary/[0.07] dark:bg-primary/[0.08] dark:hover:bg-primary/[0.12]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!item.isRead && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                      )}
                      <p
                        className={`text-sm ${
                          item.isRead
                            ? 'font-medium text-ink/90'
                            : 'font-semibold text-ink'
                        }`}
                      >
                        {item.title}
                      </p>
                    </div>
                    <p className="mt-1 text-sm text-ink/80">{item.message}</p>
                    <p className="mt-1.5 text-xs text-muted">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    {CHAT_NOTIFICATION_TYPES.has(item.type) && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (!item.isRead) {
                            markOneMutation.mutate(item._id);
                          }
                          navigate(resolveNotificationTargetPath(item));
                        }}
                        leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
                      >
                        Open Chat
                      </Button>
                    )}
                    {!item.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={markOneMutation.isPending}
                        onClick={() => markOneMutation.mutate(item._id)}
                        isLoading={isMarkingThis}
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                        className="hover:bg-primary/10 hover:text-primary"
                      >
                        Mark as read
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
