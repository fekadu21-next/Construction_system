import React, { useId } from "react";
import { X } from "lucide-react";
import Button from "./Button.jsx";
import { OVERLAY_PANEL } from "./surface.js";
import { useOverlay } from "../../hooks/useOverlay.js";

/** Standard create/edit dialog. Wraps its body in a <form>, Enter submits. */
export default function CreateEditModal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  onSubmit,
  submitLabel = "Save Changes",
  cancelLabel = "Cancel",
  submitting = false,
  maxWidth = "max-w-2xl",
  hideFooter = false,
}) {
  const titleId = useId();
  useOverlay(isOpen, onClose, { closeOnEscape: !submitting });

  if (!isOpen) return null;

  const close = () => {
    if (!submitting) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={close}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 my-auto flex max-h-[92vh] w-full ${maxWidth} flex-col rounded-xl ${OVERLAY_PANEL} animate-in fade-in zoom-in-95 duration-200`}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-3.5 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <h3 id={titleId} className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (onSubmit && !submitting) onSubmit(e);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-5 py-3.5 sm:py-4 space-y-3.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            {children}
          </div>

          {!hideFooter && (
            <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-2.5 sm:py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 rounded-b-xl">
              <Button variant="outline" onClick={onClose} disabled={submitting}>
                {cancelLabel}
              </Button>
              {onSubmit && (
                <Button type="submit" loading={submitting}>
                  {submitting ? "Processing..." : submitLabel}
                </Button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}