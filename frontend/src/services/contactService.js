import api from './api';

export async function fetchContacts(params = {}) {
  const response = await api.get('/contacts', { params });
  return response.data;
}

export async function fetchContactById(id) {
  const response = await api.get(`/contacts/${id}`);
  return response.data;
}

export async function createContact(payload) {
  const response = await api.post('/contacts', payload);
  return response.data;
}

export async function updateContact(id, payload) {
  const response = await api.put(`/contacts/${id}`, payload);
  return response.data;
}

export async function deleteContact(id) {
  const response = await api.delete(`/contacts/${id}`);
  return response.data;
}
