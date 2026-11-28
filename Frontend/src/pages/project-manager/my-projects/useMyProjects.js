import { useCallback, useMemo, useState } from "react";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys } from "../../../lib/queryKeys.js";

export function useMyProjects() {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [detail, setDetail] = useState({ project: null, data: null, loading: false });

  const fetchProjects = useCallback(
    () =>
      projectManagerService.getProjects({
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      }),
    [statusFilter]
  );

  const query = useAsyncData(fetchProjects, "Failed to load assigned projects.", {
    cacheKey: pmKeys.projects(statusFilter),
  });
  const projects = query.data?.projects || [];

  const statistics = useMemo(() => {
    let active = 0;
    let delayed = 0;
    let completed = 0;
    projects.forEach((p) => {
      const status = String(p.status).toUpperCase();
      const schedule = String(p.scheduleStatus || "").toUpperCase();
      if (status === "COMPLETED") completed += 1;
      else if (status === "IN_PROGRESS") active += 1;
      if (status === "DELAYED" || schedule === "DELAYED") delayed += 1;
    });
    return { total: projects.length, active, delayed, completed };
  }, [projects]);

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({ toast: show, onDone: query.reload });

  const openDetails = useCallback(async (project) => {
    setDetail({ project, data: null, loading: true });
    const res = await projectManagerService.getProjectById(project.id);
    setDetail({ project, data: res?.success ? res.data : project, loading: false });
  }, []);

  const closeDetails = useCallback(
    () => setDetail({ project: null, data: null, loading: false }),
    []
  );

  const updateStatus = (project, values) =>
    run(() => projectManagerService.updateProjectStatus(project.id, values), {
      success: "Project status updated successfully.",
      failure: "Failed to update project status.",
    });

  const requestEngineer = (project, values) =>
    run(() => projectManagerService.requestSiteEngineer(project.id, values), {
      success: "Site engineer request submitted to the General Manager.",
      failure: "Failed to submit site engineer request.",
    });

  return {
    projects,
    query,
    statistics,
    statusFilter,
    setStatusFilter,
    detail,
    openDetails,
    closeDetails,
    toast,
    dismissToast: dismiss,
    busy,
    updateStatus,
    requestEngineer,
  };
}