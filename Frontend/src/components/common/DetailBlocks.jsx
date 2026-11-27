// components/common/DetailBlocks.jsx  (the repeated drawer layout blocks)
import React from "react";

export function DetailGrid({ items }) {
  return (
    <dl className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
      {items.map(({ label, value }) => (
        <div key={label}>
          <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

const BOX = {
  plain: "",
  card: "p-3.5 rounded-xl border bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800",
  info: "p-3.5 rounded-xl border bg-blue-50/70 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/50",
  warning: "p-3.5 rounded-xl border bg-amber-50/70 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-900/50",
};

export function DetailSection({ title, tone = "plain", children }) {
  return (
    <section className={BOX[tone]}>
      <h5 className="mb-1 text-xs font-bold text-slate-900 dark:text-white">{title}</h5>
      <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{children}</div>
    </section>
  );
}