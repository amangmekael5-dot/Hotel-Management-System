import api from './api';

export const reportService = {
  getDashboard: () => api.get('/reports/dashboard').then((r) => r.data),
  getReport: (params) => api.get('/reports', { params }).then((r) => r.data),
  exportFile: async (format, params) => {
    const res = await api.get(`/reports/export/${format}`, { params, responseType: 'blob' });
    const ext = format === 'pdf' ? 'pdf' : 'xlsx';
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${params.type || 'hotel'}-report.${ext}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
