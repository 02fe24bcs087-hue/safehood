import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest, buildQueryString } from '../utils/api';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import ComplaintMiniMap from '../components/ComplaintMiniMap';
import ComplaintFilters from '../components/ComplaintFilters';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const EMPTY_FILTERS = { search: '', status: '', category: '', priority: '' };

function WorkerTaskCard({ task, onUpdated }) {
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(e) {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please select a JPG, PNG, or WEBP image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Image is larger than 5 MB.');
      e.target.value = '';
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleStartWork() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const data = await apiRequest(`/api/complaints/${task._id}/start`, {
        method: 'PATCH',
      });
      setMessage(data.message);
      onUpdated(data.complaint);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadProof(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!photo) {
      setError('Please choose a completion proof photo first.');
      return;
    }

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('completionPhoto', photo);

      const data = await apiRequest(`/api/complaints/${task._id}/complete`, {
        method: 'POST',
        body: formData,
      });

      setMessage(data.message);
      setPhoto(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
      onUpdated(data.complaint);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card admin-card">
      <div className="admin-card-grid">
        {/* Left side: Task info & Worker actions */}
        <div className="admin-card-info">
          <div className="complaint-badges">
            <StatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
            <span className="category-chip" style={{ marginBottom: 0 }}>
              {task.category}
            </span>
          </div>

          <h3 className="detail-title" style={{ fontSize: '1.2rem' }}>
            {task.title}
          </h3>
          <p className="detail-meta">
            Citizen: <strong>{task.createdBy?.name || 'Citizen'}</strong> (
            {task.createdBy?.phone || 'N/A'}) •{' '}
            {new Date(task.createdAt).toLocaleDateString()}
          </p>
          <p className="complaint-desc" style={{ WebkitLineClamp: 'unset' }}>
            {task.description}
          </p>

          {error && <div className="alert alert-error">{error}</div>}
          {message && <div className="alert alert-success">{message}</div>}

          {/* Step 1: Mark In Progress */}
          {task.status === 'Verified' && (
            <div className="admin-action-box">
              <p style={{ fontSize: '0.88rem', marginBottom: '10px' }}>
                Ready to start fixing this issue?
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleStartWork}
                disabled={busy}
              >
                {busy ? 'Updating...' : 'Mark In Progress'}
              </button>
            </div>
          )}

          {/* Step 2: Upload Completion Proof */}
          {task.status === 'In Progress' && (
            <div className="admin-action-box">
              {task.completionPhotoUrl ? (
                <div className="alert alert-success" style={{ marginBottom: '10px' }}>
                  Completion photo uploaded — waiting for Admin verification.
                </div>
              ) : (
                <p style={{ fontSize: '0.88rem', marginBottom: '10px' }}>
                  Upload a photo showing the completed repair:
                </p>
              )}

              <form onSubmit={handleUploadProof}>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="form-input"
                  onChange={handleFileChange}
                />
                {previewUrl && (
                  <div className="photo-preview-box">
                    <img
                      src={previewUrl}
                      alt="Completion preview"
                      className="photo-preview"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: '10px' }}
                  disabled={busy}
                >
                  {busy
                    ? 'Uploading Proof...'
                    : task.completionPhotoUrl
                    ? 'Replace Completion Photo'
                    : 'Upload Completion Proof'}
                </button>
              </form>
            </div>
          )}

          {task.status === 'Resolved' && (
            <div className="alert alert-success" style={{ marginTop: '12px' }}>
              Approved & Resolved by Admin!
            </div>
          )}

          <div style={{ marginTop: '12px' }}>
            <Link to={`/complaints/${task._id}`} className="btn btn-outline btn-sm">
              View Full Timeline
            </Link>
          </div>
        </div>

        {/* Right side: Photos + Mini Map */}
        <div className="admin-card-media">
          <div className="media-pair">
            <div>
              <span className="media-label">Problem Photo</span>
              <img src={task.photoUrl} alt={task.title} className="media-img" />
            </div>
            <div>
              <span className="media-label">Completion Photo</span>
              {task.completionPhotoUrl ? (
                <img
                  src={task.completionPhotoUrl}
                  alt="Completion proof"
                  className="media-img"
                />
              ) : (
                <div className="media-empty">Upload proof after repair</div>
              )}
            </div>
          </div>

          <ComplaintMiniMap lat={task.location.lat} lng={task.location.lng} />
        </div>
      </div>
    </div>
  );
}

export default function ManagementPanel() {
  const { user } = useAuth();
  const { t } = useLang();
  const [tasks, setTasks] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    const qs = buildQueryString(filters);

    apiRequest(`/api/complaints/assigned${qs}`)
      .then((data) => {
        if (!ignore) setTasks(data.complaints);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [filters]);

  function handleUpdated(updatedTask) {
    setTasks((prev) =>
      prev.map((item) => (item._id === updatedTask._id ? updatedTask : item))
    );
  }

  return (
    <div className="container">
      <div className="panel-header">
        <div>
          <h1 className="card-title">{t('managementPanel')}</h1>
          <p className="card-subtitle">
            Welcome, {user?.name}. Assigned tasks sorted by priority (Urgent first).
          </p>
        </div>
        <span className="role-pill" style={{ fontSize: '0.85rem' }}>
          Assigned: {tasks.length}
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <ComplaintFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_FILTERS)}
      />

      {loading ? (
        <div className="card">Loading your assigned tasks...</div>
      ) : tasks.length === 0 ? (
        <div className="card empty-state">
          <h3>No matching assigned tasks</h3>
          <p>Try clearing filters or wait for Admin to assign a task.</p>
        </div>
      ) : (
        <div className="stack-list">
          {tasks.map((task) => (
            <WorkerTaskCard key={task._id} task={task} onUpdated={handleUpdated} />
          ))}
        </div>
      )}
    </div>
  );
}
