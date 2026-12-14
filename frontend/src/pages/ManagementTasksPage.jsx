import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Camera, CheckCircle2, MapPin } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { apiRequest, buildQueryString, getOptimizedImageUrl } from '../utils/api';
import { PriorityBadge, StatusBadge, VerifiedBadge } from '../components/StatusBadge';
import SkeletonCard from '../components/SkeletonCard';
import PhotoGallery from '../components/PhotoGallery';
import ErrorRetryBox from '../components/ErrorRetryBox';
import PaginationBar from '../components/PaginationBar';

const STATUS_TABS = ['', 'Verified', 'In Progress', 'Resolved'];
const PAGE_LIMIT = 12;

function isOverdue(dueDate, status) {
  return Boolean(dueDate && status !== 'Resolved' && new Date(dueDate) < new Date());
}

export default function ManagementTasksPage() {
  const [searchParams] = useSearchParams();
  const { t } = useLang();

  const [tasks, setTasks] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramSearch = searchParams.get('search');
    if (paramSearch !== null) setSearch(paramSearch);
  }, [searchParams]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  async function loadTasks(bypassCache = false) {
    setLoading(true);
    setError('');
    const qs = buildQueryString({
      status: statusFilter,
      search,
      page,
      limit: PAGE_LIMIT,
    });

    try {
      const data = await apiRequest(`/api/complaints/assigned${qs}`, { bypassCache });
      setTasks(data.complaints || []);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount ?? (data.complaints || []).length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, [statusFilter, search, page]);

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">{t('myTasks')}</h1>
          <p className="page-subtitle">
            Sorted Urgent first. Tap any task to start work or upload completion proof.
          </p>
        </div>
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
        <input
          type="text"
          className="form-input"
          placeholder={t('searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ErrorRetryBox message={error} onRetry={() => loadTasks(true)} />

      {loading ? (
        <SkeletonCard count={3} />
      ) : tasks.length === 0 ? (
        <div className="card empty-state">
          <h3>No tasks found</h3>
          <p>Try clearing your filters or check back after Admin assigns tasks.</p>
        </div>
      ) : (
        <div className="stack-list">
          {tasks.map((task) => {
            const overdue = isOverdue(task.dueDate, task.status);
            const gmaps = `https://www.google.com/maps?q=${task.location.lat},${task.location.lng}`;
            const hasProof =
              (task.completionPhotos && task.completionPhotos.length > 0) ||
              Boolean(task.completionPhotoUrl);
            const isTeamTask = Boolean(task.assignedTeam?.name);
            const isVerified = task.status === 'Resolved' || Boolean(task.teamVerified);
            const teamSize = task.assignedTeam?.workers?.length || 0;

            return (
              <div
                key={task._id}
                className={`card ${overdue ? 'overdue-card' : ''}`}
              >
                <div className="worker-card-stack">
                  <PhotoGallery
                    photos={task.photos}
                    fallbackUrl={task.photoUrl}
                    altPrefix={task.title}
                    mode="card"
                  />
                  <div className="worker-card-body">
                    <div className="complaint-badges">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                      {isVerified && (
                        <VerifiedBadge
                          label={isTeamTask ? 'Verified • Whole Team' : 'Verified'}
                        />
                      )}
                      {!isVerified && hasProof && (
                        <span className="badge badge-progress">
                          Photo Shared • Pending Approval
                        </span>
                      )}
                      {task.dueDate && (
                        <span
                          className={`badge ${overdue ? 'badge-urgent' : 'badge-normal'}`}
                        >
                          {overdue ? 'OVERDUE: ' : 'Due: '}
                          {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    <h3 className="complaint-title">{task.title}</h3>
                    <p className="detail-meta">
                      {task.address || task.category} • Citizen: {task.createdBy?.name || 'N/A'} (
                      {task.createdBy?.phone || 'N/A'})
                      {task.assignedTeam?.name ? ` • Team: ${task.assignedTeam.name}` : ''}
                    </p>

                    {hasProof && (
                      <div className="team-shared-photo-strip">
                        <img
                          src={getOptimizedImageUrl(
                            task.completionPhotoUrl || task.completionPhotos?.[0],
                            { width: 160 }
                          )}
                          alt="Completion proof"
                          className="team-shared-photo-thumb"
                          loading="lazy"
                        />
                        <div>
                          <strong>
                            {isVerified
                              ? isTeamTask
                                ? `Verified — All ${teamSize} members of ${task.assignedTeam.name} are Verified`
                                : 'Verified by Admin'
                              : isTeamTask
                              ? `Completion photo shared with ${task.assignedTeam.name}`
                              : 'Completion photo uploaded'}
                          </strong>
                          <div className="location-hint">
                            Photo by {task.completionUploadedBy?.name || 'team member'}
                            {!isVerified ? ' • Waiting Admin approval' : ''}
                          </div>
                        </div>
                      </div>
                    )}

                    {task.rejectionNote && (
                      <div className="alert alert-error" style={{ padding: '8px 12px', marginBottom: '10px', marginTop: '10px' }}>
                        <AlertTriangle size={14} /> Admin note: {task.rejectionNote}
                      </div>
                    )}

                    <div className="worker-big-actions" style={{ marginTop: '12px' }}>
                      <Link
                        to={`/complaints/${task._id}`}
                        className="btn btn-primary btn-mobile-big btn-shine"
                      >
                        {isVerified ? <CheckCircle2 size={17} /> : <Camera size={17} />}
                        <span>
                          {isVerified
                            ? 'View Verified Task'
                            : hasProof
                            ? 'View Shared Proof'
                            : task.status === 'Verified'
                            ? `${t('markInProgress')} / ${t('uploadProof')}`
                            : t('uploadProof')}
                        </span>
                      </Link>
                      <a
                        href={gmaps}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline btn-mobile-big"
                      >
                        <MapPin size={17} />
                        <span>{t('openGoogleMaps')}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={setPage}
      />
    </div>
  );
}
