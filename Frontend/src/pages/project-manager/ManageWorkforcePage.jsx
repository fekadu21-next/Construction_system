import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Clock,
  ClipboardList,
  Loader2,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import WorkforcePlanTab from "../../components/project-manager/workforce/WorkforcePlanTab.jsx";
import WorkforceAssignmentsTab from "../../components/project-manager/workforce/WorkforceAssignmentsTab.jsx";
import WorkforceRequestsTab from "../../components/project-manager/workforce/WorkforceRequestsTab.jsx";
import WorkforceAttendanceTab from "../../components/project-manager/workforce/WorkforceAttendanceTab.jsx";
import WorkforcePlanItemModal from "../../components/project-manager/workforce/WorkforcePlanItemModal.jsx";
import WorkforceAssignmentModal from "../../components/project-manager/workforce/WorkforceAssignmentModal.jsx";
import WorkforceRequestDecisionModal from "../../components/project-manager/workforce/WorkforceRequestDecisionModal.jsx";
import WorkforceHrRequestModal from "../../components/project-manager/workforce/WorkforceHrRequestModal.jsx";

const TABS = [
  { key: "plan", label: "Workforce Plan", icon: ClipboardList },
  { key: "assignments", label: "Assignments", icon: UserCheck },
  { key: "requests", label: "Requests", icon: PackageSearch },
  { key: "attendance", label: "Attendance", icon: Clock },
];

const tradeLabel = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

