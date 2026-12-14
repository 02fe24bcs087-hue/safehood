import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Plus,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest, getOptimizedImageUrl } from '../utils/api';
import AnimatedNumber from '../components/AnimatedNumber';
import { StatusBadge } from '../components/StatusBadge';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';

export default function UserDashboard() {
  const { user } = useAuth();
  const { t } = useLang();

  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadUserDashboard(bypassCache = false) {
    setLoading(true);
    setError('');
    try {
      const [statsData, listData] = await Promise.all([
        apiRequest('/api/complaints/stats', { bypassCache }),
        apiRequest('/api/complaints/mine?limit=4', { bypassCache }),
      ]);
      setStats(statsData);
      setRecent(listData.complaints || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUserDashboard();
  }, []);

  return (
    <div className="dashboard-page">
      {/* Greeting */}
      <div className="page-top-header">
        <div>
          <h1 className="page-title">Hello, {user?.name}</h1>
          <p className="page-subtitle">
            Make your neighbourhood safer by reporting issues.
          </p>
        </div>
      </div>

      <ErrorRetryBox message={error} onRetry={() => loadUserDashboard(true)} />

      {/* 4 Stat Cards */}
      <div className="stats-grid-4">
        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-amber">
            <FileText size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.total ?? 0} />
            </strong>
            <span className="icon-stat-label">{t('totalReports')}</span>
          </div>
        </div>

        <div className="icon-stat-card stagger-card">
          <div className="stat-icon-circle bg-blue">
            <ShieldCheck size={20} />
          </div>
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.verified ?? 0} />
            </strong>
            <span className="icon-stat-label">{t('verified')}</span>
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
              <AnimatedNumber value={stats?.resolved ?? 0} />
            </strong>
            <span className="icon-stat-label">{t('resolved')}</span>
          </div>
        </div>
      </div>

      {/* Big Report a New Issue CTA */}
      <Link to="/report" className="big-cta-banner btn-shine">
        <Plus size={20} />
        <span>Report a New Issue</span>
      </Link>

      {/* My Recent Reports */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="section-row-header">
          <h2 className="section-heading" style={{ margin: 0 }}>
            My Recent Reports
          </h2>
          <Link to="/reports" className="view-all-link">
            View All →
          </Link>
        </div>

        {loading ? (
          <SkeletonCard count={2} />
        ) : recent.length === 0 ? (
          <div className="empty-inline">
            No reports yet. Tap <strong>Report a New Issue</strong> above to get started!
          </div>
        ) : (
          <div className="recent-rows">
            {recent.map((item, idx) => (
              <Link
                key={item._id}
                to={`/complaints/${item._id}`}
                className="recent-row-item"
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <img
                  src={getOptimizedImageUrl(item.photoUrl, { width: 160 })}
                  alt={item.title}
                  className="recent-row-thumb"
                  loading="lazy"
                />
                <div className="recent-row-main">
                  <strong className="recent-row-title">{item.title}</strong>
                  <span className="recent-row-meta">
                    {item.address || item.category} •{' '}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <StatusBadge status={item.status} />
                <ChevronRight size={18} className="row-arrow" />
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* How It Works in 3 Steps */}
      <div className="card">
        <h2 className="section-heading">How It Works</h2>
        <div className="how-steps-grid">
          <div className="how-step-card">
            <div className="how-step-num">1. Report</div>
            <Camera size={22} className="how-step-icon" />
            <p>Snap a photo and pin the spot on the map.</p>
          </div>
          <div className="how-step-card">
            <div className="how-step-num">2. Verify</div>
            <ShieldCheck size={22} className="how-step-icon" />
            <p>Admin verifies priority and assigns a field worker.</p>
          </div>
          <div className="how-step-card">
            <div className="how-step-num">3. Fix + Photo</div>
            <Wrench size={22} className="how-step-icon" />
            <p>Worker repairs it and uploads completion proof for you to see.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
