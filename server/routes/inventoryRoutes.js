const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/categories', authorize('inventory', 'read'), ctrl.listCategories);
router.post('/categories', authorize('inventory', 'create'), ctrl.createCategory);
router.get('/suppliers', authorize('inventory', 'read'), ctrl.listSuppliers);
router.post('/suppliers', authorize('inventory', 'create'), ctrl.createSupplier);
router.get('/movements', authorize('inventory', 'read'), ctrl.listMovements);
router.post('/movements', authorize('inventory', 'update'), ctrl.recordMovement);
router.get('/purchases', authorize('inventory', 'read'), ctrl.listPurchases);
router.post('/purchases', authorize('inventory', 'create'), ctrl.recordPurchase);
router.get('/items', authorize('inventory', 'read'), ctrl.listItems);
router.post('/items', authorize('inventory', 'create'), ctrl.createItem);
router.put('/items/:id', authorize('inventory', 'update'), ctrl.updateItem);

module.exports = router;
