const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/employeeController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/departments', authorize('employees', 'read'), ctrl.listDepartments);
router.get('/shifts', authorize('employees', 'read'), ctrl.listShifts);
router.post('/shifts', authorize('employees', 'create'), ctrl.createShift);
router.get('/attendance', authorize('employees', 'read'), ctrl.listAttendance);
router.post('/attendance', authorize('employees', 'create'), ctrl.recordAttendance);
router.get('/', authorize('employees', 'read'), ctrl.listEmployees);
router.post('/', authorize('employees', 'create'), ctrl.createEmployee);
router.put('/:id', authorize('employees', 'update'), ctrl.updateEmployee);
router.delete('/:id', authorize('employees', 'delete'), ctrl.deleteEmployee);

module.exports = router;
