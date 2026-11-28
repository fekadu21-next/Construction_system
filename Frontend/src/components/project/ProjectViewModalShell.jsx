import React, { useEffect } from "react";
import { X, MapPin, Calendar } from "lucide-react";
import { StatusBadge } from "../common/index.js";

export function getInitials(name, fallback = "SE") {
  if (!name) return fallback;
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function PersonAvatar({ person, fallback = "SE", tone = "blue" }) {
  if (person?.profilePhotoUrl) {
    return (
      <img
        src={person.profilePhotoUrl}
        alt={person.fullName}
        className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
      />
    );
  }
  const tones =
    tone === "indigo"
      ? "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300"
      : "bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-cyan-300";
  return (
    <div className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${tones}`}>
      {getInitials(person?.fullName, fallback)}
    </div>
  );
}

export function ProjectProgressBar({ completion = 0, isDelayed = false, label = "Overall Progress" }) {
  const pct = Math.min(100, Math.max(0, Number(completion) || 0));
  const barColor =
    pct >= 100 ? "bg-emerald-500" : pct >= 50 ? "bg-blue-600" : isDelayed ? "bg-rose-500" : "bg-amber-500";

  return (
    <div>
      <div className="flex justify-between items-center mb-1 text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{pct}%</span>
      </div>
      <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ProjectMetaRow({ project }) {
  const start = project.startDate ? String(project.startDate).split("T")[0] : "—";
  const end = project.expectedEndDate || (project.endDate ? String(project.endDate).split("T")[0] : "—");
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <span className="text-[11px] text-slate-400 block mb-0.5">Location</span>
        <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">{project.location || "Not specified"}</span>
        </span>
      </div>
      <div>
        <span className="text-[11px] text-slate-400 block mb-0.5">Timeline</span>
        <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">
            {start} to {end}
          </span>
        </span>
      </div>
    </div>
  );
}

export function EngineersList({ engineers = [], emptyMessage = "No Site Engineers currently assigned." }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          Assigned Site Engineers
        </h4>
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{engineers.length} Assigned</span>
      </div>

      {engineers.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div className="space-y-2">
          {engineers.map((eng) => (
            <div
              key={eng.id || eng.email}
              className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <PersonAvatar person={eng} fallback="SE" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white truncate">{eng.fullName}</span>
                    {eng.isPrimary && (
                      <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/50">
                        Lead
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {eng.email && <span className="truncate">{eng.email}</span>}
                    {eng.phone && eng.phone !== "—" && <span>{eng.phone}</span>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectViewModalShell({
  isOpen,
  onClose,
  project,
  loading = false,
  fallbackTitle = "Project Details",
  loadingMessage = "Loading project details...",
  children,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const p = project || {};

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white dark:bg-slate-900 w-full max-w-xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
                {p.projectCode || p.code || "PRJ"}
              </span>
              <StatusBadge status={p.status} size="sm" />
            </div>
            <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white truncate">
              {p.projectName || p.name || fallbackTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {loading ? (
            <div className="py-12 text-center text-slate-500 animate-pulse font-medium">{loadingMessage}</div>
          ) : (
            children
          )}
        </div>

        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
