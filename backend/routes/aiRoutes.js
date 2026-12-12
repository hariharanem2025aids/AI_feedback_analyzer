import { Router } from 'express';
import {
  analyzeSingleFeedback,
  getInsights,
  semanticSearchFeedback,
  summarizeFeedback,
  syncFeedbackVectors,
} from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.post('/analyze/:feedbackId', analyzeSingleFeedback);
router.post('/summarize', summarizeFeedback);
router.post('/search', semanticSearchFeedback);
router.post('/sync-vectors', syncFeedbackVectors);
router.get('/insights', getInsights);

export default router;
