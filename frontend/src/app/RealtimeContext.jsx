import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';

const RealtimeContext = createContext({
  wsConnected: false,
  onlineCount: 0,
  wsRef: { current: null },
  sendEvent: () => false,
  subscribeMessages: () => () => {},
});

const buildWsUrl = () => {
  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
  try {
    const parsed = new URL(apiUrl, window.location.origin);
    const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${parsed.host}/ws`;
  } catch {
    return null;
  }
};

const MODULE_QUERY_KEYS = {
  leaves: [['leaves'], ['dashboard'], ['radar'], ['reports']],
  attendance: [['attendance'], ['dashboard'], ['radar'], ['reports']],
  payroll: [['payroll'], ['finance'], ['dashboard']],
  finance: [['finance'], ['dashboard']],
  radar: [['radar']],
};

export const RealtimeProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [wsConnected, setWsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);

  const wsRef = useRef(null);
  const listenersRef = useRef(new Set());
  const reconnectTimerRef = useRef(null);
  const attemptRef = useRef(0);

  useEffect(() => {
    if (!isAuthenticated) {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
      wsRef.current = null;
      setWsConnected(false);
      setOnlineCount(0);
      return undefined;
    }

    let disposed = false;
    let initialTimer = null;

    const connect = () => {
      if (disposed) return;
      const wsUrl = buildWsUrl();
      if (!wsUrl) return;

      let ws;
      try {
        ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (disposed) {
            ws.close();
            return;
          }
          attemptRef.current = 0;
          setWsConnected(true);
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          setWsConnected(false);
          if (disposed) return;
          const delay = Math.min(10000, 1500 * 2 ** Math.min(3, attemptRef.current));
          attemptRef.current += 1;
          reconnectTimerRef.current = setTimeout(connect, delay);
        };

        ws.onerror = () => {
          // onclose handles reconnect
        };

        ws.onmessage = (evt) => {
          try {
            const data = JSON.parse(evt.data);
            if (data.type === 'presence') {
              setOnlineCount(Number(data.onlineCount || 0));
              queryClient.invalidateQueries({ queryKey: ['collaboration', 'dm-peers'] });
            } else if (data.type === 'notification:new') {
              if (data.notification?.title) {
                toast.info(data.notification.title, {
                  description: data.notification.message,
                });
              }
              queryClient.invalidateQueries({ queryKey: ['notifications'] });
            } else if (data.type === 'mention_alert') {
              toast.info(`You were @mentioned in #${data.channelName || 'channel'}`);
            } else if (data.type === 'domain:update' && data.module) {
              const targets = MODULE_QUERY_KEYS[data.module] || [[data.module]];
              for (const key of targets) {
                queryClient.invalidateQueries({ queryKey: key });
              }
            } else if (data.type === 'channel_message' || data.type === 'message_reaction') {
              queryClient.invalidateQueries({
                queryKey: ['collaboration', 'messages', data.channelId],
              });
            } else if (data.type === 'direct_message') {
              queryClient.invalidateQueries({ queryKey: ['collaboration', 'dm'] });
            }

            for (const fn of listenersRef.current) {
              try {
                fn(data);
              } catch {
                // ignore listener error
              }
            }
          } catch {
            // ignore non-JSON frames
          }
        };
      } catch {
        setWsConnected(false);
      }
    };

    // Defer slightly so React StrictMode's immediate dev unmount/remount cancels before opening a socket
    initialTimer = setTimeout(connect, 50);

    return () => {
      disposed = true;
      if (initialTimer) clearTimeout(initialTimer);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
      wsRef.current = null;
      setWsConnected(false);
    };
  }, [isAuthenticated, queryClient]);

  const sendEvent = useCallback((payload) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const subscribeMessages = useCallback((handler) => {
    listenersRef.current.add(handler);
    return () => {
      listenersRef.current.delete(handler);
    };
  }, []);

  return (
    <RealtimeContext.Provider
      value={{
        wsConnected,
        onlineCount,
        wsRef,
        sendEvent,
        subscribeMessages,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => useContext(RealtimeContext);
export default RealtimeProvider;
