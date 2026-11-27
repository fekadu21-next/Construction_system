// components/common/CountPill.jsx
const TONES = {
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-cyan-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
};

export default function CountPill({ tone = "slate", children }) {
  return <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${TONES[tone]}`}>{children}</span>;
}