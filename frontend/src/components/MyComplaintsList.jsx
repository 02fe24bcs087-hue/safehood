import { Link } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from './StatusBadge';

/**
 * Displays a list of citizen complaints as clean Zomato/Swiggy-style cards.
 */
export default function MyComplaintsList({ complaints, loading, error, onReportClick }) {
  if (loading) {
    return <div className="card">Loading your complaints...</div>;
  }

  if (error) {
    return <div className="alert alert-error">{error}</div>;
  }

  if (complaints.length === 0) {
    return (
      <div className="card empty-state">
        <h3>No complaints reported yet</h3>
        <p>Spot a broken streetlight or damaged road? Report it in under a minute.</p>
        {onReportClick && (
          <button type="button" className="btn btn-primary" onClick={onReportClick}>
            + Report First Issue
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="complaints-grid">
      {complaints.map((item) => (
        <div key={item._id} className="complaint-card">
          <img
            src={item.photoUrl}
            alt={item.title}
            className="complaint-thumb"
          />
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
            <div className="complaint-card-footer">
              <Link to={`/complaints/${item._id}`} className="btn btn-outline btn-sm">
                View Details
              </Link>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
