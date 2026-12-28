const express = require('express');
const router = express.Router();
const guestController = require('../controllers/guestController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/', authorize('guests', 'read'), guestController.listGuests);
router.get('/:id', authorize('guests', 'read'), guestController.getGuest);
router.post('/', authorize('guests', 'create'), guestController.createGuest);
router.put('/:id', authorize('guests', 'update'), guestController.updateGuest);
router.delete('/:id', authorize('guests', 'delete'), guestController.deleteGuest);

module.exports = router;
