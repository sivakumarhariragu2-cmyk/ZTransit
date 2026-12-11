import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import AdmZip from 'adm-zip';
import { parse } from 'csv-parse';
import { config } from './config.js';
import type { Route, Stop, Trip } from '../src/types/transit.js';

export interface StopTimeRecord {
  tripId: string;
  stopId: string;
  arrivalTime: string;
  departureTime: string;
  stopSequence: number;
}

interface GtfsIndexPayload {
  version: number;
  generatedAt: string;
  routes: [string, string, string, string, string, string][];
  stops: [string, string, string, number, number, string, number][];
  trips: [string, string, string, string, 0 | 1 | null, string][];
  stopTimesByStopId: Record<string, [string, string, string, number][]>;
  stopRouteIds: Record<string, string[]>;
  routeDefaultStops: Record<string, [string, string][]>;
  routeStopsByDir?: Record<string, Record<string, [string, string][]>>;
}

class GtfsStore {
  public loaded = false;
  public loadingError: string | null = null;
  public loadedAt: string | null = null;
  private loadPromise: Promise<void> | null = null;

  public routesById = new Map<string, Route>();
  public stopsById = new Map<string, Stop>();
  public tripsById = new Map<string, Trip>();
  public stopTimesByStopId = new Map<string, StopTimeRecord[]>();
  public routeStopIds = new Map<string, string[]>();
  public routeStopScheduledTime = new Map<string, Map<string, string>>();
  public routeStopsByDir = new Map<string, Map<string, [string, string][]>>();
  public stopRouteIds = new Map<string, Set<string>>();
  public shapesById = new Map<string, [number, number][]>();

