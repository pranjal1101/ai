import api from './api';

export async function fetchCompanyActivities(companyId, params = {}) {
  const response = await api.get(`/companies/${companyId}/activities`, {
    params,
  });
  return response.data;
}
