import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useToast } from '../context/ToastContext';
import AnimatedNumber from '../components/AnimatedNumber';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';

export default function AdminAnalyticsPage() {
  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAnalytics(bypassCache = false) {
    setLoading(true);
    setError('');
    try {
      const [s, a, c] = await Promise.all([
        apiRequest('/api/complaints/stats', { bypassCache }),
        apiRequest('/api/complaints/activity', { bypassCache }),
        apiRequest('/api/complaints', { bypassCache }),
      ]);
      setStats(s);
      setLogs(a.logs || []);
      setComplaints(c.complaints || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  function handleExportCsv() {
    const header = [
      'ID',
      'Title',
      'Category',
      'Status',
      'Priority',
      'Citizen',
      'Worker',
      'Lat',
      'Lng',
      'Created At',
    ];
    const rows = complaints.map((c) => [
      c._id,
      `"${(c.title || '').replace(/"/g, '""')}"`,
      c.category,
      c.status,
      c.priority,
      `"${(c.createdBy?.name || '').replace(/"/g, '""')}"`,
      `"${(
        c.assignedTeam?.name
          ? `Team: ${c.assignedTeam.name}`
          : c.assignedTo?.name || 'Unassigned'
      ).replace(/"/g, '""')}"`,
      c.location?.lat ?? '',
      c.location?.lng ?? '',
      new Date(c.createdAt).toISOString(),
    ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `safehood-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Excel / CSV report downloaded!');
  }

  function handlePrintPdf() {
    window.print();
  }

  if (loading) {
    return (
      <div className="dashboard-page">
        <SkeletonCard count={3} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-page">
        <ErrorRetryBox message={error} onRetry={() => loadAnalytics(true)} />
      </div>
    );
  }

  const categoryEntries = Object.entries(stats?.byCategory || {});
  const maxCat = Math.max(...categoryEntries.map(([, v]) => v), 1);
  const weeklyTrend = stats?.weeklyTrend || [];
  const maxWeek = Math.max(...weeklyTrend.map((d) => d.count), 1);

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">Analytics & Export Report</h1>
          <p className="page-subtitle">
            Category breakdown, weekly trend, resolution speed, and audit trail.
          </p>
        </div>

        <div className="tab-group">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleExportCsv}>
            <Download size={15} /> Export Excel (CSV)
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handlePrintPdf}>
            <Printer size={15} /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="stats-grid-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div className="icon-stat-card">
          <div>
            <strong className="icon-stat-num">
              {stats?.avgResolveDays ?? 0} days
            </strong>
            <span className="icon-stat-label">Avg. Days to Resolve</span>
          </div>
        </div>
        <div className="icon-stat-card">
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.total ?? 0} />
            </strong>
            <span className="icon-stat-label">Total Complaints</span>
          </div>
        </div>
        <div className="icon-stat-card">
          <div>
            <strong className="icon-stat-num">
              <AnimatedNumber value={stats?.resolved ?? 0} />
            </strong>
            <span className="icon-stat-label">Resolved Issues</span>
          </div>
        </div>
      </div>

      {/* Category & Weekly Trend Charts */}
      <div className="detail-grid" style={{ marginBottom: '20px' }}>
        <div className="card">
          <h2 className="section-heading">Complaints per Category</h2>
          <div className="bar-list">
            {categoryEntries.map(([label, count]) => (
              <div key={label} className="bar-row">
                <div className="bar-row-top">
                  <span>{label}</span>
                  <strong>{count}</strong>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill bar-green"
                    style={{ width: `${Math.round((count / maxCat) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="section-heading">Weekly Trend (Last 7 Days)</h2>
          <div className="bar-list">
            {weeklyTrend.map((day) => (
              <div key={day.label} className="bar-row">
                <div className="bar-row-top">
                  <span>{day.label}</span>
                  <strong>{day.count}</strong>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill bar-dark-green"
                    style={{ width: `${Math.round((day.count / maxWeek) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Log */}
      <div className="card">
        <h2 className="section-heading">Activity Log (Who did what, when)</h2>
        {logs.length === 0 ? (
          <div className="empty-inline">No activity recorded yet.</div>
        ) : (
          <div className="timeline-log" style={{ borderTop: 'none', paddingTop: 0 }}>
            {logs.map((log) => (
              <div key={log._id} className="timeline-log-item">
                <span className="badge badge-normal">{log.actorRole}</span>
                <span className="timeline-log-status">{log.actorName}</span>
                <span className="timeline-log-note">{log.details}</span>
                <span className="timeline-log-time">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
