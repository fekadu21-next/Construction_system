import React from "react";
import { Sparkles } from "lucide-react";

const PRIORITY = {
  HIGH: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60",
  MEDIUM: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  LOW: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
};

export default function Recommendations({ items = [], title = "Actionable recommendations" }) {
  if (items.length === 0) return null;

  return (
    <div>
      <h5 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
        <Sparkles className="h-4 w-4 text-purple-500" aria-hidden="true" />
        {title}
      </h5>
      <div className="space-y-2.5">
        {items.map((rec) => (
          <div
            key={rec.id}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/60"
          >
            <span
              className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                PRIORITY[rec.priority] || PRIORITY.LOW
              }`}
            >
              {rec.priority}
            </span>
            <div>
              <h6 className="text-sm font-semibold text-slate-900 dark:text-white">{rec.title}</h6>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{rec.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}