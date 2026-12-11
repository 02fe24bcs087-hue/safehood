import { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useLang } from '../context/LangContext';

function SimpleBarChart({ title, dataObj, barColorClass = 'bar-green' }) {
  const entries = Object.entries(dataObj || {});
  const maxVal = Math.max(...entries.map(([, val]) => val), 1);

  return (
    <div className="card chart-card">
      <h3 className="section-heading">{title}</h3>
      <div className="bar-list">
        {entries.map(([label, count]) => {
          const widthPct = Math.round((count / maxVal) * 100);
          return (
            <div key={label} className="bar-row">
              <div className="bar-row-top">
                <span>{label}</span>
                <strong>{count}</strong>
              </div>
              <div className="bar-track">
                <div
                  className={`bar-fill ${barColorClass}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Dashboard showing 4 summary cards (Total, Resolved, Pending, Urgent)
 * and simple charts by status and category.
 */
export default function DashboardSummary({ refreshTrigger = 0 }) {
  const { t } = useLang();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    apiRequest('/api/complaints/stats')
      .then((data) => {
        if (!ignore) setStats(data);
      })
      .catch(() => {
        // Keep dashboard unobtrusive if stats fail
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [refreshTrigger]);

  if (loading && !stats) {
    return (
      <div className="card" style={{ marginBottom: '20px' }}>
        Loading dashboard summary...
      </div>
    );
  }

  if (!stats) return null;

  return (
    <section className="dashboard-section">
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">{t('totalComplaints')}</span>
          <strong className="stat-value">{stats.total}</strong>
        </div>
        <div className="stat-card stat-resolved">
          <span className="stat-label">{t('resolved')}</span>
          <strong className="stat-value">{stats.resolved}</strong>
        </div>
        <div className="stat-card stat-pending">
          <span className="stat-label">{t('pending')}</span>
          <strong className="stat-value">{stats.pending}</strong>
        </div>
        <div className="stat-card stat-urgent">
          <span className="stat-label">{t('urgent')}</span>
          <strong className="stat-value">{stats.urgent}</strong>
        </div>
        {stats.totalUsers !== undefined && (
          <div className="stat-card">
            <span className="stat-label">{t('totalUsers')}</span>
            <strong className="stat-value">{stats.totalUsers}</strong>
          </div>
        )}
        {stats.totalEmployees !== undefined && (
          <div className="stat-card">
            <span className="stat-label">{t('totalEmployees')}</span>
            <strong className="stat-value">{stats.totalEmployees}</strong>
          </div>
        )}
      </div>

      <div className="charts-grid">
        <SimpleBarChart title="Complaints by Status" dataObj={stats.byStatus} />
        <SimpleBarChart
          title="Complaints by Category"
          dataObj={stats.byCategory}
          barColorClass="bar-dark-green"
        />
      </div>
    </section>
  );
}
