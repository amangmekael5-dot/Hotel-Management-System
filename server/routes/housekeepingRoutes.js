const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/housekeepingController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/overview', authorize('housekeeping', 'read'), ctrl.getOverview);
router.get('/inspections', authorize('housekeeping', 'read'), ctrl.listInspections);
router.get('/tasks', authorize('housekeeping', 'read'), ctrl.listTasks);
router.post('/tasks', authorize('housekeeping', 'create'), ctrl.createTask);
router.put('/tasks/:id', authorize('housekeeping', 'update'), ctrl.updateTask);
router.post('/tasks/:id/inspect', authorize('housekeeping', 'update'), ctrl.inspectTask);
router.delete('/tasks/:id', authorize('housekeeping', 'delete'), ctrl.deleteTask);

module.exports = router;
