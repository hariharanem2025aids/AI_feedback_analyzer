export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-6 py-12 text-center dark:border-zinc-800">
    {Icon && (
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{title}</h3>
    {description && (
      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-zinc-400">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const LoadingSpinner = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-14 text-slate-500 dark:text-zinc-400">
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600 dark:border-zinc-700 dark:border-t-indigo-400" />
    <span className="text-sm font-medium">{label}</span>
  </div>
);

