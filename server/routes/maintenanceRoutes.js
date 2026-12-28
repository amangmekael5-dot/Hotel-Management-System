const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/maintenanceController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadMaintenanceImage } = require('../middleware/upload');

router.use(authenticate);
router.get('/', authorize('maintenance', 'read'), ctrl.listRequests);
router.get('/:id', authorize('maintenance', 'read'), ctrl.getRequest);
router.post('/', authorize('maintenance', 'create'), uploadMaintenanceImage.single('image'), ctrl.createRequest);
router.put('/:id', authorize('maintenance', 'update'), uploadMaintenanceImage.single('image'), ctrl.updateRequest);
router.delete('/:id', authorize('maintenance', 'delete'), ctrl.deleteRequest);

module.exports = router;
