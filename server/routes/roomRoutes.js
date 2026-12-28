const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadRoomImage } = require('../middleware/upload');

router.use(authenticate);

// Room types
router.get('/types', authorize('rooms', 'read'), roomController.listRoomTypes);
router.post('/types', authorize('rooms', 'create'), roomController.createRoomType);
router.put('/types/:id', authorize('rooms', 'update'), roomController.updateRoomType);
router.delete('/types/:id', authorize('rooms', 'delete'), roomController.deleteRoomType);

// Rooms CRUD
router.get('/', authorize('rooms', 'read'), roomController.listRooms);
router.get('/:id', authorize('rooms', 'read'), roomController.getRoom);
router.post('/', authorize('rooms', 'create'), uploadRoomImage.single('image'), roomController.createRoom);
router.put('/:id', authorize('rooms', 'update'), uploadRoomImage.single('image'), roomController.updateRoom);
router.delete('/:id', authorize('rooms', 'delete'), roomController.deleteRoom);

module.exports = router;
