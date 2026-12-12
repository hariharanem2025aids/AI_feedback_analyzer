import Feedback from '../models/Feedback.js';
import InsightReport from '../models/InsightReport.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [sentimentAgg, ratingAgg, mostReviewedProducts, recentFeedback, latestInsight, negativeHighlights] =
    await Promise.all([
      Feedback.aggregate([
        {
          $group: {
            _id: '$sentiment',
            count: { $sum: 1 },
          },
        },
      ]),
      Feedback.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            averageRating: { $avg: '$rating' },
          },
        },
      ]),
      Feedback.aggregate([
        {
          $group: {
            _id: '$productId',
            feedbackCount: { $sum: 1 },
            averageRating: { $avg: '$rating' },
            positiveCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
            negativeCount: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
          },
        },
        { $sort: { feedbackCount: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'products',
            localField: '_id',
            foreignField: '_id',
            as: 'product',
          },
        },
        { $unwind: '$product' },
        {
          $lookup: {
            from: 'categories',
            localField: 'product.categoryId',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            name: '$product.name',
            categoryName: { $ifNull: ['$category.name', 'Uncategorized'] },
            feedbackCount: 1,
            averageRating: { $round: ['$averageRating', 1] },
            positiveCount: 1,
            negativeCount: 1,
          },
        },
      ]),
      Feedback.find()
        .populate('productId', 'name')
        .populate('categoryId', 'name')
        .sort({ feedbackDate: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      InsightReport.findOne().sort({ createdAt: -1 }).lean(),
      Feedback.find({ sentiment: 'Negative' })
        .populate('productId', 'name')
        .sort({ feedbackDate: -1, createdAt: -1 })
        .limit(5)
        .select('title aiSummary productId rating feedbackDate')
        .lean(),
    ]);

  const counts = {
    Positive: 0,
    Negative: 0,
    Neutral: 0,
    Pending: 0,
  };
  for (const row of sentimentAgg) {
    if (Object.hasOwn(counts, row._id)) {
      counts[row._id] = row.count;
    }
  }

  const totalFeedback = ratingAgg[0]?.total || 0;
  const analyzedCount = counts.Positive + counts.Negative + counts.Neutral;
  const overallSentimentPercentage =
    analyzedCount > 0 ? Math.round((counts.Positive / analyzedCount) * 100) : 0;
  const averageRating = ratingAgg[0]?.averageRating
    ? Number(ratingAgg[0].averageRating.toFixed(1))
    : 0;

  const commonComplaints =
    latestInsight?.recurringIssues?.length > 0
      ? latestInsight.recurringIssues.map((issue) => ({
          title: issue.title,
          summary: issue.summary,
          recommendation: issue.recommendation,
          severity: issue.severity,
          source: 'ai_report',
        }))
      : negativeHighlights.map((item) => ({
          title: item.title,
          summary: item.aiSummary || `Reported for ${item.productId?.name || 'Product'} (${item.rating}/5)`,
          recommendation: 'Generate an AI Summary in AI Analysis for consolidated recommendations.',
          severity: item.rating <= 2 ? 'High' : 'Medium',
          source: 'negative_feedback',
        }));

  res.status(200).json({
    success: true,
    data: {
      totalFeedback,
      positiveCount: counts.Positive,
      negativeCount: counts.Negative,
      neutralCount: counts.Neutral,
      pendingCount: counts.Pending,
      overallSentimentPercentage,
      averageRating,
      mostReviewedProducts,
      commonComplaints,
      recentFeedback,
    },
  });
});

export const getSentimentAnalytics = asyncHandler(async (req, res) => {
  const [sentimentAgg, productComparison, categorySentiment, latestInsight] = await Promise.all([
    Feedback.aggregate([{ $group: { _id: '$sentiment', value: { $sum: 1 } } }]),
    Feedback.aggregate([
      {
        $group: {
          _id: '$productId',
          Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
          Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
          Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
          total: { $sum: 1 },
          avgRating: { $avg: '$rating' },
        },
      },
      { $sort: { total: -1 } },
      { $limit: 8 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $project: {
          _id: 1,
          name: '$product.name',
          Positive: 1,
          Negative: 1,
          Neutral: 1,
          total: 1,
          avgRating: { $round: ['$avgRating', 1] },
        },
      },
    ]),
    Feedback.aggregate([
      {
        $group: {
          _id: '$categoryId',
          Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
          Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
          Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
          total: { $sum: 1 },
          avgRating: { $avg: '$rating' },
        },
      },
      { $sort: { total: -1 } },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $project: {
          _id: 1,
          name: '$category.name',
          Positive: 1,
          Negative: 1,
          Neutral: 1,
          total: 1,
          avgRating: { $round: ['$avgRating', 1] },
        },
      },
    ]),
    InsightReport.findOne().sort({ createdAt: -1 }).lean(),
  ]);

  const distributionMap = new Map(sentimentAgg.map((item) => [item._id, item.value]));
  const sentimentDistribution = [
    { name: 'Positive', value: distributionMap.get('Positive') || 0 },
    { name: 'Negative', value: distributionMap.get('Negative') || 0 },
    { name: 'Neutral', value: distributionMap.get('Neutral') || 0 },
  ];
  const pendingValue = distributionMap.get('Pending') || 0;
  if (pendingValue > 0) {
    sentimentDistribution.push({ name: 'Pending', value: pendingValue });
  }

  res.status(200).json({
    success: true,
    data: {
      sentimentDistribution,
      productComparison,
      categorySentiment,
      topRecurringIssues: latestInsight?.recurringIssues || [],
    },
  });
});

export const getFeedbackTrends = asyncHandler(async (req, res) => {
  const trends = await Feedback.aggregate([
    {
      $addFields: {
        effectiveDate: { $ifNull: ['$feedbackDate', '$createdAt'] },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m', date: '$effectiveDate' },
        },
        total: { $sum: 1 },
        Positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] } },
        Negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] } },
        Neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
    { $limit: 12 },
  ]);

  const formatted = trends.map((row) => {
    const [year, month] = row._id.split('-');
    const dateObj = new Date(Number(year), Number(month) - 1, 1);
    const label = dateObj.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    return {
      month: row._id,
      label,
      total: row.total,
      Positive: row.Positive,
      Negative: row.Negative,
      Neutral: row.Neutral,
    };
  });

  res.status(200).json({
    success: true,
    data: formatted,
  });
});

