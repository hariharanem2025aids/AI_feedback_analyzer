import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Feedback from '../models/Feedback.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { assertValidObjectId, validateCategoryPayload } from '../utils/validators.js';

export const createCategory = asyncHandler(async (req, res) => {
  validateCategoryPayload(req.body);
  const name = req.body.name.trim();
  const description = (req.body.description || '').trim();

  const existing = await Category.findOne({
    name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
  });
  if (existing) {
    throw new AppError('A category with this name already exists.', 409);
  }

  const category = await Category.create({ name, description });

  res.status(201).json({
    success: true,
    message: 'Category created successfully.',
    data: category,
  });
});

export const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ name: 1 }).lean();

  const [productCounts, feedbackCounts] = await Promise.all([
    Product.aggregate([{ $group: { _id: '$categoryId', count: { $sum: 1 } } }]),
    Feedback.aggregate([{ $group: { _id: '$categoryId', count: { $sum: 1 } } }]),
  ]);

  const productMap = new Map(productCounts.map((item) => [String(item._id), item.count]));
  const feedbackMap = new Map(feedbackCounts.map((item) => [String(item._id), item.count]));

  const enriched = categories.map((cat) => ({
    ...cat,
    productCount: productMap.get(String(cat._id)) || 0,
    feedbackCount: feedbackMap.get(String(cat._id)) || 0,
  }));

  res.status(200).json({
    success: true,
    data: enriched,
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'category ID');
  validateCategoryPayload(req.body, { partial: true });

  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  if (req.body.name !== undefined) {
    const trimmed = req.body.name.trim();
    const duplicate = await Category.findOne({
      _id: { $ne: category._id },
      name: { $regex: new RegExp(`^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });
    if (duplicate) {
      throw new AppError('Another category with this name already exists.', 409);
    }
    category.name = trimmed;
  }

  if (req.body.description !== undefined) {
    category.description = req.body.description.trim();
  }

  await category.save();

  res.status(200).json({
    success: true,
    message: 'Category updated successfully.',
    data: category,
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'category ID');

  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  const [linkedProducts, linkedFeedback] = await Promise.all([
    Product.countDocuments({ categoryId: category._id }),
    Feedback.countDocuments({ categoryId: category._id }),
  ]);

  if (linkedProducts > 0 || linkedFeedback > 0) {
    throw new AppError(
      `Cannot delete category while it has ${linkedProducts} product(s) and ${linkedFeedback} feedback record(s).`,
      409
    );
  }

  await category.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Category deleted successfully.',
  });
});

