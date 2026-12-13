import api from "./api.js";

export const notificationsApi = {
  async getNotifications({
    page = 1,
    limit = 50,
    isRead = null,
    category = null,
    type = null,
    search = null,
  } = {}) {
    const params = { page, limit };
    if (isRead !== null && isRead !== undefined) {
      params.isRead = isRead;
    }
    if (category && category !== "ALL") params.category = category;
    if (type && type !== "ALL") params.type = type;
    if (search && String(search).trim()) params.search = String(search).trim();
    const response = await api.get("/api/notifications", { params });
    return response.data;
  },

  async markAsRead(id) {
    const response = await api.patch(`/api/notifications/${id}/read`, {});
    return response.data;
  },

  async dismissNotification(id) {
    const response = await api.patch(`/api/notifications/${id}/dismiss`, {});
    return response.data;
  },

  async markAllAsRead() {
    const response = await api.patch("/api/notifications/read-all", {});
    return response.data;
  },
};
