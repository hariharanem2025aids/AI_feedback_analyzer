import Feedback from '../models/Feedback.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertValidObjectId, validateFeedbackPayload } from '../utils/validators.js';
import { analyzeFeedbackSentiment, isAiConfigured } from '../services/aiService.js';
import {
  deleteFeedbackVector,
  isPineconeConfigured,
  upsertFeedbackVector,
} from '../services/pineconeService.js';

export const createFeedback = asyncHandler(async (req, res) => {
  validateFeedbackPayload(req.body);

  const [product, category] = await Promise.all([
    Product.findById(req.body.productId),
    Category.findById(req.body.categoryId),
  ]);

  if (!product) {
    throw new AppError('Selected product does not exist.', 404);
  }
  if (!category) {
    throw new AppError('Selected category does not exist.', 404);
  }

  const feedback = await Feedback.create({
    customerName: req.body.customerName?.trim() || 'Anonymous',
    productId: product._id,
    categoryId: category._id,
    title: req.body.title.trim(),
    description: req.body.description.trim(),
    rating: Number(req.body.rating),
    feedbackDate: req.body.feedbackDate ? new Date(req.body.feedbackDate) : new Date(),
  });

  let aiWarning = null;
  if (isAiConfigured()) {
    try {
      const analysis = await analyzeFeedbackSentiment({
        title: feedback.title,
        description: feedback.description,
        rating: feedback.rating,
        productName: product.name,
        categoryName: category.name,
      });

      feedback.sentiment = analysis.sentiment;
      feedback.sentimentReason = analysis.sentimentReason;
      feedback.aiSummary = analysis.aiSummary;
      feedback.aiAnalyzedAt = new Date();
      await feedback.save();
    } catch (err) {
      aiWarning = err.message;
    }
  } else {
    aiWarning = 'GEMINI_API_KEY is not configured yet. Saved with Pending sentiment.';
  }

  await feedback.populate([
    { path: 'productId', select: 'name' },
    { path: 'categoryId', select: 'name' },
  ]);

  let pineconeWarning = null;
  if (isPineconeConfigured() && isAiConfigured()) {
    try {
      await upsertFeedbackVector(feedback);
    } catch (err) {
      pineconeWarning = err.message;
    }
  }

  res.status(201).json({
    success: true,
    message: aiWarning
      ? 'Feedback saved, but Gemini AI sentiment analysis could not run yet.'
      : 'Feedback submitted and analyzed by Gemini AI.',
    ...(aiWarning ? { aiWarning } : {}),
    ...(pineconeWarning ? { pineconeWarning } : {}),
    data: feedback,
  });
});

export const getFeedback = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const filter = {};

  if (req.query.productId) {
    assertValidObjectId(req.query.productId, 'productId');
    filter.productId = req.query.productId;
  }

  if (req.query.categoryId) {
    assertValidObjectId(req.query.categoryId, 'categoryId');
    filter.categoryId = req.query.categoryId;
  }

  if (req.query.sentiment && ['Positive', 'Negative', 'Neutral', 'Pending'].includes(req.query.sentiment)) {
    filter.sentiment = req.query.sentiment;
  }

  if (req.query.startDate || req.query.endDate) {
    filter.feedbackDate = {};
    if (req.query.startDate) {
      const start = new Date(req.query.startDate);
      if (Number.isNaN(start.getTime())) throw new AppError('Invalid startDate', 400);
      filter.feedbackDate.$gte = start;
    }
    if (req.query.endDate) {
      const end = new Date(req.query.endDate);
      if (Number.isNaN(end.getTime())) throw new AppError('Invalid endDate', 400);
      end.setHours(23, 59, 59, 999);
      filter.feedbackDate.$lte = end;
    }
  }

  if (req.query.search?.trim()) {
    const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { description: regex }, { customerName: regex }, { aiSummary: regex }];
  }

  const allowedSortFields = new Set(['feedbackDate', 'createdAt', 'rating', 'sentiment']);
  const sortBy = allowedSortFields.has(req.query.sortBy) ? req.query.sortBy : 'feedbackDate';
  const sortOrder = req.query.order === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Feedback.find(filter)
      .populate('productId', 'name')
      .populate('categoryId', 'name')
      .sort({ [sortBy]: sortOrder, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Feedback.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getFeedbackById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'feedback ID');

  const feedback = await Feedback.findById(req.params.id)
    .populate('productId', 'name description')
    .populate('categoryId', 'name');

  if (!feedback) {
    throw new AppError('Feedback record not found.', 404);
  }

  res.status(200).json({
    success: true,
    data: feedback,
  });
});

export const updateFeedback = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'feedback ID');
  validateFeedbackPayload(req.body, { partial: true });

  const feedback = await Feedback.findById(req.params.id);
  if (!feedback) {
    throw new AppError('Feedback record not found.', 404);
  }

  if (req.body.productId !== undefined) {
    const product = await Product.findById(req.body.productId);
    if (!product) throw new AppError('Selected product does not exist.', 404);
    feedback.productId = product._id;
  }

  if (req.body.categoryId !== undefined) {
    const category = await Category.findById(req.body.categoryId);
    if (!category) throw new AppError('Selected category does not exist.', 404);
    feedback.categoryId = category._id;
  }

  const contentChanged =
    (req.body.title !== undefined && req.body.title.trim() !== feedback.title) ||
    (req.body.description !== undefined && req.body.description.trim() !== feedback.description) ||
    (req.body.rating !== undefined && Number(req.body.rating) !== feedback.rating);

  if (req.body.customerName !== undefined) {
    feedback.customerName = req.body.customerName.trim() || 'Anonymous';
  }
  if (req.body.title !== undefined) {
    feedback.title = req.body.title.trim();
  }
  if (req.body.description !== undefined) {
    feedback.description = req.body.description.trim();
  }
  if (req.body.rating !== undefined) {
    feedback.rating = Number(req.body.rating);
  }
  if (req.body.feedbackDate !== undefined && req.body.feedbackDate !== '') {
    feedback.feedbackDate = new Date(req.body.feedbackDate);
  }

  await feedback.save();
  await feedback.populate([
    { path: 'productId', select: 'name' },
    { path: 'categoryId', select: 'name' },
  ]);

  let aiWarning = null;
  if ((req.body.reanalyze === true || contentChanged) && isAiConfigured()) {
    try {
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
    } catch (err) {
      aiWarning = err.message;
    }
  }

  let pineconeWarning = null;
  if (isPineconeConfigured() && isAiConfigured()) {
    try {
      await upsertFeedbackVector(feedback);
    } catch (err) {
      pineconeWarning = err.message;
    }
  }

  res.status(200).json({
    success: true,
    message: 'Feedback updated successfully.',
    ...(aiWarning ? { aiWarning } : {}),
    ...(pineconeWarning ? { pineconeWarning } : {}),
    data: feedback,
  });
});

export const deleteFeedback = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'feedback ID');

  const feedback = await Feedback.findById(req.params.id);
  if (!feedback) {
    throw new AppError('Feedback record not found.', 404);
  }

  await feedback.deleteOne();

  if (isPineconeConfigured()) {
    try {
      await deleteFeedbackVector(req.params.id);
    } catch (err) {
      console.warn('Pinecone vector delete warning:', err.message);
    }
  }

  res.status(200).json({
    success: true,
    message: 'Feedback deleted successfully.',
  });
});

