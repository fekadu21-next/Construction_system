import { Wallet, ReceiptText, PiggyBank, Gauge } from "lucide-react";
import { formatCurrency, getUtilizationTone } from "./budgetUtils.js";

function KpiCard({ icon: Icon, label, value, hint, tone, children }) {
  return (
    <div className={`p-5 rounded-2xl border ${tone.card}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span className={`h-8 w-8 rounded-lg flex items-center justify-center ${tone.icon}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className="mt-2 text-xl sm:text-2xl font-black tabular-nums text-slate-900 dark:text-white">
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">{hint}</p>}
      {children}
    </div>
  );
}

export default function BudgetKpiCards({ summary, isDark }) {
  const currency = summary?.currency || "ETB";
  const utilization = Number(summary?.utilizationPercentage || 0);
  const tone = getUtilizationTone(utilization);

  const cards = [
    {
      id: "budget",
      label: "Total Project Budget",
      icon: Wallet,
      value: formatCurrency(summary?.totalBudget, currency),
      hint: "Approved budget for this project",
      tone: {
        card: isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs",
        icon: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
      },
    },
    {
      id: "actual",
      label: "Actual Expenses",
      icon: ReceiptText,
      value: formatCurrency(summary?.actualExpenses, currency),
      hint: "Approved costs from department modules",
      tone: {
        card: isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs",
        icon: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
      },
    },
    {
      id: "remaining",
      label: "Remaining Budget",
      icon: PiggyBank,
      value: formatCurrency(summary?.remainingBudget, currency),
      hint: "Available to spend",
      tone: {
        card: isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs",
        icon: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      },
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map(({ id, ...card }) => (
        <KpiCard key={id} {...card} />
      ))}

      <KpiCard
        icon={Gauge}
        label="Budget Utilization"
        value={`${utilization}%`}
        hint="Actual expenses vs total budget"
        tone={{
          card: isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs",
          icon: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        }}
      >
        <div className="mt-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${tone.className}`}>
              {tone.label}
            </span>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {utilization > 100 ? "Over budget" : `${Math.max(0, 100 - utilization).toFixed(0)}% left`}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${tone.bar}`}
              style={{ width: `${Math.min(100, Math.max(2, utilization))}%` }}
            />
          </div>
        </div>
      </KpiCard>
    </div>
  );
}
