import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { apiRequest, buildQueryString } from '../utils/api';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import SkeletonCard from '../components/SkeletonCard';
import PhotoGallery from '../components/PhotoGallery';
import ErrorRetryBox from '../components/ErrorRetryBox';
import PaginationBar from '../components/PaginationBar';

const STATUS_TABS = ['', 'Reported', 'Verified', 'In Progress', 'Resolved'];
const PAGE_LIMIT = 12;

export default function UserMyReportsPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [sort, setSort] = useState('newest');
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
  }, [statusFilter, search, sort]);

  async function loadReports(bypassCache = false) {
    setLoading(true);
    setError('');
    const qs = buildQueryString({
      status: statusFilter,
      search,
      sort,
      page,
      limit: PAGE_LIMIT,
    });

    try {
      const data = await apiRequest(`/api/complaints/mine${qs}`, { bypassCache });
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
    loadReports();
  }, [statusFilter, search, sort, page]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/complaints/${deleteTarget._id}`, { method: 'DELETE' });
      setComplaints((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      showToast('Report deleted.');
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
          <h1 className="page-title">My Reports</h1>
          <p className="page-subtitle">
            Track status updates, view worker proof photos, or delete unverified reports.
          </p>
        </div>
        <Link to="/report" className="btn btn-primary btn-sm btn-shine">
          + Report Issue
        </Link>
      </div>

      {/* Filter Tabs + Search + Sort */}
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
            placeholder="Search your reports..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-input"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            style={{ maxWidth: '170px' }}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>
      </div>

      <ErrorRetryBox message={error} onRetry={() => loadReports(true)} />

      {loading ? (
        <SkeletonCard count={3} />
      ) : complaints.length === 0 ? (
        <div className="card empty-state">
          <h3>No matching reports</h3>
          <p>Submit a new report or clear your active filters.</p>
          <Link to="/report" className="btn btn-primary btn-sm">
            + Report Issue
          </Link>
        </div>
      ) : (
        <div className="complaints-grid">
          {complaints.map((item, idx) => (
            <div
              key={item._id}
              className="complaint-card"
              style={{ animationDelay: `${idx * 50}ms` }}
            >
              <div style={{ padding: '10px 10px 0' }}>
                <PhotoGallery
                  photos={item.photos}
                  fallbackUrl={item.photoUrl}
                  altPrefix={item.title}
                  mode="card"
                />
              </div>
              <div className="complaint-card-body">
                <div className="complaint-badges">
                  <StatusBadge status={item.status} />
                  <PriorityBadge priority={item.priority} />
                </div>
                <h3 className="complaint-title">{item.title}</h3>
                <p className="complaint-meta">
                  {item.category} • {new Date(item.createdAt).toLocaleDateString()}
                </p>
                <p className="complaint-desc">{item.description}</p>
                <div className="complaint-card-footer row-between">
                  <Link to={`/complaints/${item._id}`} className="btn btn-outline btn-sm">
                    View Details
                  </Link>
                  {/* Customer can delete ONLY while status is still Reported */}
                  {item.status === 'Reported' && (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => setDeleteTarget(item)}
                      title="Delete unverified report"
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={setPage}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this report?"
        description={`"${deleteTarget?.title}" will be permanently deleted. This cannot be undone.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
