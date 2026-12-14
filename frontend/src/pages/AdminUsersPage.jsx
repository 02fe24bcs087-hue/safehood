import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useToast } from '../context/ToastContext';
import ConfirmModal from '../components/ConfirmModal';
import SkeletonCard from '../components/SkeletonCard';
import ErrorRetryBox from '../components/ErrorRetryBox';
import PaginationBar from '../components/PaginationBar';

const PAGE_LIMIT = 20;

export default function AdminUsersPage() {
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search]);

  async function loadUsers(bypassCache = false) {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    params.set('page', String(page));
    params.set('limit', String(PAGE_LIMIT));

    try {
      const data = await apiRequest(`/api/users/customers?${params.toString()}`, {
        bypassCache,
      });
      setUsers(data.users || []);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount ?? (data.users || []).length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, [search, page]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest(`/api/users/customers/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      setUsers((prev) => prev.filter((u) => u._id !== deleteTarget._id));
      showToast(res.message);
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
          <h1 className="page-title">Citizens / Users ({totalCount || users.length})</h1>
          <p className="page-subtitle">
            View registered citizens. Deleting a user also removes all of their reports.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '18px', padding: '14px' }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search user by name, email, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ErrorRetryBox message={error} onRetry={() => loadUsers(true)} />

      <div className="card">
        {loading ? (
          <SkeletonCard count={3} />
        ) : users.length === 0 ? (
          <div className="empty-inline">No citizens found.</div>
        ) : (
          <>
            <div className="workers-list">
              {users.map((u) => (
                <div key={u._id} className="worker-row">
                  <div>
                    <strong>{u.name}</strong>
                    <p className="location-hint">
                      {u.email} • {u.phone || 'No phone'} •{' '}
                      <strong>{u.reportCount} report(s)</strong> • Joined{' '}
                      {new Date(u.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-xs"
                    onClick={() => setDeleteTarget(u)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              ))}
            </div>
            <PaginationBar
              page={page}
              totalPages={totalPages}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this user?"
        description={`"${deleteTarget?.name}" and all ${deleteTarget?.reportCount || 0} of their report(s) will be permanently deleted. This cannot be undone.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
