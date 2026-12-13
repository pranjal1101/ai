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
  extractUserId,
  upsertDedupedNotification,
} from '../utils/crmHelpers';

const NotificationContext = createContext(null);

const INITIAL_STATE = {
  ownerId: null,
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
  const hasConnectedBeforeRef = useRef(false);
  const currentUserId = isAuthenticated ? extractUserId(user) : null;

  const loadNotifications = useCallback(
    async (params = { limit: 50 }) => {
      if (!currentUserId) {
        return { items: [], unreadCount: 0 };
      }
      setState((prev) => ({
        ...prev,
        ownerId: currentUserId,
        isLoading: true,
        error: '',
      }));
      try {
        const response = await fetchNotifications(params);
        const data = response.data || {};
        setState({
          ownerId: currentUserId,
          items: Array.isArray(data.items) ? data.items : [],
          unreadCount: Number(data.unreadCount || 0),
          isLoading: false,
          error: '',
        });
        return data;
      } catch (err) {
        const message =
          err.response?.data?.message || 'Unable to load notifications.';
        setState((prev) => ({
          ...prev,
          ownerId: currentUserId,
          isLoading: false,
          error: message,
        }));
        throw err;
      }
    },
    [currentUserId]
  );

  useEffect(() => {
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
            ownerId: currentUserId,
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
            ownerId: currentUserId,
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
      if (hasConnectedBeforeRef.current) syncFromServer();
      hasConnectedBeforeRef.current = true;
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
        const baseItems = prev.ownerId === currentUserId ? prev.items : [];
        const baseUnread =
          prev.ownerId === currentUserId ? prev.unreadCount : 0;
        const exists = baseItems.find(
          (item) => String(item._id) === String(payload._id)
        );
        const nextItems = upsertDedupedNotification(baseItems, payload);
        let nextUnreadCount = baseUnread;
        if (!exists && !payload.isRead) {
          nextUnreadCount += 1;
        }
        return {
          ...prev,
          ownerId: currentUserId,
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
  }, [isAuthenticated, currentUserId]);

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

  const isSameOwner = Boolean(currentUserId && state.ownerId === currentUserId);

  const value = useMemo(
    () => ({
      notifications: isSameOwner ? state.items : [],
      unreadCount: isSameOwner ? state.unreadCount : 0,
      isLoading: isSameOwner ? state.isLoading : false,
      error: isSameOwner ? state.error : '',
      socketStatus: isAuthenticated ? socketStatus : 'disconnected',
      refreshNotifications: loadNotifications,
      markAsRead,
      markAllRead,
    }),
    [
      isSameOwner,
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
