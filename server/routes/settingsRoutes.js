const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { authenticate, authorize, requireRole } = require('../middleware/auth');
const { uploadLogo } = require('../middleware/upload');

// Public branding (used on Login/Register pages)
router.get('/branding', settingsController.getPublicBranding);

router.use(authenticate);

// Hotel settings
router.get('/', authorize('settings', 'read'), settingsController.getHotelSettings);
router.put('/', authorize('settings', 'update'), uploadLogo.single('logo'), settingsController.updateHotelSettings);

// Services catalog (readable by authenticated staff for reservation extras)
router.get('/services', settingsController.listServices);
router.post('/services', authorize('settings', 'update'), settingsController.createService);
router.delete('/services/:id', authorize('settings', 'update'), settingsController.deleteService);

// Users
router.get('/users', authorize('users', 'read'), settingsController.listUsers);
router.post('/users', authorize('users', 'create'), settingsController.createUser);
router.put('/users/:id', authorize('users', 'update'), settingsController.updateUser);
router.delete('/users/:id', authorize('users', 'delete'), settingsController.deleteUser);

// Roles
router.get('/roles', authorize('users', 'read'), settingsController.listRoles);
router.put('/roles/:id', requireRole('admin'), settingsController.updateRolePermissions);

// Audit logs
router.get('/audit-logs', requireRole('admin', 'manager'), settingsController.listAuditLogs);

module.exports = router;
