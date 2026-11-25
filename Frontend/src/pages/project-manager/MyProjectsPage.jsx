import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Calendar,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Eye,
  Edit2,
  UserPlus,
  CheckSquare,
  Package,
  Truck,
  FileText,
  MapPin,
  ExternalLink,
  Users,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import api from "../../services/api.js";

export default function PMMyProjectsPage() {
  const navigate = useNavigate();

  // Data States
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Interaction States
  const [selectedProject, setSelectedProject] = useState(null);
  const [detailedProject, setDetailedProject] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Edit / Status Modal
  const [editStatusModal, setEditStatusModal] = useState({
    isOpen: false,
    project: null,
    status: "IN_PROGRESS",
    reason: "",
  });
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Request Site Engineer Modal
  const [staffRequestModal, setStaffRequestModal] = useState({
    isOpen: false,
    project: null,
    numberOfEngineers: 1,
    reason: "",
    urgency: "MEDIUM",
  });
  const [submittingStaffRequest, setSubmittingStaffRequest] = useState(false);

  // Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await projectManagerService.getProjects({
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      });

      if (res && res.success) {
        setProjects(res.data.projects || []);
      } else {
        setError(res?.error || "Failed to load assigned projects");
      }
    } catch {
      setError("Failed to communicate with project service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [statusFilter]);

  // Load detailed project info when drawer opens
  const handleOpenDetails = async (project) => {
    setSelectedProject(project);
    setLoadingDetails(true);
    try {
      const res = await projectManagerService.getProjectById(project.id);
      if (res && res.success) {
        setDetailedProject(res.data);
      } else {
        setDetailedProject(project);
      }
    } catch {
      setDetailedProject(project);
    } finally {
      setLoadingDetails(false);
    }
  };

  // Top Statistics
  const statistics = useMemo(() => {
    const total = projects.length;
    let active = 0;
    let delayed = 0;
    let completed = 0;

    projects.forEach((p) => {
      const st = String(p.status).toUpperCase();
      const sched = String(p.scheduleStatus || "").toUpperCase();
      if (st === "COMPLETED") completed++;
      else if (st === "IN_PROGRESS") active++;

      if (st === "DELAYED" || sched === "DELAYED") delayed++;
    });

    return { total, active, delayed, completed };
  }, [projects]);

  // Update Status Submit
  const handleUpdateStatus = async () => {
    const { project, status } = editStatusModal;
    if (!project) return;

    setSubmittingStatus(true);
    try {
      const response = await api.patch(`/api/projects/${project.id}/status`, {
        status,
      });

      if (response.data && response.data.success) {
        showFeedback("success", "Project status updated successfully.");
        setEditStatusModal({ isOpen: false, project: null, status: "IN_PROGRESS", reason: "" });
        await fetchProjects();
      } else {
        showFeedback("error", response.data?.message || "Failed to update project status.");
      }
    } catch (err) {
      showFeedback("error", err.response?.data?.message || "Failed to update status.");
    } finally {
      setSubmittingStatus(false);
    }
  };

  // Request Site Engineer Submit
  const handleRequestSiteEngineer = async () => {
    const { project, numberOfEngineers, reason, urgency } = staffRequestModal;
    if (!project || !reason.trim()) {
      showFeedback("error", "Please provide a reason for the site engineer request.");
      return;
    }

    setSubmittingStaffRequest(true);
    try {
      const res = await projectManagerService.requestSiteEngineer(project.id, {
        numberOfEngineers: parseInt(numberOfEngineers, 10) || 1,
        reason: reason.trim(),
        urgency,
      });

      if (res && res.success) {
        showFeedback("success", res.message || "Site engineer request submitted to General Manager.");
        setStaffRequestModal({
          isOpen: false,
          project: null,
          numberOfEngineers: 1,
          reason: "",
          urgency: "MEDIUM",
        });
      } else {
        showFeedback("error", res?.error || "Failed to submit staff request.");
      }
    } catch {
      showFeedback("error", "An error occurred while submitting staff request.");
    } finally {
      setSubmittingStaffRequest(false);
    }
  };

  // Columns definition matching Part 2.C
  const columns = [
    {
      key: "code",
      label: "Project ID",
      sortable: true,
      sortKey: "projectCode",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.projectCode || row.code || "—"}
        </span>
      ),
    },
    {
      key: "name",
      label: "Project Name",
      sortable: true,
      sortKey: "projectName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
            {row.projectName || row.name}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {row.description || "Construction Project"}
          </div>
        </div>
      ),
    },
    {
      key: "location",
      label: "Location",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate max-w-[140px]">{row.location || "Site Location"}</span>
        </div>
      ),
    },
    {
      key: "client",
      label: "Client / Organization",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.client || "Client Organization"}
        </span>
      ),
    },
    {
      key: "siteEngineer",
      label: "Site Engineer",
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            {row.siteEngineer?.fullName || "Unassigned"}
          </div>
          {row.siteEngineer?.email && (
            <div className="text-[11px] text-slate-400 truncate max-w-[130px]">
              {row.siteEngineer.email}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {row.startDate ? String(row.startDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "expectedEndDate",
      label: "Expected End Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {row.expectedEndDate || (row.endDate ? String(row.endDate).split("T")[0] : "—")}
        </span>
      ),
    },
    {
      key: "progress",
      label: "Overall Progress",
      sortable: true,
      sortKey: "completionPercent",
      render: (row) => {
        const pct = row.completionPercent ?? row.completionPercentage ?? 0;
        return (
          <div className="w-28 space-y-1">
            <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  pct >= 100
                    ? "bg-emerald-500"
                    : pct >= 50
                    ? "bg-blue-600"
                    : "bg-amber-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => handleOpenDetails(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setEditStatusModal({
                isOpen: true,
                project: row,
                status: row.status || "IN_PROGRESS",
                reason: "",
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Update Project Status"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setStaffRequestModal({
                isOpen: true,
                project: row,
                numberOfEngineers: 1,
                reason: "",
                urgency: "MEDIUM",
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
            title="Request Additional Site Engineer"
          >
            <UserPlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => navigate(`/project-manager/tasks?projectId=${row.id}`)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Tasks"
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => navigate(`/project-manager/schedule?projectId=${row.id}`)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Schedule"
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const currentDisplayProject = detailedProject || selectedProject;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="My Projects"
        subtitle="Manage and monitor assigned construction projects, staffing, schedules, and deliverables"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Project Portfolio
          </span>
        }
        actions={
          <button
            onClick={fetchProjects}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-colors shadow-xs"
          >
            <span>Refresh Projects</span>
          </button>
        }
      />

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* Top 4 Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatisticsCard
          title="Total Projects"
          value={statistics.total}
          subtitle="Assigned contracts"
          icon={Building2}
          color="blue"
          onClick={() => setStatusFilter("ALL")}
          active={statusFilter === "ALL"}
        />
        <StatisticsCard
          title="Active Projects"
          value={statistics.active}
          subtitle="Currently active"
          icon={Clock}
          color="emerald"
          onClick={() => setStatusFilter("IN_PROGRESS")}
          active={statusFilter === "IN_PROGRESS"}
        />
        <StatisticsCard
          title="Delayed Projects"
          value={statistics.delayed}
          subtitle="Behind milestone target"
          icon={AlertTriangle}
          color={statistics.delayed > 0 ? "rose" : "slate"}
          onClick={() => setStatusFilter("DELAYED")}
          active={statusFilter === "DELAYED"}
        />
        <StatisticsCard
          title="Completed Projects"
          value={statistics.completed}
          subtitle="Handed over contracts"
          icon={CheckCircle2}
          color="purple"
          onClick={() => setStatusFilter("COMPLETED")}
          active={statusFilter === "COMPLETED"}
        />
      </div>

      {/* Projects Data Table */}
      <DataTable
        title="Assigned Construction Projects"
        subtitle="Full registry of assigned projects with execution progress and site management access"
        columns={columns}
        data={projects}
        loading={loading}
        error={error}
        onRetry={fetchProjects}
        searchPlaceholder="Search by project name, code, or location..."
        searchFields={["projectName", "projectCode", "location"]}
        defaultSortKey="projectCode"
        filters={[
          {
            id: "status",
            label: "Filter Status",
            value: statusFilter,
            options: [
              { value: "ALL", label: "All Statuses" },
              { value: "PLANNED", label: "Planned" },
              { value: "IN_PROGRESS", label: "In Progress" },
              { value: "ON_HOLD", label: "On Hold" },
              { value: "COMPLETED", label: "Completed" },
            ],
            onChange: (val) => setStatusFilter(val),
          },
        ]}
      />

      {/* Comprehensive Project Details Drawer (10 Key Dimensions) */}
      <DetailDrawer
        isOpen={Boolean(selectedProject)}
        onClose={() => {
          setSelectedProject(null);
          setDetailedProject(null);
        }}
        title={currentDisplayProject?.projectName || currentDisplayProject?.name || "Project Details"}
        subtitle={`Project Code: ${currentDisplayProject?.projectCode || currentDisplayProject?.code || "—"}`}
        badge={<StatusBadge status={currentDisplayProject?.status} />}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const id = currentDisplayProject?.id;
                setSelectedProject(null);
                setDetailedProject(null);
                navigate(`/project-manager/tasks?projectId=${id}`);
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors"
            >
              View Tasks
            </button>
            <button
              onClick={() => {
                const id = currentDisplayProject?.id;
                setSelectedProject(null);
                setDetailedProject(null);
                navigate(`/project-manager/schedule?projectId=${id}`);
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              View Schedule
            </button>
          </div>
        }
      >
        {loadingDetails ? (
          <div className="py-12 text-center text-xs text-slate-500 animate-pulse">
            Loading comprehensive project details...
          </div>
        ) : currentDisplayProject ? (
          <div className="space-y-6">
            {/* 1. General Project Information & 2. Site Engineer */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-3">
              <h5 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                1. Project Information & Assignment
              </h5>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] text-slate-400 block">Site Location</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {currentDisplayProject.location || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Assigned Site Engineer</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {currentDisplayProject.siteEngineer?.fullName || "Unassigned"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Engineer Email</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 text-[11px]">
                    {currentDisplayProject.siteEngineer?.email || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Engineer Phone</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 text-[11px]">
                    {currentDisplayProject.siteEngineer?.phone || "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Dates & 4. Status & 5. Progress */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-3">
              <h5 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                2. Timeline, Budget & Progress
              </h5>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] text-slate-400 block">Start Date</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {currentDisplayProject.startDate ? String(currentDisplayProject.startDate).split("T")[0] : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Planned Completion</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {currentDisplayProject.expectedEndDate || (currentDisplayProject.endDate ? String(currentDisplayProject.endDate).split("T")[0] : "—")}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Planned Budget</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    ETB {Number(currentDisplayProject.plannedBudget || currentDisplayProject.budget || 0).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Overall Progress</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                    {currentDisplayProject.completionPercent ?? currentDisplayProject.completionPercentage ?? 0}%
                  </span>
                </div>
              </div>
            </div>

            {/* Scope / Description */}
            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">
                Project Scope & Description
              </h5>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-xs">
                {currentDisplayProject.description || "No specific scope description recorded."}
              </p>
            </div>

            {/* 6. Milestones Overview */}
            {currentDisplayProject.milestones && currentDisplayProject.milestones.length > 0 && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-2">
                  Key Milestones ({currentDisplayProject.milestones.length})
                </h5>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-xl overflow-hidden">
                  {currentDisplayProject.milestones.slice(0, 5).map((m) => (
                    <div key={m.id} className="p-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{m.milestoneName}</span>
                        <div className="text-[11px] text-slate-400">Due: {String(m.dueDate).split("T")[0]}</div>
                      </div>
                      <StatusBadge status={m.status} size="sm" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. Recent Progress Reports */}
            {currentDisplayProject.progressReports && currentDisplayProject.progressReports.length > 0 && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-2">
                  Recent Progress Reports ({currentDisplayProject.progressReports.length})
                </h5>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-xl overflow-hidden">
                  {currentDisplayProject.progressReports.slice(0, 3).map((r) => (
                    <div key={r.id} className="p-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{r.reportTitle}</span>
                        <StatusBadge status={r.reviewStatus} size="sm" />
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{r.workCompleted}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </DetailDrawer>

      {/* Update Project Status Modal */}
      <CreateEditModal
        isOpen={editStatusModal.isOpen}
        onClose={() => setEditStatusModal({ isOpen: false, project: null, status: "IN_PROGRESS", reason: "" })}
        title="Update Project Status"
        subtitle={`Update lifecycle status for ${editStatusModal.project?.projectName}`}
        submitLabel="Save Status"
        submitting={submittingStatus}
        onSubmit={handleUpdateStatus}
      >
        <div className="space-y-4">
          <FormField label="Project Status" required>
            <select
              value={editStatusModal.status}
              onChange={(e) =>
                setEditStatusModal((prev) => ({ ...prev, status: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs"
            >
              <option value="PLANNED">PLANNED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="ON_HOLD">ON_HOLD</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </FormField>

          <FormField label="Status Change Justification">
            <textarea
              rows={3}
              value={editStatusModal.reason}
              onChange={(e) =>
                setEditStatusModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="Provide reason for changing the project operational status..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Request Site Engineer Modal */}
      <CreateEditModal
        isOpen={staffRequestModal.isOpen}
        onClose={() =>
          setStaffRequestModal({
            isOpen: false,
            project: null,
            numberOfEngineers: 1,
            reason: "",
            urgency: "MEDIUM",
          })
        }
        title="Request Site Engineer Staffing"
        subtitle={`Request additional technical engineering staff for ${staffRequestModal.project?.projectName}`}
        submitLabel="Submit Request to GM"
        submitting={submittingStaffRequest}
        onSubmit={handleRequestSiteEngineer}
      >
        <div className="space-y-4">
          <FormField label="Number of Engineers Needed" required>
            <input
              type="number"
              min="1"
              max="10"
              value={staffRequestModal.numberOfEngineers}
              onChange={(e) =>
                setStaffRequestModal((prev) => ({
                  ...prev,
                  numberOfEngineers: e.target.value,
                }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
            />
          </FormField>

          <FormField label="Priority / Urgency" required>
            <select
              value={staffRequestModal.urgency}
              onChange={(e) =>
                setStaffRequestModal((prev) => ({ ...prev, urgency: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="EMERGENCY">Emergency / Critical</option>
            </select>
          </FormField>

          <FormField label="Staffing Justification & Scope" required>
            <textarea
              rows={4}
              value={staffRequestModal.reason}
              onChange={(e) =>
                setStaffRequestModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="State why additional Site Engineers are required (e.g. intensified concrete pours, second shift supervision, MEP specialized oversight)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
