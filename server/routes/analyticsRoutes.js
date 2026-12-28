const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/analyticsController');
const { authenticate, authorize, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/bi', authorize('reports', 'read'), ctrl.getBusinessIntelligence);
router.get('/login-attempts', requireRole('admin', 'manager'), ctrl.listLoginAttempts);
router.get('/backup', requireRole('admin'), ctrl.exportDatabaseBackup);

module.exports = router;
