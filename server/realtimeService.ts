import { config } from './config.js';
import { gtfsStore } from './gtfsStore.js';
import type { ArrivalPrediction, Vehicle, VehicleTrackingStatus } from '../src/types/transit.js';

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const cache: {
  status?: CacheEntry<unknown>;
  vehicles?: CacheEntry<Vehicle[]>;
  tripUpdates?: CacheEntry<ArrivalPrediction[]>;
} = {};

async function fetchJsonWithTimeout<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(config.fetchTimeoutMs),
  });
  if (!response.ok) {
    throw new Error(`Upstream ${url} returned ${response.status}`);
  }
  return (await response.json()) as T;
}

function formatTimestamp(ts: unknown): string {
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    const ms = ts < 1e12 ? ts * 1000 : ts;
    return new Date(ms).toISOString();
  }
  if (typeof ts === 'string' && ts.trim()) {
    const trimmed = ts.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      const ms = num < 1e12 ? num * 1000 : num;
      return new Date(ms).toISOString();
    }
    return trimmed;
  }
  return new Date().toISOString();
}

function mapTrackingStatus(raw: unknown): VehicleTrackingStatus {
  const val = String(raw ?? '').toLowerCase();
  if (val.includes('transit')) return 'in_transit';
  if (val.includes('stopped')) return 'stopped_at';
  if (val.includes('incoming')) return 'incoming_at';
  if (val.includes('offline')) return 'offline';
  return 'in_transit';
}

export async function getRealtimeStatus(): Promise<unknown> {
  const now = Date.now();
  if (cache.status && now - cache.status.fetchedAt < config.rtCacheTtlMs) {
    return cache.status.data;
  }
  const data = await fetchJsonWithTimeout<unknown>(config.rtStatusUrl);
  cache.status = { data, fetchedAt: now };
  return data;
}

export async function getRealtimeVehicles(): Promise<Vehicle[]> {
  const now = Date.now();
  if (cache.vehicles && now - cache.vehicles.fetchedAt < config.rtCacheTtlMs) {
    return cache.vehicles.data;
  }

  const raw = await fetchJsonWithTimeout<Record<string, unknown>>(config.rtVehiclesUrl);
  const entities = Array.isArray(raw.entity)
    ? raw.entity
    : Array.isArray(raw.vehicles)
      ? raw.vehicles
      : Array.isArray(raw)
        ? (raw as unknown[])
        : [];

  const vehicles: Vehicle[] = [];

  for (const item of entities) {
    const rec = item as Record<string, unknown>;
    const v = (rec.vehicle as Record<string, unknown>) ?? rec;
    const pos = (v.position as Record<string, unknown>) ?? {};
    const tripObj = (v.trip as Record<string, unknown>) ?? {};
    const vehicleDesc = (v.vehicle as Record<string, unknown>) ?? {};

    const lat = Number(pos.latitude ?? v.latitude ?? v.lat);
    const lon = Number(pos.longitude ?? v.longitude ?? v.lon ?? v.lng);
    if (Number.isNaN(lat) || Number.isNaN(lon)) continue;

    const tripId = (tripObj.tripId ?? tripObj.trip_id ?? v.tripId) as string | undefined;
    const gtfsTrip = tripId ? gtfsStore.tripsById.get(tripId) : undefined;
    const routeId =
      (tripObj.routeId ?? tripObj.route_id ?? v.routeId ?? gtfsTrip?.routeId ?? 'unknown') as string;
    const gtfsRoute = gtfsStore.routesById.get(routeId);

    const vehicleId = String(
      vehicleDesc.id ?? vehicleDesc.label ?? v.vehicleId ?? rec.id ?? `MTC-${vehicles.length + 1}`
    );

    const hasGps = pos.latitude !== undefined && pos.longitude !== undefined;

    vehicles.push({
      vehicleId,
      routeId,
      routeShortName: gtfsRoute?.shortName ?? routeId,
      tripId,
      latitude: lat,
      longitude: lon,
      bearing: typeof pos.bearing === 'number' ? pos.bearing : undefined,
      speedKmh: typeof pos.speed === 'number' ? Math.round(pos.speed * 3.6) : undefined,
      lastUpdated: formatTimestamp(v.timestamp ?? rec.timestamp),
      locationSource: hasGps ? 'gps' : 'estimated',
      status: mapTrackingStatus(v.currentStatus ?? v.current_status),
    });
  }

  cache.vehicles = { data: vehicles, fetchedAt: now };
  return vehicles;
}

