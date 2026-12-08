'use client';

/**
 * "Load more" under a list, with how many are shown, e.g. "Showing 20 of 134".
 * @param {{ shown: number, total?: number | null, more: boolean, loading?: boolean,
 *   onClick: () => void, testId?: string, className?: string }} props
 */
export default function LoadMore({
  shown,
  total = null,
  more,
  loading = false,
  onClick,
  testId = 'load-more',
  className = 'mt-4',
}) {
  if (!more && (total === null || total <= shown)) return null;
  return (
    <div className={`flex flex-col items-center gap-1 ${className}`}>
      {total !== null && (
        <p className="text-xs text-stone-500" data-testid={`${testId}-count`}>
          Showing {shown} of {total}
        </p>
      )}
      {more && (
        <button
          type="button"
          onClick={onClick}
          disabled={loading}
          data-testid={testId}
          className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50 disabled:opacity-50"
        >
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}
