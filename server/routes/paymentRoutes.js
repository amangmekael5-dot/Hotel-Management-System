const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/', authorize('payments', 'read'), paymentController.listPayments);
router.get('/:id/receipt', authorize('payments', 'read'), paymentController.getReceipt);
router.post('/', authorize('payments', 'create'), paymentController.createPayment);
router.put('/:id', authorize('payments', 'update'), paymentController.updatePayment);
router.delete('/:id', authorize('payments', 'delete'), paymentController.deletePayment);

module.exports = router;
