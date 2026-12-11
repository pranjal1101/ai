import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../hooks/useAuth';
import { API_BASE_URL } from '../services/api';
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/notificationService';
import {
  extractSocketBaseUrl,
  upsertDedupedNotification,
} from '../utils/crmHelpers';

const NotificationContext = createContext(null);

const INITIAL_STATE = {
  items: [],
  unreadCount: 0,
  isLoading: false,
  error: '',
};

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [state, setState] = useState(INITIAL_STATE);
  const [socketStatus, setSocketStatus] = useState('disconnected');
  const activeUserIdRef = useRef(null);

  const loadNotifications = useCallback(async (params = { limit: 50 }) => {
    setState((prev) => ({ ...prev, isLoading: true, error: '' }));
    try {
      const response = await fetchNotifications(params);
      const data = response.data || {};
      setState({
        items: Array.isArray(data.items) ? data.items : [],
        unreadCount: Number(data.unreadCount || 0),
        isLoading: false,
        error: '',
      });
      return data;
    } catch (err) {
      const message =
        err.response?.data?.message || 'Unable to load notifications.';
      setState((prev) => ({ ...prev, isLoading: false, error: message }));
      throw err;
    }
  }, []);

  useEffect(() => {
    const currentUserId = user?._id ? String(user._id) : null;
    activeUserIdRef.current = currentUserId;

    if (!isAuthenticated || !currentUserId) {
      return undefined;
    }

    let isCancelled = false;

    const syncFromServer = () => {
      fetchNotifications({ limit: 50 })
        .then((response) => {
          if (isCancelled || activeUserIdRef.current !== currentUserId) {
            return;
          }
          const data = response.data || {};
          setState({
            items: Array.isArray(data.items) ? data.items : [],
            unreadCount: Number(data.unreadCount || 0),
            isLoading: false,
            error: '',
          });
        })
        .catch((err) => {
          if (isCancelled || activeUserIdRef.current !== currentUserId) {
            return;
          }
          setState((prev) => ({
            ...prev,
            isLoading: false,
            error:
              err.response?.data?.message || 'Unable to load notifications.',
          }));
        });
    };

    syncFromServer();

    const socketBaseUrl = extractSocketBaseUrl(API_BASE_URL);
    const socket = io(socketBaseUrl, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('connect', () => {
      if (isCancelled) {
        return;
      }
      setSocketStatus('connected');
      syncFromServer();
    });

    socket.on('disconnect', () => {
      if (!isCancelled) {
        setSocketStatus('disconnected');
      }
    });

    socket.on('connect_error', () => {
      if (!isCancelled) {
        setSocketStatus('error');
      }
    });

    socket.on('notification:new', (payload) => {
      if (isCancelled || !payload || !payload._id) {
        return;
      }
      if (payload.userId && String(payload.userId) !== currentUserId) {
        return;
      }
      setState((prev) => {
        const exists = prev.items.find(
          (item) => String(item._id) === String(payload._id)
        );
        const nextItems = upsertDedupedNotification(prev.items, payload);
        let nextUnreadCount = prev.unreadCount;
        if (!exists && !payload.isRead) {
          nextUnreadCount += 1;
        }
        return {
          ...prev,
          items: nextItems,
          unreadCount: nextUnreadCount,
        };
      });
    });

    return () => {
      isCancelled = true;
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [isAuthenticated, user?._id]);

  const markAsRead = useCallback(async (notificationId) => {
    const response = await markNotificationAsRead(notificationId);
    const { notification, unreadCount } = response.data || {};
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        String(item._id) === String(notificationId)
          ? notification || { ...item, isRead: true }
          : item
      ),
      unreadCount:
        typeof unreadCount === 'number'
          ? unreadCount
          : Math.max(0, prev.unreadCount - 1),
    }));
    return notification;
  }, []);

  const markAllRead = useCallback(async () => {
    const response = await markAllNotificationsAsRead();
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) => ({ ...item, isRead: true })),
      unreadCount: response.data?.unreadCount ?? 0,
    }));
    return response.data;
  }, []);

  const value = useMemo(
    () => ({
      notifications: isAuthenticated ? state.items : [],
      unreadCount: isAuthenticated ? state.unreadCount : 0,
      isLoading: isAuthenticated ? state.isLoading : false,
      error: isAuthenticated ? state.error : '',
      socketStatus: isAuthenticated ? socketStatus : 'disconnected',
      refreshNotifications: loadNotifications,
      markAsRead,
      markAllRead,
    }),
    [
      isAuthenticated,
      state.items,
      state.unreadCount,
      state.isLoading,
      state.error,
      socketStatus,
      loadNotifications,
      markAsRead,
      markAllRead,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export default NotificationContext;
