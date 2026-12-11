import api from './api';

export async function fetchCampaigns(params = {}) {
  const response = await api.get('/campaigns', { params });
  return response.data;
}

export async function fetchCampaignById(id) {
  const response = await api.get(`/campaigns/${id}`);
  return response.data;
}

export async function createCampaign(payload) {
  const response = await api.post('/campaigns', payload);
  return response.data;
}

export async function updateCampaign(id, payload) {
  const response = await api.put(`/campaigns/${id}`, payload);
  return response.data;
}

export async function updateCampaignStatus(id, status) {
  const response = await api.patch(`/campaigns/${id}/status`, { status });
  return response.data;
}

export async function previewMatchingCompanies(params = {}) {
  const response = await api.get('/campaigns/preview-matches', { params });
  return response.data;
}

export async function fetchCampaignMatchingCompanies(id, params = {}) {
  const response = await api.get(`/campaigns/${id}/matching-companies`, {
    params,
  });
  return response.data;
}

export async function associateCampaignCompanies(id, companyIds) {
  const response = await api.post(`/campaigns/${id}/accounts`, { companyIds });
  return response.data;
}

export async function removeCampaignCompany(id, companyId) {
  const response = await api.delete(`/campaigns/${id}/accounts/${companyId}`);
  return response.data;
}

export async function fetchCampaignPerformance(id) {
  const response = await api.get(`/campaigns/${id}/performance`);
  return response.data;
}
