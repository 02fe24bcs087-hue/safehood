import { Check, ShieldCheck } from 'lucide-react';

const STATUS_CLASSES = {
  Reported: 'badge-reported',
  Verified: 'badge-verified',
  'In Progress': 'badge-progress',
  Resolved: 'badge-resolved',
};

const PRIORITY_CLASSES = {
  Urgent: 'badge-urgent',
  Normal: 'badge-normal',
  Low: 'badge-low',
};

/**
 * Status pill badge:
 * Reported = Grey, Verified = Blue, In Progress = Orange, Resolved = Green
 */
export function StatusBadge({ status }) {
  return (
    <span className={`badge ${STATUS_CLASSES[status] || 'badge-reported'}`}>
      {status === 'Resolved' && (
        <span className="badge-check-pop">
          <Check size={12} strokeWidth={3} />
        </span>
      )}
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <span className={`badge ${PRIORITY_CLASSES[priority] || 'badge-normal'}`}>
      {priority}
    </span>
  );
}

/**
 * Distinct green "Verified" badge for Admin-approved completion proof / team verification.
 */
export function VerifiedBadge({ label = 'Verified' }) {
  return (
    <span className="badge badge-team-verified">
      <span className="badge-check-pop">
        <ShieldCheck size={12} strokeWidth={2.5} />
      </span>
      {label}
    </span>
  );
}
