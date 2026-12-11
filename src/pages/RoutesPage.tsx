import { useMemo, useState } from 'react';
import { RefreshCw, Route as RouteIcon, Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { MapView } from '../components/MapView';
import { PredictionBadge } from '../components/StatusBadge';
import { useAsyncData } from '../hooks/useAsyncData';
import { transitService } from '../services/transitService';
import type { ArrivalPrediction, Route } from '../types';
import { formatTimeLabel } from '../utils/formatTime';

export function RoutesPage() {
  const [query, setQuery] = useState('');
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);

  const { data: routes, loading, error, refetch } = useAsyncData<Route[]>(
    (signal) => transitService.getRoutes(query.trim() || undefined, signal),
    [query]
  );

  const {
    data: routeArrivals,
    loading: arrivalsLoading,
    refetch: refetchArrivals,
  } = useAsyncData(
    (signal) => transitService.getRouteArrivals(selectedRoute!.routeId, signal),
    [selectedRoute?.routeId],
    Boolean(selectedRoute)
  );

  const predictionByStopId = useMemo(() => {
    const map = new Map<string, ArrivalPrediction>();
    for (const p of routeArrivals?.predictions ?? []) {
      if (!map.has(p.stopId)) {
        map.set(p.stopId, p);
      }
    }
    return map;
  }, [routeArrivals]);

  const routeList = routes ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Route Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search and filter Chennai MTC bus routes, stop sequences, and GTFS route paths.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search route number or name..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* Route list */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Bus Routes {routeList.length > 0 ? `(${routeList.length})` : ''}
          </h2>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading routes...</p>
          ) : error ? (
            <EmptyState
              icon={RouteIcon}
              title="Routes Unavailable"
              description={error}
              actionLabel="Retry"
              onAction={refetch}
            />
          ) : routeList.length === 0 ? (
            <EmptyState
              icon={RouteIcon}
              title="No Routes Found"
              description="No GTFS routes matched your search."
            />
          ) : (
            <ul className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
              {routeList.map((route) => {
                const isSelected = selectedRoute?.routeId === route.routeId;
                return (
                  <li key={route.routeId}>
                    <button
                      type="button"
                      onClick={() => setSelectedRoute(route)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/70 dark:border-teal-500/60 dark:bg-teal-950/40'
                          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center rounded-lg bg-teal-600 px-2.5 py-0.5 text-xs font-bold text-white">
                          {route.shortName}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {route.stops?.length ?? 0} stops
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">
                        {route.longName}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Route details */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {selectedRoute ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <span className="inline-flex items-center rounded-lg bg-teal-600 px-2.5 py-0.5 text-xs font-bold text-white">
                    Route {selectedRoute.shortName}
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                    {selectedRoute.longName}
                  </h2>
                </div>
              </div>

              <MapView
                stops={selectedRoute.stops}
                routePath={selectedRoute.path}
                className="h-[300px] w-full rounded-xl"
              />

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Stops Sequence
                    </h3>
                    {routeArrivals?.activeTripId && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Active Trip: <span className="font-mono">{routeArrivals.activeTripId}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={refetchArrivals}
                    disabled={arrivalsLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className={`h-3 w-3 ${arrivalsLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
                {selectedRoute.stops && selectedRoute.stops.length > 0 ? (
                  <ol className="max-h-72 space-y-2 overflow-y-auto pr-1 text-sm">
                    {selectedRoute.stops.map((stop, idx) => {
                      const prediction = predictionByStopId.get(stop.stopId);
                      return (
                        <li
                          key={stop.stopId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                              {idx + 1}
                            </span>
                            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                              {stop.stopName}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {prediction ? (
                              <>
                                <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                  {formatTimeLabel(prediction.predictedTime ?? prediction.scheduledTime)}
                                </span>
                                <PredictionBadge
                                  isPredicted={prediction.isPredicted}
                                  delayMinutes={prediction.delayMinutes}
                                />
                              </>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500">
                                Prediction currently unavailable
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No stop sequence data available for this route.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full min-h-[360px] items-center justify-center">
              <EmptyState
                icon={RouteIcon}
                title="Select a Route"
                description="Choose a bus route from the list to inspect its route number, stop sequence, and path on the map."
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
