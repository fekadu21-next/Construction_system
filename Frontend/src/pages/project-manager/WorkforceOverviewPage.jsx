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
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMWorkforceOverviewPage() {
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
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Workforce Overview"
        subtitle="Monitor field worker allocation, trade distribution, and verified supervisor attendance records"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Supervisor Verified Records
          </span>
        }
        actions={
          <button
            onClick={fetchWorkforce}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            Refresh Workforce
          </button>
        }
      />

      {/* Role Notice Banner */}
      <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between text-xs text-blue-900 dark:text-blue-300">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
          <span>
            <strong>Read-Only Attendance Governance:</strong> Site Supervisors record and maintain daily worker attendance at construction sites. Project Managers monitor workforce deployment and attendance summaries without direct attendance modification.
          </span>
        </div>
      </div>

      {/* Top 4 Statistics Cards (Part 2.I) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatisticsCard
          title="Total Assigned Workers"
          value={statistics.totalAssigned}
          subtitle="Across assigned projects"
          icon={Users}
          color="blue"
        />
        <StatisticsCard
          title="Present Today"
          value={statistics.presentToday}
          subtitle="Active on site today"
          icon={UserCheck}
          color="emerald"
        />
        <StatisticsCard
          title="Absent Today"
          value={statistics.absentToday}
          subtitle="Unreported / off duty"
          icon={UserX}
          color={statistics.absentToday > 0 ? "rose" : "slate"}
        />
        <StatisticsCard
          title="On Approved Leave"
          value={statistics.onLeaveToday}
          subtitle="Authorized absence"
          icon={Calendar}
          color="amber"
        />
      </div>

      {/* Workforce Data Table */}
      <DataTable
        title="Workforce Allocation & Field Roster"
        subtitle="Complete registry of assigned trade laborers with live attendance status recorded by Site Supervisors"
        columns={columns}
        data={filteredWorkers}
        loading={loading}
        error={error}
        onRetry={fetchWorkforce}
        searchPlaceholder="Search workers by name, trade, ID, or project..."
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
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <button
                onClick={() => setActiveDrawerTab("details")}
                className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-colors ${
                  activeDrawerTab === "details"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                Profile & Trade
              </button>
              <button
                onClick={() => setActiveDrawerTab("attendance")}
                className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-colors ${
                  activeDrawerTab === "attendance"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                Attendance History
              </button>
              <button
                onClick={() => setActiveDrawerTab("allocation")}
                className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-colors ${
                  activeDrawerTab === "allocation"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                Project Allocation
              </button>
            </div>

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
