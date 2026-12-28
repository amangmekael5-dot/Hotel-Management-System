import api from './api';

export const settingsService = {
  getBranding: () => api.get('/settings/branding').then((r) => r.data),
  get: () => api.get('/settings').then((r) => r.data),
  update: (formData) =>
    api.put('/settings', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),

  listServices: () => api.get('/settings/services').then((r) => r.data),
  createService: (payload) => api.post('/settings/services', payload).then((r) => r.data),
  deleteService: (id) => api.delete(`/settings/services/${id}`).then((r) => r.data),

  listUsers: () => api.get('/settings/users').then((r) => r.data),
  createUser: (payload) => api.post('/settings/users', payload).then((r) => r.data),
  updateUser: (id, payload) => api.put(`/settings/users/${id}`, payload).then((r) => r.data),
  deleteUser: (id) => api.delete(`/settings/users/${id}`).then((r) => r.data),

  listRoles: () => api.get('/settings/roles').then((r) => r.data),
  updateRole: (id, payload) => api.put(`/settings/roles/${id}`, payload).then((r) => r.data),

  listAuditLogs: (params) => api.get('/settings/audit-logs', { params }).then((r) => r.data),
};
