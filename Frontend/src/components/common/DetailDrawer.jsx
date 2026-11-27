import React, { useId } from "react";
import { X } from "lucide-react";
import { useOverlay } from "../../hooks/useOverlay.js";
import { OVERLAY_PANEL } from "./surface.js";

/**
 * DetailDrawer
 * Right-side slide-over for inspecting a record.
 */
export default function DetailDrawer({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  children,
  actions,
  maxWidth = "max-w-2xl",
}) {
  const titleId = useId();
  useOverlay(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={`w-screen ${maxWidth} ${OVERLAY_PANEL} border-y-0 border-r-0 flex flex-col animate-in slide-in-from-right duration-300`}
        >
          <div className="px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/40">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  id={titleId}
                  className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white truncate"
                >
                  {title}
                </h3>
                {badge}
              </div>
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-medium">{subtitle}</p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar px-5 sm:px-6 py-5 space-y-5 text-xs text-slate-700 dark:text-slate-300">
            {children}
          </div>

          {actions && (
            <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-end gap-2.5">
              {actions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}