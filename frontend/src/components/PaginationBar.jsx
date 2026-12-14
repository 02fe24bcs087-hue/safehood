/**
 * Compact page navigation bar shown when paginated lists span multiple pages.
 */
export default function PaginationBar({ page, totalPages, totalCount, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;

  return (
    <div
      className="row-between"
      style={{
        marginTop: '18px',
        paddingTop: '14px',
        borderTop: '1px solid var(--border-color, #e2e8f0)',
        flexWrap: 'wrap',
        gap: '10px',
      }}
    >
      <span className="location-hint">
        Page {page} of {totalPages}
        {typeof totalCount === 'number' ? ` (${totalCount} total)` : ''}
      </span>
      <div className="tab-group">
        <button
          type="button"
          className="btn btn-outline btn-xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          ← Previous
        </button>
        <button
          type="button"
          className="btn btn-outline btn-xs"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next →
        </button>
      </div>
    </div>
  );
}
