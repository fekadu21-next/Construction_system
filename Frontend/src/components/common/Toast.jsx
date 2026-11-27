const STYLES = {
  success:
    "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800",
  error:
    "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800",
};

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
      className={`p-3 rounded-lg border text-xs font-semibold flex items-center justify-between ${STYLES[toast.type] || STYLES.error}`}
    >
      <span>{toast.message}</span>
      <button onClick={onDismiss} className="text-xs underline ml-3">
        Dismiss
      </button>
    </div>
  );
}