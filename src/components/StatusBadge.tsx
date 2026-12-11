import type { LocationSource } from '../types';

interface LocationBadgeProps {
  source: LocationSource;
}

export function LocationBadge({ source }: LocationBadgeProps) {
  if (source === 'gps') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        GPS Confirmed
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      Estimated
    </span>
  );
}

interface PredictionBadgeProps {
  isPredicted: boolean;
  delayMinutes?: number;
}

export function PredictionBadge({ isPredicted, delayMinutes }: PredictionBadgeProps) {
  const hasDelay = typeof delayMinutes === 'number' && delayMinutes > 0;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
          isPredicted
            ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-500/30'
            : 'bg-slate-100 text-slate-600 ring-1 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40'
        }`}
      >
        {isPredicted ? 'Predicted' : 'Scheduled'}
      </span>
      {typeof delayMinutes === 'number' && (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
            hasDelay
              ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-500/30'
              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30'
          }`}
        >
          {hasDelay ? `+${delayMinutes} min delay` : 'On time'}
        </span>
      )}
    </div>
  );
}
