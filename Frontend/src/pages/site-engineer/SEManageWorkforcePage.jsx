import { useEffect, useState } from "react";
import {
  Clock,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";
import SEAssignedWorkersTab from "../../components/site-engineer/workforce/SEAssignedWorkersTab.jsx";
import SEWorkforceRequestsTab from "../../components/site-engineer/workforce/SEWorkforceRequestsTab.jsx";
import SEAttendanceTab from "../../components/site-engineer/workforce/SEAttendanceTab.jsx";

const TABS = [
  { key: "workers", label: "Assigned Workers", icon: UserCheck },
  { key: "requests", label: "Requests", icon: PackageSearch },
  { key: "attendance", label: "Attendance", icon: Clock },
];

function KpiCard({ isDark, label, value, hint, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  };
  return (
    <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}</p>
      <div className="flex items-end justify-between gap-2 mt-1">
        <p className="text-2xl font-black tabular-nums leading-none">{value}</p>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tones[tone]}`}>{hint}</span>
      </div>
    </div>
  );
}

export default function SEManageWorkforcePage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState("workers");
  const [refreshKey, setRefreshKey] = useState(0);

  const [assignedWorkers, setAssignedWorkers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [planOptions, setPlanOptions] = useState([]);
  const [workforceRequests, setWorkforceRequests] = useState([]);
  const [attendance, setAttendance] = useState([]);

  const loadProjects = async () => {
    try {
      const response = await siteEngineerService.getProjects();
      if (response.success) {
        const projectList = response.data?.projects || response.data || [];
        setProjects(projectList);
        if (!selectedProjectId && projectList.length > 0) {
          setSelectedProjectId(projectList[0].id);
        }
      }
    } catch {
      // ignore
    }
  };

  const loadAssignedWorkers = async () => {
    if (!selectedProjectId) { setAssignedWorkers([]); return; }
    try {
      const response = await siteEngineerService.getActivityAssignedWorkers(selectedProjectId);
      if (response.success) setAssignedWorkers(Array.isArray(response.data) ? response.data : []);
      else setAssignedWorkers([]);
    } catch {
      setAssignedWorkers([]);
    }
  };

  const loadActivities = async () => {
    if (!selectedProjectId) { setActivities([]); return; }
    try {
      const response = await siteEngineerService.getActivities({ projectId: selectedProjectId });
      if (response.success) {
        const list = Array.isArray(response.data) ? response.data : response.data?.activities || [];
        setActivities(list.filter((a) => (a.projectId || a.project?.id) === selectedProjectId));
      } else {
        setActivities([]);
      }
    } catch {
      setActivities([]);
    }
  };

  const loadPlanOptions = async () => {
    if (!selectedProjectId) { setPlanOptions([]); return; }
    try {
      const response = await siteEngineerService.getWorkforcePlanOptions(selectedProjectId);
      if (response.success) setPlanOptions(Array.isArray(response.data) ? response.data : []);
      else setPlanOptions([]);
    } catch {
      setPlanOptions([]);
    }
  };

  const loadWorkforceRequests = async () => {
    try {
      const response = await siteEngineerService.getSEWorkforceRequests();
      if (response.success) setWorkforceRequests(Array.isArray(response.data) ? response.data : []);
      else setWorkforceRequests([]);
    } catch {
      setWorkforceRequests([]);
    }
  };

  const loadAttendance = async () => {
    if (!selectedProjectId) { setAttendance([]); return; }
    try {
      const response = await siteEngineerService.getActivityAssignedAttendance(selectedProjectId);
      if (response.success) {
        const list = Array.isArray(response.data) ? response.data : response.data?.records || [];
        setAttendance(list);
      } else {
        setAttendance([]);
      }
    } catch {
      setAttendance([]);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      await loadProjects();
      if (!active) return;
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      await Promise.all([
        loadAssignedWorkers(),
        loadActivities(),
        loadPlanOptions(),
        loadWorkforceRequests(),
        loadAttendance(),
      ]);
      if (!active) return;
      setLoading(false);
      setRefreshing(false);
    })();
    return () => { active = false; };
  }, [selectedProjectId, refreshKey]);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;
  const pendingRequests = workforceRequests.filter((r) => r.status === "PENDING");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Workforce</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            View assigned workers, raise workforce requests and track attendance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {projects.length > 0 && (
            <select
              value={selectedProjectId}
              onChange={(event) => {
                setLoading(true);
                setRefreshing(true);
                setSelectedProjectId(event.target.value);
                setTab("workers");
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
              }`}
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectName || project.name}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => {
              setRefreshing(true);
              setRefreshKey((key) => key + 1);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border ${
              isDark
                ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <PageLoadingSkeleton
          isDark={isDark}
          kpiLabels={["Assigned workers", "Pending requests", "Attendance records", "Projects"]}
          showTabs
          message="Loading workforce..."
        />
      ) : !activeProject ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <Users className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">No assigned project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to manage workforce.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard isDark={isDark} label="Assigned workers" value={assignedWorkers.length} hint="On site" tone="emerald" />
            <KpiCard
              isDark={isDark}
              label="Pending requests"
              value={pendingRequests.length}
              hint={pendingRequests.length > 0 ? "Awaiting review" : "Clear"}
              tone={pendingRequests.length > 0 ? "amber" : "slate"}
            />
            <KpiCard isDark={isDark} label="Attendance records" value={attendance.length} hint="This project" tone="blue" />
            <KpiCard isDark={isDark} label="Projects" value={projects.length} hint="Assigned" tone="slate" />
          </div>

          <div className={`rounded-xl border px-4 py-2.5 flex items-center gap-2 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              View workers assigned by the Project Manager, raise workforce requests for activities,
              and track daily attendance.
            </p>
          </div>

          <div className={`flex items-center gap-1 border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              const count = item.key === "requests" ? pendingRequests.length : 0;
              return (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 -mb-px ${
                    active
                      ? "border-blue-600 text-blue-700 dark:text-blue-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {count > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {tab === "workers" && (
            <SEAssignedWorkersTab isDark={isDark} workers={assignedWorkers} />
          )}

          {tab === "requests" && (
            <SEWorkforceRequestsTab
              isDark={isDark}
              requests={workforceRequests}
              activities={activities}
              planOptions={planOptions}
              onRefresh={() => setRefreshKey((key) => key + 1)}
            />
          )}

          {tab === "attendance" && (
            <SEAttendanceTab isDark={isDark} attendance={attendance} />
          )}
        </>
      )}

    </div>
  );
}
