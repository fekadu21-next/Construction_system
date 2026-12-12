import { Link } from "react-router-dom";
import { Building2, BarChart3 } from "lucide-react";

export default function OverviewWelcomeCard({ isDark }) {
  return (
    <div
      className={`p-6 sm:p-7 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20 mb-1">
            <Building2 className="w-3.5 h-3.5" />
            <span>Project Management Operations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Welcome back, Project Manager!
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm max-w-2xl leading-relaxed">
            Focus on upcoming milestones, site engineer reports awaiting review, and pending material approvals.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/project-manager/projects"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/25 transition-all hover:scale-[1.02]"
          >
            <BarChart3 className="w-4 h-4" />
            <span>View My Projects</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
