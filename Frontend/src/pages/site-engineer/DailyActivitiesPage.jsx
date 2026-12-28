import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Plus, ArrowLeft, ClipboardList, X, Building2, Calendar } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";

export default function DailyActivitiesPage() {
  const { isDark } = useTheme();
  const [activities, setActivities] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProjectId, setFilterProjectId] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [formProject, setFormProject] = useState("");
  const [formDate, setFormDate] = useState(new Date().toISOString().split("T")[0]);
  const [formActivity, setFormActivity] = useState("");
  const [formWork, setFormWork] = useState("");
  const [formProgress, setFormProgress] = useState("");
  const [formChallenges, setFormChallenges] = useState("");
  const [formNextPlan, setFormNextPlan] = useState("");
  const [formPhotos, setFormPhotos] = useState(null);

  const assignedActivities = ["Site Excavation", "Foundation Work", "Column Casting", "Slab Casting", "Finishing"];

  useEffect(() => { loadInitialData(); }, [filterProjectId]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [projRes, actRes] = await Promise.all([
        siteEngineerService.getProjects(),
        siteEngineerService.getActivities({ projectId: filterProjectId === "ALL" ? "" : filterProjectId }),
      ]);
      if (projRes.success) {
        setProjects(projRes.data.projects || []);
        if (!formProject && projRes.data.projects?.length > 0) setFormProject(projRes.data.projects[0].id);
      }
      if (actRes.success) setActivities(actRes.data.activities || []);
    } finally { setLoading(false); }
  };

  const submit = async (status) => {
    if (!formProject || !formActivity || !formWork) { alert("Please fill project, activity and work performed."); return; }
    setSubmitting(true);
    try {
      const res = await siteEngineerService.createActivity({
        projectId: formProject,
        activityDate: formDate,
        activityDescription: formActivity,
        workCompleted: formWork,
        progress: formProgress ? parseInt(formProgress, 10) : null,
        challenges: formChallenges,
        nextDayPlan: formNextPlan,
        status,
      });
      if (res.success) {
        setIsModalOpen(false);
        setFormActivity(""); setFormWork(""); setFormProgress(""); setFormChallenges(""); setFormNextPlan(""); setFormPhotos(null);
        await loadInitialData();
      } else alert(res.error || "Failed");
    } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Daily Work Log – Site Engineer</h1>
        <div className="flex gap-2">
          <button onClick={() => setIsModalOpen(true)} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold">+ New Log</button>
          <Link to="/site-engineer/dashboard" className="px-3 py-2 rounded-xl border text-xs font-bold">Back</Link>
        </div>
      </div>

      {loading ? <p className="text-center py-16">Loading...</p> :
      activities.length === 0 ? <p className="text-center py-16 text-slate-400">No logs yet.</p> :
      <div className="space-y-3">
        {activities.map((a) => (
          <div key={a.id} className={`p-4 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
            <div className="flex justify-between">
              <span className="font-bold">{a.project?.projectName}</span>
              <span className="text-xs text-blue-600"><Calendar className="w-3 h-3 inline" /> {a.activityDate ? new Date(a.activityDate).toLocaleDateString() : ""}</span>
            </div>
            <p className="text-sm font-bold mt-1">{a.activityDescription}</p>
            <p className="text-xs mt-1">{a.workCompleted}</p>
          </div>
        ))}
      </div>}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 ${isDark ? "bg-[#0d1c33] text-white" : "bg-white"}`}>
            <div className="flex justify-between mb-4">
              <h3 className="font-extrabold">Daily Work Log</h3>
              <button onClick={() => setIsModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label>Project</label>
                <select value={formProject} onChange={(e) => setFormProject(e.target.value)} className="w-full p-2 rounded border">
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.projectName}</option>)}
                </select>
              </div>
              <div>
                <label>Date</label>
                <input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} className="w-full p-2 rounded border" />
              </div>
              <div>
                <label>Activity</label>
                <select value={formActivity} onChange={(e) => setFormActivity(e.target.value)} className="w-full p-2 rounded border">
                  <option value="">Select</option>
                  {assignedActivities.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label>Work performed</label>
                <textarea value={formWork} onChange={(e) => setFormWork(e.target.value)} rows={3} className="w-full p-2 rounded border" />
              </div>
              <div>
                <label>Overall activity progress (%)</label>
                <input type="number" min={0} max={100} value={formProgress} onChange={(e) => setFormProgress(e.target.value)} className="w-full p-2 rounded border" />
              </div>
              <div>
                <label>Challenges (optional)</label>
                <textarea value={formChallenges} onChange={(e) => setFormChallenges(e.target.value)} rows={2} className="w-full p-2 rounded border" />
              </div>
              <div>
                <label>Next day's plan (optional)</label>
                <textarea value={formNextPlan} onChange={(e) => setFormNextPlan(e.target.value)} rows={2} className="w-full p-2 rounded border" />
              </div>
              <div>
                <label>Photos or attachments (optional)</label>
                <input type="file" onChange={(e) => setFormPhotos(e.target.files)} />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded border">Cancel</button>
                <button type="button" disabled={submitting} onClick={() => submit("DRAFT")} className="px-4 py-2 rounded border">Save Draft</button>
                <button type="button" disabled={submitting} onClick={() => submit("SUBMITTED")} className="px-5 py-2 rounded bg-blue-600 text-white">Submit to PM</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
PY