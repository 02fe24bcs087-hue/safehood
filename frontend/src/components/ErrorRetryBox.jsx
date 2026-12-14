/**
 * Clean inline error message with a Retry action button for API failures / cold starts.
 */
export default function ErrorRetryBox({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      className="alert alert-error"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        marginBottom: '16px',
      }}
    >
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-xs" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
