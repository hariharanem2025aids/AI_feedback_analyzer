import { Router } from 'express';
import {
  createFeedback,
  deleteFeedback,
  getFeedback,
  getFeedbackById,
  updateFeedback,
} from '../controllers/feedbackController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.route('/').get(getFeedback).post(createFeedback);
router.route('/:id').get(getFeedbackById).put(updateFeedback).delete(deleteFeedback);

export default router;

