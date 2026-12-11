import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Bus, Compass, Footprints, Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { useAsyncData } from '../hooks/useAsyncData';
import { transitService } from '../services/transitService';
import type { JourneyOption } from '../types';

export function JourneyPlannerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFrom = searchParams.get('from') ?? '';
  const initialTo = searchParams.get('to') ?? '';

  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [submittedQuery, setSubmittedQuery] = useState<{ from: string; to: string } | null>(
    initialFrom && initialTo ? { from: initialFrom, to: initialTo } : null
  );

  const { data: journeys, loading, error, refetch } = useAsyncData<JourneyOption[]>(
    (signal) => transitService.planJourney(submittedQuery!, signal),
    [submittedQuery?.from, submittedQuery?.to],
    Boolean(submittedQuery)
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!from.trim() || !to.trim()) return;
    const next = { from: from.trim(), to: to.trim() };
    setSearchParams(next);
    setSubmittedQuery(next);
  };

  const results = journeys ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Journey Planner
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Plan direct and connecting Chennai MTC bus journeys between any origin and destination.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[1fr_1fr_auto]"
      >
        <div>
          <label
            htmlFor="planner-from"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Origin
          </label>
          <input
            id="planner-from"
            type="text"
            required
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            placeholder="e.g. Broadway"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:bg-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="planner-to"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Destination
          </label>
          <input
            id="planner-to"
            type="text"
            required
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="e.g. Guindy"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:bg-slate-900"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-teal-700 disabled:opacity-50 md:w-auto"
          >
            <Search className="h-4 w-4" />
            Find Routes
          </button>
        </div>
      </form>

      {/* Results */}
      {!submittedQuery ? (
        <EmptyState
          icon={Compass}
          title="Enter Origin and Destination"
          description="Search for direct or connecting bus journeys across the Chennai MTC network."
        />
      ) : loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Searching journey options...</p>
      ) : error ? (
        <EmptyState
          icon={Compass}
          title="Journey Planner Unavailable"
          description={error}
          actionLabel="Retry"
          onAction={refetch}
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No Journeys Found"
          description={`No direct or connecting routes were returned for ${submittedQuery.from} to ${submittedQuery.to}.`}
        />
      ) : (
        <div className="space-y-4">
          {results.map((option) => (
            <div
              key={option.journeyId}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <span>{option.departureTime}</span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                  <span>{option.arrivalTime}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {option.totalDurationMinutes} min
                  </span>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                    {option.transfers === 0
                      ? 'Direct'
                      : `${option.transfers} ${option.transfers === 1 ? 'transfer' : 'transfers'}`}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {option.legs.map((leg) => (
                  <div
                    key={leg.legId}
                    className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-950/60"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
                      {leg.mode === 'bus' ? (
                        <Bus className="h-4 w-4" />
                      ) : (
                        <Footprints className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {leg.mode === 'bus'
                            ? `Bus ${leg.routeShortName ?? leg.routeId}`
                            : 'Walk'}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {leg.durationMinutes} min
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {leg.fromStop} &rarr; {leg.toStop} ({leg.departureTime} - {leg.arrivalTime})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
