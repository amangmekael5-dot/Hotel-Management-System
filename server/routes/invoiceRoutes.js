const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/invoiceController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/', authorize('invoices', 'read'), ctrl.listInvoices);
router.get('/:id/pdf', authorize('invoices', 'export'), ctrl.downloadInvoicePdf);
router.get('/:id', authorize('invoices', 'read'), ctrl.getInvoice);
router.post('/sync', authorize('invoices', 'create'), ctrl.regenerateFromReservation);
router.post('/:id/cancel', authorize('invoices', 'update'), ctrl.cancelInvoice);

module.exports = router;
