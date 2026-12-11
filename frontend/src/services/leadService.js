import api from './api';

export async function fetchLeads(params = {}) {
  const response = await api.get('/leads', { params });
  return response.data;
}

export async function fetchLeadById(id) {
  const response = await api.get(`/leads/${id}`);
  return response.data;
}

export async function createLead(payload) {
  const response = await api.post('/leads', payload);
  return response.data;
}

export async function updateLead(id, payload) {
  const response = await api.put(`/leads/${id}`, payload);
  return response.data;
}

export async function assignLead(id, assignedTo) {
  const response = await api.patch(`/leads/${id}/assign`, { assignedTo });
  return response.data;
}

export async function updateLeadStatus(id, { status, reason }) {
  const response = await api.patch(`/leads/${id}/status`, { status, reason });
  return response.data;
}

export async function fetchEligibleAssignees() {
  const response = await api.get('/leads/assignees');
  return response.data;
}
