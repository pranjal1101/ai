import api from './api';

export async function fetchTasks(params = {}) {
  const response = await api.get('/tasks', { params });
  return response.data;
}

export async function fetchTaskById(id) {
  const response = await api.get(`/tasks/${id}`);
  return response.data;
}

export async function createTask(payload) {
  const response = await api.post('/tasks', payload);
  return response.data;
}

export async function updateTask(id, payload) {
  const response = await api.put(`/tasks/${id}`, payload);
  return response.data;
}

export async function assignTask(id, assignedTo) {
  const response = await api.patch(`/tasks/${id}/assign`, { assignedTo });
  return response.data;
}

export async function updateTaskStatus(id, status) {
  const response = await api.patch(`/tasks/${id}/status`, { status });
  return response.data;
}

export async function fetchEligibleTaskAssignees() {
  const response = await api.get('/tasks/assignees');
  return response.data;
}
