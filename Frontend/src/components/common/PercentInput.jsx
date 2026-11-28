const clamp = (value) => Math.max(0, Math.min(100, Number(value) || 0));

/** Range + number input pair, always emits a clamped integer 0-100. */
export default function PercentInput({ value, onChange, label = "Progress", id }) {
  const percent = clamp(value);
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min="0"
        max="100"
        value={percent}
        onChange={(event) => onChange(clamp(event.target.value))}
        className="flex-1 accent-blue-600"
        aria-label={`${label} slider`}
      />
      <div className="flex items-center gap-1">
        <input
          id={id}
          type="number"
          min="0"
          max="100"
          value={percent}
          onChange={(event) => onChange(clamp(event.target.value))}
          className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white text-center focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          aria-label={`${label} percent`}
        />
        <span className="text-xs font-bold text-slate-500">%</span>
      </div>
    </div>
  );
}