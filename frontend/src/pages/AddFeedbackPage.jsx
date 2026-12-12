import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FolderKanban, Package, Sparkles, Star } from 'lucide-react';
import { categoriesApi, feedbackApi, productsApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { RatingStars, SentimentBadge } from '../components/SentimentBadge';
import { EmptyState, LoadingSpinner } from '../components/UiStates';

const AddFeedbackPage = () => {
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const [form, setForm] = useState({
    customerName: '',
    categoryId: '',
    productId: '',
    title: '',
    description: '',
    rating: 5,
    feedbackDate: new Date().toISOString().slice(0, 10),
  });

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const [prodList, catList] = await Promise.all([productsApi.list(), categoriesApi.list()]);
        setProducts(prodList);
        setCategories(catList);
        if (catList.length > 0 && prodList.length > 0) {
          const firstProd = prodList[0];
          setForm((prev) => ({
            ...prev,
            categoryId: firstProd.categoryId?._id || catList[0]._id,
            productId: firstProd._id,
          }));
        } else if (catList.length > 0) {
          setForm((prev) => ({ ...prev, categoryId: catList[0]._id }));
        }
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load products and categories.'));
      } finally {
        setLoadingMeta(false);
      }
    };
    loadMeta();
  }, [toast]);

  const handleProductChange = (productId) => {
    const chosen = products.find((p) => p._id === productId);
    setForm((prev) => ({
      ...prev,
      productId,
      categoryId: chosen?.categoryId?._id || prev.categoryId,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);

    try {
      const response = await feedbackApi.create(form);
      setResult(response.data);
      if (response.aiWarning) {
        toast.warning(response.aiWarning);
      } else if (response.pineconeWarning) {
        toast.warning(`Analyzed with Gemini AI, but Pinecone sync failed: ${response.pineconeWarning}`);
      } else {
        toast.success('Feedback saved and analyzed by Gemini AI!');
      }
      setForm((prev) => ({
        ...prev,
        customerName: '',
        title: '',
        description: '',
        rating: 5,
      }));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingMeta) {
    return <LoadingSpinner label="Preparing feedback form..." />;
  }

  if (categories.length === 0 || products.length === 0) {
    return (
      <div className="card p-8">
        <EmptyState
          icon={Package}
          title="Set up a Category and Product first"
          description="Every customer feedback entry links to a product and category so analytics and AI summaries stay accurate."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/categories" className="btn-secondary">
                <FolderKanban className="h-4 w-4" />
                Manage Categories
              </Link>
              <Link to="/products" className="btn-primary">
                <Package className="h-4 w-4" />
                Manage Products
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="card p-6 lg:col-span-7">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Submit Customer Feedback
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Feedback is stored in MongoDB and automatically classified by Gemini AI.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Customer Name <span className="text-xs text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="e.g. Priya Sharma"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Feedback Date</label>
              <input
                type="date"
                value={form.feedbackDate}
                onChange={(e) => setForm({ ...form, feedbackDate: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Product</label>
              <select
                required
                value={form.productId}
                onChange={(e) => handleProductChange(e.target.value)}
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
              <label className="mb-1.5 block text-sm font-medium">Category</label>
              <select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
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
            <label className="mb-1.5 block text-sm font-medium">Feedback Title</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Delivery took longer than expected"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Feedback Description</label>
            <textarea
              rows={5}
              required
              minLength={5}
              maxLength={4000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Write the detailed customer review, complaint, or feature request..."
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Customer Rating</label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setForm({ ...form, rating: num })}
                  className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    form.rating === num
                      ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/60 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      num <= form.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    }`}
                  />
                  {num}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 sm:w-auto">
              <Sparkles className={`h-4 w-4 ${submitting ? 'animate-spin' : ''}`} />
              {submitting ? 'Submitting & Analyzing...' : 'Submit & Analyze with AI'}
            </button>
          </div>
        </form>
      </div>

      {/* Live AI Result Panel */}
      <div className="lg:col-span-5">
        <div className="card p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              AI Sentiment Result
            </h2>
          </div>

          {!result ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-zinc-800">
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                Ready to classify feedback
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Submit the form to see Gemini AI classify the sentiment (Positive, Negative, Neutral),
                explain why, and generate a concise summary.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-zinc-950">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Saved to MongoDB
                </div>
                <SentimentBadge sentiment={result.sentiment} />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  {result.title}
                </h3>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                  <span>{result.productId?.name}</span>
                  <span>•</span>
                  <RatingStars rating={result.rating} />
                </div>
              </div>

              <div className="rounded-lg border border-indigo-200/70 bg-indigo-50/50 p-3.5 dark:border-indigo-900/50 dark:bg-indigo-950/30">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  AI Summary
                </p>
                <p className="mt-1 text-sm text-slate-800 dark:text-zinc-200">
                  {result.aiSummary || 'Pending AI analysis'}
                </p>
              </div>

              {result.sentimentReason && (
                <div className="rounded-lg border border-slate-200/80 p-3.5 dark:border-zinc-800">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Classification Reason
                  </p>
                  <p className="mt-1 text-sm text-slate-700 dark:text-zinc-300">
                    {result.sentimentReason}
                  </p>
                </div>
              )}

              <Link to="/feedback" className="btn-secondary w-full">
                View All Feedback
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AddFeedbackPage;

