import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    customerName: {
      type: String,
      trim: true,
      maxlength: [80, 'Customer name cannot exceed 80 characters'],
      default: 'Anonymous',
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product is required'],
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Feedback title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Feedback description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
    },
    sentiment: {
      type: String,
      enum: ['Positive', 'Negative', 'Neutral', 'Pending'],
      default: 'Pending',
      index: true,
    },
    sentimentReason: {
      type: String,
      trim: true,
      default: '',
    },
    aiSummary: {
      type: String,
      trim: true,
      default: '',
    },
    aiAnalyzedAt: {
      type: Date,
      default: null,
    },
    feedbackDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

feedbackSchema.index({ title: 'text', description: 'text', customerName: 'text' });
feedbackSchema.index({ createdAt: -1 });

const Feedback = mongoose.model('Feedback', feedbackSchema);
export default Feedback;

