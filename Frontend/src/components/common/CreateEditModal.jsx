import React, { useEffect } from "react";
import { X, Loader2 } from "lucide-react";

/**
 * CreateEditModal Component
 * Standard dialog for create/edit operations
 * Professional construction UI with backdrop blur, keyboard ESC close, loading states, and submit prevention
 */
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
  maxWidth = "max-w-2xl", // max-w-lg, max-w-xl, max-w-2xl, max-w-3xl, max-w-4xl
  hideFooter = false,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen && !submitting) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={() => {
          if (!submitting) onClose();
        }}
      />

      {/* Modal Dialog */}
      <div
        className={`relative w-full ${maxWidth} my-auto rounded-2xl bg-white dark:bg-[#0d1a30] border border-slate-200/90 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh] z-10 transition-all animate-in fade-in zoom-in-95 duration-200`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-3.5 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (onSubmit && !submitting) onSubmit(e);
          }}
          className="flex flex-col flex-1 min-h-0"
        >
          {/* Scrollable Body */}
          <div className="px-4 sm:px-5 py-3.5 sm:py-4 overflow-y-auto flex-1 space-y-3.5 text-xs font-medium text-slate-700 dark:text-slate-300 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
            {children}
          </div>

          {/* Footer Actions */}
          {!hideFooter && (
            <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-2.5 sm:py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 rounded-b-2xl">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80 disabled:opacity-50 transition-colors"
              >
                {cancelLabel}
              </button>
              {onSubmit && (
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-60 shadow-xs transition-colors"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{submitting ? "Processing..." : submitLabel}</span>
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
