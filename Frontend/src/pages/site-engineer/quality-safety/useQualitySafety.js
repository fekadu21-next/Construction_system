import { useCallback, useMemo } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useDialogState } from "../../../hooks/useDialogState.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { seKeys, seScopes } from "../../../lib/queryKeys.js";

export function useQualitySafety() {
  const { selectedProjectId } = useProjectContext();
  const fetchData = useCallback(
    () => siteEngineerService.getQualityAndSafety(selectedProjectId),
    [selectedProjectId]
  );
  const query = useAsyncData(fetchData, "Failed to load quality and safety records.", {
    cacheKey: seKeys.quality(selectedProjectId),
    enabled: Boolean(selectedProjectId),
  });

  const inspections = useMemo(() => query.data?.inspections || [], [query.data]);
  const issues = useMemo(() => query.data?.issues || [], [query.data]);

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [seScopes.quality, seScopes.dashboard],
  });

  const dialog = useDialogState();

  const createInspection = (payload) =>
    run(() => siteEngineerService.createInspection(selectedProjectId, payload), {
      success: "Quality inspection recorded.",
      failure: "Failed to record the inspection.",
    });

  const reportIssue = (payload) =>
    run(() => siteEngineerService.reportIssue(selectedProjectId, payload), {
      success: "Issue reported to the project manager.",
      failure: "Failed to report the issue.",
    });

  const kpis = useMemo(
    () => [
      { title: "Total inspections", value: inspections.length, icon: ClipboardCheck, color: "blue" },
      { title: "Passed", value: inspections.filter((i) => i.status === "PASSED").length, icon: CheckCircle2, color: "emerald" },
      {
        title: "Open issues",
        value: issues.filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS").length,
        icon: AlertTriangle,
        color: "amber",
      },
      {
        title: "Safety incidents",
        value: issues.filter((i) => i.category === "SAFETY" || i.category === "SAFETY_INCIDENT").length,
        icon: XCircle,
        color: "rose",
      },
    ],
    [inspections, issues]
  );

  return {
    selectedProjectId,
    query,
    inspections,
    issues,
    kpis,
    dialog,
    toast,
    dismissToast: dismiss,
    busy,
    createInspection,
    reportIssue,
  };
}