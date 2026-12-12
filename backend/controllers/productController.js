import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Feedback from '../models/Feedback.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertValidObjectId, validateProductPayload } from '../utils/validators.js';

export const createProduct = asyncHandler(async (req, res) => {
  validateProductPayload(req.body);

  const category = await Category.findById(req.body.categoryId);
  if (!category) {
    throw new AppError('Selected category does not exist.', 404);
  }

  const product = await Product.create({
    name: req.body.name.trim(),
    description: (req.body.description || '').trim(),
    categoryId: category._id,
  });

  await product.populate('categoryId', 'name');

  res.status(201).json({
    success: true,
    message: 'Product created successfully.',
    data: product,
  });
});

export const getProducts = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.categoryId) {
    assertValidObjectId(req.query.categoryId, 'categoryId');
    filter.categoryId = req.query.categoryId;
  }
  if (req.query.search?.trim()) {
    const regex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { description: regex }];
  }

  const products = await Product.find(filter)
    .populate('categoryId', 'name')
    .sort({ createdAt: -1 })
    .lean();

  const stats = await Feedback.aggregate([
    {
      $group: {
        _id: '$productId',
        feedbackCount: { $sum: 1 },
        averageRating: { $avg: '$rating' },
        positiveCount: {
          $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] },
        },
        negativeCount: {
          $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = new Map(stats.map((s) => [String(s._id), s]));

  const enriched = products.map((product) => {
    const s = statsMap.get(String(product._id));
    return {
      ...product,
      feedbackCount: s?.feedbackCount || 0,
      averageRating: s ? Number(s.averageRating.toFixed(1)) : 0,
      positiveCount: s?.positiveCount || 0,
      negativeCount: s?.negativeCount || 0,
    };
  });

  res.status(200).json({
    success: true,
    data: enriched,
  });
});

export const getProductById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'product ID');

  const product = await Product.findById(req.params.id).populate('categoryId', 'name').lean();
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  const feedback = await Feedback.find({ productId: product._id })
    .populate('categoryId', 'name')
    .sort({ feedbackDate: -1, createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: {
      product,
      feedback,
    },
  });
});

export const updateProduct = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'product ID');
  validateProductPayload(req.body, { partial: true });

  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  if (req.body.categoryId !== undefined) {
    const category = await Category.findById(req.body.categoryId);
    if (!category) {
      throw new AppError('Selected category does not exist.', 404);
    }
    product.categoryId = category._id;
  }

  if (req.body.name !== undefined) {
    product.name = req.body.name.trim();
  }
  if (req.body.description !== undefined) {
    product.description = req.body.description.trim();
  }

  await product.save();
  await product.populate('categoryId', 'name');

  res.status(200).json({
    success: true,
    message: 'Product updated successfully.',
    data: product,
  });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'product ID');

  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  const linkedFeedback = await Feedback.countDocuments({ productId: product._id });
  if (linkedFeedback > 0 && req.query.cascade !== 'true') {
    throw new AppError(
      `This product has ${linkedFeedback} feedback record(s). Remove or reassign them first, or confirm cascade deletion.`,
      409
    );
  }

  if (linkedFeedback > 0 && req.query.cascade === 'true') {
    await Feedback.deleteMany({ productId: product._id });
  }

  await product.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Product deleted successfully.',
  });
});

