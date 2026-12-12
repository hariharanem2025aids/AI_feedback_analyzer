import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Sparkles } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner } from '../components/UiStates';

const PIE_COLORS = {
  Positive: '#10b981',
  Negative: '#f43f5e',
  Neutral: '#f59e0b',
  Pending: '#64748b',
};

const AnalyticsPage = () => {
  const toast = useToast();
  const [sentimentData, setSentimentData] = useState(null);
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const [sentiment, trendRows] = await Promise.all([
          dashboardApi.getSentiment(),
          dashboardApi.getTrends(),
        ]);
        setSentimentData(sentiment);
        setTrends(trendRows);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load analytics data.'));
      } finally {
        setLoading(false);
      }
    };
    loadAnalytics();
  }, [toast]);

  if (loading) {
    return <LoadingSpinner label="Crunching MongoDB analytics..." />;
  }

  const distribution = (sentimentData?.sentimentDistribution || []).filter((d) => d.value > 0);
  const productComparison = sentimentData?.productComparison || [];
  const categorySentiment = sentimentData?.categorySentiment || [];
  const topRecurringIssues = sentimentData?.topRecurringIssues || [];

  const totalFeedback = distribution.reduce((sum, item) => sum + item.value, 0);

  if (totalFeedback === 0) {
    return (
      <div className="card p-8">
        <EmptyState
          icon={BarChart3}
          title="No analytics data yet"
          description="Submit customer feedback records to unlock live Recharts visualizations from MongoDB."
          action={
            <Link to="/feedback/new" className="btn-primary">
              Add Feedback
            </Link>
          }
        />
      </div>
    );
  }

  const posVsNeg = [
    {
      label: 'Feedback Comparison',
      Positive: distribution.find((d) => d.name === 'Positive')?.value || 0,
      Negative: distribution.find((d) => d.name === 'Negative')?.value || 0,
      Neutral: distribution.find((d) => d.name === 'Neutral')?.value || 0,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Row 1: Sentiment Distribution Pie + Monthly Trends */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Sentiment Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Overall breakdown across all analyzed feedback
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={4}
                >
                  {distribution.map((entry) => (
                    <Cell key={entry.name} fill={PIE_COLORS[entry.name] || '#6366f1'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Monthly Feedback Trends
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Volume of Positive, Negative, and Neutral feedback over time
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="Positive"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.2}
                />
                <Area
                  type="monotone"
                  dataKey="Negative"
                  stroke="#f43f5e"
                  fill="#f43f5e"
                  fillOpacity={0.2}
                />
                <Area
                  type="monotone"
                  dataKey="Neutral"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.15}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Product-wise Feedback Comparison + Positive vs Negative Comparison */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Product-wise Feedback Comparison
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Sentiment counts across your most reviewed products
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={productComparison}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Positive" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Neutral" stackId="a" fill="#f59e0b" />
                <Bar dataKey="Negative" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Positive vs Negative Comparison
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Direct comparison of customer satisfaction vs complaints
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={posVsNeg}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Positive" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Negative" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Neutral" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Category-wise Sentiment Analysis + Top Recurring Issues */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Category-wise Sentiment Analysis
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Positive, Negative, and Neutral breakdown per category
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categorySentiment}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Positive" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Neutral" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Negative" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Top Recurring Issues
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Extracted from saved AI summary reports
              </p>
            </div>
            <Link
              to="/ai-analysis"
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Generate
            </Link>
          </div>

          {topRecurringIssues.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={Sparkles}
                title="No AI issue report yet"
                description="Run an AI summary on the AI Analysis page to populate recurring issues here."
                action={
                  <Link to="/ai-analysis" className="btn-secondary">
                    Go to AI Analysis
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {topRecurringIssues.map((issue, idx) => (
                <div
                  key={`${issue.title}-${idx}`}
                  className="rounded-lg border border-slate-200/80 p-3 dark:border-zinc-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-zinc-100">
                      {issue.title}
                    </span>
                    <span className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      {issue.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">{issue.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;

