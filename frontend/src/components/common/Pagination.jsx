export default function Pagination({ pagination, onPageChange, disabled = false }) {
  if (!pagination || pagination.totalPages <= 1) {
    return null;
  }

  const { page, totalPages, total } = pagination;

  return (
    <div className="mp-pagination" role="navigation" aria-label="Pagination">
      <span className="mp-pagination-info">
        Page {page} of {totalPages} ({total} total)
      </span>
      <div className="mp-action-row mp-action-row--flush">
        <button
          type="button"
          className="mp-btn mp-btn--compact"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="mp-btn mp-btn--compact"
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
