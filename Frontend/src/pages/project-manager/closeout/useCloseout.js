import { useCallback, useEffect, useState } from "react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys, pmScopes } from "../../../lib/queryKeys.js";

const EMPTY_CHECKLIST = {
  completionVerified: false,
  qualityVerified: false,
  resourcesReconciled: false,
  financialsReconciled: false,
  documentsVerified: false,
};

export function useCloseout() {
  const { selectedProjectId } = useProjectContext();
  const fetchCloseout = useCallback(
    () => projectManagerService.getCloseoutOverview(selectedProjectId),
    [selectedProjectId]
  );
  const query = useAsyncData(fetchCloseout, "Failed to load closeout data.", {
    cacheKey: pmKeys.closeout(selectedProjectId),
    enabled: Boolean(selectedProjectId),
  });

  const [checklist, setChecklist] = useState(EMPTY_CHECKLIST);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const closeout = query.data?.closeout || {};
    setChecklist({
      completionVerified: Boolean(closeout.completionVerified),
      qualityVerified: Boolean(closeout.qualityVerified),
      resourcesReconciled: Boolean(closeout.resourcesReconciled),
      financialsReconciled: Boolean(closeout.financialsReconciled),
      documentsVerified: Boolean(closeout.documentsVerified),
    });
    setNotes(closeout.closureNotes || "");
  }, [query.data]);

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [pmScopes.closeout, pmScopes.projects, pmScopes.dashboard],
  });

  const saveChecklist = () =>
    run(() => projectManagerService.updateCloseoutChecklist(selectedProjectId, { ...checklist, closureNotes: notes }), {
      success: "Closeout checklist saved.",
      failure: "Failed to save the checklist.",
    });

  const closeProject = () =>
    run(() => projectManagerService.closeProject(selectedProjectId, { closureNotes: notes }), {
      success: "Project formally closed.",
      failure: "Failed to close the project.",
    });

  const data = query.data;
  return {
    selectedProjectId,
    query,
    data,
    project: data?.project || null,
    isClosed: Boolean(data?.project?.closedAt),
    checklist,
    setChecklist,
    notes,
    setNotes,
    toast,
    dismissToast: dismiss,
    busy,
    saveChecklist,
    closeProject,
  };
}