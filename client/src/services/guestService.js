import api from './api';

export const guestService = {
  list: (params) => api.get('/guests', { params }).then((r) => r.data),
  get: (id) => api.get(`/guests/${id}`).then((r) => r.data),
  create: (payload) => api.post('/guests', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/guests/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/guests/${id}`).then((r) => r.data),
};
