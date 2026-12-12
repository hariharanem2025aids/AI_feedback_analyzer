import Feedback from '../models/Feedback.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import InsightReport from '../models/InsightReport.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertValidObjectId } from '../utils/validators.js';
import {
  analyzeFeedbackSentiment,
  isAiConfigured,
  summarizeFeedbackBatch,
} from '../services/aiService.js';
import {
  isPineconeConfigured,
  querySimilarFeedback,
  upsertFeedbackVector,
} from '../services/pineconeService.js';

export const analyzeSingleFeedback = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.feedbackId, 'feedbackId');

  const feedback = await Feedback.findById(req.params.feedbackId)
    .populate('productId', 'name')
    .populate('categoryId', 'name');

  if (!feedback) {
    throw new AppError('Feedback record not found.', 404);
  }

  const analysis = await analyzeFeedbackSentiment({
    title: feedback.title,
    description: feedback.description,
    rating: feedback.rating,
    productName: feedback.productId?.name,
    categoryName: feedback.categoryId?.name,
  });

  feedback.sentiment = analysis.sentiment;
  feedback.sentimentReason = analysis.sentimentReason;
  feedback.aiSummary = analysis.aiSummary;
  feedback.aiAnalyzedAt = new Date();
  await feedback.save();

  if (isPineconeConfigured() && isAiConfigured()) {
    try {
      await upsertFeedbackVector(feedback);
    } catch (err) {
      console.warn('Pinecone upsert warning after AI analysis:', err.message);
    }
  }

  res.status(200).json({
    success: true,
    message: 'Gemini AI sentiment analysis completed.',
    data: feedback,
  });
});

export const summarizeFeedback = asyncHandler(async (req, res) => {
  const { productId = null, categoryId = null, forceRefresh = false } = req.body || {};

  const filter = {};
  let scopeType = 'all';
  let scopeLabel = 'All Products & Categories';

  if (productId) {
    assertValidObjectId(productId, 'productId');
    const product = await Product.findById(productId);
    if (!product) throw new AppError('Selected product does not exist.', 404);
    filter.productId = product._id;
    scopeType = 'product';
    scopeLabel = `Product: ${product.name}`;
  } else if (categoryId) {
    assertValidObjectId(categoryId, 'categoryId');
    const category = await Category.findById(categoryId);
    if (!category) throw new AppError('Selected category does not exist.', 404);
    filter.categoryId = category._id;
    scopeType = 'category';
    scopeLabel = `Category: ${category.name}`;
  }

  const feedbackCount = await Feedback.countDocuments(filter);
  if (feedbackCount === 0) {
    throw new AppError('No feedback records found for the selected filter.', 400);
  }

  if (!forceRefresh) {
    const cachedReport = await InsightReport.findOne({
      scopeType,
      productId: productId || null,
      categoryId: categoryId || null,
      feedbackCount,
    })
      .populate('productId', 'name')
      .populate('categoryId', 'name')
      .sort({ createdAt: -1 });

    if (cachedReport) {
      return res.status(200).json({
        success: true,
        cached: true,
        message: 'Loaded cached AI insight report (no new feedback since last analysis).',
        data: cachedReport,
      });
    }
  }

  const feedbackItems = await Feedback.find(filter)
    .populate('productId', 'name')
    .populate('categoryId', 'name')
    .sort({ feedbackDate: -1, createdAt: -1 })
    .limit(60)
    .lean();

  const summaryData = await summarizeFeedbackBatch(feedbackItems, scopeLabel);

  const report = await InsightReport.create({
    scopeType,
    productId: productId || null,
    categoryId: categoryId || null,
    feedbackCount,
    ...summaryData,
  });

  await report.populate([
    { path: 'productId', select: 'name' },
    { path: 'categoryId', select: 'name' },
  ]);

  res.status(201).json({
    success: true,
    cached: false,
    message: 'Gemini AI summary and recommendations generated.',
    data: report,
  });
});

export const getInsights = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.productId) {
    assertValidObjectId(req.query.productId, 'productId');
    filter.productId = req.query.productId;
  }
  if (req.query.categoryId) {
    assertValidObjectId(req.query.categoryId, 'categoryId');
    filter.categoryId = req.query.categoryId;
  }

  const insights = await InsightReport.find(filter)
    .populate('productId', 'name')
    .populate('categoryId', 'name')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  res.status(200).json({
    success: true,
    data: insights,
  });
});

export const semanticSearchFeedback = asyncHandler(async (req, res) => {
  const { query, topK = 8, productId = null, categoryId = null, sentiment = null } = req.body || {};

  if (!query || typeof query !== 'string' || query.trim().length < 2) {
    throw new AppError('Please enter a search query of at least 2 characters.', 400);
  }
  if (productId) assertValidObjectId(productId, 'productId');
  if (categoryId) assertValidObjectId(categoryId, 'categoryId');

  const matches = await querySimilarFeedback({
    queryText: query.trim(),
    topK,
    productId,
    categoryId,
    sentiment,
  });

  if (matches.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  const ids = matches.map((m) => m.feedbackId);
  const docs = await Feedback.find({ _id: { $in: ids } })
    .populate('productId', 'name')
    .populate('categoryId', 'name')
    .lean();

  const docMap = new Map(docs.map((doc) => [String(doc._id), doc]));
  const hydrated = matches
    .map((match) => {
      const feedback = docMap.get(String(match.feedbackId));
      if (!feedback) return null;
      return {
        ...feedback,
        similarityScore: match.score,
      };
    })
    .filter(Boolean);

  res.status(200).json({
    success: true,
    data: hydrated,
  });
});

export const syncFeedbackVectors = asyncHandler(async (req, res) => {
  if (!isPineconeConfigured()) {
    throw new AppError(
      'Pinecone is not configured. Add PINECONE_API_KEY and PINECONE_INDEX to backend/.env.',
      503
    );
  }
  if (!isAiConfigured()) {
    throw new AppError('GEMINI_API_KEY is required to embed feedback for Pinecone.', 503);
  }

  const items = await Feedback.find()
    .populate('productId', 'name')
    .populate('categoryId', 'name')
    .sort({ createdAt: -1 })
    .limit(100);

  let syncedCount = 0;
  for (const item of items) {
    await upsertFeedbackVector(item);
    syncedCount += 1;
  }

  res.status(200).json({
    success: true,
    message: `Synced ${syncedCount} feedback record(s) to Pinecone.`,
    data: { syncedCount },
  });
});