  async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    if (!this.loadPromise) {
      this.loadPromise = this.load().finally(() => {
        if (!this.loaded) {
          this.loadPromise = null;
        }
      });
    }
    return this.loadPromise;
  }

  private resolveIndexPath(): string | null {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
      config.gtfsIndexPath,
      path.resolve(process.cwd(), 'data', 'gtfs-index.json.gz'),
      path.resolve(currentDir, '..', 'data', 'gtfs-index.json.gz'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  }

  private loadFromIndex(indexPath: string): void {
    const raw = zlib.gunzipSync(fs.readFileSync(indexPath)).toString('utf8');
    const data = JSON.parse(raw) as GtfsIndexPayload;

    for (const [routeId, shortName, longName, desc, color, textColor] of data.routes) {
      this.routesById.set(routeId, {
        routeId,
        shortName,
        longName,
        description: desc || undefined,
        routeType: 'bus',
        color: color ? `#${color}` : undefined,
        textColor: textColor ? `#${textColor}` : undefined,
      });
    }

    for (const [stopId, stopCode, stopName, lat, lon, zoneId, wheelchair] of data.stops) {
      this.stopsById.set(stopId, {
        stopId,
        stopCode: stopCode || undefined,
        stopName,
        latitude: lat,
        longitude: lon,
        zoneId: zoneId || undefined,
        wheelchairBoarding: wheelchair === 1,
      });
    }

    for (const [tripId, routeId, serviceId, headsign, directionId, shapeId] of data.trips) {
      this.tripsById.set(tripId, {
        tripId,
        routeId,
        serviceId,
        headsign: headsign || undefined,
        directionId: directionId === 1 ? 1 : directionId === 0 ? 0 : undefined,
        shapeId: shapeId || undefined,
      });
    }

    for (const [stopId, rows] of Object.entries(data.stopTimesByStopId)) {
      this.stopTimesByStopId.set(
        stopId,
        rows.map(([tripId, arrivalTime, departureTime, stopSequence]) => ({
          tripId,
          stopId,
          arrivalTime,
          departureTime,
          stopSequence,
        }))
      );
    }

    for (const [stopId, routeIds] of Object.entries(data.stopRouteIds)) {
      this.stopRouteIds.set(stopId, new Set(routeIds));
    }

    for (const [routeId, pairs] of Object.entries(data.routeDefaultStops)) {
      this.routeStopIds.set(
        routeId,
        pairs.map(([stopId]) => stopId)
      );
      const timeMap = new Map<string, string>();
      for (const [stopId, arrivalTime] of pairs) {
        if (arrivalTime && !timeMap.has(stopId)) {
          timeMap.set(stopId, arrivalTime);
        }
      }
      this.routeStopScheduledTime.set(routeId, timeMap);
    }

    if (data.routeStopsByDir) {
      for (const [routeId, dirObj] of Object.entries(data.routeStopsByDir)) {
        const dirMap = new Map<string, [string, string][]>();
        for (const [dirKey, pairs] of Object.entries(dirObj)) {
          dirMap.set(dirKey, pairs);
        }
        this.routeStopsByDir.set(routeId, dirMap);
      }
    }

    this.loaded = true;
    this.loadingError = null;
    this.loadedAt = new Date().toISOString();
    console.log(
      `[GTFS] Loaded index (${this.routesById.size} routes, ${this.stopsById.size} stops, ${this.tripsById.size} trips)`
    );
  }

  async ensureGtfsFiles(): Promise<string> {
    const routesFile = path.join(config.gtfsDir, 'routes.txt');
    if (fs.existsSync(routesFile)) {
      return config.gtfsDir;
    }

    const targetDir = process.env.VERCEL ? '/tmp/gtfs' : config.gtfsDir;
    const targetRoutes = path.join(targetDir, 'routes.txt');
    if (fs.existsSync(targetRoutes)) {
      return targetDir;
    }

    fs.mkdirSync(targetDir, { recursive: true });
    const response = await fetch(config.gtfsUrl, {
      signal: AbortSignal.timeout(Math.max(config.fetchTimeoutMs, 30000)),
    });
    if (!response.ok) {
      throw new Error(`Failed to download GTFS zip (${response.status})`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const zip = new AdmZip(Buffer.from(arrayBuffer));
    zip.extractAllTo(targetDir, true);
    return targetDir;
  }

  private parseCsvFile<T extends Record<string, string>>(
    dir: string,
    filename: string,
    onRow: (row: T) => void
  ): Promise<void> {
    const filePath = path.join(dir, filename);
    if (!fs.existsSync(filePath)) {
      return Promise.resolve();
    }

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

  async load(): Promise<void> {
    if (this.loaded) return;
    try {
      const indexPath = this.resolveIndexPath();
      if (indexPath) {
        this.loadFromIndex(indexPath);
        return;
      }

      const dir = await this.ensureGtfsFiles();

      await this.parseCsvFile<Record<string, string>>(dir, 'routes.txt', (row) => {
        const routeId = row.route_id;
        if (!routeId) return;
        this.routesById.set(routeId, {
          routeId,
          shortName: row.route_short_name || routeId,
          longName: row.route_long_name || row.route_desc || routeId,
          description: row.route_desc || undefined,
          routeType: 'bus',
          color: row.route_color ? `#${row.route_color}` : undefined,
          textColor: row.route_text_color ? `#${row.route_text_color}` : undefined,
        });
      });

      await this.parseCsvFile<Record<string, string>>(dir, 'stops.txt', (row) => {
        const stopId = row.stop_id;
        const lat = Number(row.stop_lat);
        const lon = Number(row.stop_lon);
        if (!stopId || Number.isNaN(lat) || Number.isNaN(lon)) return;
        this.stopsById.set(stopId, {
          stopId,
          stopCode: row.stop_code || undefined,
          stopName: row.stop_name || stopId,
          latitude: lat,
          longitude: lon,
          zoneId: row.zone_id || undefined,
          wheelchairBoarding: row.wheelchair_boarding === '1',
        });
      });

      const firstTripPerRoute = new Map<string, string>();
      await this.parseCsvFile<Record<string, string>>(dir, 'trips.txt', (row) => {
        const tripId = row.trip_id;
        const routeId = row.route_id;
        if (!tripId || !routeId) return;
        this.tripsById.set(tripId, {
          tripId,
          routeId,
          serviceId: row.service_id || '',
          headsign: row.trip_headsign || undefined,
          directionId: row.direction_id === '1' ? 1 : row.direction_id === '0' ? 0 : undefined,
          shapeId: row.shape_id || undefined,
        });
        if (!firstTripPerRoute.has(routeId)) {
          firstTripPerRoute.set(routeId, tripId);
        }
      });

      const sampleTripIds = new Set(firstTripPerRoute.values());
      const sampleTripStops = new Map<
        string,
        { seq: number; stopId: string; arrivalTime: string }[]
      >();

      await this.parseCsvFile<Record<string, string>>(dir, 'stop_times.txt', (row) => {
        const tripId = row.trip_id;
        const stopId = row.stop_id;
        if (!tripId || !stopId) return;

        const seq = Number(row.stop_sequence ?? 0);
        const record: StopTimeRecord = {
          tripId,
          stopId,
          arrivalTime: row.arrival_time || row.departure_time || '',
          departureTime: row.departure_time || row.arrival_time || '',
          stopSequence: seq,
        };

        let list = this.stopTimesByStopId.get(stopId);
        if (!list) {
          list = [];
          this.stopTimesByStopId.set(stopId, list);
        }
        list.push(record);

        const trip = this.tripsById.get(tripId);
        if (trip) {
          let routeSet = this.stopRouteIds.get(stopId);
          if (!routeSet) {
            routeSet = new Set<string>();
            this.stopRouteIds.set(stopId, routeSet);
          }
          routeSet.add(trip.routeId);
        }

        if (sampleTripIds.has(tripId)) {
          let arr = sampleTripStops.get(tripId);
          if (!arr) {
            arr = [];
            sampleTripStops.set(tripId, arr);
          }
          arr.push({ seq, stopId, arrivalTime: record.arrivalTime });
        }
      });

      for (const [routeId, tripId] of firstTripPerRoute.entries()) {
        const stops = sampleTripStops.get(tripId);
        if (stops) {
          stops.sort((a, b) => a.seq - b.seq);
          this.routeStopIds.set(
            routeId,
            stops.map((s) => s.stopId)
          );
          const timeMap = new Map<string, string>();
          for (const s of stops) {
            if (s.arrivalTime && !timeMap.has(s.stopId)) {
              timeMap.set(s.stopId, s.arrivalTime);
            }
          }
          this.routeStopScheduledTime.set(routeId, timeMap);
        }
      }

      this.loaded = true;
      this.loadingError = null;
      this.loadedAt = new Date().toISOString();
      console.log(
        `[GTFS] Loaded CSVs (${this.routesById.size} routes, ${this.stopsById.size} stops, ${this.tripsById.size} trips)`
      );
    } catch (err) {
      this.loadingError = err instanceof Error ? err.message : 'Failed to load GTFS data';
      console.error('[GTFS] Load error:', this.loadingError);
    }
  }

  getRouteWithDetails(routeId: string): Route | null {
    const route = this.routesById.get(routeId);
    if (!route) return null;
    const stopIds = this.routeStopIds.get(routeId) ?? [];
    const stops: Stop[] = [];
    const path: [number, number][] = [];
    for (const sid of stopIds) {
      const stop = this.stopsById.get(sid);
      if (stop) {
        stops.push(stop);
        path.push([stop.longitude, stop.latitude]);
      }
    }
    return {
      ...route,
      stops,
      path: path.length >= 2 ? path : undefined,
    };
  }
}

export const gtfsStore = new GtfsStore();
