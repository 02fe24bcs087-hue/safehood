import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest, buildQueryString } from '../utils/api';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import ComplaintMiniMap from '../components/ComplaintMiniMap';
import DashboardSummary from '../components/DashboardSummary';
import ComplaintFilters from '../components/ComplaintFilters';
import AdminWorkersTab from '../components/AdminWorkersTab';

const PRIORITIES = ['Urgent', 'Normal', 'Low'];
const EMPTY_FILTERS = { search: '', status: '', category: '', priority: '' };

/**
 * Single Admin complaint card with controls to verify/assign and review proof photos.
 */
function AdminComplaintCard({ complaint, workers, onUpdated }) {
  const [priority, setPriority] = useState(complaint.priority || 'Normal');
  const [workerId, setWorkerId] = useState(complaint.assignedTo?._id || '');
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleAssign(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!workerId) {
      setError('Please select a worker first.');
      return;
    }

    setSaving(true);
    try {
      const data = await apiRequest(`/api/complaints/${complaint._id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ priority, assignedTo: workerId }),
      });
      setMessage(data.message);
      onUpdated(data.complaint);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleReview(action) {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const data = await apiRequest(`/api/complaints/${complaint._id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ action, note: reviewNote }),
      });
      setMessage(data.message);
      setReviewNote('');
      onUpdated(data.complaint);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card admin-card">
      <div className="admin-card-grid">
        {/* Left side: Complaint details + Admin action forms */}
        <div className="admin-card-info">
          <div className="complaint-badges">
            <StatusBadge status={complaint.status} />
            <PriorityBadge priority={complaint.priority} />
            <span className="category-chip" style={{ marginBottom: 0 }}>
              {complaint.category}
            </span>
          </div>

          <h3 className="detail-title" style={{ fontSize: '1.2rem' }}>
            {complaint.title}
          </h3>
          <p className="detail-meta">
            Citizen: <strong>{complaint.createdBy?.name || 'Unknown'}</strong> (
            {complaint.createdBy?.phone || 'N/A'}) •{' '}
            {new Date(complaint.createdAt).toLocaleString()}
          </p>
          <p className="complaint-desc" style={{ WebkitLineClamp: 'unset' }}>
            {complaint.description}
          </p>

          {error && <div className="alert alert-error">{error}</div>}
          {message && <div className="alert alert-success">{message}</div>}

          {/* Verify & Assign Form (disabled once Resolved) */}
          {complaint.status !== 'Resolved' && (
            <form onSubmit={handleAssign} className="admin-action-box">
              <div className="admin-controls-row">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Priority</label>
                  <select
                    className="form-input"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Assign Worker</label>
                  <select
                    className="form-input"
                    value={workerId}
                    onChange={(e) => setWorkerId(e.target.value)}
                  >
                    <option value="">-- Select Worker --</option>
                    {workers.map((w) => (
                      <option key={w._id} value={w._id}>
                        {w.name} ({w.phone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-sm"
                style={{ marginTop: '10px' }}
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : complaint.status === 'Reported'
                  ? 'Verify & Assign Worker'
                  : 'Update Priority / Worker'}
              </button>
            </form>
          )}

          {/* Completion Photo Review Box */}
          {complaint.completionPhotoUrl && complaint.status !== 'Resolved' && (
            <div className="review-box">
              <strong>Worker submitted completion proof!</strong>
              <input
                type="text"
                className="form-input"
                placeholder="Optional note (e.g. Verified good work / Photo unclear)"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                style={{ margin: '8px 0' }}
              />
              <div className="tab-group">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleReview('resolve')}
                  disabled={saving}
                >
                  Approve & Mark Resolved
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleReview('rework')}
                  disabled={saving}
                >
                  Send Back to In Progress
                </button>
              </div>
            </div>
          )}

          <div style={{ marginTop: '12px' }}>
            <Link to={`/complaints/${complaint._id}`} className="btn btn-outline btn-sm">
              View Full Timeline
            </Link>
          </div>
        </div>

        {/* Right side: Photos + Mini Map */}
        <div className="admin-card-media">
          <div className="media-pair">
            <div>
              <span className="media-label">Problem Photo</span>
              <img
                src={complaint.photoUrl}
                alt={complaint.title}
                className="media-img"
              />
            </div>
            <div>
              <span className="media-label">Completion Photo</span>
              {complaint.completionPhotoUrl ? (
                <img
                  src={complaint.completionPhotoUrl}
                  alt="Completion proof"
                  className="media-img"
                />
              ) : (
                <div className="media-empty">Not uploaded yet</div>
              )}
            </div>
          </div>

          <ComplaintMiniMap
            lat={complaint.location.lat}
            lng={complaint.location.lng}
          />
        </div>
      </div>
    </div>
  );
}

export default function AdminPanel() {
  const { user } = useAuth();
  const { t } = useLang();

  const [activeTab, setActiveTab] = useState('complaints'); // 'complaints' | 'workers'
  const [complaints, setComplaints] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statsVersion, setStatsVersion] = useState(0);

  // Load workers once on mount
  useEffect(() => {
    apiRequest('/api/users/workers')
      .then((data) => setWorkers(data.workers))
      .catch(() => {});
  }, []);

  // Load complaints whenever filters change
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    const qs = buildQueryString(filters);

    apiRequest(`/api/complaints${qs}`)
      .then((data) => {
        if (!ignore) setComplaints(data.complaints);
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

  function handleUpdated(updatedComplaint) {
    setComplaints((prev) =>
      prev.map((item) =>
        item._id === updatedComplaint._id ? updatedComplaint : item
      )
    );
    setStatsVersion((v) => v + 1);
  }

  function handleWorkerCreated(newWorker) {
    setWorkers((prev) =>
      [...prev, newWorker].sort((a, b) => a.name.localeCompare(b.name))
    );
    setStatsVersion((v) => v + 1);
  }

  return (
    <div className="container">
      <div className="panel-header">
        <div>
          <h1 className="card-title">{t('adminPanel')}</h1>
          <p className="card-subtitle">
            Welcome, {user?.name}. Verify complaints, assign workers, and approve completion photos.
          </p>
        </div>
        <div className="tab-group">
          <button
            type="button"
            className={`btn ${activeTab === 'complaints' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('complaints')}
          >
            Complaints ({complaints.length})
          </button>
          <button
            type="button"
            className={`btn ${activeTab === 'workers' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('workers')}
          >
            Workers ({workers.length})
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <DashboardSummary refreshTrigger={statsVersion} />

      {activeTab === 'workers' ? (
        <AdminWorkersTab workers={workers} onWorkerCreated={handleWorkerCreated} />
      ) : (
        <>
          <ComplaintFilters
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(EMPTY_FILTERS)}
          />

          {loading ? (
            <div className="card">Loading complaints...</div>
          ) : complaints.length === 0 ? (
            <div className="card empty-state">
              <h3>No matching complaints found</h3>
              <p>Try clearing filters or wait for citizen reports.</p>
            </div>
          ) : (
            <div className="stack-list">
              {complaints.map((complaint) => (
                <AdminComplaintCard
                  key={complaint._id}
                  complaint={complaint}
                  workers={workers}
                  onUpdated={handleUpdated}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
