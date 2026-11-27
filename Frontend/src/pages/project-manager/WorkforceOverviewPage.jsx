import React, { useState, useEffect, useMemo } from "react";
import {
  Users,
  HardHat,
  Clock,
  UserCheck,
  UserX,
  AlertTriangle,
  Eye,
  Calendar,
  Building2,
  Phone,
  ShieldCheck,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  DetailDrawer,
  Tabs,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import api from "../../services/api.js";

export default function PMWorkforceOverviewPage() {
  const { selectedProjectId: contextProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("assignments");
  const [plannedLabor, setPlannedLabor] = useState([]);
  const [loadingPlan, setLoadingPlan] = useState(false);

  const [workers, setWorkers] = useState([]);
  const [summary, setSummary] = useState({});
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [selectedTrade, setSelectedTrade] = useState("ALL");
  const [selectedAvailability, setSelectedAvailability] = useState("ALL");

  // Worker Detail Drawer (Read-only)
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState("details"); // "details" | "attendance" | "allocation"

  const fetchWorkforce = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (selectedProjectId && selectedProjectId !== "ALL") params.projectId = selectedProjectId;

      const res = await projectManagerService.getWorkforce(params);
      if (res && res.success && res.data) {
        setWorkers(res.data.workers || []);
        setSummary(res.data.summary || {});
        setProjects(res.data.projects || []);
      } else {
        setError(res?.error || "Failed to load workforce allocation records.");
      }
    } catch {
      setError("Failed to communicate with workforce service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkforce();
  }, [selectedProjectId]);

  useEffect(() => {
    const pid = selectedProjectId !== "ALL" ? selectedProjectId : contextProjectId;
    if (!pid || activeTab !== "plan") return;
    setLoadingPlan(true);
    api
      .get(`/api/project-manager/planning/${pid}/resources`, {
        params: { category: "LABOR", status: "ACTIVE" },
      })
      .then((res) => {
        if (res.data?.success) setPlannedLabor(res.data.data?.items || []);
      })
      .catch(() => setPlannedLabor([]))
      .finally(() => setLoadingPlan(false));
  }, [selectedProjectId, contextProjectId, activeTab]);

  // Unique trades list
  const uniqueTrades = useMemo(() => {
    const s = new Set();
    workers.forEach((w) => {
      if (w.trade) s.add(w.trade);
    });
    return Array.from(s).sort();
  }, [workers]);

  // Filtered workers list
  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      const matchTrade = selectedTrade === "ALL" || w.trade === selectedTrade;
      const matchAvail = selectedAvailability === "ALL" || w.availability === selectedAvailability;
      return matchTrade && matchAvail;
    });
  }, [workers, selectedTrade, selectedAvailability]);

  // Statistics from Verified Supervisor Attendance Records (Part 2.I)
  const statistics = useMemo(() => {
    const totalAssigned = summary.totalWorkers ?? workers.length;
    const presentToday = summary.activeOnSiteToday ?? workers.filter((w) => w.todayAttendance?.status === "PRESENT" || w.availability === "ON_SITE").length;
    const onLeaveToday = summary.onLeaveToday ?? workers.filter((w) => w.availability === "ON_LEAVE").length;
    const absentToday = Math.max(0, totalAssigned - presentToday - onLeaveToday);

    return {
      totalAssigned,
      presentToday,
      absentToday,
      onLeaveToday,
    };
  }, [summary, workers]);

  // Columns Definition matching Part 2.I
  // Worker ID, Worker Name, Trade/Profession, Assigned Project, Supervisor, Availability Status, Attendance Summary (read-only), Actions
  const columns = [
    {
      key: "code",
      label: "Worker ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.employeeCode || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "name",
      label: "Worker Name",
      sortable: true,
      sortKey: "fullName",
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-cyan-300 font-bold text-xs flex items-center justify-center shrink-0">
            {row.fullName ? row.fullName.charAt(0).toUpperCase() : "W"}
          </div>
          <div>
            <div className="font-bold text-slate-900 dark:text-white">
              {row.fullName}
            </div>
            {row.phone && (
              <div className="text-[11px] text-slate-400 font-mono">{row.phone}</div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "trade",
      label: "Trade / Profession",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <HardHat className="w-3.5 h-3.5 text-blue-500 shrink-0" />
          <span>{row.trade || "General Laborer"}</span>
        </div>
      ),
    },
    {
      key: "project",
      label: "Assigned Project",
      sortable: true,
      sortKey: "project.projectName",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Central Pool"}
        </span>
      ),
    },
    {
      key: "supervisor",
      label: "Supervisor",
      render: (row) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
          {row.project?.supervisor?.fullName || "Site Supervisor"}
        </span>
      ),
    },
    {
      key: "availability",
      label: "Availability Status",
      sortable: true,
      render: (row) => {
        const avail = row.availability || (row.todayAttendance ? "ON_SITE" : "AVAILABLE");
        return (
          <StatusBadge
            status={avail === "ON_SITE" ? "ACTIVE" : avail === "ON_LEAVE" ? "ON_HOLD" : "AVAILABLE"}
            label={avail === "ON_SITE" ? "On Site" : avail === "ON_LEAVE" ? "On Leave" : "Available"}
          />
        );
      },
    },
    {
      key: "attendanceSummary",
      label: "Attendance Summary (Read-Only)",
      render: (row) => {
        if (row.todayAttendance) {
          return (
            <div className="text-xs">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Present ({row.todayAttendance.workHours || 8} hrs)
              </span>
              {row.todayAttendance.checkInTime && (
                <div className="text-[11px] text-slate-400">
                  In: {row.todayAttendance.checkInTime}
                </div>
              )}
            </div>
          );
        }
        if (row.availability === "ON_LEAVE") {
          return (
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              Approved Leave
            </span>
          );
        }
        return (
          <span className="text-xs text-slate-400 italic">No record today</span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => {
              setSelectedWorker(row);
              setActiveDrawerTab("details");
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Worker Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setSelectedWorker(row);
              setActiveDrawerTab("attendance");
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Attendance History (Read-Only)"
          >
            <Clock className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setSelectedWorker(row);
              setActiveDrawerTab("allocation");
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Project Allocation"
          >
            <Building2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <PageHeader
        title="Workforce Overview"
        actions={
          <button
            onClick={fetchWorkforce}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            Refresh
          </button>
        }
      />

      {/* Top 4 Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <StatisticsCard
          title="Assigned Workers"
          value={statistics.totalAssigned}
          icon={Users}
          color="blue"
        />
        <StatisticsCard
          title="Present Today"
          value={statistics.presentToday}
          icon={UserCheck}
          color="emerald"
        />
        <StatisticsCard
          title="Absent Today"
          value={statistics.absentToday}
          icon={UserX}
          color={statistics.absentToday > 0 ? "rose" : "slate"}
        />
        <StatisticsCard
          title="On Leave"
          value={statistics.onLeaveToday}
          icon={Calendar}
          color="amber"
        />
      </div>

      <Tabs
        tabs={[
          { id: "plan", label: "Workforce Plan", icon: HardHat },
          { id: "assignments", label: "Workforce Assignments", icon: Users, count: filteredWorkers.length },
          { id: "attendance", label: "Attendance & Productivity", icon: Clock },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === "plan" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-3">
            <h3 className="text-base font-bold">Planned Workforce (from Phase 1 Resource Plan)</h3>
            <p className="text-xs text-slate-500">Authoritative labor baseline compared against active project assignments.</p>
          </div>
          {loadingPlan ? (
            <div className="h-32 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ) : (
            <DataTable
              columns={[
                { key: "name", label: "Trade / Category", render: (r) => <span className="font-bold">{r.name}</span> },
                { key: "plannedQuantity", label: "Planned Qty", render: (r) => `${Number(r.plannedQuantity).toLocaleString()} ${r.unit}` },
                {
                  key: "actualAssigned",
                  label: "Actual Assigned",
                  render: (r) => {
                    const count = workers.filter((w) => (w.trade || "").toLowerCase() === (r.name || "").toLowerCase()).length;
                    const planned = Number(r.plannedQuantity || 0);
                    return (
                      <span className={`font-bold ${count < planned ? "text-amber-600" : "text-emerald-600"}`}>
                        {count} {count < planned ? `(Short ${planned - count})` : "(Met)"}
                      </span>
                    );
                  },
                },
                { key: "expectedDuration", label: "Duration", render: (r) => r.expectedDuration ? `${r.expectedDuration} ${r.durationUnit || "DAYS"}` : "—" },
                { key: "estimatedTotalCost", label: "Est. Cost", render: (r) => `${Number(r.estimatedTotalCost || 0).toLocaleString()} ETB` },
              ]}
              data={plannedLabor}
              emptyMessage="No labor items planned in Phase 1 Resource Plan for the selected project."
            />
          )}
        </div>
      )}

      {activeTab === "attendance" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold">Attendance & Productivity Summary</h3>
            <p className="text-xs text-slate-500">Authoritative daily attendance records and labor hours across assigned workers.</p>
          </div>
          <DataTable
            columns={[
              { key: "fullName", label: "Worker", render: (r) => <span className="font-bold">{r.fullName}</span> },
              { key: "trade", label: "Trade", render: (r) => r.trade || "General Laborer" },
              { key: "project", label: "Project", render: (r) => r.project?.projectName || "—" },
              { key: "todayStatus", label: "Today's Attendance", render: (r) => <StatusBadge status={r.todayAttendance?.status || "NOT_RECORDED"} /> },
              { key: "workHours", label: "Hours Today", render: (r) => `${r.todayAttendance?.workHours ?? 0} hrs` },
              { key: "totalDays", label: "Total Present Days", render: (r) => `${r.attendanceSummary?.presentDays ?? 0} days` },
            ]}
            data={filteredWorkers}
            loading={loading}
            emptyMessage="No attendance records available."
          />
        </div>
      )}

      {activeTab === "assignments" && (
      /* Workforce Data Table */
      <DataTable
        title="Workforce"
        columns={columns}
        data={filteredWorkers}
        loading={loading}
        error={error}
        onRetry={fetchWorkforce}
        searchPlaceholder="Search workers..."
        searchFields={["fullName", "employeeCode", "trade", "project.projectName"]}
        filters={[
          {
            id: "project",
            label: "Filter Project",
            value: selectedProjectId,
            options: [
              { value: "ALL", label: "All Projects" },
              ...projects.map((p) => ({ value: p.id, label: p.projectName })),
            ],
            onChange: (val) => setSelectedProjectId(val),
          },
          {
            id: "trade",
            label: "Filter Trade",
            value: selectedTrade,
            options: [
              { value: "ALL", label: "All Trades" },
              ...uniqueTrades.map((t) => ({ value: t, label: t })),
            ],
            onChange: (val) => setSelectedTrade(val),
          },
          {
            id: "availability",
            label: "Filter Availability",
            value: selectedAvailability,
            options: [
              { value: "ALL", label: "All Availability" },
              { value: "ON_SITE", label: "On Site" },
              { value: "AVAILABLE", label: "Available" },
              { value: "ON_LEAVE", label: "On Leave" },
            ],
            onChange: (val) => setSelectedAvailability(val),
          },
        ]}
      />
      )}

      {/* Worker Detail Drawer (Read-Only) */}
      <DetailDrawer
        isOpen={Boolean(selectedWorker)}
        onClose={() => setSelectedWorker(null)}
        title={selectedWorker?.fullName || "Worker Profile"}
        subtitle={`Employee ID: ${selectedWorker?.employeeCode || "—"}`}
        badge={<StatusBadge status={selectedWorker?.availability === "ON_SITE" ? "ACTIVE" : "AVAILABLE"} />}
      >
        {selectedWorker && (
          <div className="space-y-4">
            {/* Drawer Tabs */}
            <Tabs
              tabs={[
                { id: "details", label: "Profile & Trade" },
                { id: "attendance", label: "Attendance" },
                { id: "allocation", label: "Project Allocation" },
              ]}
              activeTab={activeDrawerTab}
              onChange={setActiveDrawerTab}
              size="sm"
            />

            {/* Tab 1: Profile & Trade */}
            {activeDrawerTab === "details" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Trade / Profession</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {selectedWorker.trade || "General Laborer"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Employment Type</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedWorker.employmentType ? selectedWorker.employmentType.replace(/_/g, " ") : "DAILY LABORER"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Phone</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {selectedWorker.phone || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Assigned Site</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedWorker.project?.projectName || "Central Pool"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Attendance History (Read-Only) */}
            {activeDrawerTab === "attendance" && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Today's Verified Attendance
                  </span>
                  {selectedWorker.todayAttendance ? (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-400 block">Status</span>
                        <span className="font-bold text-emerald-600">
                          {selectedWorker.todayAttendance.status}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Hours Worked</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {selectedWorker.todayAttendance.workHours} hrs
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Check In Time</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {selectedWorker.todayAttendance.checkInTime || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Recorded By</span>
                        <span className="text-slate-700 dark:text-slate-300 font-semibold">
                          Site Supervisor
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      No attendance record verified for today yet.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Project Allocation */}
            {activeDrawerTab === "allocation" && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Primary Project</span>
                  <span className="font-bold text-slate-900 dark:text-white text-sm">
                    {selectedWorker.project?.projectName || "Unassigned"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Responsible Site Supervisor</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedWorker.project?.supervisor?.fullName || "Assigned Site Supervisor"}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
