import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  MessageSquarePlus,
  MessageSquareText,
  MinusCircle,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { dashboardApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner } from '../components/UiStates';
import { RatingStars, SentimentBadge } from '../components/SentimentBadge';

const SENTIMENT_COLORS = {
  Positive: '#10b981',
  Negative: '#f43f5e',
  Neutral: '#f59e0b',
};

const DashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    const loadStats = async () => {
      try {
        const data = await dashboardApi.getStats();
        setStats(data);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load dashboard metrics.'));
      } finally {
        setLoading(false);
      }
    };
    loadStats();
  }, [toast]);

  if (loading) {
    return <LoadingSpinner label="Loading dashboard metrics..." />;
  }

  if (!stats) {
    return (
      <EmptyState
        icon={MessageSquareText}
        title="Unable to load dashboard"
        description="Make sure the backend server and MongoDB Atlas connection are running."
      />
    );
  }

  const pieData = [
    { name: 'Positive', value: stats.positiveCount },
    { name: 'Negative', value: stats.negativeCount },
    { name: 'Neutral', value: stats.neutralCount },
  ].filter((d) => d.value > 0);

  const statCards = [
    {
      label: 'Total Feedback',
      value: stats.totalFeedback,
      sub: `Avg rating: ${stats.averageRating || 0}/5`,
      icon: MessageSquareText,
      iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
    {
      label: 'Positive Feedback',
      value: stats.positiveCount,
      sub: `${stats.overallSentimentPercentage}% overall positive`,
      icon: ThumbsUp,
      iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      label: 'Negative Feedback',
      value: stats.negativeCount,
      sub: 'Needs attention',
      icon: ThumbsDown,
      iconBg: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    },
    {
      label: 'Neutral Feedback',
      value: stats.neutralCount,
      sub: stats.pendingCount > 0 ? `${stats.pendingCount} pending AI` : 'Balanced responses',
      icon: MinusCircle,
      iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500 dark:text-zinc-400">
                  {card.label}
                </span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Sentiment Overview + Most Reviewed Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Overall Sentiment Score
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Share of positive vs negative & neutral feedback
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <TrendingUp className="h-3.5 w-3.5" />
              {stats.overallSentimentPercentage}% Positive
            </span>
          </div>

          {pieData.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={Sparkles}
                title="No analyzed feedback yet"
                description="Add customer feedback to see real-time Gemini AI sentiment breakdown."
                action={
                  <Link to="/feedback/new" className="btn-primary">
                    <MessageSquarePlus className="h-4 w-4" />
                    Add First Feedback
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={SENTIMENT_COLORS[entry.name]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-5 text-xs">
                {pieData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: SENTIMENT_COLORS[d.name] }}
                    />
                    <span className="font-medium text-slate-700 dark:text-zinc-300">
                      {d.name}: {d.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Most Reviewed Products
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Ranked by total customer feedback received
              </p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Manage products <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stats.mostReviewedProducts.length === 0 ? (
            <EmptyState
              icon={MessageSquareText}
              title="No product feedback yet"
              description="Once you add products and collect feedback, the top products appear here."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {stats.mostReviewedProducts.map((product) => (
                <div key={product._id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
                      {product.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {product.categoryName} • Avg {product.averageRating}/5
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      +{product.positiveCount}
                    </span>
                    <span className="rounded-md bg-rose-50 px-2 py-1 font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      -{product.negativeCount}
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-zinc-200">
                      {product.feedbackCount} reviews
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Common Complaints & Recent Feedback */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Most Common Complaints
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                AI-identified recurring issues & negative highlights
              </p>
            </div>
            <Link
              to="/ai-analysis"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              AI Summary <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stats.commonComplaints.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No complaints detected"
              description="Negative feedback and AI recurring issues will surface here."
            />
          ) : (
            <div className="space-y-3">
              {stats.commonComplaints.slice(0, 4).map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      {item.title}
                    </p>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${item.severity === 'High'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                    >
                      {item.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">{item.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Recent Feedback
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Latest customer submissions with AI sentiment
              </p>
            </div>
            <Link
              to="/feedback"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stats.recentFeedback.length === 0 ? (
            <EmptyState
              icon={MessageSquareText}
              title="No feedback records yet"
              description="Submit customer feedback to populate your dashboard."
              action={
                <Link to="/feedback/new" className="btn-primary">
                  Add Feedback
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {stats.recentFeedback.map((fb) => (
                <div key={fb._id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
                      {fb.title}
                    </p>
                    <SentimentBadge sentiment={fb.sentiment} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
                    <span>{fb.customerName || 'Anonymous'}</span>
                    <span>•</span>
                    <span>{fb.productId?.name || 'Product'}</span>
                    <span>•</span>
                    <RatingStars rating={fb.rating} />
                  </div>
                  {fb.aiSummary && (
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-zinc-300">
                      {fb.aiSummary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;

