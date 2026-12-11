import api from './api';

export async function fetchNotifications(params = {}) {
  const response = await api.get('/notifications', { params });
  return response.data;
}

export async function markNotificationAsRead(id) {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data;
}

export async function markAllNotificationsAsRead() {
  const response = await api.patch('/notifications/read-all');
  return response.data;
}
