import { AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "../../schedule/scheduleUi.jsx";

export default function ConfirmDeleteModal({
  isDark,
  title = "Delete item",
  description,
  confirmLabel = "Delete",
  busy = false,
  error = "",
  onCancel,
  onConfirm,
}) {
  return (
    <Modal
      isDark={isDark}
      title={title}
      subtitle="This action cannot be undone."
      onClose={onCancel}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {busy ? "Deleting…" : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{description}</p>
          {error && (
            <p className="mt-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
