import { useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { PredictionBadge } from '../components/StatusBadge';
import { useAsyncData } from '../hooks/useAsyncData';
import { transitService } from '../services/transitService';
import type { ArrivalPrediction, Stop } from '../types';
import { formatTimeLabel } from '../utils/formatTime';

export function StopsPage() {
  const [query, setQuery] = useState('');
  const [selectedStop, setSelectedStop] = useState<Stop | null>(null);

  const { data: stops, loading, error, refetch } = useAsyncData<Stop[]>(
    (signal) => transitService.getStops(query.trim() || undefined, signal),
    [query]
  );

  const {
    data: arrivals,
    loading: arrivalsLoading,
    error: arrivalsError,
  } = useAsyncData<ArrivalPrediction[]>(
    (signal) => transitService.getStopArrivals(selectedStop!.stopId, signal),
    [selectedStop?.stopId],
    Boolean(selectedStop)
  );

  const stopList = stops ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Bus Stops
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Searchable Chennai MTC stop directory with stop locations and upcoming arrivals.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stop name or code..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Stop Directory {stopList.length > 0 ? `(${stopList.length})` : ''}
          </h2>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading stops...</p>
          ) : error ? (
            <EmptyState
              icon={MapPin}
              title="Stops Unavailable"
              description={error}
              actionLabel="Retry"
              onAction={refetch}
            />
          ) : stopList.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No Stops Found"
              description="No GTFS stops matched your search."
            />
          ) : (
            <ul className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
              {stopList.map((stop) => {
                const isSelected = selectedStop?.stopId === stop.stopId;
                return (
                  <li key={stop.stopId}>
                    <button
                      type="button"
                      onClick={() => setSelectedStop(stop)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:border-teal-500/60 dark:bg-teal-950/40'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {stop.stopName}
                        </span>
                        {stop.stopCode && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {stop.stopCode}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                        {stop.latitude.toFixed(5)}, {stop.longitude.toFixed(5)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {selectedStop ? (
            <div className="space-y-5">
              <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedStop.stopName}
                </h2>
                <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                  Stop ID: {selectedStop.stopId} &middot; {selectedStop.latitude.toFixed(5)},{' '}
                  {selectedStop.longitude.toFixed(5)}
                </p>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                  Upcoming Arrivals
                </h3>
                {arrivalsLoading ? (
                  <p className="text-sm text-slate-500">Loading arrivals...</p>
                ) : arrivalsError ? (
                  <EmptyState
                    icon={MapPin}
                    title="Arrivals Unavailable"
                    description={arrivalsError}
                  />
                ) : !arrivals || arrivals.length === 0 ? (
                  <EmptyState
                    icon={MapPin}
                    title="No Upcoming Arrivals"
                    description="No upcoming bus arrivals are currently reported for this stop."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {arrivals.map((item) => (
                      <div
                        key={item.predictionId}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-teal-600 px-2 py-0.5 text-xs font-bold text-white">
                              {item.routeShortName}
                            </span>
                            <span className="text-sm font-medium text-slate-900 dark:text-white">
                              {item.headsign ?? item.routeId}
                            </span>
                          </div>
                          <div className="mt-1.5">
                            <PredictionBadge
                              isPredicted={item.isPredicted}
                              delayMinutes={item.delayMinutes}
                            />
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {formatTimeLabel(item.predictedTime ?? item.scheduledTime)}
                          </div>
                          {item.isPredicted && (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              Sched: {formatTimeLabel(item.scheduledTime)}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[360px] items-center justify-center">
              <EmptyState
                icon={MapPin}
                title="Select a Bus Stop"
                description="Choose a stop from the directory to view its coordinates and upcoming arrivals."
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
