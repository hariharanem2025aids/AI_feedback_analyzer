import { Router } from 'express';
import {
  getDashboardStats,
  getFeedbackTrends,
  getSentimentAnalytics,
} from '../controllers/dashboardController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/stats', getDashboardStats);
router.get('/sentiment', getSentimentAnalytics);
router.get('/trends', getFeedbackTrends);

export default router;

