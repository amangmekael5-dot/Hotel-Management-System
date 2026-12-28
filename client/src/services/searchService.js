import api from './api';

export const searchService = {
  search: (q, limit = 5) => api.get('/search', { params: { q, limit } }).then((r) => r.data),
};
