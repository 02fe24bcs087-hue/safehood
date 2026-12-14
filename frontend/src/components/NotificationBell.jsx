import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useLang } from '../context/LangContext';

/**
 * In-app notification bell with unread count badge, dropdown, and link to /notifications.
 */
export default function NotificationBell() {
  const { t } = useLang();
  const navigate = useNavigate();
  const wrapperRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  async function fetchNotifications() {
    try {
      const data = await apiRequest('/api/notifications', { bypassCache: true });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // Silent background refresh
    }
  }

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 20000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleMarkAllRead() {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  }

  async function handleItemClick(item) {
    if (!item.isRead) {
      try {
        await apiRequest(`/api/notifications/${item._id}/read`, { method: 'PATCH' });
        setNotifications((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    setOpen(false);
    if (item.complaint) {
      navigate(`/complaints/${item.complaint}`);
    } else {
      navigate('/notifications');
    }
  }

  return (
    <div className="notif-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className="topbar-icon-btn"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) fetchNotifications();
        }}
        aria-label="Notifications"
      >
        <Bell size={19} />
        {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-dropdown modal-pop">
          <div className="notif-header">
            <strong>{t('notifications')}</strong>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="notif-mark-btn"
                  onClick={handleMarkAllRead}
                >
                  {t('markAllRead')}
                </button>
              )}
              <Link
                to="/notifications"
                className="notif-mark-btn"
                onClick={() => setOpen(false)}
              >
                View all
              </Link>
            </div>
          </div>

          <div className="notif-list">
            {notifications.length === 0 ? (
              <div className="notif-empty">{t('noNotifications')}</div>
            ) : (
              notifications.slice(0, 8).map((item) => (
                <button
                  key={item._id}
                  type="button"
                  className={`notif-item ${item.isRead ? '' : 'unread'}`}
                  onClick={() => handleItemClick(item)}
                >
                  <p className="notif-msg">{item.message}</p>
                  <span className="notif-time">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
