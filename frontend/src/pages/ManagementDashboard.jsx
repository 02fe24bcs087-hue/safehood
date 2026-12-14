import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest, getOptimizedImageUrl } from '../utils/api';
import AnimatedNumber from '../components/AnimatedNumber';
import { PriorityBadge, StatusBadge, VerifiedBadge } from '../components/StatusBadge';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';

function getDueBadge(dueDate, status) {
  if (!dueDate || status === 'Resolved') return null;
  const due = new Date(dueDate);
  const now = new Date();
  const diffHours = (due - now) / (1000 * 60 * 60);

  if (diffHours < 0) {
    return (
      <span className="badge badge-urgent">
        Overdue ({due.toLocaleDateString()})
      </span>
    );
  }
  if (diffHours <= 48) {
    return (
      <span className="badge badge-progress">
        Due Soon ({due.toLocaleDateString()})
      </span>
    );
  }
  return (
    <span className="badge badge-normal">Due: {due.toLocaleDateString()}</span>
  );
}

export default function ManagementDashboard() {
  const { user } = useAuth();
  const { t } = useLang();

  const [stats, setStats] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [verifiedTasks, setVerifiedTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadWorkerDashboard(bypassCache = false) {
    setLoading(true);
    setError('');
    try {
      const [s, tData] = await Promise.all([
        apiRequest('/api/complaints/stats', { bypassCache }),
        apiRequest('/api/complaints/assigned', { bypassCache }),
      ]);
      setStats(s);
      const all = tData.complaints || [];
      setTasks(all.filter((c) => c.status !== 'Resolved'));
      setVerifiedTasks(all.filter((c) => c.status === 'Resolved'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWorkerDashboard();
  }, []);

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">Hello, {user?.name}</h1>
          <p className="page-subtitle">
            {t('myTasks')} • {t('openGoogleMaps')} & {t('uploadProof')}
          </p>
        </div>
      </div>

      {/* Due-Date Alerts */}
      <ErrorRetryBox message={error} onRetry={() => loadWorkerDashboard(true)} />
      {stats?.overdueCount > 0 && (
        <div className="alert alert-error due-alert-row">
          <AlertTriangle size={18} />
          <span>
            <strong>Overdue Alert:</strong> {stats.overdueCount} task(s) are past their due date!
          </span>
        </div>
      )}
      {stats?.dueSoonCount > 0 && (
        <div className="alert alert-warning due-alert-row">
          <Clock size={18} />
          <span>
            <strong>Due Soon:</strong> {stats.dueSoonCount} task(s) are due within 48 hours.
          </span>
        </div>
      )}

      {/* 3 Stat Cards */}
      <div className="stats-grid-3">
        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-amber">
            <ClipboardList size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.total ?? 0} />
            </strong>
            <span className="icon-stat-label">{t('totalTasks')}</span>
          </div>
        </div>

        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-orange">
            <Clock size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.inProgress ?? 0} />
            </strong>
            <span className="icon-stat-label">{t('inProgress')}</span>
          </div>
        </div>

        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-green">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.completed ?? 0} />
            </strong>
            <span className="icon-stat-label">{t('completed')}</span>
          </div>
        </div>
      </div>

      {/* My Assigned Tasks */}
      <div className="card">
        <div className="section-row-header">
          <h2 className="section-heading" style={{ margin: 0 }}>
            My Assigned Tasks
          </h2>
          <Link to="/tasks" className="view-all-link">
            View All →
          </Link>
        </div>

        {loading ? (
          <SkeletonCard count={2} />
        ) : tasks.length === 0 ? (
          <div className="empty-inline">
            No pending tasks assigned to you right now.
          </div>
        ) : (
          <div className="recent-rows">
            {tasks.slice(0, 5).map((task, idx) => (
              <div
                key={task._id}
                className="recent-row-item worker-task-row"
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <img
                  src={getOptimizedImageUrl(task.photoUrl, { width: 160 })}
                  alt={task.title}
                  className="recent-row-thumb"
                  loading="lazy"
                />
                <div className="recent-row-main">
                  <strong className="recent-row-title">{task.title}</strong>
                  <span className="recent-row-meta">
                    {task.address || task.category} • Citizen: {task.createdBy?.name || 'N/A'}
                    {task.assignedTeam?.name ? ` • Team: ${task.assignedTeam.name}` : ''}
                    {task.completionPhotoUrl
                      ? ` • Photo shared by ${task.completionUploadedBy?.name || 'team member'}`
                      : ''}
                  </span>
                  <div className="complaint-badges" style={{ marginTop: '6px', marginBottom: 0 }}>
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                    {task.completionPhotoUrl && (
                      <span className="badge badge-progress">Proof Shared • Pending Approval</span>
                    )}
                    {getDueBadge(task.dueDate, task.status)}
                  </div>
                </div>

                <Link
                  to={`/complaints/${task._id}`}
                  className="btn btn-primary btn-mobile-big btn-shine"
                >
                  <Camera size={16} />
                  <span>{t('uploadProof')}</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recently Verified Tasks */}
      {verifiedTasks.length > 0 && (
        <div className="card" style={{ marginTop: '20px' }}>
          <div className="section-row-header">
            <h2 className="section-heading" style={{ margin: 0 }}>
              Verified Tasks
            </h2>
            <Link to="/completed" className="view-all-link">
              View Completed →
            </Link>
          </div>
          <div className="recent-rows">
            {verifiedTasks.slice(0, 4).map((task) => (
              <div key={task._id} className="recent-row-item worker-task-row">
                <img
                  src={getOptimizedImageUrl(task.completionPhotoUrl || task.photoUrl, {
                    width: 160,
                  })}
                  alt={task.title}
                  className="recent-row-thumb"
                  loading="lazy"
                />
                <div className="recent-row-main">
                  <strong className="recent-row-title">{task.title}</strong>
                  <span className="recent-row-meta">
                    {task.assignedTeam?.name
                      ? `Team: ${task.assignedTeam.name} (All ${
                          task.assignedTeam.workers?.length || 0
                        } members Verified)`
                      : 'Verified by Admin'}
                    {task.completionUploadedBy?.name
                      ? ` • Photo by ${task.completionUploadedBy.name}`
                      : ''}
                  </span>
                  <div className="complaint-badges" style={{ marginTop: '6px', marginBottom: 0 }}>
                    <VerifiedBadge
                      label={task.assignedTeam?.name ? 'Verified • Team' : 'Verified'}
                    />
                    <StatusBadge status={task.status} />
                  </div>
                </div>
                <Link to={`/complaints/${task._id}`} className="btn btn-outline btn-sm">
                  View Details
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
