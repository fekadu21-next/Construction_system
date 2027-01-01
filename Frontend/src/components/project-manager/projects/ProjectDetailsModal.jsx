import { Calendar, Crown, Mail, MapPin, Phone, UserPlus, X } from "lucide-react";
import { formatCurrency, formatDate, getProjectSiteEngineers } from "../../../utils/pmHelpers.js";

const STATUS_STYLES = {
  PLANNED: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  IN_PROGRESS: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  ON_HOLD: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  COMPLETED: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
  DELAYED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  CANCELLED: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const REQUEST_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  REJECTED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
};

export default function ProjectDetailsModal({ project, requests = [], onClose, onRequestEngineer, isDark }) {
  if (!project) return null;

  const engineers = getProjectSiteEngineers(project);
  const completion = project.completionPercent ?? project.completionPercentage ?? 0;
  const projectRequests = requests.filter((r) => r.projectId === project.id);
  const statusStyle = STATUS_STYLES[project.status] || STATUS_STYLES.CANCELLED;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div
        className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl shadow-2xl border p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150 ${
          isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between border-b pb-4 border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-lg font-bold leading-snug">{project.projectName}</h3>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-cyan-300 font-bold">
                {project.projectCode}
              </span>
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-400" />
                <span>{project.location}</span>
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusStyle}`}>
                {(project.status || "UNKNOWN").replace("_", " ")}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg shrink-0"
            aria-label="Close details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-400 font-bold uppercase">Schedule</span>
            <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400 mt-1">
              {project.scheduleStatus || "On Track"}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-400 font-bold uppercase">Completion</span>
            <p className="font-bold text-sm text-purple-600 dark:text-purple-400 mt-1">{completion}%</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 col-span-2">
            <span className="text-slate-400 font-bold uppercase">Timeline</span>
            <p className="font-bold text-sm text-slate-700 dark:text-slate-200 mt-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {formatDate(project.startDate)} â€” {formatDate(project.expectedEndDate || project.endDate)}
            </p>
          </div>
        </div>

        {project.scope && (
          <div className="space-y-1.5 text-xs">
            <p className="font-bold uppercase text-slate-400">Project Scope</p>
            <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
              {project.scope}
            </p>
          </div>
        )}

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-bold uppercase text-slate-400">Assigned Site Engineers</p>
            <span className="text-[11px] font-bold text-slate-500">{engineers.length} assigned</span>
          </div>

          {engineers.length === 0 ? (
            <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-500 italic">
              No Site Engineer assigned yet.
            </p>
          ) : (
            <div className="space-y-2">
              {engineers.map((eng) => (
                <div
                  key={eng.id || eng.email || eng.fullName}
                  className={`flex items-start gap-3 p-3 rounded-xl border ${
                    eng.isLead
                      ? "bg-amber-500/10 border-amber-500/25"
                      : "bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full text-white font-bold flex items-center justify-center text-sm shrink-0 ${
                      eng.isLead
                        ? "bg-gradient-to-tr from-amber-500 to-orange-600"
                        : "bg-gradient-to-tr from-teal-600 to-teal-600"
                    }`}
                  >
                    {eng.avatar}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm">{eng.fullName}</p>
                      {eng.isLead && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500 text-white">
                          <Crown className="w-3 h-3" />
                          Lead
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {eng.specialty || eng.role || "Site Engineer"}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                      {eng.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {eng.email}
                        </span>
                      )}
                      {eng.phone && eng.phone !== "â€”" && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {eng.phone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/20">
            <span className="text-teal-600 dark:text-teal-400 font-bold uppercase">Planned Budget</span>
            <p className="font-black text-sm text-teal-700 dark:text-teal-300 mt-1">
              {formatCurrency(project.plannedBudget)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
            <span className="text-purple-600 dark:text-purple-400 font-bold uppercase">Actual Expenditure</span>
            <p className="font-black text-sm text-purple-700 dark:text-purple-300 mt-1">
              {formatCurrency(project.actualExpenditure)}
            </p>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <p className="font-bold uppercase text-slate-400">Site Engineer Requests for this Project</p>
          {projectRequests.length === 0 ? (
            <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-500">
              No additional Site Engineer requests submitted for this project.
            </p>
          ) : (
            <div className="space-y-2">
              {projectRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {req.requestNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        REQUEST_STYLES[req.status] || REQUEST_STYLES.PENDING
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    <strong>{req.numberOfEngineers}</strong> engineer(s) â€¢ Skills: {req.requiredSkills}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{req.reason}</p>
                  {req.reviewNotes && (
                    <p className="text-[11px] text-slate-500 mt-1 italic">
                      GM notes: {req.reviewNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          {onRequestEngineer ? (
            <button
              type="button"
              onClick={() => onRequestEngineer(project)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-600 hover:from-teal-500 hover:to-teal-500 text-white font-bold text-xs shadow-md inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Request Additional Site Engineer</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-bold text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
