import React from "react";
import { AlertTriangle, Clock, DollarSign, Info, Sparkles } from "lucide-react";
import { ProgressBar } from "../../../components/common/index.js";
import Recommendations from "./Recommendations.jsx";

const RISK_TONE = {
  HIGH: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60",
  MODERATE: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  LOW: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
};

const money = (value) => Number(value || 0).toLocaleString();

function RiskPill({ risk, suffix }) {
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase ${RISK_TONE[risk] || RISK_TONE.LOW}`}>
      {risk} {suffix}
    </span>
  );
}

function Metric({ label, children, hint }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
      <span className="mb-1 block text-xs text-slate-400">{label}</span>
      <div className="text-xl font-bold text-slate-900 dark:text-white">{children}</div>
      {hint && <span className="text-[10px] text-slate-400">{hint}</span>}
    </div>
  );
}

function InsufficientData({ insight }) {
  const metrics = insight.currentMetrics || {};
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3.5 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">Not enough data to forecast yet</h4>
          <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            {insight.insufficientReason ||
              "Historical field logs and task records are still too sparse to calibrate delay and cost forecasts. Predictions are withheld instead of being invented."}
          </p>
        </div>
      </div>

      <div>
        <h5 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Collected baseline</h5>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <Metric label="Defined tasks">{metrics.totalTasks || 0}</Metric>
          <Metric label="Field logs">{metrics.totalFieldLogs || 0}</Metric>
          <Metric label="Planned budget">{money(metrics.plannedBudget)}</Metric>
          <Metric label="Recorded spend">{money(metrics.totalSpent)}</Metric>
        </div>
      </div>

      <Recommendations items={insight.recommendations} title="How to activate forecasting" />
    </div>
  );
}

function DelayForecast({ prediction = {} }) {
  const onSchedule = !(prediction.predictedSlippageDays > 0);
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-blue-500" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Schedule & delay forecast</h4>
        </div>
        <RiskPill risk={prediction.delayRisk} suffix="risk" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Metric label="Projected slippage" hint="Based on task completion pace">
          <span className={onSchedule ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
            {onSchedule ? "On schedule" : `+${prediction.predictedSlippageDays} days`}
          </span>
        </Metric>
        <Metric label="Schedule performance (SPI)" hint="1.0 = on plan">
          <span className="font-mono">{prediction.spi}</span>
        </Metric>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Delivered: {prediction.actualProgress}%</span>
          <span>Expected: {prediction.expectedProgress}%</span>
        </div>
        <ProgressBar value={prediction.actualProgress} label="Actual delivery progress" />
      </div>

      <div className="flex flex-wrap gap-4 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>Overdue tasks: <strong className="text-slate-800 dark:text-slate-200">{prediction.overdueTasksCount}</strong></span>
        <span>Blocked tasks: <strong className="text-rose-600 dark:text-rose-400">{prediction.blockedTasksCount}</strong></span>
        <span>Site issues: <strong className="text-amber-600 dark:text-amber-400">{prediction.siteIssuesCount}</strong></span>
      </div>
    </div>
  );
}

function CostForecast({ forecast = {} }) {
  const spentPct = Math.min(100, Math.round((forecast.actualSpent / Math.max(1, forecast.plannedBudget)) * 100));
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Cost forecast</h4>
        </div>
        <RiskPill risk={forecast.costRisk} suffix="budget risk" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Metric label="Estimate at completion" hint={`Baseline ${money(forecast.plannedBudget)}`}>
          <span className="font-mono">{money(forecast.estimateAtCompletion)}</span>
        </Metric>
        <Metric label="Cost performance (CPI)" hint={forecast.overrunPercentage > 0 ? `+${forecast.overrunPercentage}% variance` : "Within budget"}>
          <span className="font-mono">{forecast.cpi}</span>
        </Metric>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Spent: {money(forecast.actualSpent)}</span>
          <span>Earned value: {money(forecast.earnedValue)}</span>
        </div>
        <ProgressBar value={spentPct} label="Budget consumed" />
      </div>

      <div className="border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Projected variance at completion:{" "}
        <strong className={forecast.varianceAtCompletion < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}>
          {money(forecast.varianceAtCompletion)}
        </strong>
      </div>
    </div>
  );
}

export default function InsightCard({ insight }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <header className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/60">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{insight.projectName}</h3>
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-cyan-300">
              {insight.projectCode}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Construction execution & resource model</p>
        </div>
        {insight.hasSufficientData ? (
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Calibrated · {insight.confidence}% confidence
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300">
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Collecting data
          </span>
        )}
      </header>

      <div className="space-y-6 p-6">
        {insight.hasSufficientData ? (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <DelayForecast prediction={insight.delayPrediction} />
              <CostForecast forecast={insight.costForecast} />
            </div>
            <Recommendations items={insight.recommendations} />
          </>
        ) : (
          <InsufficientData insight={insight} />
        )}
      </div>
    </section>
  );
}