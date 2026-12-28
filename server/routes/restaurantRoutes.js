const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/restaurantController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadMenuImage } = require('../middleware/upload');

router.use(authenticate);
router.get('/categories', authorize('restaurant', 'read'), ctrl.listCategories);
router.post('/categories', authorize('restaurant', 'create'), ctrl.createCategory);
router.get('/menu', authorize('restaurant', 'read'), ctrl.listMenuItems);
router.post('/menu', authorize('restaurant', 'create'), uploadMenuImage.single('image'), ctrl.createMenuItem);
router.put('/menu/:id', authorize('restaurant', 'update'), uploadMenuImage.single('image'), ctrl.updateMenuItem);
router.delete('/menu/:id', authorize('restaurant', 'delete'), ctrl.deleteMenuItem);
router.get('/orders', authorize('restaurant', 'read'), ctrl.listOrders);
router.post('/orders', authorize('restaurant', 'create'), ctrl.createOrder);
router.put('/orders/:id/status', authorize('restaurant', 'update'), ctrl.updateOrderStatus);
router.post('/orders/:id/charge-invoice', authorize('restaurant', 'update'), ctrl.chargeOrderToInvoice);

module.exports = router;
