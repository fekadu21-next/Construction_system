import { Link } from "react-router-dom";
import { ArrowRight, BrainCircuit, CalendarRange, Package, Wallet } from "lucide-react";

const WORKFLOW_LINKS = [
  {
    to: "/project-manager/schedule",
    title: "Project Schedule",
    description: "Plan milestones, assign activities, and review daily progress.",
    icon: CalendarRange,
    accent: "text-blue-500 bg-blue-500/10 hover:border-blue-400",
  },
  {
    to: "/project-manager/materials",
    title: "Manage Materials",
    description: "Plan materials, allocate to activities and review stock.",
    icon: Package,
    accent: "text-amber-500 bg-amber-500/10 hover:border-amber-400",
  },
  {
    to: "/project-manager/budget",
    title: "Project Budget",
    description: "Monitor approved budgets, spend and remaining funds.",
    icon: Wallet,
    accent: "text-emerald-500 bg-emerald-500/10 hover:border-emerald-400",
  },
  {
    to: "/project-manager/ai-insights",
    title: "AI Insights & Risk",
    description: "Predictive schedule and delay risk forecasts.",
    icon: BrainCircuit,
    accent: "text-purple-500 bg-purple-500/10 hover:border-purple-400",
  },
];

export default function OverviewQuickNav({ isDark }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {WORKFLOW_LINKS.map((item) => {
        const Icon = item.icon;
        const [textColor, bgColor, hoverBorder] = item.accent.split(" ");
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`p-4 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md group ${
              isDark
                ? `bg-[#0d1c33] border-slate-800 ${hoverBorder}`
                : `bg-white border-slate-200/80 shadow-xs ${hoverBorder}`
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className={`h-9 w-9 rounded-xl ${bgColor} ${textColor} flex items-center justify-center`}>
                <Icon className="w-4 h-4" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">{item.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{item.description}</p>
          </Link>
        );
      })}
    </div>
  );
}
