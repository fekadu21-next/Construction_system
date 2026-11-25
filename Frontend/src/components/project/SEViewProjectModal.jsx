import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  X,
  Building2,
  MapPin,
  Calendar,
  User,
  Mail,
  Phone,
  CheckSquare,
  ArrowRight,
  HardHat,
} from "lucide-react";
import { StatusBadge } from "../common/index.js";

/**
 * SEViewProjectModal
 * Clean, compact, centered View Project modal for Site Engineer
 */
export default function SEViewProjectModal({
  isOpen,
  onClose,
  project,
  loading = false,
}) {
  // Close on ESC key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const p = project || {};
  const completion = p.completionPercent ?? p.completionPercentage ?? 0;

  // Extract project manager
  const pm = p.projectManager;

  // Extract all assigned site engineers
  const engineers = p.siteEngineers || (p.siteEngineer ? [p.siteEngineer] : []);

  // Number of tasks assigned to current engineer
  const myTasksCount = p.myTasksCount ?? p.tasks?.length ?? 0;

  const getInitials = (name, fallback = "SE") => {
    if (!name) return fallback;
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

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
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-900">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
                {p.projectCode || p.code || "PRJ"}
              </span>
              <StatusBadge status={p.status} size="sm" />
            </div>
            <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white truncate">
              {p.projectName || p.name || "Project Site Details"}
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

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {loading ? (
            <div className="py-12 text-center text-slate-500 animate-pulse font-medium">
              Loading project site details...
            </div>
          ) : (
            <>
              {/* 1. Project Information */}
              <div>
                <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
                  Project Information
                </h4>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">Location</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{p.location || "Not specified"}</span>
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">Timeline</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {p.startDate ? String(p.startDate).split("T")[0] : "—"} to{" "}
                          {p.expectedEndDate || (p.endDate ? String(p.endDate).split("T")[0] : "—")}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Overall Project Progress */}
                  <div>
                    <div className="flex justify-between items-center mb-1 text-[11px]">
                      <span className="text-slate-400">Overall Project Progress</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {completion}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          completion >= 100
                            ? "bg-emerald-500"
                            : completion >= 50
                            ? "bg-blue-600"
                            : "bg-amber-500"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, completion))}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Project Manager */}
              <div>
                <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
                  Project Manager
                </h4>
                {pm ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                    {pm.profilePhotoUrl ? (
                      <img
                        src={pm.profilePhotoUrl}
                        alt={pm.fullName}
                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {getInitials(pm.fullName, "PM")}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {pm.fullName}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {pm.email && <span className="truncate">{pm.email}</span>}
                        {pm.phone && pm.phone !== "—" && <span>{pm.phone}</span>}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-slate-500">
                    No Project Manager assigned.
                  </div>
                )}
              </div>

              {/* 3. Assigned Site Engineers */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    Assigned Site Engineers
                  </h4>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {engineers.length} Assigned
                  </span>
                </div>

                {engineers.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-slate-500">
                    No Site Engineers currently assigned.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {engineers.map((eng) => (
                      <div
                        key={eng.id || eng.email}
                        className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {eng.profilePhotoUrl ? (
                            <img
                              src={eng.profilePhotoUrl}
                              alt={eng.fullName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
                              {getInitials(eng.fullName, "SE")}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white truncate">
                                {eng.fullName}
                              </span>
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

              {/* 4. My Work */}
              <div>
                <h4 className="font-bold text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
                  My Work on This Project
                </h4>
                <div className="p-3.5 rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-blue-600 text-white shadow-xs">
                      <CheckSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {myTasksCount} Tasks Assigned to You
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Track progress, blockers & field sign-offs
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`/site-engineer/tasks?projectId=${p.id}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors shadow-xs"
                  >
                    <span>Go to My Tasks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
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
