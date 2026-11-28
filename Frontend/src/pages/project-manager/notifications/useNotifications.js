import { useCallback, useEffect, useState } from "react";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useAuth } from "../../../contexts/AuthContext.jsx";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys } from "../../../lib/queryKeys.js";

const storageKey = (userId) => `pm:read-notifications:${userId || "anon"}`;

const readStored = (key) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export function useNotifications() {
  const { user } = useAuth();
  const fetchData = useCallback(() => projectManagerService.getDashboardOverview(), []);
  const query = useAsyncData(fetchData, "Failed to load notifications.", {
    cacheKey: pmKeys.notifications(),
  });

  const notifications = query.data?.notifications || [];

  // Alerts are derived server-side, so acknowledgements live per user in the browser.
  const key = storageKey(user?.id);
  const [readIds, setReadIds] = useState(() => readStored(key));
  const [loadedKey, setLoadedKey] = useState(key);
  if (key !== loadedKey) {
    setLoadedKey(key);
    setReadIds(readStored(key));
  }
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(readIds));
    } catch {
      // Storage can be unavailable (private mode); acknowledgements stay in memory.
    }
  }, [key, readIds]);

  const isRead = (notification) => readIds[notification.id] ?? notification.read;

  const toggleRead = (id, currentRead) =>
    setReadIds((prev) => ({ ...prev, [id]: !currentRead }));

  const markAllRead = () =>
    setReadIds((prev) => ({ ...prev, ...Object.fromEntries(notifications.map((n) => [n.id, true])) }));

  const unreadCount = notifications.filter((n) => !isRead(n)).length;

  return {
    query,
    notifications,
    unreadCount,
    isRead,
    toggleRead,
    markAllRead,
  };
}