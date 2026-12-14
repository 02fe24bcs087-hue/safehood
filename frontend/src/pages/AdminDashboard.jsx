import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  HardHat,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, getOptimizedImageUrl } from '../utils/api';
import AnimatedNumber from '../components/AnimatedNumber';
import DonutChart from '../components/DonutChart';
import { PriorityBadge, StatusBadge, VerifiedBadge } from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';

export default function AdminDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadDashboard(bypassCache = false) {
    setLoading(true);
    setError('');
    try {
      const [statsData, complaintsData] = await Promise.all([
        apiRequest('/api/complaints/stats', { bypassCache }),
        apiRequest('/api/complaints?limit=5', { bypassCache }),
      ]);
      setStats(statsData);
      setRecent(complaintsData.complaints || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleQuickVerify(complaint) {
    try {
      await apiRequest(`/api/complaints/${complaint._id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ priority: complaint.priority }),
      });
      showToast(`"${complaint.title}" verified!`);
      loadDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/complaints/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Complaint deleted permanently.');
      setDeleteTarget(null);
      loadDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="dashboard-page">
      {/* Gradient Green Welcome Banner (matches Page 7) */}
      <div className="admin-welcome-banner shimmer-banner">
        <h1 className="banner-title">Welcome back, {user?.name}</h1>
        <p className="banner-subtitle">
          {todayFormatted} • Your neighbourhood at a glance
        </p>
        <div className="banner-chips">
          <span className="banner-chip">
            New today: <strong>{stats?.newToday ?? 0}</strong>
          </span>
          <span
            className={`banner-chip ${
              (stats?.needsVerify ?? 0) > 0 ? 'pulse-urgent-chip' : ''
            }`}
          >
            Needs verify: <strong>{stats?.needsVerify ?? 0}</strong>
          </span>
          <span className="banner-chip">
            Resolved this week: <strong>{stats?.resolvedThisWeek ?? 0}</strong>
          </span>
        </div>
      </div>

      {/* 4 Icon Stat Cards (live from MongoDB) */}
      <div className="stats-grid-4">
        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-green">
            <Users size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.totalUsers ?? 0} />
            </strong>
            <span className="icon-stat-label">Total Users</span>
            <span className="icon-stat-delta">
              +{stats?.usersThisWeek ?? 0} this week
            </span>
          </div>
        </div>

        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-blue">
            <HardHat size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.totalEmployees ?? 0} />
            </strong>
            <span className="icon-stat-label">Total Employees</span>
            <span className="icon-stat-delta">
              +{stats?.employeesThisWeek ?? 0} this week
            </span>
          </div>
        </div>

        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-orange">
            <ClipboardList size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.total ?? 0} />
            </strong>
            <span className="icon-stat-label">Total Complaints</span>
            <span className="icon-stat-delta">
              +{stats?.newToday ?? 0} today
            </span>
          </div>
        </div>

        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-green">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.resolved ?? 0} />
            </strong>
            <span className="icon-stat-label">Resolved</span>
            <span className="icon-stat-delta">
              +{stats?.resolvedThisWeek ?? 0} this week
            </span>
          </div>
        </div>
      </div>

      {/* Complaints by Status Donut Chart */}
      <ErrorRetryBox message={error} onRetry={() => loadDashboard(true)} />
      <div className="card" style={{ marginBottom: '20px' }}>
        <h2 className="section-heading">Complaints by Status</h2>
        <DonutChart byStatus={stats?.byStatus} total={stats?.total ?? 0} />
      </div>

      {/* Recent Complaints */}
      <div className="card">
        <div className="section-row-header">
          <h2 className="section-heading" style={{ margin: 0 }}>
            Recent Complaints
          </h2>
          <Link to="/complaints" className="view-all-link">
            View All →
          </Link>
        </div>

        {loading ? (
          <SkeletonCard count={3} />
        ) : recent.length === 0 ? (
          <div className="empty-inline">No complaints reported yet.</div>
        ) : (
          <div className="recent-rows">
            {recent.map((item, idx) => (
              <div
                key={item._id}
                className="recent-row-item"
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <img
                  src={getOptimizedImageUrl(item.photoUrl, { width: 160 })}
                  alt={item.title}
                  className="recent-row-thumb"
                  onClick={() => navigate(`/complaints/${item._id}`)}
                  style={{ cursor: 'pointer' }}
                  loading="lazy"
                />
                <div
                  className="recent-row-main"
                  onClick={() => navigate(`/complaints/${item._id}`)}
                  style={{ cursor: 'pointer' }}
                >
                  <strong className="recent-row-title">{item.title}</strong>
                  <span className="recent-row-meta">
                    {item.address || item.category} •{' '}
                    {item.createdBy?.name || 'Citizen'}
                    {item.assignedTeam?.name
                      ? item.status === 'Resolved'
                        ? ` • Team: ${item.assignedTeam.name} (All ${
                            item.assignedTeam.workers?.length || 0
                          } Verified)`
                        : ` • Team: ${item.assignedTeam.name}`
                      : ''}
                  </span>
                </div>

                <div className="row-actions-group">
                  <PriorityBadge priority={item.priority} />
                  {item.status === 'Reported' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => handleQuickVerify(item)}
                    >
                      Verify
                    </button>
                  ) : item.status === 'Verified' && !item.assignedTo && !item.assignedTeam ? (
                    <Link
                      to={`/complaints/${item._id}`}
                      className="btn btn-primary btn-xs"
                    >
                      Assign
                    </Link>
                  ) : (
                    <>
                      <StatusBadge status={item.status} />
                      {item.assignedTeam?.name && item.status === 'Resolved' && (
                        <VerifiedBadge
                          label={`Team Verified (${item.assignedTeam.workers?.length || 0})`}
                        />
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-xs"
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this complaint?"
        description={`"${deleteTarget?.title}" will be permanently deleted — its photo, location and full history will be gone. This cannot be undone.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
