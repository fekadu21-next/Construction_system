// features/material-requests/useMaterialRequestList.js
import { useCallback, useMemo, useState } from "react";
import { useAsyncData } from "../../hooks/useAsyncData.js";
import { mapMaterialRequest } from "../../services/mappers/index.js";
import { groupOf } from "./constants.js";

const EMPTY = [];
// PM returns { requests }, SE returns { requests } or a bare array.
const extractRequests = (data) => data?.requests ?? (Array.isArray(data) ? data : EMPTY);
const serviceIds = new WeakMap();
let nextServiceId = 1;
const getServiceId = (service) => {
  if (!service || typeof service !== "object") return "default";
  if (!serviceIds.has(service)) serviceIds.set(service, `s${nextServiceId++}`);
  return serviceIds.get(service);
};

/** Shared by PM and SE. `service` is either role's service object. */
export function useMaterialRequestList(service) {
  const [projectId, setProjectId] = useState(""); // "" = all projects (server-side filter)
  const [statusGroup, setStatusGroup] = useState("ALL"); // client-side
  const [urgency, setUrgency] = useState("ALL"); // client-side

  const fetchRequests = useCallback(async () => {
    const res = await service.getMaterialRequests(projectId ? { projectId } : {});
    return res?.success
      ? { success: true, data: extractRequests(res.data).map(mapMaterialRequest) }
      : res;
  }, [service, projectId]);

  const query = useAsyncData(fetchRequests, "Failed to load material requests.", {
    cacheKey: `mr:${getServiceId(service)}:${projectId || "all"}`,
  });
  const requests = query.data ?? EMPTY;

  // KPI counts come from the full list, so they stay put while filtering.
  const counts = useMemo(() => {
    const c = { ALL: requests.length, PENDING: 0, APPROVED: 0, REJECTED: 0, PROCUREMENT: 0 };
    for (const r of requests) {
      const group = groupOf(r.status);
      if (group in c) c[group] += 1;
    }
    return c;
  }, [requests]);

  const visible = useMemo(
    () =>
      requests.filter(
        (r) =>
          (statusGroup === "ALL" || groupOf(r.status) === statusGroup) &&
          (urgency === "ALL" || r.urgency === urgency)
      ),
    [requests, statusGroup, urgency]
  );

  return {
    query,
    requests,
    visible,
    counts,
    filters: { projectId, statusGroup, urgency },
    setProjectId,
    setStatusGroup,
    setUrgency,
  };
}