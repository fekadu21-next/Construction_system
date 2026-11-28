import { RefreshCw } from "lucide-react";
import PageHeader from "./PageHeader.jsx";
import Toast from "./Toast.jsx";
import QueryBoundary from "./QueryBoundary.jsx";

export function RefreshButton({ onClick, loading, label = "Refresh" }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs disabled:opacity-60"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export default function PageShell({
  title,
  subtitle,
  badge,
  actions,
  toast,
  onDismissToast,
  query, // { data, loading, error, reload } straight from useAsyncData
  skeleton,
  embedded = false,
  children,
}) {
  const content = query ? (
    <QueryBoundary
      loading={query.loading}
      error={query.error}
      data={query.data}
      onRetry={query.reload}
      skeleton={skeleton}
    >
      {children}
    </QueryBoundary>
  ) : (
    children
  );

  return (
    <div className={embedded ? "space-y-4" : "space-y-4 max-w-7xl mx-auto pb-12"}>
      {!embedded && <PageHeader title={title} subtitle={subtitle} badge={badge} actions={actions} />}
      {embedded && actions && <div className="flex justify-end gap-2">{actions}</div>}
      <Toast toast={toast} onDismiss={onDismissToast} />
      {content}
    </div>
  );
}