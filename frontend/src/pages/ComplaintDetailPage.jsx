import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Trash2,
  UsersRound,
} from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ACTIVE_PANEL } from '../utils/panelConfig';
import { defaultMarkerIcon } from '../utils/leafletIcon';
import { PriorityBadge, StatusBadge, VerifiedBadge } from '../components/StatusBadge';
import StatusTimeline from '../components/StatusTimeline';
import TeamMembersStatus from '../components/TeamMembersStatus';
import ConfirmModal from '../components/ConfirmModal';
import SkeletonCard from '../components/SkeletonCard';
import PhotoGallery from '../components/PhotoGallery';
import MultiPhotoUpload from '../components/MultiPhotoUpload';

const WORKER_STEPS = [
  { key: 'Verified', label: 'Assigned' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'CompletedUpload', label: 'Completed' },
  { key: 'Resolved', label: 'Verified by Admin' },
];

export default function ComplaintDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [complaint, setComplaint] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Admin states
  const [priority, setPriority] = useState('Normal');
  const [assignMode, setAssignMode] = useState('team'); // 'team' | 'worker'
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [rejectNote, setRejectNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Worker multi-photo proof states (1-3 photos)
  const [proofFiles, setProofFiles] = useState([]);
  const [proofError, setProofError] = useState('');

  async function loadDetail(bypassCache = false) {
    setLoading(true);
    setError('');
    const requests = [apiRequest(`/api/complaints/${id}`, { bypassCache })];
    if (user?.role === 'admin') {
      requests.push(apiRequest('/api/users/workers', { bypassCache }));
      requests.push(apiRequest('/api/teams', { bypassCache }));
    }

    try {
      const [compData, workersData, teamsData] = await Promise.all(requests);
      const comp = compData.complaint;
      setComplaint(comp);
      setPriority(comp.priority || 'Normal');

      const loadedWorkers = workersData?.workers || [];
      const loadedTeams = teamsData?.teams || [];
      if (workersData) setWorkers(loadedWorkers);
      if (teamsData) setTeams(loadedTeams);

      if (comp.assignedTeam?._id) {
        setAssignMode('team');
        setSelectedTeamId(comp.assignedTeam._id);
      } else if (comp.assignedTo?._id) {
        setAssignMode('worker');
        setSelectedWorkerId(comp.assignedTo._id);
      } else if (loadedTeams.length > 0) {
        const catMatch = loadedTeams.find((t) => t.category === comp.category);
        setAssignMode('team');
        if (catMatch) setSelectedTeamId(catMatch._id);
      } else {
        setAssignMode('worker');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
  }, [id, user?.role]);

  async function handleAdminVerify() {
    setBusy(true);
    try {
      const data = await apiRequest(`/api/complaints/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ priority }),
      });
      setComplaint(data.complaint);
      showToast('Complaint verified!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminAssignSubmit(e) {
    e.preventDefault();
    if (assignMode === 'team' && !selectedTeamId) {
      showToast('Please select a team to assign.', 'error');
      return;
    }
    if (assignMode === 'worker' && !selectedWorkerId) {
      showToast('Please select a worker to assign.', 'error');
      return;
    }

    setBusy(true);
    try {
      const payload =
        assignMode === 'team'
          ? { priority, assignedTeam: selectedTeamId }
          : { priority, assignedTo: selectedWorkerId };

      const data = await apiRequest(`/api/complaints/${id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setComplaint(data.complaint);
      showToast(data.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminReview(action) {
    setBusy(true);
    try {
      const data = await apiRequest(`/api/complaints/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          action,
          note:
            action === 'rework'
              ? rejectNote.trim() || 'Photo is not clear, send again'
              : 'Completion photo verified by Admin',
        }),
      });
      setComplaint(data.complaint);
      setRejectNote('');
      showToast(data.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteConfirmed() {
    setBusy(true);
    try {
      await apiRequest(`/api/complaints/${id}`, { method: 'DELETE' });
      showToast('Complaint deleted permanently.');
      navigate(user?.role === 'admin' ? '/complaints' : '/reports');
    } catch (err) {
      showToast(err.message, 'error');
      setBusy(false);
    }
  }

  async function handleWorkerStart() {
    setBusy(true);
    try {
      const data = await apiRequest(`/api/complaints/${id}/start`, {
        method: 'PATCH',
      });
      setComplaint(data.complaint);
      showToast('Marked In Progress!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleWorkerUploadProof(e) {
    e.preventDefault();
    setProofError('');
    if (proofFiles.length < 1) {
      setProofError('Please select 1 to 3 completion proof photos.');
      return;
    }

    setBusy(true);
    try {
      const fd = new FormData();
      proofFiles.forEach((file) => fd.append('completionPhotos', file));
      const data = await apiRequest(`/api/complaints/${id}/complete`, {
        method: 'POST',
        body: fd,
      });
      setComplaint(data.complaint);
      setProofFiles([]);
      showToast('Proof uploaded! Waiting for Admin verification.');
    } catch (err) {
      setProofError(err.message);
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="dashboard-page">
        <SkeletonCard count={3} />
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <div className="dashboard-page">
        <div
          className="alert alert-error"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}
        >
          <span>{error || 'Complaint not found.'}</span>
          <button type="button" className="btn btn-outline btn-xs" onClick={() => loadDetail(true)}>
            Retry
          </button>
        </div>
        <Link to="/" className="btn btn-outline btn-sm">
          ← Back to {ACTIVE_PANEL.defaultTitle}
        </Link>
      </div>
    );
  }

  const googleMapsUrl = `https://www.google.com/maps?q=${complaint.location.lat},${complaint.location.lng}`;
  const isAdmin = user?.role === 'admin';
  const isWorker = user?.role === 'worker';
  const isOwner = complaint.createdBy?._id === user?.id;

  const hasCompletionProof =
    (complaint.completionPhotos && complaint.completionPhotos.length > 0) ||
    Boolean(complaint.completionPhotoUrl);
  const isTeamTask = Boolean(complaint.assignedTeam?.name);
  const isVerified = complaint.status === 'Resolved' || Boolean(complaint.teamVerified);
  const currentUserId = user?.id || user?._id;
  const teamMemberCount = complaint.assignedTeam?.workers?.length || 0;

  const workerTimelineKey =
    complaint.status === 'Resolved'
      ? 'Resolved'
      : hasCompletionProof
      ? 'CompletedUpload'
      : complaint.status;

  // Order teams so matching category team appears first
  const sortedTeams = [...teams].sort((a, b) => {
    const aMatch = a.category === complaint.category ? 0 : 1;
    const bMatch = b.category === complaint.category ? 0 : 1;
    return aMatch - bMatch;
  });
  const selectedTeamObj = teams.find((t) => t._id === selectedTeamId);

  // Customer sees worker's completion photos after Admin verifies (Resolved)
  const showCompletionGalleryToViewer =
    isAdmin || isWorker || complaint.status === 'Resolved';

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <Link to="/" className="back-inline-link">
            <ArrowLeft size={15} /> Back to {ACTIVE_PANEL.defaultTitle}
          </Link>
          <h1 className="page-title" style={{ marginTop: '6px' }}>
            {complaint.title}
          </h1>
          <p className="page-subtitle">
            Report #{complaint._id.slice(-6).toUpperCase()} • Reported by{' '}
            {complaint.createdBy?.name || 'Citizen'},{' '}
            {new Date(complaint.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div className="complaint-badges">
          <StatusBadge status={complaint.status} />
          {isVerified && (
            <VerifiedBadge label={isTeamTask ? 'Verified • Team' : 'Verified'} />
          )}
          <PriorityBadge priority={complaint.priority} />
        </div>
      </div>

      {/* Full Uncropped Photo Gallery (1-3 photos, click for full screen) */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <h2 className="section-heading">Issue Photos (Tap any photo for full view)</h2>
        <PhotoGallery
          photos={complaint.photos}
          fallbackUrl={complaint.photoUrl}
          altPrefix={complaint.title}
        />
      </div>

      {/* Details Card */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <h2 className="section-heading">Details</h2>
        <div className="detail-table">
          <div className="detail-kv">
            <span>Category</span>
            <strong>{complaint.category}</strong>
          </div>
          <div className="detail-kv">
            <span>Location</span>
            <strong>
              {complaint.address ||
                `${complaint.location.lat.toFixed(4)}, ${complaint.location.lng.toFixed(4)}`}
            </strong>
          </div>
          <div className="detail-kv">
            <span>Priority</span>
            <PriorityBadge priority={complaint.priority} />
          </div>
          <div className="detail-kv">
            <span>Status</span>
            <StatusBadge status={complaint.status} />
          </div>
          {complaint.assignedTeam?.name && (
            <div className="detail-kv">
              <span>Assigned Team</span>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>
                  {complaint.assignedTeam.name} ({complaint.assignedTeam.category})
                </span>
                {isVerified && <VerifiedBadge label="Team Verified" />}
              </strong>
            </div>
          )}
          {complaint.assignedTo?.name && (
            <div className="detail-kv">
              <span>Assigned Worker</span>
              <strong>
                {complaint.assignedTo.name} ({complaint.assignedTo.phone})
              </strong>
            </div>
          )}
          {complaint.dueDate && (
            <div className="detail-kv">
              <span>Due Date</span>
              <strong>{new Date(complaint.dueDate).toLocaleDateString()}</strong>
            </div>
          )}
        </div>
        <TeamMembersStatus
          complaint={complaint}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
        />
        <p className="detail-desc-box">{complaint.description}</p>
      </div>

      {/* ADMIN CONTROLS: Verify & Priority + Assign Worker (Category Team shown FIRST!) */}
      {isAdmin && complaint.status !== 'Resolved' && (
        <div className="detail-grid" style={{ marginBottom: '20px' }}>
          <div className="card">
            <h2 className="section-heading">Verify & Priority</h2>
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select
                className="form-input"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="Urgent">Urgent</option>
                <option value="Normal">Normal</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-full btn-shine"
              onClick={handleAdminVerify}
              disabled={busy}
            >
              <ShieldCheck size={16} />
              {complaint.status === 'Reported' ? 'Verify Complaint' : 'Update Priority'}
            </button>
          </div>

          <div className="card">
            <h2 className="section-heading">Assign Task (Team OR Single Worker)</h2>
            <p className="location-hint" style={{ marginBottom: '12px' }}>
              Choose one option: assign to a whole team or a single worker.
            </p>

            {/* Mutually Exclusive Mode Tabs */}
            <div className="pill-tabs" style={{ marginBottom: '14px' }}>
              <button
                type="button"
                className={`pill-tab ${assignMode === 'team' ? 'active' : ''}`}
                onClick={() => setAssignMode('team')}
              >
                1. Assign a Team
              </button>
              <button
                type="button"
                className={`pill-tab ${assignMode === 'worker' ? 'active' : ''}`}
                onClick={() => setAssignMode('worker')}
              >
                2. Assign a Single Worker
              </button>
            </div>

            <form onSubmit={handleAdminAssignSubmit}>
              {assignMode === 'team' ? (
                <div className="form-group">
                  <label className="form-label" htmlFor="assign-team-select">
                    Select Team (Whole team gets the task)
                  </label>
                  {sortedTeams.length === 0 ? (
                    <p className="location-hint">
                      No teams created yet. Create a team in the Teams page or switch to Single Worker.
                    </p>
                  ) : (
                    <>
                      <select
                        id="assign-team-select"
                        className="form-input"
                        value={selectedTeamId}
                        onChange={(e) => setSelectedTeamId(e.target.value)}
                      >
                        <option value="">-- Select a Team --</option>
                        {sortedTeams.map((t) => (
                          <option key={t._id} value={t._id}>
                            {t.name} ({t.category}) — {t.workers?.length || 0} worker(s)
                            {t.category === complaint.category ? ' ★ Recommended' : ''}
                          </option>
                        ))}
                      </select>

                      {selectedTeamObj && (
                        <div className="team-assign-box" style={{ marginTop: '10px' }}>
                          <div className="team-assign-header" style={{ marginBottom: '6px' }}>
                            <UsersRound size={15} color="#14532d" />
                            <strong>{selectedTeamObj.name}</strong>
                            <span className="badge badge-verified">
                              {selectedTeamObj.category}
                            </span>
                          </div>
                          {selectedTeamObj.workers?.length > 0 ? (
                            <div className="team-member-pills">
                              {selectedTeamObj.workers.map((w) => (
                                <span key={w._id} className="team-member-pill">
                                  {w.name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="location-hint">No workers in this team yet.</p>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="form-group">
                  <label className="form-label" htmlFor="assign-worker-select">
                    Select Single Worker (Only this worker gets the task)
                  </label>
                  {workers.length === 0 ? (
                    <p className="location-hint">
                      No workers yet. Create one in the Workers page.
                    </p>
                  ) : (
                    <select
                      id="assign-worker-select"
                      className="form-input"
                      value={selectedWorkerId}
                      onChange={(e) => setSelectedWorkerId(e.target.value)}
                    >
                      <option value="">-- Select a Worker --</option>
                      {workers.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name} ({w.phone}) — {w.activeTasks || 0} active tasks
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-full btn-shine"
                disabled={busy}
              >
                {busy
                  ? 'Assigning...'
                  : assignMode === 'team'
                  ? 'Assign Whole Team'
                  : 'Assign Single Worker'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Track Status Timeline */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <h2 className="section-heading">Track Status</h2>
        {isWorker ? (
          <StatusTimeline
            currentStatus={workerTimelineKey}
            steps={WORKER_STEPS}
            statusHistory={complaint.statusHistory}
          />
        ) : (
          <StatusTimeline
            currentStatus={complaint.status}
            statusHistory={complaint.statusHistory}
          />
        )}
      </div>

      {/* WORKER ACTION PANEL: Start Work + Upload 1-3 Completion Proof Photos */}
      {isWorker && complaint.status !== 'Resolved' && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h2 className="section-heading">Update Progress & Upload Proof (1–3 Photos)</h2>

          {complaint.rejectionNote && (
            <div className="alert alert-error" style={{ marginBottom: '12px' }}>
              <AlertTriangle size={16} /> <strong>Admin sent back:</strong>{' '}
              {complaint.rejectionNote}
            </div>
          )}

          {hasCompletionProof && (
            <div className="alert alert-success" style={{ marginBottom: '12px' }}>
              <CheckCircle2 size={16} />{' '}
              {isTeamTask ? (
                <span>
                  <strong>
                    {complaint.completionUploadedBy?._id === currentUserId
                      ? 'You'
                      : complaint.completionUploadedBy?.name || 'A team member'}
                  </strong>{' '}
                  uploaded the completion photo — shared with{' '}
                  <strong>{complaint.assignedTeam.name}</strong>. Waiting for
                  Admin verification.
                </span>
              ) : (
                <span>
                  Completion photo uploaded — waiting for Admin verification.
                </span>
              )}
            </div>
          )}

          {proofError && <div className="alert alert-error">{proofError}</div>}

          {complaint.status === 'Verified' && (
            <div style={{ marginBottom: '16px' }}>
              <button
                type="button"
                className="btn btn-primary btn-mobile-big btn-shine"
                onClick={handleWorkerStart}
                disabled={busy}
              >
                Mark In Progress
              </button>
            </div>
          )}

          <form onSubmit={handleWorkerUploadProof}>
            <p className="location-hint" style={{ marginBottom: '10px' }}>
              {isTeamTask
                ? `Note: Uploading a photo shares it with all ${teamMemberCount} members of ${complaint.assignedTeam.name}. Admin approval marks the entire team Verified.`
                : 'Note: Admin will verify your photos before marking Resolved.'}
            </p>
            <MultiPhotoUpload
              files={proofFiles}
              onChange={setProofFiles}
              onError={setProofError}
              inputId="worker-proof-input"
              label="Completion Proof Photos (1 to 3 photos)"
            />
            <button
              type="submit"
              className="btn btn-primary btn-mobile-big btn-shine"
              style={{ marginTop: '14px' }}
              disabled={busy}
            >
              <Camera size={17} />
              <span>{busy ? 'Uploading...' : 'Upload Proof & Mark Completed'}</span>
            </button>
          </form>
        </div>
      )}

      {/* COMPLETION PHOTOS CARD (1-3 photos, full uncropped gallery) */}
      {(hasCompletionProof || isAdmin) && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h2 className="section-heading">Completion Photos — from Worker</h2>

          {hasCompletionProof && showCompletionGalleryToViewer ? (
            <>
              <PhotoGallery
                photos={complaint.completionPhotos}
                fallbackUrl={complaint.completionPhotoUrl}
                altPrefix="Completion proof"
              />
              <p className="location-hint" style={{ marginTop: '10px' }}>
                Uploaded by{' '}
                <strong>
                  {complaint.completionUploadedBy?.name ||
                    complaint.assignedTo?.name ||
                    complaint.assignedTeam?.name ||
                    'Worker'}
                </strong>
                {isTeamTask
                  ? ` (Shared with ${complaint.assignedTeam.name})`
                  : ''}
                {complaint.status === 'Resolved'
                  ? isTeamTask
                    ? ` • All ${teamMemberCount} Team Members Verified by Admin ✓`
                    : ' • Verified by Admin ✓'
                  : ' • Pending Admin Verification'}
                <br />
                {!isAdmin && !isWorker
                  ? "The worker's completion photos are shown here to you — the person who reported the issue."
                  : ''}
              </p>

              {isAdmin && complaint.status !== 'Resolved' && (
                <div className="review-box">
                  {isTeamTask && (
                    <p className="location-hint" style={{ marginBottom: '8px', color: '#14532d', fontWeight: 600 }}>
                      Approving this photo will mark all {teamMemberCount} members of{' '}
                      {complaint.assignedTeam.name} as Verified.
                    </p>
                  )}
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Reject reason if unclear (e.g. Photo is not clear, send again)"
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    style={{ marginBottom: '10px' }}
                  />
                  <div className="tab-group">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleAdminReview('resolve')}
                      disabled={busy}
                    >
                      <CheckCircle2 size={15} />{' '}
                      {isTeamTask
                        ? 'Approve & Verify Whole Team'
                        : 'Approve & Mark Resolved'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => handleAdminReview('rework')}
                      disabled={busy}
                    >
                      Reject Proof (Send Back)
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : hasCompletionProof ? (
            <div className="empty-inline">
              Worker uploaded completion proof — awaiting Admin verification. Photos will appear here once verified.
            </div>
          ) : (
            <div className="empty-inline">
              Worker has not uploaded completion photos yet.
            </div>
          )}
        </div>
      )}

      {/* Location Map + Open in Google Maps */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <h2 className="section-heading">Location</h2>
        <div
          className="map-box"
          style={{ height: '240px', borderRadius: '8px', overflow: 'hidden' }}
        >
          <MapContainer
            center={[complaint.location.lat, complaint.location.lng]}
            zoom={16}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker
              position={[complaint.location.lat, complaint.location.lng]}
              icon={defaultMarkerIcon}
            />
          </MapContainer>
        </div>
        <div className="mini-map-footer" style={{ marginTop: '10px', borderRadius: '8px' }}>
          <span className="mini-coords">
            {complaint.address ? `${complaint.address} • ` : ''}
            Lat {complaint.location.lat.toFixed(4)}, Long {complaint.location.lng.toFixed(4)}
          </span>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-sm"
          >
            <MapPin size={15} /> Open in Google Maps
          </a>
        </div>
      </div>

      {/* Customer Delete ONLY while Reported */}
      {isOwner && complaint.status === 'Reported' && (
        <div className="danger-zone-card">
          <div>
            <strong>Delete Report</strong>
            <p className="location-hint">
              You can delete this report only while it is still Reported (before Admin verifies).
            </p>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            <Trash2 size={15} /> Delete Report
          </button>
        </div>
      )}

      {/* Admin Danger Zone */}
      {isAdmin && (
        <div className="danger-zone-card">
          <div>
            <strong style={{ color: '#991b1b' }}>Danger Zone — Delete Complaint</strong>
            <p className="location-hint">
              Only Admin can delete. The complaint, its photos and its history will be permanently removed.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            <Trash2 size={15} /> Delete Complaint
          </button>
        </div>
      )}

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete this complaint?"
        description={`"${complaint.title}" (Report #${complaint._id
          .slice(-6)
          .toUpperCase()}) will be permanently deleted — its photos, location and full history will be gone. This cannot be undone.`}
        busy={busy}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteConfirmed}
      />
    </div>
  );
}
