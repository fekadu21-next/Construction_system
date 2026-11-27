// shared/ProjectSelector.jsx
import { useProjectContext } from "../../contexts/ProjectContext.jsx";

export default function ProjectSelector({ isDark }) {
  const { projects, selectedProjectId, selectProject } = useProjectContext();

  return (
    <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
      <span className="font-bold text-blue-600 dark:text-cyan-400">Active Project:</span>
      {projects.length > 0 ? (
        <select
          value={selectedProjectId}
          onChange={(e) => selectProject(e.target.value)}
          className={`px-2.5 py-1 rounded-lg border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
            isDark ? "bg-slate-800 border-slate-700 text-slate-100" : "bg-slate-100 border-slate-200 text-slate-800"
          }`}
        >
          <option value="">-- Select Active Project --</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.projectCode ? `[${p.projectCode}] ` : ""}{p.projectName}
            </option>
          ))}
        </select>
      ) : (
        <span className="text-amber-600 dark:text-amber-400 font-semibold truncate">No Assigned Projects</span>
      )}
    </div>
  );
}