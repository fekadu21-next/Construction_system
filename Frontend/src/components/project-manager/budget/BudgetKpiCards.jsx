import { Wallet, ReceiptText, PiggyBank, Gauge } from "lucide-react";
import { KpiCard, KpiGrid } from "../../WorkspaceKpiCard.jsx";
import { formatCurrency, getUtilizationTone } from "./budgetUtils.js";

export default function BudgetKpiCards({ summary }) {
  const currency = summary?.currency || "ETB";
  const utilization = Number(summary?.utilizationPercentage || 0);
  const tone = getUtilizationTone(utilization);
  const remaining = Number(summary?.remainingBudget || 0);
  const hasBudget = Boolean(summary?.hasBudget);

  const cards = [
    {
      id: "budget",
      label: "Total Project Budget",
      icon: Wallet,
      value: formatCurrency(summary?.totalBudget, currency),
      hint: hasBudget ? "Approved project budget" : "No budget set yet",
      tone: "blue",
    },
    {
      id: "actual",
      label: "Total Actual Expenses",
      icon: ReceiptText,
      value: formatCurrency(summary?.totalActualExpenses ?? summary?.actualExpenses, currency),
      hint: "Approved costs from live project modules",
      tone: "rose",
    },
    {
      id: "remaining",
      label: "Remaining Budget",
      icon: PiggyBank,
      value: formatCurrency(remaining, currency),
      hint: remaining < 0 ? "Actual expenses exceed the budget" : "Budget minus actual expenses",
      tone: remaining < 0 ? "rose" : "emerald",
    },
  ];

  return (
    <KpiGrid>
      {cards.map(({ id, ...card }) => (
        <KpiCard key={id} {...card} />
      ))}

      <KpiCard
        icon={Gauge}
        label="Budget Utilization"
        value={`${utilization.toFixed(1)}%`}
        hint="Actual expenses vs total budget"
        tone={utilization > 100 ? "rose" : utilization >= 80 ? "amber" : "emerald"}
      >
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${tone.className}`}>
              {tone.label}
            </span>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {utilization > 100 ? "Over budget" : `${Math.max(0, 100 - utilization).toFixed(1)}% left`}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${tone.bar}`}
              style={{
                width: `${Math.min(100, Math.max(0, utilization))}%`,
                minWidth: utilization > 0 ? "4px" : "0px",
              }}
            />
          </div>
        </div>
      </KpiCard>
    </KpiGrid>
  );
}
