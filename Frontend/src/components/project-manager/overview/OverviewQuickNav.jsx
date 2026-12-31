import { Link } from "react-router-dom";
import { ArrowUpRight, BrainCircuit, CalendarRange, Package, Wallet } from "lucide-react";

const WORKFLOW_LINKS = [
  {
    to: "/project-manager/schedule",
    title: "Schedule",
    subtitle: "Milestones & activities",
    icon: CalendarRange,
  },
  {
    to: "/project-manager/materials",
    title: "Materials",
    subtitle: "Plans, requests & stock",
    icon: Package,
  },
  {
    to: "/project-manager/budget",
    title: "Budget",
    subtitle: "Spend & allocations",
    icon: Wallet,
  },
  {
    to: "/project-manager/ai-insights",
    title: "AI Insights",
    subtitle: "Schedule risk forecast",
    icon: BrainCircuit,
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
