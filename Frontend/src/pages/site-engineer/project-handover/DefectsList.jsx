import React from "react";
import { AlertTriangle } from "lucide-react";
import { SectionCard, StatusBadge } from "../../../components/common/index.js";

export default function DefectsList({ defects = [] }) {
  if (defects.length === 0) return null;

  return (
    <SectionCard title={`Outstanding quality & defect records (${defects.length})`} icon={AlertTriangle} iconClassName="text-amber-500" padded>
      <ul className="space-y-2">
        {defects.map((defect) => (
          <li
            key={defect.id}
            className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60"
          >
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{defect.title}</p>
              {defect.description && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{defect.description}</p>
              )}
            </div>
            <StatusBadge status={defect.status} />
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}