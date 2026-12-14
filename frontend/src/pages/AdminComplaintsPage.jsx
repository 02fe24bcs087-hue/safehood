import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { apiRequest, buildQueryString, getOptimizedImageUrl } from '../utils/api';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge, VerifiedBadge } from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';
import PaginationBar from '../components/PaginationBar';

const STATUS_TABS = ['', 'Reported', 'Verified', 'In Progress', 'Resolved'];
const PAGE_LIMIT = 15;

export default function AdminComplaintsPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const paramSearch = searchParams.get('search');
    if (paramSearch !== null) setSearch(paramSearch);
  }, [searchParams]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, categoryFilter, priorityFilter, search]);

  async function loadComplaints(bypassCache = false) {
    setLoading(true);
    setError('');
    try {
      const qs = buildQueryString({
        status: statusFilter,
        category: categoryFilter,
        priority: priorityFilter,
        search,
        page,
        limit: PAGE_LIMIT,
      });
      const data = await apiRequest(`/api/complaints${qs}`, { bypassCache });
      setComplaints(data.complaints || []);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount ?? (data.complaints || []).length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadComplaints();
  }, [statusFilter, categoryFilter, priorityFilter, search, page]);

  async function handleQuickVerify(item) {
    try {
      const data = await apiRequest(`/api/complaints/${item._id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ priority: item.priority }),
      });
      setComplaints((prev) =>
        prev.map((c) => (c._id === item._id ? data.complaint : c))
      );
      showToast('Complaint verified!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/complaints/${deleteTarget._id}`, { method: 'DELETE' });
      setComplaints((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      showToast('Complaint deleted permanently.');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">All Complaints</h1>
          <p className="page-subtitle">
            Verify reports, assign field workers, review proof photos, or delete spam.
          </p>
        </div>
        <span className="role-pill">{totalCount || complaints.length} Total</span>
      </div>

      <div className="card filter-toolbar">
        <div className="pill-tabs">
          {STATUS_TABS.map((s) => (
            <button
              key={s || 'all'}
              type="button"
              className={`pill-tab ${statusFilter === s ? 'active' : ''}`}
              onClick={() => setStatusFilter(s)}
            >
              {s || 'All'}
            </button>
          ))}
        </div>

        <div className="toolbar-controls">
          <input
            type="text"
            className="form-input"
            placeholder="Search title, area, description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-input"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ maxWidth: '170px' }}
          >
            <option value="">All Categories</option>
            <option value="Streetlight">Streetlight</option>
            <option value="Footpath">Footpath</option>
            <option value="Garbage">Garbage</option>
            <option value="Water">Water</option>
            <option value="Drain">Drain</option>
            <option value="Park">Park</option>
          </select>
          <select
            className="form-input"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            style={{ maxWidth: '150px' }}
          >
            <option value="">All Priorities</option>
            <option value="Urgent">Urgent</option>
            <option value="Normal">Normal</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      <ErrorRetryBox message={error} onRetry={() => loadComplaints(true)} />

      {loading ? (
        <SkeletonCard count={4} />
      ) : complaints.length === 0 ? (
        <div className="card empty-state">
          <h3>No matching complaints</h3>
          <p>Try clearing filters or wait for citizens to report issues.</p>
        </div>
      ) : (
        <div className="card">
          <div className="recent-rows">
            {complaints.map((item, idx) => (
              <div
                key={item._id}
                className="recent-row-item"
                style={{ animationDelay: `${idx * 40}ms` }}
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
                    {item.category} • {item.createdBy?.name || 'Citizen'}
                    {item.assignedTeam?.name
                      ? item.status === 'Resolved'
                        ? ` • Team: ${item.assignedTeam.name} (All ${
                            item.assignedTeam.workers?.length || 0
                          } members Verified)`
                        : ` • Team: ${item.assignedTeam.name}`
                      : item.assignedTo?.name
                      ? ` • Worker: ${item.assignedTo.name}`
                      : ''}
                    {item.completionPhotoUrl && item.status !== 'Resolved'
                      ? item.completionUploadedBy?.name
                        ? ` • Proof by ${item.completionUploadedBy.name} — ready to review!`
                        : ' • Proof ready!'
                      : ''}
                  </span>
                </div>

                <div className="row-actions-group">
                  <StatusBadge status={item.status} />
                  {item.assignedTeam?.name && item.status === 'Resolved' && (
                    <VerifiedBadge
                      label={`Team Verified (${item.assignedTeam.workers?.length || 0})`}
                    />
                  )}
                  <PriorityBadge priority={item.priority} />
                  {item.status === 'Reported' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => handleQuickVerify(item)}
                    >
                      Verify
                    </button>
                  )}
                  <Link
                    to={`/complaints/${item._id}`}
                    className="btn btn-outline btn-xs"
                  >
                    {item.status === 'Resolved'
                      ? 'View'
                      : item.completionPhotoUrl
                      ? 'Review Proof'
                      : 'Assign / Open'}
                  </Link>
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
          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalCount={totalCount}
            onPageChange={setPage}
          />
        </div>
      )}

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
