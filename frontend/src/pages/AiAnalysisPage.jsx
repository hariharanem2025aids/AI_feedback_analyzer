import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Lightbulb,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Zap,
} from 'lucide-react';
import { aiApi, categoriesApi, productsApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { RatingStars, SentimentBadge } from '../components/SentimentBadge';
import { EmptyState, LoadingSpinner } from '../components/UiStates';

const AiAnalysisPage = () => {
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [insights, setInsights] = useState([]);
  const [activeReport, setActiveReport] = useState(null);

  const [scopeType, setScopeType] = useState('all');
  const [selectedId, setSelectedId] = useState('');
  const [forceRefresh, setForceRefresh] = useState(false);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [syncingVectors, setSyncingVectors] = useState(false);

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [prodList, catList, insightList] = await Promise.all([
          productsApi.list(),
          categoriesApi.list(),
          aiApi.getInsights(),
        ]);
        setProducts(prodList);
        setCategories(catList);
        setInsights(insightList);
        if (insightList.length > 0) {
          setActiveReport(insightList[0]);
        }
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load AI insights.'));
      } finally {
        setLoading(false);
      }
    };
    loadInitial();
  }, [toast]);

  const handleGenerateSummary = async (e) => {
    e.preventDefault();
    if (scopeType !== 'all' && !selectedId) {
      toast.warning(`Please select a ${scopeType} first.`);
      return;
    }

    setGenerating(true);
    try {
      const payload = {
        productId: scopeType === 'product' ? selectedId : null,
        categoryId: scopeType === 'category' ? selectedId : null,
        forceRefresh,
      };
      const res = await aiApi.summarize(payload);
      setActiveReport(res.data);
      if (!res.cached) {
        setInsights((prev) => [res.data, ...prev.filter((i) => i._id !== res.data._id)]);
        toast.success('AI insight report generated and saved.');
      } else {
        toast.info(res.message);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setGenerating(false);
    }
  };

  const handleSemanticSearch = async (e) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) {
      toast.warning('Enter at least 2 characters for semantic search.');
      return;
    }
    setSearching(true);
    try {
      const results = await aiApi.semanticSearch({
        query: searchQuery.trim(),
        topK: 6,
        productId: scopeType === 'product' && selectedId ? selectedId : null,
        categoryId: scopeType === 'category' && selectedId ? selectedId : null,
      });
      setSearchResults(results);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSearching(false);
    }
  };

  const handleSyncVectors = async () => {
    setSyncingVectors(true);
    try {
      const res = await aiApi.syncVectors();
      toast.success(res.message || 'Feedback vectors synced to Pinecone.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSyncingVectors(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading AI analysis workspace..." />;
  }

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <form onSubmit={handleGenerateSummary} className="card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-zinc-100">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              AI Feedback Summarizer & Actionable Insights
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Select all feedback, a specific product, or a category to identify recurring issues,
              strengths, weaknesses, and improvement recommendations.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Analysis Scope
            </label>
            <select
              value={scopeType}
              onChange={(e) => {
                setScopeType(e.target.value);
                setSelectedId('');
              }}
              className="input-field"
            >
              <option value="all">All Feedback</option>
              <option value="product">By Product</option>
              <option value="category">By Category</option>
            </select>
          </div>

          {scopeType === 'product' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Select Product
              </label>
              <select
                required
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="input-field"
              >
                <option value="">Choose a product...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.feedbackCount} reviews)
                  </option>
                ))}
              </select>
            </div>
          )}

          {scopeType === 'category' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Select Category
              </label>
              <select
                required
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="input-field"
              >
                <option value="">Choose a category...</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.feedbackCount} reviews)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center pt-5">
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={forceRefresh}
                onChange={(e) => setForceRefresh(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Force fresh AI run (bypass cache)
            </label>
          </div>

          <div className="flex items-end">
            <button type="submit" disabled={generating} className="btn-primary w-full">
              <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating Insights...' : 'Generate AI Summary'}
            </button>
          </div>
        </div>
      </form>

      {/* Semantic Search (Gemini Embeddings + Pinecone) */}
      <div className="card p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-zinc-100">
              <Database className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Semantic Feedback Search (Gemini + Pinecone)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Find customer feedback by meaning (e.g. &ldquo;late shipping&rdquo;, &ldquo;login crash&rdquo;,
              &ldquo;pricing too high&rdquo;) using Gemini embeddings stored in Pinecone.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSyncVectors}
            disabled={syncingVectors}
            className="btn-secondary shrink-0 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingVectors ? 'animate-spin' : ''}`} />
            {syncingVectors ? 'Syncing...' : 'Sync Existing Feedback to Pinecone'}
          </button>
        </div>

        <form onSubmit={handleSemanticSearch} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer issues or themes semantically..."
              className="input-field pl-9"
            />
          </div>
          <button type="submit" disabled={searching} className="btn-primary shrink-0">
            <Search className="h-4 w-4" />
            {searching ? 'Searching...' : 'Semantic Search'}
          </button>
        </form>

        {searchResults !== null && (
          <div className="mt-4">
            {searchResults.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                No matching vectors found. Try syncing existing feedback to Pinecone first.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {searchResults.map((item) => (
                  <div
                    key={item._id}
                    className="rounded-xl border border-slate-200/80 p-3.5 dark:border-zinc-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SentimentBadge sentiment={item.sentiment} />
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {Math.round((item.similarityScore || 0) * 100)}% match
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      {item.title}
                    </h4>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                      <span>{item.productId?.name || 'Product'}</span>
                      <span>•</span>
                      <RatingStars rating={item.rating} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-slate-600 dark:text-zinc-300">
                      {item.aiSummary || item.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Report */}
      {!activeReport ? (
        <div className="card p-8">
          <EmptyState
            icon={Sparkles}
            title="No AI summary generated yet"
            description="Choose a product, category, or all feedback above and click Generate AI Summary."
          />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card border-indigo-200/70 bg-gradient-to-br from-indigo-50/70 to-white p-6 dark:border-indigo-900/50 dark:from-indigo-950/30 dark:to-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                {activeReport.scopeType === 'product'
                  ? `Product: ${activeReport.productId?.name || 'Product'}`
                  : activeReport.scopeType === 'category'
                  ? `Category: ${activeReport.categoryId?.name || 'Category'}`
                  : 'All Feedback'}
              </span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Based on {activeReport.feedbackCount} feedback record(s) •{' '}
                {new Date(activeReport.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-800 dark:text-zinc-200">
              {activeReport.overallSummary}
            </p>
          </div>

          {/* Recurring Issues */}
          <div className="card p-6">
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-zinc-100">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              Recurring Customer Issues & Recommendations
            </h3>

            {activeReport.recurringIssues?.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-zinc-400">
                No recurring complaints identified in this set.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {activeReport.recurringIssues.map((issue, idx) => (
                  <div
                    key={`${issue.title}-${idx}`}
                    className="rounded-xl border border-slate-200/80 p-4 dark:border-zinc-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        {issue.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          issue.severity === 'High'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : issue.severity === 'Low'
                            ? 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {issue.severity} Priority
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
                      <span className="font-semibold text-slate-700 dark:text-zinc-300">
                        Summary:{' '}
                      </span>
                      {issue.summary}
                    </p>
                    <p className="mt-2 text-xs text-indigo-700 dark:text-indigo-300">
                      <span className="font-semibold">Recommendation: </span>
                      {issue.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4-Quadrant Breakdown */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card p-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <ThumbsUp className="h-4 w-4" />
                Product Strengths
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-zinc-300">
                {(activeReport.strengths || []).map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-400">
                <ThumbsDown className="h-4 w-4" />
                Product Weaknesses
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-zinc-300">
                {(activeReport.weaknesses || []).map((w, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
                <Zap className="h-4 w-4" />
                Frequently Requested Features
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-zinc-300">
                {(activeReport.requestedFeatures || []).length === 0 ? (
                  <li className="text-xs text-slate-400">No explicit feature requests detected.</li>
                ) : (
                  activeReport.requestedFeatures.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{f}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="card p-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-400">
                <Lightbulb className="h-4 w-4" />
                Actionable Improvement Suggestions
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-zinc-300">
                {(activeReport.recommendations || []).map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Saved History */}
          {insights.length > 1 && (
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Saved Insight History
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {insights.map((report) => {
                  const label =
                    report.scopeType === 'product'
                      ? report.productId?.name || 'Product'
                      : report.scopeType === 'category'
                      ? report.categoryId?.name || 'Category'
                      : 'All Feedback';
                  const isActive = activeReport?._id === report._id;
                  return (
                    <button
                      key={report._id}
                      type="button"
                      onClick={() => setActiveReport(report)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        isActive
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {label} ({report.feedbackCount}) •{' '}
                      {new Date(report.createdAt).toLocaleDateString()}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AiAnalysisPage;

