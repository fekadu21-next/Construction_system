import { AlertTriangle, RefreshCw } from "lucide-react";
import Skeleton from "./Skeleton.jsx";

/**
 * - First load            -> skeleton
 * - Failed with no data   -> error card with retry
 * - Refresh (has data)    -> keeps showing the old data
 */
export default function QueryBoundary({
  loading,
  error,
  data,
  onRetry,
  skeleton,
  children,
}) {
  if (loading && !data) return skeleton ?? <Skeleton />;

  if (error && !data) {
    return (
      <div
        role="alert"
        className="p-8 text-center rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20"
      >
        <AlertTriangle className="w-6 h-6 text-rose-500 mx-auto mb-2" aria-hidden="true" />
        <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">{error}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        )}
      </div>
    );
  }

  return children;
}