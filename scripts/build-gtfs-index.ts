import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parse } from 'csv-parse';

const GTFS_DIR = path.resolve(process.env.GTFS_DIR ?? path.join(process.cwd(), 'data', 'gtfs'));
const OUT_FILE = path.resolve(process.cwd(), 'data', 'gtfs-index.json.gz');

function parseCsvFile<T extends Record<string, string>>(
  filename: string,
  onRow: (row: T) => void
): Promise<void> {
  const filePath = path.join(GTFS_DIR, filename);
  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(
        parse({
          columns: true,
          skip_empty_lines: true,
          trim: true,
          bom: true,
        })
      )
      .on('data', (row: T) => onRow(row))
      .on('end', () => resolve())
      .on('error', (err) => reject(err));
  });
}

async function main() {
  const routes: [string, string, string, string, string, string][] = [];
  const stops: [string, string, string, number, number, string, number][] = [];
  const trips: [string, string, string, string, 0 | 1 | null, string][] = [];

  const tripsRouteMap = new Map<string, string>();
  const firstTripPerRoute = new Map<string, string>();
  const dirTripsPerRoute = new Map<string, Map<string, string>>();

  await parseCsvFile<Record<string, string>>('routes.txt', (row) => {
    const routeId = row.route_id;
    if (!routeId) return;
    routes.push([
      routeId,
      row.route_short_name || routeId,
      row.route_long_name || row.route_desc || routeId,
      row.route_desc || '',
      row.route_color || '',
      row.route_text_color || '',
    ]);
  });

  await parseCsvFile<Record<string, string>>('stops.txt', (row) => {
    const stopId = row.stop_id;
    const lat = Number(row.stop_lat);
    const lon = Number(row.stop_lon);
    if (!stopId || Number.isNaN(lat) || Number.isNaN(lon)) return;
    stops.push([
      stopId,
      row.stop_code || '',
      row.stop_name || stopId,
      lat,
      lon,
      row.zone_id || '',
      row.wheelchair_boarding === '1' ? 1 : 0,
    ]);
  });

  await parseCsvFile<Record<string, string>>('trips.txt', (row) => {
    const tripId = row.trip_id;
    const routeId = row.route_id;
    if (!tripId || !routeId) return;
    const dir = row.direction_id === '1' ? 1 : row.direction_id === '0' ? 0 : null;
    trips.push([
      tripId,
      routeId,
      row.service_id || '',
      row.trip_headsign || '',
      dir,
      row.shape_id || '',
    ]);
    tripsRouteMap.set(tripId, routeId);

    if (!firstTripPerRoute.has(routeId)) {
      firstTripPerRoute.set(routeId, tripId);
    }

    const dirKey = dir === null ? 'x' : String(dir);
    let dirMap = dirTripsPerRoute.get(routeId);
    if (!dirMap) {
      dirMap = new Map();
      dirTripsPerRoute.set(routeId, dirMap);
    }
    if (!dirMap.has(dirKey)) {
      dirMap.set(dirKey, tripId);
    }
  });

  const sampleTripIds = new Set<string>(firstTripPerRoute.values());
  for (const m of dirTripsPerRoute.values()) {
    for (const tid of m.values()) {
      sampleTripIds.add(tid);
    }
  }

  const sampleTripStops = new Map<string, { seq: number; stopId: string; arrivalTime: string }[]>();
  const stopTimesByStopId = new Map<string, [string, string, string, number][]>();
  const stopRouteIds = new Map<string, Set<string>>();

  await parseCsvFile<Record<string, string>>('stop_times.txt', (row) => {
    const tripId = row.trip_id;
    const stopId = row.stop_id;
    if (!tripId || !stopId) return;

    const seq = Number(row.stop_sequence ?? 0);
    const arrivalTime = row.arrival_time || row.departure_time || '';
    const departureTime = row.departure_time || row.arrival_time || '';

    let list = stopTimesByStopId.get(stopId);
    if (!list) {
      list = [];
      stopTimesByStopId.set(stopId, list);
    }
    list.push([tripId, arrivalTime, departureTime, seq]);

    const routeId = tripsRouteMap.get(tripId);
    if (routeId) {
      let routeSet = stopRouteIds.get(stopId);
      if (!routeSet) {
        routeSet = new Set();
        stopRouteIds.set(stopId, routeSet);
      }
      routeSet.add(routeId);
    }

    if (sampleTripIds.has(tripId)) {
      let arr = sampleTripStops.get(tripId);
      if (!arr) {
        arr = [];
        sampleTripStops.set(tripId, arr);
      }
      arr.push({ seq, stopId, arrivalTime });
    }
  });

  const routeDefaultStops: Record<string, [string, string][]> = {};
  for (const [routeId, tripId] of firstTripPerRoute.entries()) {
    const arr = (sampleTripStops.get(tripId) ?? []).slice().sort((a, b) => a.seq - b.seq);
    routeDefaultStops[routeId] = arr.map((x) => [x.stopId, x.arrivalTime]);
  }

  const routeStopsByDir: Record<string, Record<string, [string, string][]>> = {};
  for (const [routeId, dirMap] of dirTripsPerRoute.entries()) {
    routeStopsByDir[routeId] = {};
    for (const [dirKey, tripId] of dirMap.entries()) {
      const arr = (sampleTripStops.get(tripId) ?? []).slice().sort((a, b) => a.seq - b.seq);
      routeStopsByDir[routeId][dirKey] = arr.map((x) => [x.stopId, x.arrivalTime]);
    }
  }

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    routes,
    stops,
    trips,
    stopTimesByStopId: Object.fromEntries(stopTimesByStopId),
    stopRouteIds: Object.fromEntries(
      Array.from(stopRouteIds.entries()).map(([k, v]) => [k, Array.from(v)])
    ),
    routeDefaultStops,
    routeStopsByDir,
  };

  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(payload)), { level: 9 });
  fs.writeFileSync(OUT_FILE, gz);
  console.log(
    `[GTFS Index] Wrote ${OUT_FILE} (${(gz.length / 1024 / 1024).toFixed(2)} MB): ` +
      `${routes.length} routes, ${stops.length} stops, ${trips.length} trips`
  );
}

void main();
