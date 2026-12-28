import api from './api';

export const roomService = {
  list: (params) => api.get('/rooms', { params }).then((r) => r.data),
  get: (id) => api.get(`/rooms/${id}`).then((r) => r.data),
  create: (formData) =>
    api.post('/rooms', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  update: (id, formData) =>
    api.put(`/rooms/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  remove: (id) => api.delete(`/rooms/${id}`).then((r) => r.data),

  listTypes: () => api.get('/rooms/types').then((r) => r.data),
  createType: (payload) => api.post('/rooms/types', payload).then((r) => r.data),
  updateType: (id, payload) => api.put(`/rooms/types/${id}`, payload).then((r) => r.data),
  deleteType: (id) => api.delete(`/rooms/types/${id}`).then((r) => r.data),
};
