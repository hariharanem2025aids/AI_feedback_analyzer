import mongoose from 'mongoose';

const recurringIssueSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true },
    recommendation: { type: String, required: true, trim: true },
    severity: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Medium',
    },
  },
  { _id: false }
);

const insightReportSchema = new mongoose.Schema(
  {
    scopeType: {
      type: String,
      enum: ['all', 'product', 'category'],
      required: true,
      default: 'all',
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    feedbackCount: {
      type: Number,
      required: true,
      min: 0,
    },
    overallSummary: {
      type: String,
      required: true,
      trim: true,
    },
    recurringIssues: {
      type: [recurringIssueSchema],
      default: [],
    },
    requestedFeatures: {
      type: [String],
      default: [],
    },
    strengths: {
      type: [String],
      default: [],
    },
    weaknesses: {
      type: [String],
      default: [],
    },
    recommendations: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

insightReportSchema.index({ scopeType: 1, productId: 1, categoryId: 1, createdAt: -1 });

const InsightReport = mongoose.model('InsightReport', insightReportSchema);
export default InsightReport;

