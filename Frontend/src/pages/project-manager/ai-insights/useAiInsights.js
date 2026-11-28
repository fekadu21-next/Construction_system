import { useCallback, useMemo, useState } from "react";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys } from "../../../lib/queryKeys.js";

export function useAiInsights() {
  const [projectFilter, setProjectFilter] = useState("ALL");

  const fetchInsights = useCallback(
    () =>
      projectManagerService.getAiInsights({
        projectId: projectFilter !== "ALL" ? projectFilter : undefined,
      }),
    [projectFilter]
  );

  const query = useAsyncData(fetchInsights, "Unable to generate predictive AI insights.", {
    cacheKey: pmKeys.aiInsights(projectFilter),
  });

  const insights = query.data?.insights || [];
  const summary = query.data?.summary || {};
  const projects = query.data?.projects || [];

  const activeInsights = useMemo(
    () => (projectFilter === "ALL" ? insights : insights.filter((item) => item.projectId === projectFilter)),
    [insights, projectFilter]
  );

  return { projectFilter, setProjectFilter, query, insights, activeInsights, summary, projects };
}