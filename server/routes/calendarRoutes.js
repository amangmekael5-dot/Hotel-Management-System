const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/calendarController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/', authorize('calendar', 'read'), ctrl.getCalendarData);

module.exports = router;
