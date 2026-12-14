import { useEffect, useState } from 'react';
import { Pencil, Trash2, UsersRound } from 'lucide-react';
import { apiRequest } from '../utils/api';
import { useToast } from '../context/ToastContext';
import ConfirmModal from '../components/ConfirmModal';
import SkeletonCard from '../components/SkeletonCard';
import { VerifiedBadge } from '../components/StatusBadge';
import ErrorRetryBox from '../components/ErrorRetryBox';

const TEAM_CATEGORIES = [
  'Streetlight',
  'Footpath',
  'Garbage',
  'Water',
  'Drain',
  'Park',
];

export default function AdminTeamsPage() {
  const { showToast } = useToast();

  const [teams, setTeams] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [editingTeamId, setEditingTeamId] = useState(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Streetlight');
  const [selectedWorkerIds, setSelectedWorkerIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadTeamsAndWorkers(bypassCache = false) {
    setLoading(true);
    setLoadError('');

    const [workersRes, teamsRes] = await Promise.allSettled([
      apiRequest('/api/users/workers', { bypassCache }),
      apiRequest('/api/teams', { bypassCache }),
    ]);

    if (workersRes.status === 'fulfilled') {
      setWorkers(workersRes.value.workers || []);
    } else {
      setLoadError(workersRes.reason?.message || 'Could not load workers list.');
    }

    if (teamsRes.status === 'fulfilled') {
      setTeams(teamsRes.value.teams || []);
    } else {
      setLoadError((prev) =>
        prev
          ? `${prev} | ${teamsRes.reason?.message}`
          : teamsRes.reason?.message || 'Could not load teams.'
      );
    }

    setLoading(false);
  }

  useEffect(() => {
    loadTeamsAndWorkers();
  }, []);

  function toggleWorker(workerId) {
    setSelectedWorkerIds((prev) =>
      prev.includes(workerId)
        ? prev.filter((id) => id !== workerId)
        : [...prev, workerId]
    );
  }

  function startEdit(team) {
    setEditingTeamId(team._id);
    setName(team.name);
    setCategory(team.category);
    setSelectedWorkerIds((team.workers || []).map((w) => w._id || w));
    setError('');
  }

  function resetForm() {
    setEditingTeamId(null);
    setName('');
    setCategory('Streetlight');
    setSelectedWorkerIds([]);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Team name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      if (editingTeamId) {
        const data = await apiRequest(`/api/teams/${editingTeamId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: name.trim(),
            category,
            workers: selectedWorkerIds,
          }),
        });
        setTeams((prev) =>
          prev.map((t) => (t._id === editingTeamId ? data.team : t))
        );
        showToast(data.message);
      } else {
        const data = await apiRequest('/api/teams', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            category,
            workers: selectedWorkerIds,
          }),
        });
        setTeams((prev) => [...prev, data.team]);
        showToast(data.message);
      }
      resetForm();
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/teams/${deleteTarget._id}`, { method: 'DELETE' });
      setTeams((prev) => prev.filter((t) => t._id !== deleteTarget._id));
      if (editingTeamId === deleteTarget._id) resetForm();
      showToast(`Team "${deleteTarget.name}" deleted.`);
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
          <h1 className="page-title">Teams by Category</h1>
          <p className="page-subtitle">
            Organize workers into category teams (Streetlight Team, Garbage Team, etc.).
          </p>
        </div>
      </div>

      <ErrorRetryBox message={loadError} onRetry={() => loadTeamsAndWorkers(true)} />

      <div className="detail-grid">
        {/* Create / Edit Team Form */}
        <div className="card">
          <h2 className="section-heading">
            {editingTeamId ? 'Edit Team' : 'Create New Team'}
          </h2>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="team-name">
                Team Name
              </label>
              <input
                id="team-name"
                type="text"
                className="form-input"
                placeholder="e.g. Streetlight Team"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="team-cat">
                Category (Handles only this category)
              </label>
              <select
                id="team-cat"
                className="form-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {TEAM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                Select Workers ({selectedWorkerIds.length} selected — optional)
              </label>
              {workers.length === 0 ? (
                <p className="location-hint">
                  No workers found yet. You can create the team now and add workers later.
                </p>
              ) : (
                <div className="team-worker-checklist">
                  {workers.map((w) => {
                    const checked = selectedWorkerIds.includes(w._id);
                    return (
                      <label key={w._id} className="team-check-item">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWorker(w._id)}
                        />
                        <div>
                          <strong>{w.name}</strong>
                          <span className="location-hint" style={{ display: 'block' }}>
                            {w.phone} • {w.email}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="tab-group">
              <button
                type="submit"
                className="btn btn-primary btn-shine"
                style={{ flex: 1 }}
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingTeamId
                  ? 'Save Team Changes'
                  : 'Create Team'}
              </button>
              {editingTeamId && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* All Teams List */}
        <div className="card">
          <h2 className="section-heading">All Teams ({teams.length})</h2>

          {loading ? (
            <SkeletonCard count={3} />
          ) : teams.length === 0 ? (
            <div className="empty-inline">
              No teams created yet. Create a category team on the left!
            </div>
          ) : (
            <div className="stack-list">
              {teams.map((team) => (
                <div key={team._id} className="team-list-card">
                  <div className="row-between" style={{ marginBottom: '8px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <UsersRound size={17} color="#14532d" />
                      <strong>{team.name}</strong>
                      <span className="badge badge-verified">{team.category}</span>
                      {team.verifiedTasks > 0 && (
                        <VerifiedBadge label={`${team.verifiedTasks} Verified Task(s)`} />
                      )}
                    </div>

                    <div className="tab-group">
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => startEdit(team)}
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-xs"
                        onClick={() => setDeleteTarget(team)}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </div>

                  {team.workers?.length > 0 ? (
                    <>
                      <div className="team-member-pills">
                        {team.workers.map((w) => (
                          <span key={w._id} className="team-member-pill">
                            {w.name} ({w.phone})
                            {team.verifiedTasks > 0 ? ' • ✓ Verified' : ''}
                          </span>
                        ))}
                      </div>
                      {team.verifiedTasks > 0 && (
                        <p className="location-hint" style={{ marginTop: '6px', color: '#15803d', fontWeight: 600 }}>
                          All {team.workers.length} members verified across {team.verifiedTasks} approved team task(s).
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="location-hint">No workers assigned to this team yet.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this team?"
        description={`"${deleteTarget?.name}" (${deleteTarget?.category}) will be permanently removed. Workers will remain active and can be added to other teams.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
