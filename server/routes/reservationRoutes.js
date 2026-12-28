const express = require('express');
const router = express.Router();
const reservationController = require('../controllers/reservationController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/availability', authorize('reservations', 'read'), reservationController.checkAvailability);
router.get('/', authorize('reservations', 'read'), reservationController.listReservations);
router.get('/:id', authorize('reservations', 'read'), reservationController.getReservation);
router.post('/', authorize('reservations', 'create'), reservationController.createReservation);
router.put('/:id', authorize('reservations', 'update'), reservationController.updateReservation);

router.post('/:id/confirm', authorize('reservations', 'update'), reservationController.confirmReservation);
router.post('/:id/check-in', authorize('reservations', 'update'), reservationController.checkIn);
router.post('/:id/check-out', authorize('reservations', 'update'), reservationController.checkOut);
router.post('/:id/cancel', authorize('reservations', 'update'), reservationController.cancelReservation);

router.post('/:id/services', authorize('reservations', 'update'), reservationController.addServiceToReservation);
router.delete('/:id/services/:itemId', authorize('reservations', 'update'), reservationController.removeServiceFromReservation);

module.exports = router;
