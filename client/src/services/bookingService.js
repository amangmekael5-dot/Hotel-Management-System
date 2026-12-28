import api from './api';

export const bookingService = {
  list: (params) => api.get('/reservations', { params }).then((r) => r.data),
  get: (id) => api.get(`/reservations/${id}`).then((r) => r.data),
  checkAvailability: (params) => api.get('/reservations/availability', { params }).then((r) => r.data),
  create: (payload) => api.post('/reservations', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/reservations/${id}`, payload).then((r) => r.data),
  confirm: (id) => api.post(`/reservations/${id}/confirm`).then((r) => r.data),
  checkIn: (id) => api.post(`/reservations/${id}/check-in`).then((r) => r.data),
  checkOut: (id) => api.post(`/reservations/${id}/check-out`).then((r) => r.data),
  cancel: (id) => api.post(`/reservations/${id}/cancel`).then((r) => r.data),
  addService: (id, payload) => api.post(`/reservations/${id}/services`, payload).then((r) => r.data),
  removeService: (id, itemId) => api.delete(`/reservations/${id}/services/${itemId}`).then((r) => r.data),
};
