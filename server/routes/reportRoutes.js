const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/dashboard', authorize('dashboard', 'read'), reportController.getDashboardStats);
router.get('/export/excel', authorize('reports', 'export'), reportController.exportReportExcel);
router.get('/export/pdf', authorize('reports', 'export'), reportController.exportReportPdf);
router.get('/', authorize('reports', 'read'), reportController.getReport);

module.exports = router;
