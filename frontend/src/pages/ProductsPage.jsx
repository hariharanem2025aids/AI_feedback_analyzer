import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FolderKanban, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { categoriesApi, productsApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { RatingStars, SentimentBadge } from '../components/SentimentBadge';
import { EmptyState, LoadingSpinner } from '../components/UiStates';

const ProductsPage = () => {
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', categoryId: '' });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodList, catList] = await Promise.all([
        productsApi.list(search.trim() ? { search: search.trim() } : {}),
        categoriesApi.list(),
      ]);
      setProducts(prodList);
      setCategories(catList);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load products.'));
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      name: '',
      description: '',
      categoryId: categories[0]?._id || '',
    });
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditing(product);
    setForm({
      name: product.name,
      description: product.description || '',
      categoryId: product.categoryId?._id || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await productsApi.update(editing._id, form);
        toast.success('Product updated.');
      } else {
        await productsApi.create(form);
        toast.success('Product created.');
      }
      setModalOpen(false);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productsApi.remove(deleteTarget._id, deleteTarget.feedbackCount > 0);
      toast.success('Product deleted.');
      setDeleteTarget(null);
      loadData();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const openProductFeedback = async (productId) => {
    setLoadingDetail(true);
    try {
      const data = await productsApi.getById(productId);
      setDetailData(data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="input-field pl-9"
          />
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={categories.length === 0}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {categories.length === 0 && !loading && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          Create at least one category on the{' '}
          <Link to="/categories" className="font-semibold underline">
            Categories
          </Link>{' '}
          page before adding products.
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading products..." />
      ) : products.length === 0 ? (
        <div className="card p-8">
          <EmptyState
            icon={Package}
            title="No products found"
            description="Add products and assign them to categories to start collecting structured feedback."
            action={
              categories.length > 0 ? (
                <button type="button" onClick={openCreateModal} className="btn-primary">
                  <Plus className="h-4 w-4" />
                  Add Product
                </button>
              ) : (
                <Link to="/categories" className="btn-primary">
                  <FolderKanban className="h-4 w-4" />
                  Create Category First
                </Link>
              )
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <div key={product._id} className="card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {product.categoryId?.name || 'Uncategorized'}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-zinc-100">
                      {product.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800"
                      title="Edit product"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      title="Delete product"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {product.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-slate-500 dark:text-zinc-400">
                    {product.description}
                  </p>
                )}
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3.5 dark:border-zinc-800">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                  <span>{product.feedbackCount} reviews</span>
                  <span>Avg {product.averageRating || 0}/5</span>
                </div>
                <button
                  type="button"
                  onClick={() => openProductFeedback(product._id)}
                  className="btn-secondary mt-3 w-full py-1.5 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Product Feedback
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="card w-full max-w-md p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {editing ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Product Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. CloudSync Pro"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Category</label>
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

              <div>
                <label className="mb-1 block text-xs font-medium">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short product description..."
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Feedback Modal */}
      {(loadingDetail || detailData) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="card max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  {detailData?.product?.name || 'Product Feedback'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Category: {detailData?.product?.categoryId?.name || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailData(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loadingDetail ? (
              <LoadingSpinner label="Loading product reviews..." />
            ) : detailData.feedback.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No feedback for this product yet"
                description="Add customer feedback for this product to inspect it here."
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                {detailData.feedback.map((fb) => (
                  <div key={fb._id} className="py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{fb.title}</p>
                      <SentimentBadge sentiment={fb.sentiment} />
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                      <span>{fb.customerName || 'Anonymous'}</span>
                      <span>•</span>
                      <RatingStars rating={fb.rating} />
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-zinc-300">
                      {fb.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={
          deleteTarget?.feedbackCount > 0
            ? `"${deleteTarget?.name}" has ${deleteTarget.feedbackCount} feedback record(s). Deleting it will also remove those linked feedback records.`
            : `Are you sure you want to delete "${deleteTarget?.name}"?`
        }
        confirmText="Delete Product"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default ProductsPage;

