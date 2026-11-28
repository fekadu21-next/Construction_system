import { useCallback, useMemo, useState } from "react";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { seKeys } from "../../../lib/queryKeys.js";

export function useMyProjects() {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [detail, setDetail] = useState({ project: null, data: null, loading: false });

  const fetchProjects = useCallback(
    () =>
      siteEngineerService.getProjects({
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      }),
    [statusFilter]
  );

  const query = useAsyncData(fetchProjects, "Failed to load assigned projects.", {
    cacheKey: seKeys.projects(statusFilter),
  });
  const projects = query.data?.projects || [];

  const statistics = useMemo(() => {
    let active = 0;
    let planned = 0;
    let completed = 0;
    projects.forEach((p) => {
      const status = String(p.status).toUpperCase();
      if (status === "IN_PROGRESS") active += 1;
      else if (status === "PLANNED") planned += 1;
      else if (status === "COMPLETED") completed += 1;
    });
    return { total: projects.length, active, planned, completed };
  }, [projects]);

  const openDetails = useCallback(async (project) => {
    setDetail({ project, data: null, loading: true });
    const res = await siteEngineerService.getProjectById(project.id);
    setDetail({ project, data: res?.success ? res.data : project, loading: false });
  }, []);

  const closeDetails = useCallback(
    () => setDetail({ project: null, data: null, loading: false }),
    []
  );

  return { projects, query, statistics, statusFilter, setStatusFilter, detail, openDetails, closeDetails };
}