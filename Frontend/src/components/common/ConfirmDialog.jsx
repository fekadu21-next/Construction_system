import React from "react";
import { AlertTriangle, AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";

/**
 * ConfirmDialog Component
 * For confirming critical operations (approvals, rejections, deletes, cancel, reassign)
 */
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  type = "danger", // "danger" | "warning" | "info" | "success"
  loading = false,
}) {
  if (!isOpen) return null;

  const typeConfig = {
    danger: {
      icon: AlertCircle,
      iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400",
      buttonBg: "bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/30",
    },
    warning: {
      icon: AlertTriangle,
      iconBg: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400",
      buttonBg: "bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/30",
    },
    info: {
      icon: AlertCircle,
      iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400",
      buttonBg: "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/30",
    },
    success: {
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400",
      buttonBg: "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/30",
    },
  };

  const currentType = typeConfig[type] || typeConfig.danger;
  const Icon = currentType.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
        onClick={() => {
          if (!loading) onClose();
        }}
      />

      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#0d1a30] border border-slate-200/90 dark:border-slate-800 shadow-2xl p-6 z-10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-4">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${currentType.iconBg}`}
          >
            <Icon className="w-5 h-5" />
          </div>

          <div className="flex-1 min-w-0">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h4>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {message}
            </p>
          </div>

          <button
            onClick={onClose}
            disabled={loading}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80 disabled:opacity-50 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-50 ${currentType.buttonBg}`}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{loading ? "Processing..." : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
