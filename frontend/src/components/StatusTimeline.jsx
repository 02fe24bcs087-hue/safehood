import { Check } from 'lucide-react';

const DEFAULT_STEPS = [
  { key: 'Reported', label: 'Reported' },
  { key: 'Verified', label: 'Verified' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Resolved', label: 'Resolved' },
];

/**
 * Horizontal step-by-step progress timeline (matches Pages 8 & 9).
 */
export default function StatusTimeline({
  currentStatus,
  steps = DEFAULT_STEPS,
  statusHistory = [],
  showLog = true,
}) {
  const currentIndex = Math.max(
    0,
    steps.findIndex((s) => s.key === currentStatus)
  );
  const progressPct =
    steps.length > 1 ? Math.round((currentIndex / (steps.length - 1)) * 100) : 0;

  return (
    <div className="track-timeline-wrap">
      <div className="track-bar-container">
        <div className="track-line-bg">
          <div className="track-line-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div className="track-nodes">
          {steps.map((step, index) => {
            const isDone = index < currentIndex || currentStatus === 'Resolved';
            const isActive = index === currentIndex && currentStatus !== 'Resolved';
            return (
              <div key={step.key} className="track-node">
                <div
                  className={`track-circle ${isDone ? 'done' : ''} ${
                    isActive ? 'active' : ''
                  }`}
                >
                  {isDone ? <Check size={14} strokeWidth={3} /> : isActive ? '•' : ''}
                </div>
                <span
                  className={`track-label ${isDone || isActive ? 'bold' : ''}`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {showLog && statusHistory.length > 0 && (
        <div className="timeline-log">
          <h4 className="timeline-log-title">Activity Log</h4>
          {statusHistory.map((item, idx) => (
            <div key={idx} className="timeline-log-item">
              <span className="timeline-log-status">{item.status}</span>
              <span className="timeline-log-note">
                {item.note || 'Status updated'}
                {item.changedBy?.name ? ` — by ${item.changedBy.name}` : ''}
              </span>
              <span className="timeline-log-time">
                {new Date(item.changedAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
