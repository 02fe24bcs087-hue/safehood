import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { useLang } from '../context/LangContext';
import { apiRequest } from '../utils/api';
import { VerifiedBadge } from '../components/StatusBadge';
import SkeletonCard from '../components/SkeletonCard';
import PhotoGallery from '../components/PhotoGallery';
import ErrorRetryBox from '../components/ErrorRetryBox';

export default function ManagementCompletedPage() {
  const { t } = useLang();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadCompleted(bypassCache = false) {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/complaints/assigned', { bypassCache });
      const done = (data.complaints || []).filter(
        (c) => Boolean(c.completionPhotoUrl) || c.status === 'Resolved'
      );
      setTasks(done);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCompleted();
  }, []);

  return (
    <div className="dashboard-page">
      <div className="page-top-header">
        <div>
          <h1 className="page-title">{t('completed')}</h1>
          <p className="page-subtitle">
            Completed repairs with proof photos and Admin verification status.
          </p>
        </div>
      </div>

      <ErrorRetryBox message={error} onRetry={() => loadCompleted(true)} />

      {loading ? (
        <SkeletonCard count={2} />
      ) : tasks.length === 0 ? (
        <div className="card empty-state">
          <h3>No completed tasks yet</h3>
          <p>Tasks will appear here once you upload completion proof photos.</p>
        </div>
      ) : (
        <div className="complaints-grid">
          {tasks.map((task) => (
            <div key={task._id} className="complaint-card">
              <div style={{ padding: '10px 10px 0' }}>
                <PhotoGallery
                  photos={task.completionPhotos}
                  fallbackUrl={task.completionPhotoUrl || task.photoUrl}
                  altPrefix={task.title}
                  mode="card"
                />
              </div>
              <div className="complaint-card-body">
                <div className="complaint-badges">
                  {task.status === 'Resolved' ? (
                    <VerifiedBadge
                      label={task.assignedTeam?.name ? 'Team Verified' : 'Verified'}
                    />
                  ) : (
                    <span className="badge badge-progress">
                      <Clock size={12} /> Waiting Admin Verification
                    </span>
                  )}
                </div>
                <h3 className="complaint-title">{task.title}</h3>
                <p className="complaint-meta">
                  {task.category} • {new Date(task.updatedAt).toLocaleDateString()}
                  {task.assignedTeam?.name
                    ? ` • Team: ${task.assignedTeam.name} (${
                        task.assignedTeam.workers?.length || 0
                      } members${task.status === 'Resolved' ? ' Verified' : ''})`
                    : ''}
                  {task.completionUploadedBy?.name
                    ? ` • Photo by ${task.completionUploadedBy.name}`
                    : ''}
                </p>
                <div className="complaint-card-footer">
                  <Link to={`/complaints/${task._id}`} className="btn btn-outline btn-sm">
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
