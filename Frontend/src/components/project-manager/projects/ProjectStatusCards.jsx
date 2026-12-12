import { AlertTriangle, CheckCircle2, ClipboardList, Clock, TrendingUp } from "lucide-react";

const STATUS_CARDS = [
  {
    key: "PLANNED",
    label: "Planned",
    caption: "Pre-construction",
    icon: ClipboardList,
    textClass: "text-blue-600 dark:text-blue-400",
    valueClass: "text-blue-700 dark:text-blue-300",
    baseClass: "bg-blue-500/10 hover:bg-blue-500/15 border-blue-500/25",
    activeClass: "ring-2 ring-blue-500 bg-blue-500/20",
  },
  {
    key: "IN_PROGRESS",
    label: "In Progress",
    caption: "Under execution",
    icon: TrendingUp,
    textClass: "text-emerald-600 dark:text-emerald-400",
    valueClass: "text-emerald-700 dark:text-emerald-300",
    baseClass: "bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/25",
    activeClass: "ring-2 ring-emerald-500 bg-emerald-500/20",
  },
  {
    key: "ON_HOLD",
    label: "On Hold",
    caption: "Paused temporarily",
    icon: Clock,
    textClass: "text-amber-600 dark:text-amber-400",
    valueClass: "text-amber-700 dark:text-amber-300",
    baseClass: "bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/25",
    activeClass: "ring-2 ring-amber-500 bg-amber-500/20",
  },
  {
    key: "COMPLETED",
    label: "Completed",
    caption: "Handed over",
    icon: CheckCircle2,
    textClass: "text-purple-600 dark:text-purple-400",
    valueClass: "text-purple-700 dark:text-purple-300",
    baseClass: "bg-purple-500/10 hover:bg-purple-500/15 border-purple-500/25",
    activeClass: "ring-2 ring-purple-500 bg-purple-500/20",
  },
  {
    key: "DELAYED",
    label: "Delayed",
    caption: "Behind baseline",
    icon: AlertTriangle,
    textClass: "text-rose-600 dark:text-rose-400",
    valueClass: "text-rose-700 dark:text-rose-300",
    baseClass: "bg-rose-500/10 hover:bg-rose-500/15 border-rose-500/25",
    activeClass: "ring-2 ring-rose-500 bg-rose-500/20",
  },
];

export default function ProjectStatusCards({ statusCounts = {}, activeStatus = "ALL", onSelect }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
      {STATUS_CARDS.map((card) => {
        const Icon = card.icon;
        const isActive = activeStatus === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelect(isActive ? "ALL" : card.key)}
            aria-pressed={isActive}
            className={`text-left p-4 rounded-xl border transition-all focus:outline-none ${
              isActive ? card.activeClass : card.baseClass
            }`}
          >
            <span
              className={`text-xs font-bold uppercase tracking-wider flex items-center justify-between gap-2 ${card.textClass}`}
            >
              <span>{card.label}</span>
              <Icon className="w-4 h-4 shrink-0" />
            </span>
            <span className={`block text-2xl font-black mt-2 ${card.valueClass}`}>
              {statusCounts[card.key] || 0}
            </span>
            <span className={`block text-[11px] mt-0.5 opacity-70 ${card.textClass}`}>{card.caption}</span>
          </button>
        );
      })}
    </div>
  );
}