export default function ManageWorkforcePage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get("projectId") || "ALL");
  const [selectedActivityId, setSelectedActivityId] = useState(searchParams.get("activityId") || "ALL");
  const [tab, setTab] = useState(TABS.some((item) => item.key === initialTab) ? initialTab : "plan");
  const [refreshKey, setRefreshKey] = useState(0);

  const [planItems, setPlanItems] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [requests, setRequests] = useState([]);
  const [attendance, setAttendance] = useState([]);

  const [planModal, setPlanModal] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planError, setPlanError] = useState("");
  const [assignmentModal, setAssignmentModal] = useState(null);
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [requestModal, setRequestModal] = useState(null);
  const [decidingRequest, setDecidingRequest] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [hrRequestModal, setHrRequestModal] = useState(null);
  const [savingHrRequest, setSavingHrRequest] = useState(false);
  const [hrRequestError, setHrRequestError] = useState("");
  const [toast, setToast] = useState(null);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const isAll = selectedProjectId === "ALL" || !selectedProjectId;
        const params = !isAll ? { projectId: selectedProjectId } : {};
        const response = await projectManagerService.getWorkforceOverview(params);
        if (!active) return;
        if (!response.success) {
          setError(response.error || "Failed to load workforce data.");
          setLoading(false);
          setRefreshing(false);
          return;
        }
        const ov = response.data || {};
        setOverview(ov);
        const targetIds = isAll
          ? (ov.projects || []).map((p) => p.id)
          : [selectedProjectId];
        if (targetIds.length === 0) {
          setPlanItems([]);
          setAssignments([]);
          setActivities([]);
          setRequests([]);
          setAttendance([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        const [planRes, assignRes, actRes, reqRes, attRes] = await Promise.all([
          Promise.all(targetIds.map((pid) => projectManagerService.getWorkforcePlanItems(pid))),
          Promise.all(targetIds.map((pid) => projectManagerService.listWorkforceAssignments(pid))),
          Promise.all(targetIds.map((pid) => projectManagerService.getScheduleActivities({ projectId: pid }))),
          Promise.all(targetIds.map((pid) => projectManagerService.listWorkforceResourceRequests(pid, { type: "WORKFORCE" }))),
          Promise.all(targetIds.map((pid) => projectManagerService.getWorkforceAttendance(pid))),
        ]);
        if (!active) return;
        setPlanItems(planRes.flatMap((r) => (r.success ? r.data || [] : [])));
        setAssignments(assignRes.flatMap((r) => (r.success ? r.data || [] : [])));
        setActivities(actRes.flatMap((r) => (r.success && Array.isArray(r.data) ? r.data : [])));
        setRequests(reqRes.flatMap((r) => (r.success ? r.data || [] : [])));
        setAttendance(attRes.flatMap((r) => (r.success ? r.data || [] : [])));
      } catch {
        if (active) setError("Failed to load workforce data.");
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();
    return () => { active = false; };
  }, [selectedProjectId, refreshKey]);

  const isAllProjects = selectedProjectId === "ALL" || !selectedProjectId;
  const isAllActivities = selectedActivityId === "ALL" || !selectedActivityId;
  const activeProject = overview?.project || overview?.projects?.[0] || null;
  const summary = overview?.summary || {};
  const filteredAssignments = isAllActivities
    ? assignments
    : assignments.filter((a) => a.activityId === selectedActivityId);
  const filteredRequests = isAllActivities
    ? requests
    : requests.filter((r) => r.activityId === selectedActivityId);
  const filteredAttendance = isAllActivities
    ? attendance
    : attendance.filter((a) => a.activityId === selectedActivityId);
  const pendingRequests = filteredRequests.filter((r) => r.status === "PENDING");

  const openAddPlan = () => {
    setPlanModal({ mode: "add", line: null });
    setPlanError("");
  };

  const openEditPlan = (line) => {
    setPlanModal({ mode: "edit", line });
    setPlanError("");
  };

  const savePlan = async (payload) => {
    if (!activeProject) return;
    setSavingPlan(true);
    setPlanError("");
    const response =
      planModal.mode === "add"
        ? await projectManagerService.createWorkforcePlanItem({ ...payload, projectId: activeProject.id })
        : await projectManagerService.updateWorkforcePlanItem(planModal.line.id, payload);
    setSavingPlan(false);
    if (response.success) {
      setPlanModal(null);
      notify("success", planModal.mode === "add" ? "Workforce plan line added." : "Workforce plan updated.");
      setRefreshKey((key) => key + 1);
    } else {
      setPlanError(response.error || "Unable to save the plan line.");
    }
  };

  const removePlanLine = async (line) => {
    const confirmed = window.confirm(`Remove the ${tradeLabel(line.trade)} plan line?`);
    if (!confirmed) return;
    const response = await projectManagerService.deleteWorkforcePlanItem(line.id);
    if (response.success) {
      notify("success", "Workforce plan line removed.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Unable to remove the plan line.");
    }
  };

  const openAddAssignment = (activityId = "", employeeId = "") => {
    setAssignmentModal({ mode: "add", assignment: null, activityId, employeeId });
    setAssignmentError("");
  };

  const openEditAssignment = (assignment) => {
    setAssignmentModal({ mode: "edit", assignment, activityId: assignment?.activityId || "", employeeId: assignment?.employeeId || "" });
    setAssignmentError("");
  };

  const openHrRequest = (activityId = "") => {
    setHrRequestError("");
    setHrRequestModal({ activityId: activityId || "" });
  };

  const submitHrRequest = async (payload) => {
    if (!activeProject) return;
    setSavingHrRequest(true);
    setHrRequestError("");
    const response = await projectManagerService.createHrWorkforceRequest(activeProject.id, payload);
    setSavingHrRequest(false);
    if (response.success) {
      setHrRequestModal(null);
      notify("success", "Workforce request sent to HR.");
      setRefreshKey((key) => key + 1);
    } else {
      setHrRequestError(response.error || "Unable to send workforce request to HR.");
    }
  };

  const saveAssignment = async (payload) => {
    if (!activeProject) return;
    setSavingAssignment(true);
    setAssignmentError("");
    const response =
      assignmentModal.mode === "add"
        ? await projectManagerService.createWorkforceAssignment(activeProject.id, payload)
        : await projectManagerService.updateWorkforceAssignment(assignmentModal.assignment.id, payload);
    setSavingAssignment(false);
    if (response.success) {
      setAssignmentModal(null);
      notify("success", assignmentModal.mode === "add" ? "Worker assigned." : "Assignment updated.");
      setRefreshKey((key) => key + 1);
    } else {
      setAssignmentError(response.error || "Unable to save the assignment.");
    }
  };

  const removeAssignment = async (assignment) => {
    const confirmed = window.confirm(`Unassign ${assignment.fullName} from ${assignment.trade}?`);
    if (!confirmed) return;
    const response = await projectManagerService.deleteWorkforceAssignment(assignment.id);
    if (response.success) {
      notify("success", "Assignment removed.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Unable to remove the assignment.");
    }
  };

  const openRequestDecision = (request) => {
    setRequestError("");
    setRequestModal(request);
  };

  const decideRequest = async (decision, items, notes) => {
    if (!requestModal) return;
    const pid = selectedProjectId || overview?.project?.id;
    setDecidingRequest(true);
    setRequestError("");
    const response = await projectManagerService.decideWorkforceResourceRequest(requestModal.id, pid, {
      decision,
      reviewNotes: notes,
      items,
    });
    setDecidingRequest(false);
    if (response.success) {
      setRequestModal(null);
      notify("success", `Request ${decision.toLowerCase()}.`);
      setRefreshKey((key) => key + 1);
    } else {
      setRequestError(response.error || "Unable to review the request.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Workforce</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Plan trades, assign workers, review requests and track attendance.
          </p>
        </div>
        <div className="flex items-center gap-2">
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

          <KpiGrid>
            <KpiCard
              label="Planned Headcount"
              value={summary.plannedHeadcount ?? 0}
              hint="Planned trades"
              icon={Users}
              tone="blue"
            />
            <KpiCard
              label="Active Workers"
              value={summary.activeWorkers ?? 0}
              hint="Approved workforce"
              icon={UserCheck}
              tone="emerald"
            />
            <KpiCard
              label="Pending Requests"
              value={pendingRequests.length}
              hint={pendingRequests.length > 0 ? "Awaiting review" : "All clear"}
              icon={PackageSearch}
              tone={pendingRequests.length > 0 ? "amber" : "slate"}
            />
            <KpiCard
              label="Assignments"
              value={filteredAssignments.length}
              hint="Workers on site"
              icon={ClipboardList}
              tone="slate"
            />
          </KpiGrid>

          {(overview?.projects?.length || 0) > 0 && (
            <div
              className={`rounded-2xl border p-3.5 flex flex-wrap items-center gap-3 ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Project</span>
                <select
                  value={selectedProjectId || "ALL"}
                  onChange={(event) => {
                    setLoading(true);
                    setRefreshing(true);
                    setSelectedProjectId(event.target.value);
                    setSelectedActivityId("ALL");
                    setTab("plan");
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                  aria-label="Project filter"
                >
                  <option value="ALL">All projects</option>
                  {overview.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.projectName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</span>
                <select
                  value={selectedActivityId}
                  onChange={(event) => setSelectedActivityId(event.target.value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                  aria-label="Activity filter"
                >
                  <option value="ALL">All activities</option>
                  {activities.map((activity) => (
                    <option key={activity.id} value={activity.id}>
                      {activity.title || activity.name || activity.id}
                      {isAllProjects && activity.project?.projectName
                        ? ` · ${activity.project.projectName}`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className={`rounded-xl border px-4 py-2.5 flex items-center gap-2 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Plan trades and headcount, assign approved workers to activities, review Site Engineer requests,
              and track daily attendance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              const count =
                item.key === "requests" ? pendingRequests.length : item.key === "plan" ? planItems.length : 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black border transition ${
                    active
                      ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                      : isDark
                        ? "bg-[#0d1c33] border-slate-800 text-slate-300 hover:bg-slate-800"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {count > 0 && (
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-white/20" : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className={`rounded-2xl border p-12 flex flex-col items-center justify-center text-slate-500 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mb-2" />
              <span className="text-xs font-semibold">Loading workforce...</span>
            </div>
          ) : error ? (
            <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <AlertTriangle className="w-6 h-6 mx-auto text-amber-500" />
              <p className="text-sm font-bold mt-2">Unable to load workforce</p>
              <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
              <button onClick={() => setRefreshKey((key) => key + 1)} className="mt-3 text-xs font-bold text-teal-600">
                Try again
              </button>
            </div>
          ) : !activeProject ? (
            <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <Users className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm font-bold mt-2">No assigned project</p>
              <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to manage workforce.</p>
            </div>
          ) : (
            <>
              {tab === "plan" && (
            <WorkforcePlanTab
              isDark={isDark}
              planItems={planItems}
              onAdd={openAddPlan}
              onEdit={openEditPlan}
              onRemove={removePlanLine}
            />
          )}

          {tab === "assignments" && (
            <WorkforceAssignmentsTab
              isDark={isDark}
              assignments={filteredAssignments}
              activities={activities}
              employees={overview?.employees || []}
              onAdd={openAddAssignment}
              onEdit={openEditAssignment}
              onRemove={removeAssignment}
              onRequestFromHr={openHrRequest}
            />
          )}

          {tab === "requests" && (
            <WorkforceRequestsTab
              isDark={isDark}
              requests={filteredRequests}
              onDecision={openRequestDecision}
              onRequestFromHr={openHrRequest}
            />
          )}

          {tab === "attendance" && (
            <WorkforceAttendanceTab
              isDark={isDark}
              attendance={filteredAttendance}
            />
          )}
            </>
          )}

      {planModal && (
        <WorkforcePlanItemModal
          key={`${planModal.mode}-${planModal.line?.id || "new"}`}
          isDark={isDark}
          mode={planModal.mode}
          line={planModal.line}
          saving={savingPlan}
          error={planError}
          onClose={() => {
            if (!savingPlan) setPlanModal(null);
          }}
          onSave={savePlan}
        />
      )}

      {assignmentModal && (
        <WorkforceAssignmentModal
          key={`${assignmentModal.mode}-${assignmentModal.assignment?.id || "new"}-${assignmentModal.employeeId || ""}-${assignmentModal.activityId || ""}`}
          isDark={isDark}
          mode={assignmentModal.mode}
          assignment={assignmentModal.assignment}
          employees={overview?.employees || []}
          activities={activities}
          initialActivityId={assignmentModal.activityId || ""}
          initialEmployeeId={assignmentModal.employeeId || ""}
          saving={savingAssignment}
          error={assignmentError}
          onClose={() => {
            if (!savingAssignment) setAssignmentModal(null);
          }}
          onSave={saveAssignment}
          onRequestFromHr={openHrRequest}
        />
      )}

      {hrRequestModal && (
        <WorkforceHrRequestModal
          key={`hr-req-${hrRequestModal.activityId || "project"}`}
          isDark={isDark}
          activities={activities}
          initialActivityId={hrRequestModal.activityId || ""}
          saving={savingHrRequest}
          error={hrRequestError}
          onClose={() => {
            if (!savingHrRequest) setHrRequestModal(null);
          }}
          onSubmit={submitHrRequest}
        />
      )}

      {requestModal && (
        <WorkforceRequestDecisionModal
          key={requestModal.id}
          isDark={isDark}
          request={requestModal}
          saving={decidingRequest}
          error={requestError}
          onClose={() => {
            if (!decidingRequest) setRequestModal(null);
          }}
          onSubmit={decideRequest}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80]">
          <div className={`px-4 py-3 rounded-xl shadow-lg text-xs font-bold text-white ${toast.tone === "error" ? "bg-rose-600" : "bg-emerald-600"}`}>
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
