import mongoose from 'mongoose';
import AppError from './AppError.js';

export const assertValidObjectId = (id, label = 'Resource ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
};

export const validateFeedbackPayload = (body, { partial = false } = {}) => {
  const errors = [];
  const { productId, categoryId, title, description, rating, customerName, feedbackDate } = body;

  if (!partial || productId !== undefined) {
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      errors.push('A valid productId is required');
    }
  }

  if (!partial || categoryId !== undefined) {
    if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
      errors.push('A valid categoryId is required');
    }
  }

  if (!partial || title !== undefined) {
    if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 200) {
      errors.push('Title must be between 3 and 200 characters');
    }
  }

  if (!partial || description !== undefined) {
    if (
      typeof description !== 'string' ||
      description.trim().length < 5 ||
      description.trim().length > 4000
    ) {
      errors.push('Description must be between 5 and 4000 characters');
    }
  }

  if (!partial || rating !== undefined) {
    const numRating = Number(rating);
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      errors.push('Rating must be a whole number between 1 and 5');
    }
  }

  if (customerName !== undefined && typeof customerName !== 'string') {
    errors.push('Customer name must be text');
  }

  if (feedbackDate !== undefined && feedbackDate !== null && feedbackDate !== '') {
    const parsedDate = new Date(feedbackDate);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.push('feedbackDate must be a valid date');
    }
  }

  if (errors.length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }
};

export const validateProductPayload = (body, { partial = false } = {}) => {
  const errors = [];
  const { name, categoryId, description } = body;

  if (!partial || name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) {
      errors.push('Product name must be between 2 and 120 characters');
    }
  }

  if (!partial || categoryId !== undefined) {
    if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
      errors.push('A valid categoryId is required');
    }
  }

  if (description !== undefined && (typeof description !== 'string' || description.trim().length > 500)) {
    errors.push('Description must be 500 characters or fewer');
  }

  if (errors.length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }
};

export const validateCategoryPayload = (body, { partial = false } = {}) => {
  const errors = [];
  const { name, description } = body;

  if (!partial || name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      errors.push('Category name must be between 2 and 80 characters');
    }
  }

  if (description !== undefined && (typeof description !== 'string' || description.trim().length > 300)) {
    errors.push('Description must be 300 characters or fewer');
  }

  if (errors.length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }
};

