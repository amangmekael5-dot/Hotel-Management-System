const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/feedbackController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/reviews', authorize('feedback', 'read'), ctrl.listReviews);
router.post('/reviews', authorize('feedback', 'create'), ctrl.createReview);
router.put('/reviews/:id/respond', authorize('feedback', 'update'), ctrl.respondToReview);
router.get('/complaints', authorize('feedback', 'read'), ctrl.listComplaints);
router.post('/complaints', authorize('feedback', 'create'), ctrl.createComplaint);
router.put('/complaints/:id', authorize('feedback', 'update'), ctrl.updateComplaint);

module.exports = router;
