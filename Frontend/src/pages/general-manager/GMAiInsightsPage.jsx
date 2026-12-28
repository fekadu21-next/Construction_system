import { useState, useEffect } from "react";
import { BrainCircuit, RefreshCw, AlertTriangle } from "lucide-react";
import api from "../../services/api.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import DelayPredictionCard from "../../components/ai/DelayPredictionCard.jsx";

export default function GMAiInsightsPage() {
  const { isDark } = useTheme();
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProjects = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/shared/projects");
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setProjects(list);
      if (list.length > 0 && !selectedProjectId) {
        setSelectedProjectId(list[0].id);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load projects for AI analysis.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">AI Delay Prediction & Insights</h1>
            <p className="text-sm text-slate-400">
              Random Forest Regression forecasts trained on Ethiopian construction project data.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className={`px-3.5 py-2 text-sm rounded-xl border ${
              isDark ? "bg-[#0d1c33] border-slate-700 text-slate-200" : "bg-white border-slate-300 text-slate-800"
            }`}
          >
            {projects.length === 0 ? (
              <option value="">No active projects</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.projectCode})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={loadProjects}
            disabled={loading}
            className={`px-3.5 py-2 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              isDark ? "bg-[#0d1c33] border-slate-700 text-slate-200" : "bg-white border-slate-300 text-slate-700"
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {selectedProjectId ? (
        <DelayPredictionCard
          projectId={selectedProjectId}
          projectName={selectedProject?.projectName}
        />
      ) : (
        !loading && (
          <div className="p-12 rounded-2xl border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-400">
            Select an active project to run Random Forest delay prediction.
          </div>
        )
      )}
    </div>
  );
}
