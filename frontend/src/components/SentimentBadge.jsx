import { Star } from 'lucide-react';

const BADGE_MAP = {
  Positive:
    'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30',
  Negative:
    'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-500/30',
  Neutral:
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30',
  Pending:
    'bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40',
};

const DOT_MAP = {
  Positive: 'bg-emerald-500',
  Negative: 'bg-rose-500',
  Neutral: 'bg-amber-500',
  Pending: 'bg-slate-400',
};

export const SentimentBadge = ({ sentiment = 'Pending' }) => {
  const badgeClasses = BADGE_MAP[sentiment] || BADGE_MAP.Pending;
  const dotClasses = DOT_MAP[sentiment] || DOT_MAP.Pending;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${badgeClasses}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClasses}`} />
      {sentiment}
    </span>
  );
};

export const RatingStars = ({ rating = 0 }) => (
  <div className="inline-flex items-center gap-0.5" aria-label={`Rating ${rating} out of 5`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={`h-3.5 w-3.5 ${
          star <= rating
            ? 'fill-amber-400 text-amber-400'
            : 'text-slate-300 dark:text-zinc-700'
        }`}
      />
    ))}
  </div>
);

