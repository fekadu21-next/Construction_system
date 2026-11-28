import React, { useId } from "react";
import { AlertTriangle, AlertCircle, CheckCircle2, X } from "lucide-react";
import Button from "./Button.jsx";
import { OVERLAY_PANEL } from "./surface.js";
import { useOverlay } from "../../hooks/useOverlay.js";

const TYPES = {
  danger: {
    icon: AlertCircle,
    tint: "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400",
    button: "danger",
  },
  warning: {
    icon: AlertTriangle,
    tint: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400",
    button: "warning",
  },
  info: {
    icon: AlertCircle,
    tint: "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400",
    button: "primary",
  },
  success: {
    icon: CheckCircle2,
    tint: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400",
    button: "success",
  },
};

/** For critical operations: approve, reject, delete, cancel, reassign. */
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
  children,
}) {
  const titleId = useId();
  const messageId = useId();
  useOverlay(isOpen, onClose, { closeOnEscape: !loading });

  if (!isOpen) return null;

  const { icon: Icon, tint, button } = TYPES[type] ?? TYPES.danger;
  const close = () => {
    if (!loading) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
        onClick={close}
      />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className={`relative z-10 w-full max-w-md rounded-xl p-5 ${OVERLAY_PANEL} animate-in fade-in zoom-in-95 duration-150`}
      >
        <div className="flex items-start gap-4">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="flex-1 min-w-0">
            <h4 id={titleId} className="text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h4>
            <p id={messageId} className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {message}
            </p>
          </div>
          {children && <div className="mt-4">{children}</div>}
          <button
            type="button"
            onClick={close}
            disabled={loading}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <Button variant="outline" onClick={close} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={button} onClick={onConfirm} loading={loading}>
            {loading ? "Processing..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}