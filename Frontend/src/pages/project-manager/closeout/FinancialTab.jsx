import React from "react";
import { DollarSign } from "lucide-react";
import { SectionCard, StatGrid } from "../../../components/common/index.js";

const fmt = (value) => Number(value || 0).toLocaleString();

function Row({ label, children, emphasis = false }) {
  return (
    <div className={`flex items-center justify-between py-2 ${emphasis ? "" : "border-b border-slate-100 dark:border-slate-800"}`}>
      <span className={`text-slate-600 dark:text-slate-400 ${emphasis ? "font-bold" : ""}`}>{label}</span>
      <span className={`font-bold ${emphasis ? "text-lg font-black" : ""}`}>{children}</span>
    </div>
  );
}

export default function FinancialTab({ financial = {}, currency = "ETB" }) {
  const remainingPositive = Number(financial.remainingBudget) >= 0;
  const cards = [
    { title: "Approved budget", value: `${fmt(financial.approvedBudget)} ${currency}`, icon: DollarSign, color: "blue" },
    { title: "Actual expenses", value: `${fmt(financial.actualExpenses)} ${currency}`, icon: DollarSign, color: "blue" },
    { title: "Committed costs", value: `${fmt(financial.committedCosts)} ${currency}`, icon: DollarSign, color: "amber" },
    { title: "Remaining", value: `${fmt(financial.remainingBudget)} ${currency}`, icon: DollarSign, color: remainingPositive ? "emerald" : "rose" },
  ];

  return (
    <div className="space-y-5">
      <StatGrid items={cards} />
      <SectionCard title="Financial summary" padded>
        <div className="text-sm">
          <Row label="Approved budget">{fmt(financial.approvedBudget)} {currency}</Row>
          <Row label="Actual expenses">
            <span className="text-blue-600 dark:text-cyan-400">{fmt(financial.actualExpenses)} {currency}</span>
          </Row>
          <Row label="Committed costs">
            <span className="text-amber-600 dark:text-amber-400">{fmt(financial.committedCosts)} {currency}</span>
          </Row>
          <Row label="Budget variance">
            <span className={Number(financial.variance) >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
              {Number(financial.variance) >= 0 ? "+" : ""}
              {fmt(financial.variance)} {currency}
            </span>
          </Row>
          <Row label="Remaining budget" emphasis>
            <span className={remainingPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
              {fmt(financial.remainingBudget)} {currency}
            </span>
          </Row>
        </div>
      </SectionCard>
    </div>
  );
}