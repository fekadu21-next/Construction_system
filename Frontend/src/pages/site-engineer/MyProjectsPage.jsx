import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  HardHat,
  Building2,
  Clock,
  Calendar,
  CheckCircle2,
  MapPin,
  Eye,
  CheckSquare,
  ClipboardList,
  Package,
  Truck,
  ExternalLink,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  DetailDrawer,
} from "../../components/common/index.js";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";
import SEViewProjectModal from "../../components/project/SEViewProjectModal.jsx";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";

export default function SEMyProjectsPage() {
  const navigate = useNavigate();
  const { selectedProjectId: activeProjectId, selectProject } = useProjectContext();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Project Details Drawer
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectDetails, setProjectDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await siteEngineerService.getProjects({
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      });

      if (res && res.success) {
        setProjects(res.data.projects || []);
      } else {
        setError(res?.error || "Failed to load assigned projects.");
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

  // Load Full Project Details for Drawer
  const handleOpenDetails = async (project) => {
    setSelectedProjectId(project.id);
    setDetailsLoading(true);
    try {
      const res = await siteEngineerService.getProjectById(project.id);
      if (res && res.success) {
        setProjectDetails(res.data);
      } else {
        setProjectDetails(project);
      }
    } catch {
      setProjectDetails(project);
    } finally {
      setDetailsLoading(false);
    }
  };

  // 4 Top Statistics (Part 3.C)
  const statistics = useMemo(() => {
    const total = projects.length;
    let active = 0;
    let planned = 0;
    let completed = 0;

    projects.forEach((p) => {
      const st = String(p.status).toUpperCase();
      if (st === "IN_PROGRESS") active++;
      else if (st === "PLANNED") planned++;
      else if (st === "COMPLETED") completed++;
    });

    return { total, active, planned, completed };
  }, [projects]);

  // Columns definition matching Part 3.C
  const columns = [
    {
      key: "code",
      label: "Project ID",
      sortable: true,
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
      key: "projectManager",
      label: "Project Manager",
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            {row.projectManager?.fullName || "Assigned PM"}
          </div>
          {row.projectManager?.phone && (
            <div className="text-[11px] text-slate-400">{row.projectManager.phone}</div>
          )}
        </div>
      ),
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.startDate ? String(row.startDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "endDate",
      label: "Expected Completion Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.expectedEndDate || (row.endDate ? String(row.endDate).split("T")[0] : "—")}
        </span>
      ),
    },
    {
      key: "status",
      label: "Project Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "tasksCount",
      label: "My Assigned Tasks",
      render: (row) => (
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
          {row._count?.tasks ?? row.tasks?.length ?? "—"} Tasks
        </span>
      ),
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
            onClick={() => selectProject(row.id)}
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
              navigate(`/site-engineer/activities`);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Activities"
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              navigate(`/site-engineer/reports`);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Site Diary & Reports"
          >
            <ClipboardList className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              navigate(`/site-engineer/materials`);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Materials"
          >
            <Package className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              selectProject(row.id);
              navigate(`/site-engineer/equipment`);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Equipment"
          >
            <Truck className="w-3.5 h-3.5" />
          </button>
        </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="My Projects"
        subtitle="Construction sites and structures where you are assigned as lead execution Site Engineer"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Technical Execution
          </span>
        }
        actions={
          <button
            onClick={fetchProjects}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            Refresh Sites
          </button>
        }
      />

      {/* Top 4 Statistics Cards (Part 3.C) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatisticsCard
          title="Total Assigned Projects"
          value={statistics.total}
          subtitle="Assigned contracts"
          icon={HardHat}
          color="blue"
          onClick={() => setStatusFilter("ALL")}
          active={statusFilter === "ALL"}
        />
        <StatisticsCard
          title="Active Projects"
          value={statistics.active}
          subtitle="Currently under construction"
          icon={Clock}
          color="emerald"
          onClick={() => setStatusFilter("IN_PROGRESS")}
          active={statusFilter === "IN_PROGRESS"}
        />
        <StatisticsCard
          title="Planned Projects"
          value={statistics.planned}
          subtitle="Mobilization & pre-start"
          icon={Calendar}
          color="blue"
          onClick={() => setStatusFilter("PLANNED")}
          active={statusFilter === "PLANNED"}
        />
        <StatisticsCard
          title="Completed Projects"
          value={statistics.completed}
          subtitle="Finished deliverables"
          icon={CheckCircle2}
          color="purple"
          onClick={() => setStatusFilter("COMPLETED")}
          active={statusFilter === "COMPLETED"}
        />
      </div>

      {/* Projects Table */}
      <DataTable
        title="Assigned Construction Sites"
        subtitle="Registry of project sites assigned by Project Management with quick access to tasks, activities, and materials"
        columns={columns}
        data={projects}
        loading={loading}
        error={error}
        onRetry={fetchProjects}
        searchPlaceholder="Search project name, code, or location..."
        searchFields={["projectName", "projectCode", "location"]}
        filters={[
          {
            id: "status",
            label: "Filter Status",
            value: statusFilter,
            options: [
              { value: "ALL", label: "All Statuses" },
              { value: "IN_PROGRESS", label: "In Progress" },
              { value: "DELAYED", label: "Delayed" },
              { value: "PLANNED", label: "Planned" },
              { value: "ON_HOLD", label: "On Hold" },
              { value: "COMPLETED", label: "Completed" },
            ],
            onChange: (val) => setStatusFilter(val),
          },
        ]}
      />

      {/* Centered View Project Modal */}
      <SEViewProjectModal
        isOpen={Boolean(selectedProjectId)}
        onClose={() => {
          setSelectedProjectId(null);
          setProjectDetails(null);
        }}
        project={projectDetails}
        loading={detailsLoading}
      />
    </div>
  );
}
