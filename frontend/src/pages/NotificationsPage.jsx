import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useLang } from '../context/LangContext';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';

export default function NotificationsPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadNotifications() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/notifications', { bypassCache: true });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  async function handleMarkAllRead() {
    await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  async function handleOpen(item) {
    if (!item.isRead) {
      await apiRequest(`/api/notifications/${item._id}/read`, { method: 'PATCH' }).catch(
        () => {}
      );
    }
    if (item.complaint) {
      navigate(`/complaints/${item.complaint}`);
    }
  }

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">{t('notifications')}</h1>
          <p className="page-subtitle">
            Live updates when reports are verified, assigned, or resolved.
          </p>
        </div>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleMarkAllRead}>
            <CheckCheck size={15} /> {t('markAllRead')}
          </button>
        )}
      </div>

      <ErrorRetryBox message={error} onRetry={loadNotifications} />

      <div className="card">
        {loading ? (
          <SkeletonCard count={3} />
        ) : notifications.length === 0 ? (
          <div className="empty-inline">{t('noNotifications')}</div>
        ) : (
          <div className="recent-rows">
            {notifications.map((item) => (
              <button
                key={item._id}
                type="button"
                className={`recent-row-item notif-full-row ${
                  item.isRead ? '' : 'unread'
                }`}
                onClick={() => handleOpen(item)}
              >
                <div className="stat-icon-circle bg-green" style={{ width: '38px', height: '38px' }}>
                  <Bell size={16} />
                </div>
                <div className="recent-row-main" style={{ textAlign: 'left' }}>
                  <strong className="recent-row-title">{item.message}</strong>
                  <span className="recent-row-meta">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                {!item.isRead && <span className="badge badge-resolved">New</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
