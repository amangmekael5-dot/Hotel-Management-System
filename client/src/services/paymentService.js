import api from './api';

export const paymentService = {
  list: (params) => api.get('/payments', { params }).then((r) => r.data),
  getReceipt: (id) => api.get(`/payments/${id}/receipt`).then((r) => r.data),
  create: (payload) => api.post('/payments', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/payments/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/payments/${id}`).then((r) => r.data),
};
