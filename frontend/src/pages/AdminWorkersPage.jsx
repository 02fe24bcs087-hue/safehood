import { useEffect, useState } from 'react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useToast } from '../context/ToastContext';
import ConfirmModal from '../components/ConfirmModal';
import SkeletonCard from '../components/SkeletonCard';
import { VerifiedBadge } from '../components/StatusBadge';
import ErrorRetryBox from '../components/ErrorRetryBox';

export default function AdminWorkersPage() {
  const { showToast } = useToast();

  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadWorkers(bypassCache = false) {
    setLoading(true);
    setLoadError('');
    try {
      const data = await apiRequest('/api/users/workers', { bypassCache });
      setWorkers(data.workers || []);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWorkers();
  }, []);

  async function handleCreateWorker(e) {
    e.preventDefault();
    setError('');
    const digits = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError('Phone number must be 10 digits starting with 6, 7, 8, or 9.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    try {
      const data = await apiRequest('/api/users/workers', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone: digits, password }),
      });
      setWorkers((prev) =>
        [...prev, data.worker].sort((a, b) => a.name.localeCompare(b.name))
      );
      showToast(data.message);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/users/workers/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      setWorkers((prev) => prev.filter((w) => w._id !== deleteTarget._id));
      showToast(`Worker "${deleteTarget.name}" deleted.`);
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
          <h1 className="page-title">Manage Workers</h1>
          <p className="page-subtitle">
            Create field worker accounts and manage active employees.
          </p>
        </div>
      </div>

      <ErrorRetryBox message={loadError} onRetry={() => loadWorkers(true)} />

      <div className="detail-grid">
        {/* Create Worker Form */}
        <div className="card">
          <h2 className="section-heading">Create Worker Account</h2>
          <p className="card-subtitle">
            Workers log in to the Management Panel using their Phone/Email and Password.
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleCreateWorker}>
            <div className="form-group">
              <label className="form-label" htmlFor="w-name">
                Full Name
              </label>
              <input
                id="w-name"
                type="text"
                className="form-input"
                placeholder="e.g. Vikram Singh"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="w-email">
                Email Address
              </label>
              <input
                id="w-email"
                type="email"
                className="form-input"
                placeholder="e.g. vikram@safehood.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="w-phone">
                Phone Number (10 digits)
              </label>
              <input
                id="w-phone"
                type="tel"
                maxLength={10}
                className="form-input"
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="w-pwd">
                Password
              </label>
              <div className="password-input-wrap">
                <input
                  id="w-pwd"
                  type={showPwd ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="eye-toggle-btn"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label="Toggle password visibility"
                >
                  {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-shine"
              disabled={saving}
            >
              {saving ? 'Creating Worker...' : 'Create Worker Account'}
            </button>
          </form>
        </div>

        {/* Workers List */}
        <div className="card">
          <h2 className="section-heading">Workers List ({workers.length})</h2>
          {loading ? (
            <SkeletonCard count={3} />
          ) : workers.length === 0 ? (
            <div className="empty-inline">No workers created yet.</div>
          ) : (
            <div className="workers-list">
              {workers.map((w) => (
                <div key={w._id} className="worker-row">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong>{w.name}</strong>
                      {w.verifiedTasks > 0 && (
                        <VerifiedBadge label={`${w.verifiedTasks} Verified`} />
                      )}
                    </div>
                    <p className="location-hint">
                      {w.email} • {w.phone} • <strong>{w.activeTasks || 0} active tasks</strong> •{' '}
                      <strong>{w.verifiedTasks || 0} verified</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-xs"
                    onClick={() => setDeleteTarget(w)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this worker?"
        description={`"${deleteTarget?.name}" will be permanently removed. Any pending tasks assigned to them will return to Verified for reassignment.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
