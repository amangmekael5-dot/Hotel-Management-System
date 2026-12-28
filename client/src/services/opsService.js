import api from './api';

export const opsService = {
  // Housekeeping
  hkOverview: () => api.get('/housekeeping/overview').then((r) => r.data),
  hkTasks: (params) => api.get('/housekeeping/tasks', { params }).then((r) => r.data),
  hkCreateTask: (data) => api.post('/housekeeping/tasks', data).then((r) => r.data),
  hkUpdateTask: (id, data) => api.put(`/housekeeping/tasks/${id}`, data).then((r) => r.data),
  hkInspect: (id, data) => api.post(`/housekeeping/tasks/${id}/inspect`, data).then((r) => r.data),
  hkInspections: () => api.get('/housekeeping/inspections').then((r) => r.data),
  hkDeleteTask: (id) => api.delete(`/housekeeping/tasks/${id}`).then((r) => r.data),

  // Maintenance
  mntList: (params) => api.get('/maintenance', { params }).then((r) => r.data),
  mntGet: (id) => api.get(`/maintenance/${id}`).then((r) => r.data),
  mntCreate: (fd) => api.post('/maintenance', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  mntUpdate: (id, fd) => api.put(`/maintenance/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  mntDelete: (id) => api.delete(`/maintenance/${id}`).then((r) => r.data),

  // Calendar
  calendar: (params) => api.get('/calendar', { params }).then((r) => r.data),

  // Invoices
  invoicesList: (params) => api.get('/invoices', { params }).then((r) => r.data),
  invoiceGet: (id) => api.get(`/invoices/${id}`).then((r) => r.data),
  invoiceSync: (reservation_id) => api.post('/invoices/sync', { reservation_id }).then((r) => r.data),
  invoiceCancel: (id, reason) => api.post(`/invoices/${id}/cancel`, { reason }).then((r) => r.data),
  invoicePdf: async (id, invoiceNumber) => {
    const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `${invoiceNumber || 'invoice'}.pdf`);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // Employees
  empDepartments: () => api.get('/employees/departments').then((r) => r.data),
  empShifts: () => api.get('/employees/shifts').then((r) => r.data),
  empCreateShift: (data) => api.post('/employees/shifts', data).then((r) => r.data),
  empList: (params) => api.get('/employees', { params }).then((r) => r.data),
  empCreate: (data) => api.post('/employees', data).then((r) => r.data),
  empUpdate: (id, data) => api.put(`/employees/${id}`, data).then((r) => r.data),
  empDelete: (id) => api.delete(`/employees/${id}`).then((r) => r.data),
  empAttendance: (date) => api.get('/employees/attendance', { params: { date } }).then((r) => r.data),
  empRecordAttendance: (data) => api.post('/employees/attendance', data).then((r) => r.data),

  // Restaurant
  menuCategories: () => api.get('/restaurant/categories').then((r) => r.data),
  menuCreateCategory: (data) => api.post('/restaurant/categories', data).then((r) => r.data),
  menuItems: (params) => api.get('/restaurant/menu', { params }).then((r) => r.data),
  menuCreateItem: (fd) => api.post('/restaurant/menu', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  menuUpdateItem: (id, fd) => api.put(`/restaurant/menu/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  menuDeleteItem: (id) => api.delete(`/restaurant/menu/${id}`).then((r) => r.data),
  ordersList: (params) => api.get('/restaurant/orders', { params }).then((r) => r.data),
  ordersCreate: (data) => api.post('/restaurant/orders', data).then((r) => r.data),
  ordersStatus: (id, status) => api.put(`/restaurant/orders/${id}/status`, { status }).then((r) => r.data),
  ordersChargeInvoice: (id) => api.post(`/restaurant/orders/${id}/charge-invoice`).then((r) => r.data),

  // Inventory
  invCategories: () => api.get('/inventory/categories').then((r) => r.data),
  invCreateCategory: (data) => api.post('/inventory/categories', data).then((r) => r.data),
  invSuppliers: () => api.get('/inventory/suppliers').then((r) => r.data),
  invCreateSupplier: (data) => api.post('/inventory/suppliers', data).then((r) => r.data),
  invItems: (params) => api.get('/inventory/items', { params }).then((r) => r.data),
  invCreateItem: (data) => api.post('/inventory/items', data).then((r) => r.data),
  invUpdateItem: (id, data) => api.put(`/inventory/items/${id}`, data).then((r) => r.data),
  invMovement: (data) => api.post('/inventory/movements', data).then((r) => r.data),
  invMovements: () => api.get('/inventory/movements').then((r) => r.data),
  invPurchase: (data) => api.post('/inventory/purchases', data).then((r) => r.data),
  invPurchases: () => api.get('/inventory/purchases').then((r) => r.data),

  // Notifications
  notifList: (params) => api.get('/notifications', { params }).then((r) => r.data),
  notifRead: (id) => api.put(`/notifications/${id}/read`).then((r) => r.data),
  notifReadAll: () => api.put('/notifications/read-all').then((r) => r.data),

  // Feedback
  revList: (params) => api.get('/feedback/reviews', { params }).then((r) => r.data),
  revCreate: (data) => api.post('/feedback/reviews', data).then((r) => r.data),
  revRespond: (id, management_response) => api.put(`/feedback/reviews/${id}/respond`, { management_response }).then((r) => r.data),
  cmpList: (params) => api.get('/feedback/complaints', { params }).then((r) => r.data),
  cmpCreate: (data) => api.post('/feedback/complaints', data).then((r) => r.data),
  cmpUpdate: (id, data) => api.put(`/feedback/complaints/${id}`, data).then((r) => r.data),

  // BI & Security
  biStats: () => api.get('/analytics/bi').then((r) => r.data),
  loginAttempts: () => api.get('/analytics/login-attempts').then((r) => r.data),
  downloadBackup: async () => {
    const res = await api.get('/analytics/backup', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `hms-backup-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};
