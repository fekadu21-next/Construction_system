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
import PMViewProjectModal from "../../components/project/PMViewProjectModal.jsx";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import api from "../../services/api.js";

export default function PMMyProjectsPage() {
  const navigate = useNavigate();
  const { selectedProjectId: activeProjectId, selectProject } = useProjectContext();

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
        <span className="font-bold text-slate-900 dark:text-white truncate max-w-xs block">
          {row.projectName || row.name}
        </span>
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
      label: "Client",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.client || "—"}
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
      render: (row) => {
        const isActive = activeProjectId === row.id;
        return (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => {
              selectProject(row.id);
              showFeedback("success", `Active project set to ${row.projectName}`);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors border ${
              isActive
                ? "bg-emerald-600 text-white border-emerald-600"
                : "border-blue-200 dark:border-blue-800 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50"
            }`}
            title={isActive ? "Currently Active Project" : "Set as Active Project"}
          >
            {isActive ? "Active" : "Select"}
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              handleOpenDetails(row);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              setEditStatusModal({
                isOpen: true,
                project: row,
                status: row.status || "IN_PROGRESS",
                reason: "",
              });
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Update Project Status"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              setStaffRequestModal({
                isOpen: true,
                project: row,
                numberOfEngineers: 1,
                reason: "",
                urgency: "MEDIUM",
              });
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
            title="Request Additional Site Engineer"
          >
            <UserPlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              navigate(`/project-manager/schedule?tab=activities`);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Tasks"
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              navigate(`/project-manager/schedule`);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Schedule"
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>
        </div>
        );
      },
    },
  ];

  const currentDisplayProject = detailedProject || selectedProject;

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <PageHeader
        title="My Projects"
        actions={
          <button
            onClick={fetchProjects}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-colors"
          >
            Refresh
          </button>
        }
      />

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs font-semibold flex items-center justify-between ${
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatisticsCard
          title="Total Projects"
          value={statistics.total}
          icon={Building2}
          color="blue"
          onClick={() => setStatusFilter("ALL")}
          active={statusFilter === "ALL"}
        />
        <StatisticsCard
          title="Active Projects"
          value={statistics.active}
          icon={Clock}
          color="emerald"
          onClick={() => setStatusFilter("IN_PROGRESS")}
          active={statusFilter === "IN_PROGRESS"}
        />
        <StatisticsCard
          title="Delayed Projects"
          value={statistics.delayed}
          icon={AlertTriangle}
          color={statistics.delayed > 0 ? "rose" : "slate"}
          onClick={() => setStatusFilter("DELAYED")}
          active={statusFilter === "DELAYED"}
        />
        <StatisticsCard
          title="Completed Projects"
          value={statistics.completed}
          icon={CheckCircle2}
          color="purple"
          onClick={() => setStatusFilter("COMPLETED")}
          active={statusFilter === "COMPLETED"}
        />
      </div>

      {/* Projects Data Table */}
      <DataTable
        title="Projects"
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
              { value: "DELAYED", label: "Delayed" },
              { value: "ON_HOLD", label: "On Hold" },
              { value: "COMPLETED", label: "Completed" },
            ],
            onChange: (val) => setStatusFilter(val),
          },
        ]}
      />

      {/* Centered View Project Modal */}
      <PMViewProjectModal
        isOpen={Boolean(selectedProject)}
        onClose={() => {
          setSelectedProject(null);
          setDetailedProject(null);
        }}
        project={currentDisplayProject}
        loading={loadingDetails}
      />

      {/* Update Project Status Modal */}
      <CreateEditModal
        isOpen={editStatusModal.isOpen}
        onClose={() => setEditStatusModal({ isOpen: false, project: null, status: "IN_PROGRESS", reason: "" })}
        title="Update Status"
        submitLabel="Save"
        submitting={submittingStatus}
        onSubmit={handleUpdateStatus}
      >
        <div className="space-y-3">
          <FormField label="Status" required>
            <select
              value={editStatusModal.status}
              onChange={(e) =>
                setEditStatusModal((prev) => ({ ...prev, status: e.target.value }))
              }
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs"
            >
              <option value="PLANNED">PLANNED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="ON_HOLD">ON_HOLD</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </FormField>

          <FormField label="Reason">
            <textarea
              rows={2}
              value={editStatusModal.reason}
              onChange={(e) =>
                setEditStatusModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="Reason for status change..."
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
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
        title="Request Site Engineer"
        submitLabel="Submit Request"
        submitting={submittingStaffRequest}
        onSubmit={handleRequestSiteEngineer}
      >
        <div className="space-y-3">
          <FormField label="Engineers Needed" required>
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
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
            />
          </FormField>

          <FormField label="Priority / Urgency" required>
            <select
              value={staffRequestModal.urgency}
              onChange={(e) =>
                setStaffRequestModal((prev) => ({ ...prev, urgency: e.target.value }))
              }
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="EMERGENCY">Emergency / Critical</option>
            </select>
          </FormField>

          <FormField label="Reason" required>
            <textarea
              rows={2}
              value={staffRequestModal.reason}
              onChange={(e) =>
                setStaffRequestModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="Reason for additional staffing..."
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
