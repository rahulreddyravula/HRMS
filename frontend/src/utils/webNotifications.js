/**
 * Browser / Desktop Web Notification helpers built on the standard window.Notification API.
 */

export const isWebNotificationSupported = () =>
  typeof window !== 'undefined' && 'Notification' in window;

export const getWebNotificationPermission = () => {
  if (!isWebNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
};

export const requestWebNotificationPermission = async () => {
  if (!isWebNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission || 'default';
  }
};

export const showWebNotification = ({
  title,
  body,
  tag,
  onClick,
  onlyWhenBackground = true,
}) => {
  if (!isWebNotificationSupported()) return null;
  if (window.Notification.permission !== 'granted') return null;

  if (onlyWhenBackground) {
    const isFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
    if (!document.hidden && isFocused) return null;
  }

  try {
    const notification = new window.Notification(title || 'PeopleHub Notification', {
      body: body || '',
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: tag || undefined,
    });

    notification.onclick = () => {
      try {
        window.focus();
        onClick?.();
      } finally {
        notification.close();
      }
    };

    return notification;
  } catch {
    return null;
  }
};

export const CHAT_NOTIFICATION_TYPES = new Set([
  'direct_message',
  'channel_message',
  'mention',
  'announcement',
]);

export const resolveNotificationTargetPath = (notification) => {
  if (!notification) return '/notifications';
  const meta = notification.metadata || {};
  if (notification.type === 'direct_message' && meta.senderId) {
    return `/workspace?tab=dm&peer=${encodeURIComponent(meta.senderId)}`;
  }
  if (
    ['channel_message', 'mention', 'announcement'].includes(notification.type) &&
    meta.channelId
  ) {
    return `/workspace?tab=channels&channel=${encodeURIComponent(meta.channelId)}`;
  }
  if (CHAT_NOTIFICATION_TYPES.has(notification.type)) {
    return '/workspace';
  }
  return '/notifications';
};
