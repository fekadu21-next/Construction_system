export const FILTER_CLASS =
  "px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40";

export default function FilterSelect({ className = "", children, ...props }) {
  return (
    <select {...props} className={`${FILTER_CLASS} ${className}`}>
      {children}
    </select>
  );
}