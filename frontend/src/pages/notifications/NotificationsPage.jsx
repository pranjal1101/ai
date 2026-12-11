import { useMemo, useState } from 'react';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import AppHeader from '../../components/layout/AppHeader';
import { useNotifications } from '../../hooks/useNotifications';
import {
  extractApiErrorMessage,
  formatNotificationTypeLabel,
  NOTIFICATION_TYPES,
} from '../../utils/crmHelpers';

function formatTimestamp(iso) {
  if (!iso) {
    return '—';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return parsed.toLocaleString();
}

export default function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    socketStatus,
    refreshNotifications,
    markAsRead,
    markAllRead,
  } = useNotifications();

  const [readFilter, setReadFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [busyId, setBusyId] = useState('');
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const visibleNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (readFilter === 'unread' && item.isRead) {
        return false;
      }
      if (readFilter === 'read' && !item.isRead) {
        return false;
      }
      if (typeFilter && item.type !== typeFilter) {
        return false;
      }
      return true;
    });
  }, [notifications, readFilter, typeFilter]);

  async function handleRefresh() {
    setActionError('');
    setFeedbackMessage('');
    try {
      await refreshNotifications({ limit: 50 });
      setFeedbackMessage('Notifications synchronized.');
    } catch (err) {
      setActionError(
        extractApiErrorMessage(err, 'Unable to refresh notifications.')
      );
    }
  }

  async function handleMarkRead(id) {
    setBusyId(id);
    setActionError('');
    setFeedbackMessage('');
    try {
      await markAsRead(id);
    } catch (err) {
      setActionError(
        extractApiErrorMessage(err, 'Unable to mark notification as read.')
      );
    } finally {
      setBusyId('');
    }
  }

  async function handleMarkAllRead() {
    setIsMarkingAll(true);
    setActionError('');
    setFeedbackMessage('');
    try {
      await markAllRead();
      setFeedbackMessage('All notifications marked as read.');
    } catch (err) {
      setActionError(
        extractApiErrorMessage(err, 'Unable to mark all notifications as read.')
      );
    } finally {
      setIsMarkingAll(false);
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card">
          <div className="mp-section-header">
            <div>
              <h1 className="mp-heading">
                <Bell size={20} aria-hidden="true" /> Notifications
              </h1>
              <p className="mp-lead">
                Persistent alerts across intent shifts, leads, campaigns, and
                task follow-ups ({unreadCount} unread).
              </p>
            </div>
            <div className="mp-button-row">
              <span className="mp-env-pill" title="Real-time connection state">
                Live: {socketStatus === 'connected' ? 'Connected' : socketStatus}
              </span>
              <button
                type="button"
                className="mp-btn"
                onClick={handleRefresh}
                disabled={isLoading}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Refresh
              </button>
              <button
                type="button"
                className="mp-btn mp-btn--primary"
                onClick={handleMarkAllRead}
                disabled={isMarkingAll || unreadCount === 0}
              >
                <CheckCheck size={14} aria-hidden="true" />
                Mark All Read
              </button>
            </div>
          </div>

          {feedbackMessage && (
            <div className="mp-alert mp-alert--success" role="status">
              {feedbackMessage}
            </div>
          )}

          {(error || actionError) && (
            <div className="mp-alert mp-alert--error" role="alert">
              {actionError || error}
            </div>
          )}

          <div className="mp-filter-bar">
            <div className="mp-field">
              <label className="mp-label" htmlFor="notification-read-filter">
                Read State
              </label>
              <select
                id="notification-read-filter"
                className="mp-input"
                value={readFilter}
                onChange={(e) => setReadFilter(e.target.value)}
              >
                <option value="all">All notifications</option>
                <option value="unread">Unread only</option>
                <option value="read">Read only</option>
              </select>
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="notification-type-filter">
                Notification Type
              </label>
              <select
                id="notification-type-filter"
                className="mp-input"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">All types</option>
                {NOTIFICATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {formatNotificationTypeLabel(type)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isLoading ? (
            <p className="mp-muted">Loading notifications...</p>
          ) : visibleNotifications.length === 0 ? (
            <div className="mp-empty-state">
              <p className="mp-muted">No notifications to display.</p>
            </div>
          ) : (
            <ul className="mp-notification-list">
              {visibleNotifications.map((notification) => (
                <li
                  key={notification._id}
                  className={`mp-notification-item${
                    notification.isRead ? '' : ' mp-notification-item--unread'
                  }`}
                >
                  <div className="mp-notification-body">
                    <div className="mp-notification-meta">
                      <span className="mp-env-pill">
                        {formatNotificationTypeLabel(notification.type)}
                      </span>
                      <StatusBadge
                        status={notification.isRead ? 'Read' : 'Unread'}
                      />
                      <span className="mp-cell-sub">
                        {formatTimestamp(notification.createdAt)}
                      </span>
                    </div>
                    <p className="mp-notification-message">
                      {notification.message}
                    </p>
                  </div>
                  {!notification.isRead && (
                    <button
                      type="button"
                      className="mp-btn mp-btn--compact"
                      disabled={busyId === notification._id}
                      onClick={() => handleMarkRead(notification._id)}
                    >
                      {busyId === notification._id ? 'Saving...' : 'Mark Read'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
