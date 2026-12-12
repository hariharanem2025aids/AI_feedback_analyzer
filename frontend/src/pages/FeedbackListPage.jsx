import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageSquarePlus,
  MessageSquareText,
  Pencil,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { categoriesApi, feedbackApi, aiApi, productsApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { RatingStars, SentimentBadge } from '../components/SentimentBadge';
import { EmptyState, LoadingSpinner } from '../components/UiStates';

const FeedbackListPage = () => {
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    productId: '',
    categoryId: '',
    sentiment: '',
    startDate: '',
    endDate: '',
  });

  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [editingFeedback, setEditingFeedback] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const [prodList, catList] = await Promise.all([productsApi.list(), categoriesApi.list()]);
        setProducts(prodList);
        setCategories(catList);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load filter options.'));
      }
    };
    loadMeta();
  }, [toast]);

  const fetchFeedback = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = { page, limit: 8 };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.productId) params.productId = filters.productId;
        if (filters.categoryId) params.categoryId = filters.categoryId;
        if (filters.sentiment) params.sentiment = filters.sentiment;
        if (filters.startDate) params.startDate = filters.startDate;
        if (filters.endDate) params.endDate = filters.endDate;

        const data = await feedbackApi.list(params);
        setItems(data.items);
        setPagination(data.pagination);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to fetch feedback.'));
      } finally {
        setLoading(false);
      }
    },
    [filters, toast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFeedback(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchFeedback]);

  const resetFilters = () => {
    setFilters({
      search: '',
      productId: '',
      categoryId: '',
      sentiment: '',
      startDate: '',
      endDate: '',
    });
  };

  const handleAnalyze = async (feedbackId) => {
    setAnalyzingId(feedbackId);
    try {
      const res = await aiApi.analyzeFeedback(feedbackId);
      toast.success(res.message || 'AI sentiment analysis updated.');
      setItems((prev) => prev.map((item) => (item._id === feedbackId ? res.data : item)));
      if (selectedFeedback?._id === feedbackId) {
        setSelectedFeedback(res.data);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setAnalyzingId(null);
    }
  };

  const openEditModal = (item) => {
    setEditingFeedback(item);
    setEditForm({
      customerName: item.customerName || '',
      productId: item.productId?._id || '',
      categoryId: item.categoryId?._id || '',
      title: item.title,
      description: item.description,
      rating: item.rating,
      feedbackDate: item.feedbackDate ? item.feedbackDate.slice(0, 10) : '',
      reanalyze: true,
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const res = await feedbackApi.update(editingFeedback._id, editForm);
      if (res.aiWarning) {
        toast.warning(res.aiWarning);
      } else {
        toast.success(res.message || 'Feedback updated.');
      }
      setEditingFeedback(null);
      fetchFeedback(pagination.page);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await feedbackApi.remove(deleteTarget._id);
      toast.success('Feedback deleted.');
      setDeleteTarget(null);
      fetchFeedback(pagination.page);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters Card */}
      <div className="card p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Search title, feedback, customer..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={filters.productId}
            onChange={(e) => setFilters({ ...filters, productId: e.target.value })}
            className="input-field"
          >
            <option value="">All Products</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={filters.categoryId}
            onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}
            className="input-field"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filters.sentiment}
            onChange={(e) => setFilters({ ...filters, sentiment: e.target.value })}
            className="input-field"
          >
            <option value="">All Sentiments</option>
            <option value="Positive">Positive</option>
            <option value="Negative">Negative</option>
            <option value="Neutral">Neutral</option>
            <option value="Pending">Pending AI</option>
          </select>

          <div className="flex gap-2">
            <button type="button" onClick={resetFilters} className="btn-secondary w-full">
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <span>From:</span>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="input-field w-auto py-1 text-xs"
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <span>To:</span>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="input-field w-auto py-1 text-xs"
            />
          </div>
          <span className="ml-auto text-xs font-medium text-slate-500 dark:text-zinc-400">
            {pagination.total} record{pagination.total === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Table / List */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Fetching feedback records..." />
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={MessageSquareText}
              title="No matching feedback found"
              description="Try adjusting your search/filters or add a new customer feedback entry."
              action={
                <Link to="/feedback/new" className="btn-primary">
                  <MessageSquarePlus className="h-4 w-4" />
                  Add Feedback
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Feedback</th>
                    <th className="px-4 py-3 font-medium">Product / Category</th>
                    <th className="px-4 py-3 font-medium">Rating</th>
                    <th className="px-4 py-3 font-medium">Sentiment</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {items.map((item) => (
                    <tr
                      key={item._id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-zinc-800/40"
                    >
                      <td className="max-w-xs px-4 py-3.5">
                        <p className="font-medium text-slate-900 dark:text-zinc-100">{item.title}</p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-zinc-400">
                          {item.aiSummary || item.description}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500">
                          By {item.customerName || 'Anonymous'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800 dark:text-zinc-200">
                          {item.productId?.name || '—'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          {item.categoryId?.name || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <RatingStars rating={item.rating} />
                      </td>
                      <td className="px-4 py-3.5">
                        <SentimentBadge sentiment={item.sentiment} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 dark:text-zinc-400">
                        {new Date(item.feedbackDate || item.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedFeedback(item)}
                            title="View Details"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAnalyze(item._id)}
                            disabled={analyzingId === item._id}
                            title="Run AI Sentiment Analysis"
                            className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                          >
                            <Sparkles
                              className={`h-4 w-4 ${analyzingId === item._id ? 'animate-pulse' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Edit Feedback"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete Feedback"
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-slate-200/80 px-4 py-3 text-xs text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => fetchFeedback(pagination.page - 1)}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchFeedback(pagination.page + 1)}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* View Detail Modal */}
      {selectedFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <SentimentBadge sentiment={selectedFeedback.sentiment} />
                <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-zinc-100">
                  {selectedFeedback.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {selectedFeedback.customerName || 'Anonymous'} •{' '}
                  {selectedFeedback.productId?.name} ({selectedFeedback.categoryId?.name}) •{' '}
                  {new Date(
                    selectedFeedback.feedbackDate || selectedFeedback.createdAt
                  ).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFeedback(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3">
              <RatingStars rating={selectedFeedback.rating} />
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
              {selectedFeedback.description}
            </p>

            <div className="mt-5 rounded-lg border border-indigo-200/70 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/30">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Analysis
                </span>
                <button
                  type="button"
                  onClick={() => handleAnalyze(selectedFeedback._id)}
                  disabled={analyzingId === selectedFeedback._id}
                  className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {analyzingId === selectedFeedback._id ? 'Analyzing...' : 'Re-run AI'}
                </button>
              </div>
              <p className="mt-2 text-xs font-medium text-slate-800 dark:text-zinc-200">
                {selectedFeedback.aiSummary || 'No AI summary generated yet.'}
              </p>
              {selectedFeedback.sentimentReason && (
                <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                  <span className="font-medium">Reason:</span> {selectedFeedback.sentimentReason}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Edit Feedback
              </h3>
              <button
                type="button"
                onClick={() => setEditingFeedback(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Customer Name</label>
                  <input
                    type="text"
                    value={editForm.customerName}
                    onChange={(e) => setEditForm({ ...editForm, customerName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Date</label>
                  <input
                    type="date"
                    value={editForm.feedbackDate}
                    onChange={(e) => setEditForm({ ...editForm, feedbackDate: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Product</label>
                  <select
                    required
                    value={editForm.productId}
                    onChange={(e) => setEditForm({ ...editForm, productId: e.target.value })}
                    className="input-field"
                  >
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Category</label>
                  <select
                    required
                    value={editForm.categoryId}
                    onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                    className="input-field"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Title</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Description</label>
                <textarea
                  rows={4}
                  required
                  minLength={5}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <label className="mb-1 block text-xs font-medium">Rating (1–5)</label>
                  <select
                    value={editForm.rating}
                    onChange={(e) => setEditForm({ ...editForm, rating: Number(e.target.value) })}
                    className="input-field w-28"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Star{r > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="mt-4 flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={Boolean(editForm.reanalyze)}
                    onChange={(e) => setEditForm({ ...editForm, reanalyze: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Re-analyze with AI
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingFeedback(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={savingEdit} className="btn-primary">
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Feedback"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmText="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default FeedbackListPage;

