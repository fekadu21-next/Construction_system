import { Link } from "react-router-dom";
import { AlertTriangle, Building2, ClipboardCheck, HardHat } from "lucide-react";

const CARDS = [
  {
    key: "assignedProjects",
    caption: "Assigned projects",
    hint: "Total portfolio",
    icon: Building2,
    accent: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    to: "/project-manager/projects",
  },
  {
    key: "projectsInProgress",
    caption: "In progress",
    hint: "Active delivery",
    icon: HardHat,
    accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    to: "/project-manager/projects",
  },
  {
    key: "delayedProjects",
    caption: "Delayed projects",
    hint: "Needs recovery plan",
    icon: AlertTriangle,
    accent: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    to: "/project-manager/projects",
  },
  {
    key: "pendingApprovals",
    caption: "Material approvals",
    hint: "Awaiting your decision",
    icon: ClipboardCheck,
    accent: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    to: "/project-manager/materials",
  },
];

export default function OverviewKpiCards({ isDark, metrics }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {CARDS.map((card) => {
        const Icon = card.icon;
        const value = metrics?.[card.key] ?? 0;
        return (
          <Link
            key={card.key}
            to={card.to}
            className={`p-4 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${card.accent}`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-2xl font-black tabular-nums text-slate-900 dark:text-white leading-none">
                {value}
              </span>
            </div>
            <p className="mt-3 text-xs font-bold text-slate-800 dark:text-slate-100">{card.caption}</p>
            <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{card.hint}</p>
          </Link>
        );
      })}
    </div>
  );
}
