import { useCallback, useMemo } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, FileText } from "lucide-react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useDialogState } from "../../../hooks/useDialogState.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { seKeys, seScopes } from "../../../lib/queryKeys.js";

const countOpen = (defects) => defects.filter((d) => d.status === "OPEN" || d.status === "IN_PROGRESS").length;

export function useProjectHandover() {
  const { selectedProjectId } = useProjectContext();
  const fetchData = useCallback(
    () => siteEngineerService.getHandoverOverview(selectedProjectId),
    [selectedProjectId]
  );
  const query = useAsyncData(fetchData, "Failed to load handover overview.", {
    cacheKey: seKeys.handover(selectedProjectId),
    enabled: Boolean(selectedProjectId),
  });

  const data = query.data;
  const activities = useMemo(() => data?.activities || [], [data]);
  const inspections = useMemo(() => data?.inspections || [], [data]);
  const defects = useMemo(() => data?.defects || [], [data]);
  const handoverDocs = useMemo(() => data?.handoverDocs || [], [data]);
  const isClosed = Boolean(data?.project?.closedAt);

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [seScopes.handover, seScopes.handoverDocs, seScopes.dashboard],
  });

  const dialog = useDialogState();

  const uploadDocument = (payload) =>
    run(() => siteEngineerService.uploadHandoverDocument(selectedProjectId, payload), {
      success: "Handover document submitted for PM review.",
      failure: "Failed to upload the document.",
    });

  const kpis = useMemo(
    () => [
      { title: "Assigned activities", value: activities.length, icon: ClipboardCheck, color: "blue" },
      { title: "Completed", value: activities.filter((a) => a.status === "COMPLETED").length, icon: CheckCircle2, color: "emerald" },
      { title: "Open defects", value: countOpen(defects), icon: AlertTriangle, color: countOpen(defects) ? "amber" : "slate" },
      { title: "Handover documents", value: handoverDocs.length, icon: FileText, color: "blue" },
    ],
    [activities, defects, handoverDocs]
  );

  return {
    selectedProjectId,
    query,
    data,
    project: data?.project || null,
    activities,
    inspections,
    defects,
    handoverDocs,
    isClosed,
    kpis,
    dialog,
    toast,
    dismissToast: dismiss,
    busy,
    uploadDocument,
  };
}