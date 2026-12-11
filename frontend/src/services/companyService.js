import api from './api';

export async function fetchCompanies(params = {}) {
  const response = await api.get('/companies', { params });
  return response.data;
}

export async function fetchCompanyById(id) {
  const response = await api.get(`/companies/${id}`);
  return response.data;
}

export async function createCompany(payload) {
  const response = await api.post('/companies', payload);
  return response.data;
}

export async function updateCompany(id, payload) {
  const response = await api.put(`/companies/${id}`, payload);
  return response.data;
}

export async function archiveCompany(id) {
  const response = await api.delete(`/companies/${id}`);
  return response.data;
}

export async function fetchCompanyIntentBreakdown(id) {
  const response = await api.get(`/companies/${id}/intent-score`);
  return response.data;
}

export async function recalculateCompanyIntent(id) {
  const response = await api.post(`/companies/${id}/intent-score/recalculate`);
  return response.data;
}
