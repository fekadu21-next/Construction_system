import { useState, useEffect } from "react";
import {
  BrainCircuit,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Info,
  BarChart3,
} from "lucide-react";
import api from "../../services/api.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function DelayPredictionCard({ projectId, projectName }) {
  const { isDark } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchPrediction = async () => {
    if (!projectId || projectId === "ALL") return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/api/ai/delay-prediction/${projectId}`);
      if (res.data?.success && res.data?.data) {
        setData(res.data.data);
      } else {
        setError(res.data?.message || "Failed to load Random Forest delay prediction.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load Random Forest delay prediction.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrediction();
  }, [projectId]);

  if (!projectId || projectId === "ALL") return null;

  const fmtDate = (iso) => {
    if (!iso) return "Not Set";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
  };

  return (
    <div
      className={`rounded-2xl border p-5 space-y-4 ${
        isDark ? "bg-[#0d1c33]/85 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900 shadow-xs"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-600/15 text-indigo-500 flex items-center justify-center">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">
              AI Delay Prediction (Random Forest Regression){projectName ? ` — ${projectName}` : ""}
            </h3>
            <p className="text-xs text-slate-400">
              Predicts expected project delay days using trained Scikit-learn RandomForestRegressor
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchPrediction}
          disabled={loading}
          className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            isDark ? "border-slate-700 hover:bg-slate-800 text-slate-200" : "border-slate-200 hover:bg-slate-50 text-slate-700"
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Prediction
        </button>
      </div>

      {loading ? (
        <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          <span className="text-sm">Running Random Forest delay regression...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={fetchPrediction} className="underline font-bold text-xs cursor-pointer">
            Retry
          </button>
        </div>
      ) : !data ? (
        <div className="py-6 text-center text-sm text-slate-400">No prediction data available.</div>
      ) : data.status === "INSUFFICIENT_DATA" ? (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 text-sm flex items-start gap-3">
          <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <div className="font-bold">Insufficient Project Data</div>
            <p className="text-xs opacity-90 mt-1">{data.message}</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#08182e] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <span className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5 text-indigo-400" /> Predicted Delay
              </span>
              <div className={`text-2xl font-black font-mono ${data.predictedDelayDays > 0 ? "text-rose-500" : "text-emerald-500"}`}>
                {data.predictedDelayDays} Days
              </div>
              <span className="text-[11px] text-slate-500">Raw: {data.rawPredictedDelayDays} days</span>
            </div>

            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#08182e] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <span className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" /> Prediction Status
              </span>
              <div className="mt-1">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${
                    data.predictionStatus === "DELAYED"
                      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                      : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                  }`}
                >
                  {data.predictionStatus}
                </span>
              </div>
            </div>

            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#08182e] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <span className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Planned Completion
              </span>
              <div className="text-lg font-bold font-mono">{fmtDate(data.plannedCompletionDate)}</div>
            </div>

            <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#08182e] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <span className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-amber-400" /> Predicted Completion
              </span>
              <div className={`text-lg font-bold font-mono ${data.predictedDelayDays > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                {fmtDate(data.predictedCompletionDate)}
              </div>
            </div>
          </div>

          {data.modelMetrics && (
            <div className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center gap-4 ${isDark ? "bg-[#08182e]/60 border-slate-800 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-700"}`}>
              <span className="font-bold flex items-center gap-1.5 text-indigo-400">
                <BarChart3 className="w-4 h-4" /> Test Evaluation ({data.modelType}):
              </span>
              <span>MAE: <strong className="font-mono">{data.modelMetrics.mae}d</strong></span>
              <span>MSE: <strong className="font-mono">{data.modelMetrics.mse}</strong></span>
              <span>RMSE: <strong className="font-mono">{data.modelMetrics.rmse}d</strong></span>
              <span>R²: <strong className="font-mono">{data.modelMetrics.r2}</strong></span>
            </div>
          )}

          <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${isDark ? "bg-blue-950/20 border-blue-800/40 text-blue-200" : "bg-blue-50 border-blue-200 text-blue-900"}`}>
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-400" />
            <span>
              <strong>Estimate Disclaimer:</strong> {data.estimateNotice}
              {Array.isArray(data.missingFeatures) && data.missingFeatures.length > 0
                ? ` (Imputed unavailable DB fields: ${data.missingFeatures.join(", ")})`
                : ""}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