export async function getRealtimeTripUpdates(): Promise<ArrivalPrediction[]> {
  const now = Date.now();
  if (cache.tripUpdates && now - cache.tripUpdates.fetchedAt < config.rtCacheTtlMs) {
    return cache.tripUpdates.data;
  }

  const raw = await fetchJsonWithTimeout<Record<string, unknown>>(config.rtTripUpdatesUrl);
  const entities = Array.isArray(raw.entity)
    ? raw.entity
    : Array.isArray(raw.tripUpdates)
      ? raw.tripUpdates
      : Array.isArray(raw)
        ? (raw as unknown[])
        : [];

  const predictions: ArrivalPrediction[] = [];

  for (const item of entities) {
    const rec = item as Record<string, unknown>;
    const tu = (rec.tripUpdate as Record<string, unknown>) ?? rec;
    const tripObj = (tu.trip as Record<string, unknown>) ?? {};
    const vehicleDesc = (tu.vehicle as Record<string, unknown>) ?? {};
    const stopTimeUpdates = Array.isArray(tu.stopTimeUpdate ?? tu.stop_time_update)
      ? ((tu.stopTimeUpdate ?? tu.stop_time_update) as Record<string, unknown>[])
      : [];

    const tripId = String(tripObj.tripId ?? tripObj.trip_id ?? '');
    const gtfsTrip = tripId ? gtfsStore.tripsById.get(tripId) : undefined;
    const routeId = String(
      tripObj.routeId ?? tripObj.route_id ?? gtfsTrip?.routeId ?? 'unknown'
    );
    const gtfsRoute = gtfsStore.routesById.get(routeId);

    for (const stu of stopTimeUpdates) {
      const stopId = String(stu.stopId ?? stu.stop_id ?? '');
      if (!stopId) continue;
      const gtfsStop = gtfsStore.stopsById.get(stopId);

      const arrival = (stu.arrival as Record<string, unknown>) ?? {};
      const departure = (stu.departure as Record<string, unknown>) ?? {};
      const eventTime = arrival.time ?? departure.time;
      const delaySec =
        typeof arrival.delay === 'number'
          ? arrival.delay
          : typeof departure.delay === 'number'
            ? departure.delay
            : undefined;
      const delayMinutes = typeof delaySec === 'number' ? Math.round(delaySec / 60) : undefined;

      const predictedTime = eventTime ? formatTimestamp(eventTime) : undefined;

      predictions.push({
        predictionId: `${tripId || routeId}-${stopId}-${predictions.length}`,
        tripId,
        routeId,
        routeShortName: gtfsRoute?.shortName ?? routeId,
        headsign: gtfsTrip?.headsign ?? gtfsRoute?.longName,
        stopId,
        stopName: gtfsStop?.stopName ?? stopId,
        vehicleId: vehicleDesc.id ? String(vehicleDesc.id) : undefined,
        scheduledTime: predictedTime ?? new Date().toISOString(),
        predictedTime,
        delayMinutes,
        isPredicted: Boolean(predictedTime),
        status:
          typeof delayMinutes === 'number' && delayMinutes > 0
            ? 'delayed'
            : typeof delayMinutes === 'number' && delayMinutes < 0
              ? 'early'
              : 'on_time',
      });
    }
  }

  cache.tripUpdates = { data: predictions, fetchedAt: now };
  return predictions;
}
