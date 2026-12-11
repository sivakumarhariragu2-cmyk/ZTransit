import { useState } from 'react';
import { Bus, Radio, RefreshCw } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { MapView } from '../components/MapView';
import { LocationBadge } from '../components/StatusBadge';
import { useAsyncData } from '../hooks/useAsyncData';
import { transitService } from '../services/transitService';
import type { Vehicle } from '../types';

export function LiveTrackingPage() {
  const [routeFilter, setRouteFilter] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);

  const { data: vehicles, loading, error, refetch } = useAsyncData<Vehicle[]>(
    (signal) => transitService.getVehicles(routeFilter.trim() || undefined, signal),
    [routeFilter]
  );

  const vehicleList = vehicles ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Live Bus Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Chennai MTC real-time vehicle positions. GPS-confirmed locations are distinguished from
            estimated positions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={routeFilter}
            onChange={(e) => setRouteFilter(e.target.value)}
            placeholder="Filter by route ID..."
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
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
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
          GPS Confirmed
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          Estimated Position
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <MapView
          vehicles={vehicleList}
          selectedVehicleId={selectedVehicle?.vehicleId}
          onSelectVehicle={setSelectedVehicle}
          className="h-[520px] w-full rounded-2xl"
        />

        {/* Vehicle Information Panel */}
        <aside className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Vehicle Information
          </h2>

          {error ? (
            <div className="mt-4">
              <EmptyState
                icon={Radio}
                title="Live Feed Unavailable"
                description={error}
                actionLabel="Retry"
                onAction={refetch}
              />
            </div>
          ) : selectedVehicle ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedVehicle.vehicleId}
                </span>
                <LocationBadge source={selectedVehicle.locationSource} />
              </div>

              <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Route ID</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {selectedVehicle.routeShortName ?? selectedVehicle.routeId}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Tracking Status</dt>
                  <dd className="font-medium capitalize text-slate-900 dark:text-white">
                    {selectedVehicle.status.replace(/_/g, ' ')}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Last Update</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {selectedVehicle.lastUpdated}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Coordinates</dt>
                  <dd className="font-mono text-xs text-slate-700 dark:text-slate-300">
                    {selectedVehicle.latitude.toFixed(5)}, {selectedVehicle.longitude.toFixed(5)}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="mt-4 flex flex-1 items-center justify-center">
              <EmptyState
                icon={Bus}
                title={vehicleList.length === 0 ? 'No Active Vehicles' : 'Select a Vehicle'}
                description={
                  vehicleList.length === 0
                    ? 'No live vehicle positions are currently reported by the Chennai MTC endpoint.'
                    : 'Click any bus marker on the map to inspect its vehicle ID, route ID, last update, and tracking status.'
                }
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
