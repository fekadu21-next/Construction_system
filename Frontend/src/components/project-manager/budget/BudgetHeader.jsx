import {
  Building2,
  PlusCircle,
  RefreshCw,
  Repeat2,
  SlidersHorizontal,
  Wallet,
  ArrowRightLeft,
  ReceiptText,
} from "lucide-react";

function ActionButton({ onClick, disabled, icon: Icon, label, tone = "blue" }) {
  const tones = {
    blue: "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-600/25",
    emerald:
      "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/25",
    violet:
      "bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 shadow-violet-600/25",
    amber:
      "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-amber-500/25",
    slate: "bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 shadow-slate-900/20",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed ${tones[tone] || tones.blue}`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
}

export default function BudgetHeader({
  projects = [],
  selectedProjectId,
  onSelectProject,
  onRefresh,
  hasBudget = false,
  onSetBudget,
  onAdjustBudget,
  onTransferContingency,
  onAddOtherExpense,
  canTransferContingency = false,
  refreshing = false,
  isDark,
}) {
  const hasProjects = projects.length > 0;
  const actionsDisabled = !hasProjects || refreshing;

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-sm shadow-blue-600/30">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Project Budget
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Plan allocations, track actual expenses, and keep every project on budget.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <select
              value={selectedProjectId || ""}
              onChange={(event) => onSelectProject(event.target.value)}
              disabled={!hasProjects}
              aria-label="Select project"
              className={`appearance-none w-full sm:w-72 pl-9 pr-8 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:opacity-60 ${
                isDark
                  ? "bg-slate-900/80 border-slate-700 text-white"
                  : "bg-white border-slate-200 text-slate-800 shadow-xs"
              }`}
            >
              {hasProjects ? (
                projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.projectName || project.name} — {project.projectCode || project.code || ""}
                  </option>
                ))
              ) : (
                <option value="">No projects assigned</option>
              )}
            </select>
            <svg
              className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing || !hasProjects}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors disabled:opacity-50 ${
              isDark
                ? "bg-slate-900/80 border-slate-700 text-slate-200 hover:bg-slate-800"
                : "bg-white border-slate-200 text-slate-700 shadow-xs hover:bg-slate-50"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {hasProjects && (
        <div className="flex flex-wrap items-center gap-2">
          {!hasBudget ? (
            <>
              <ActionButton
                onClick={onSetBudget}
                disabled={actionsDisabled}
                icon={PlusCircle}
                label="Set Budget"
                tone="emerald"
              />
              <ActionButton
                onClick={onAddOtherExpense}
                disabled={actionsDisabled}
                icon={ReceiptText}
                label="Add Other Expense"
                tone="amber"
              />
            </>
          ) : (
            <>
              <ActionButton
                onClick={onAdjustBudget}
                disabled={actionsDisabled}
                icon={SlidersHorizontal}
                label="Adjust Budget"
                tone="blue"
              />
              <ActionButton
                onClick={onTransferContingency}
                disabled={actionsDisabled || !canTransferContingency}
                icon={ArrowRightLeft}
                label="Transfer Contingency"
                tone="violet"
              />
              <ActionButton
                onClick={onAddOtherExpense}
                disabled={actionsDisabled}
                icon={ReceiptText}
                label="Add Other Expense"
                tone="amber"
              />
              <button
                type="button"
                onClick={onRefresh}
                disabled={actionsDisabled}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors disabled:opacity-50 ${
                  isDark
                    ? "bg-slate-900/80 border-slate-700 text-slate-300 hover:bg-slate-800"
                    : "bg-white border-slate-200 text-slate-600 shadow-xs hover:bg-slate-50"
                }`}
                title="Budget adjustments are recorded in history"
              >
                <Repeat2 className="w-3.5 h-3.5" />
                <span>History Tracked</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
