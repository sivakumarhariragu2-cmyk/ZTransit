import { useState } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { PredictionBadge } from '../components/StatusBadge';
import { useAsyncData } from '../hooks/useAsyncData';
import { transitService } from '../services/transitService';
import type { ArrivalPrediction } from '../types';
import { formatTimeLabel } from '../utils/formatTime';

export function SchedulesPage() {
  const [routeId, setRouteId] = useState('');
  const [stopId, setStopId] = useState('');

  const { data: schedules, loading, error, refetch } = useAsyncData<ArrivalPrediction[]>(
    (signal) =>
      transitService.getSchedules(
        routeId.trim() || undefined,
        stopId.trim() || undefined,
        signal
      ),
    [routeId, stopId]
  );

  const list = schedules ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Schedules
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upcoming arrivals and departures with delay information and clearly labeled predicted
            times.
          </p>
        </div>

        <button
          type="button"
          onClick={refetch}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
        <div>
          <label
            htmlFor="schedule-route"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Filter by Route ID
          </label>
          <input
            id="schedule-route"
            type="text"
            value={routeId}
            onChange={(e) => setRouteId(e.target.value)}
            placeholder="e.g. 21G, 27B..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:bg-slate-900"
          />
        </div>
        <div>
          <label
            htmlFor="schedule-stop"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Filter by Stop ID
          </label>
          <input
            id="schedule-stop"
            type="text"
            value={stopId}
            onChange={(e) => setStopId(e.target.value)}
            placeholder="e.g. STOP_104..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:bg-slate-900"
          />
        </div>
      </div>

      {/* Schedule Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading schedules...</p>
        ) : error ? (
          <div className="p-6">
            <EmptyState
              icon={Clock}
              title="Schedules Unavailable"
              description={error}
              actionLabel="Retry"
              onAction={refetch}
            />
          </div>
        ) : list.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Clock}
              title="No Schedule Entries"
              description="No upcoming arrivals or departures matched the current filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Stop</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Predicted</th>
                  <th className="px-4 py-3">Status &amp; Delay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {list.map((item) => (
                  <tr key={item.predictionId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">
                      <span className="inline-flex items-center rounded-lg bg-teal-600 px-2 py-0.5 text-xs font-bold text-white">
                        {item.routeShortName}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                      {item.stopName}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {formatTimeLabel(item.scheduledTime)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {formatTimeLabel(item.predictedTime)}
                    </td>
                    <td className="px-4 py-3.5">
                      <PredictionBadge
                        isPredicted={item.isPredicted}
                        delayMinutes={item.delayMinutes}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
