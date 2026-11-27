import { Check } from "lucide-react";

const TONES = {
  success: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400",
  neutral: "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400",
  warning: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400",
};

export default function EmptyState({
  icon: Icon = Check,
  title,
  description,
  tone = "success",
  action,
}) {
  return (
    <div className="p-8 text-center">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 ${TONES[tone]}`}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h4 className="font-bold text-sm text-slate-900 dark:text-white">{title}</h4>
      {description && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
          {description}
        </p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}