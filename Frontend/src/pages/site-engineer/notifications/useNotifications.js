import { useCallback, useState } from "react";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { seKeys, seScopes } from "../../../lib/queryKeys.js";

export function useNotifications() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const fetchData = useCallback(
    () => siteEngineerService.getNotifications({ unreadOnly }),
    [unreadOnly]
  );
  const query = useAsyncData(fetchData, "Failed to load notifications.", {
    cacheKey: seKeys.notifications(unreadOnly),
  });

  const notifications = query.data?.notifications || [];
  const [readIds, setReadIds] = useState({});
  const isRead = (notification) => readIds[notification.id] ?? notification.isRead;

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: seScopes.notifications,
  });

  const markRead = async (id) => {
    setReadIds((prev) => ({ ...prev, [id]: true }));
    const ok = await run(() => siteEngineerService.markNotificationRead(id), {
      failure: "Failed to mark the notification as read.",
    });
    if (!ok) {
      setReadIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const markAllRead = async () => {
    const next = Object.fromEntries(notifications.map((n) => [n.id, true]));
    setReadIds(next);
    const ok = await run(() => siteEngineerService.markAllNotificationsRead(), {
      failure: "Failed to mark all notifications as read.",
    });
    if (!ok) setReadIds({});
  };

  const unreadCount = notifications.filter((n) => !isRead(n)).length;

  return {
    unreadOnly,
    setUnreadOnly,
    query,
    notifications,
    unreadCount,
    isRead,
    markRead,
    markAllRead,
    busy,
    toast,
    dismissToast: dismiss,
  };
}