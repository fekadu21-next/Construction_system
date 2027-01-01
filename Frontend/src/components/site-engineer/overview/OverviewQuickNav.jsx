import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, ClipboardList, Flag, Package } from "lucide-react";

const WORKFLOW_LINKS = [
  {
    to: "/site-engineer/activities",
    title: "Activities",
    subtitle: "Assigned work & progress",
    icon: ClipboardList,
  },
  {
    to: "/site-engineer/site-diary",
    title: "Record Logs",
    subtitle: "Site diary & reports",
    icon: BookOpen,
  },
  {
    to: "/site-engineer/material-tracking?tab=requests",
    title: "Request Material",
    subtitle: "Requests & material tracking",
    icon: Package,
  },
  {
    to: "/site-engineer/projects",
    title: "Projects & Milestones",
    subtitle: "Sites & milestone progress",
    icon: Flag,
  },
];

export default function OverviewQuickNav({ isDark }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {WORKFLOW_LINKS.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`group flex items-center gap-3 p-3.5 rounded-xl border transition-colors ${
              isDark
                ? "bg-[#0d1c33] border-slate-800 hover:border-teal-500/50"
                : "bg-white border-slate-200/80 hover:border-teal-300"
            }`}
          >
            <span className="h-9 w-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">
                {item.title}
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {item.subtitle}
              </span>
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-300 transition-colors shrink-0" />
          </Link>
        );
      })}
    </div>
  );
}
