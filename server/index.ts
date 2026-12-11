import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { gtfsStore } from './gtfsStore.js';
import {
  getRealtimeStatus,
  getRealtimeTripUpdates,
  getRealtimeVehicles,
} from './realtimeService.js';
import type { JourneyOption } from '../src/types/transit.js';

const app = express();
app.use(cors());
app.use(express.json());

// Ensure GTFS dataset is loaded before handling any /api request (safe for both serverless & local)
app.use('/api', async (_req, _res, next) => {
  await gtfsStore.ensureLoaded();
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ztransit-api',
    gtfsLoaded: gtfsStore.loaded,
    gtfsLoadedAt: gtfsStore.loadedAt,
    gtfsError: gtfsStore.loadingError,
    counts: {
      routes: gtfsStore.routesById.size,
      stops: gtfsStore.stopsById.size,
      trips: gtfsStore.tripsById.size,
    },
  });
});

app.get('/api/status', async (_req, res) => {
  try {
    const status = await getRealtimeStatus();
    res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
    res.json(status);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to fetch realtime status',
    });
  }
});

app.get('/api/vehicles', async (req, res) => {
  try {
    const routeId = typeof req.query.routeId === 'string' ? req.query.routeId.trim() : '';
    let vehicles = await getRealtimeVehicles();
    if (routeId) {
      const q = routeId.toLowerCase();
      vehicles = vehicles.filter(
        (v) =>
          v.routeId.toLowerCase().includes(q) ||
          (v.routeShortName?.toLowerCase().includes(q) ?? false)
      );
    }
    res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
    res.json(vehicles);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to fetch vehicle positions',
    });
  }
});

app.get('/api/routes', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const allRoutes = Array.from(gtfsStore.routesById.values());
  const filtered = q
    ? allRoutes.filter(
        (r) =>
          r.shortName.toLowerCase().includes(q) ||
          r.longName.toLowerCase().includes(q) ||
          r.routeId.toLowerCase().includes(q)
      )
    : allRoutes;

  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.json(filtered.slice(0, 100).map((r) => gtfsStore.getRouteWithDetails(r.routeId) ?? r));
});

app.get('/api/routes/:id', (req, res) => {
  const route = gtfsStore.getRouteWithDetails(req.params.id);
  if (!route) {
    res.status(404).json({ error: 'Route not found' });
    return;
  }
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.json(route);
});

app.get('/api/routes/:id/arrivals', async (req, res) => {
  const routeId = req.params.id;
  const route = gtfsStore.routesById.get(routeId);
  if (!route) {
    res.status(404).json({ error: 'Route not found' });
    return;
  }

  try {
    const rtUpdates = await getRealtimeTripUpdates();
    const routeMatches = rtUpdates.filter(
      (u) => u.routeId === routeId || u.routeShortName === route.shortName
    );

    const routeStops = gtfsStore.routeStopIds.get(routeId) ?? [];
    const routeStopSet = new Set(routeStops);

    // Group live predictions by tripId and pick the active trip matching the displayed stop sequence best
    const byTrip = new Map<string, typeof routeMatches>();
    for (const item of routeMatches) {
      const tid = item.tripId || 'unknown';
      const arr = byTrip.get(tid) ?? [];
      arr.push(item);
      byTrip.set(tid, arr);
    }

    let activeTripId: string | null = null;
    let activeLivePredictions: typeof routeMatches = [];
    let bestScore = -1;

    for (const [tid, items] of byTrip.entries()) {
      const overlap = items.filter((i) => routeStopSet.has(i.stopId)).length;
      const score = overlap * 1000 + items.length;
      if (score > bestScore) {
        bestScore = score;
        activeTripId = tid;
        activeLivePredictions = items;
      }
    }

    const liveStopIds = new Set(activeLivePredictions.map((p) => p.stopId));
    const scheduledMap = gtfsStore.routeStopScheduledTime.get(routeId);
    const fallbackPredictions = [];

    if (scheduledMap) {
      for (const stopId of routeStops) {
        if (liveStopIds.has(stopId)) continue;
        const schedTime = scheduledMap.get(stopId);
        if (!schedTime) continue;
        const stop = gtfsStore.stopsById.get(stopId);
        fallbackPredictions.push({
          predictionId: `sched-${routeId}-${stopId}`,
          tripId: activeTripId ?? '',
          routeId,
          routeShortName: route.shortName,
          headsign: route.longName,
          stopId,
          stopName: stop?.stopName ?? stopId,
          scheduledTime: schedTime,
          isPredicted: false,
          status: 'scheduled' as const,
        });
      }
    }

    res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
    res.json({
      routeId,
      activeTripId,
      predictions: [...activeLivePredictions, ...fallbackPredictions],
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to fetch route arrivals',
    });
  }
});

app.get('/api/stops', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const allStops = Array.from(gtfsStore.stopsById.values());
  const filtered = q
    ? allStops.filter(
        (s) =>
          s.stopName.toLowerCase().includes(q) ||
          s.stopId.toLowerCase().includes(q) ||
          (s.stopCode?.toLowerCase().includes(q) ?? false)
      )
    : allStops;

  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.json(filtered.slice(0, 100));
});

app.get('/api/stops/:id', (req, res) => {
  const stop = gtfsStore.stopsById.get(req.params.id);
  if (!stop) {
    res.status(404).json({ error: 'Stop not found' });
    return;
  }
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.json({
    ...stop,
    routes: Array.from(gtfsStore.stopRouteIds.get(stop.stopId) ?? []),
  });
});

app.get('/api/stops/:id/arrivals', async (req, res) => {
  const stopId = req.params.id;
  try {
    const rtUpdates = await getRealtimeTripUpdates();
    const liveMatches = rtUpdates.filter((u) => u.stopId === stopId);
    if (liveMatches.length > 0) {
      res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
      res.json(liveMatches.slice(0, 30));
      return;
    }

    // Fallback to static GTFS scheduled times, clearly labeled isPredicted: false
    const staticTimes = gtfsStore.stopTimesByStopId.get(stopId) ?? [];
    const stop = gtfsStore.stopsById.get(stopId);
    const scheduled = staticTimes.slice(0, 20).map((st, idx) => {
      const trip = gtfsStore.tripsById.get(st.tripId);
      const route = trip ? gtfsStore.routesById.get(trip.routeId) : undefined;
      return {
        predictionId: `sched-${st.tripId}-${stopId}-${idx}`,
        tripId: st.tripId,
        routeId: trip?.routeId ?? 'unknown',
        routeShortName: route?.shortName ?? trip?.routeId ?? 'MTC',
        headsign: trip?.headsign ?? route?.longName,
        stopId,
        stopName: stop?.stopName ?? stopId,
        scheduledTime: st.arrivalTime,
        isPredicted: false,
        status: 'scheduled' as const,
      };
    });
    res.json(scheduled);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to fetch stop arrivals',
    });
  }
});

app.get('/api/schedules', async (req, res) => {
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId.trim() : '';
  const stopId = typeof req.query.stopId === 'string' ? req.query.stopId.trim() : '';

  try {
    let updates = await getRealtimeTripUpdates();
    if (routeId) {
      const q = routeId.toLowerCase();
      updates = updates.filter(
        (u) =>
          u.routeId.toLowerCase().includes(q) ||
          u.routeShortName.toLowerCase().includes(q)
      );
    }
    if (stopId) {
      const q = stopId.toLowerCase();
      updates = updates.filter(
        (u) => u.stopId.toLowerCase().includes(q) || u.stopName.toLowerCase().includes(q)
      );
    }
    res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
    res.json(updates.slice(0, 50));
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to fetch schedules',
    });
  }
});

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function handleJourneyPlan(req: express.Request, res: express.Response) {
  const fromRaw = typeof req.query.from === 'string' ? req.query.from : '';
  const toRaw = typeof req.query.to === 'string' ? req.query.to : '';
  const from = normalizeText(fromRaw);
  const to = normalizeText(toRaw);

  if (!from || !to) {
    res.status(400).json({ error: 'Both "from" and "to" query parameters are required.' });
    return;
  }

  const allStops = Array.from(gtfsStore.stopsById.values());
  const fromStops = allStops.filter((s) => normalizeText(s.stopName).includes(from)).slice(0, 12);
  const toStops = allStops.filter((s) => normalizeText(s.stopName).includes(to)).slice(0, 12);

  if (fromStops.length === 0 || toStops.length === 0) {
    res.json([]);
    return;
  }

  const options: JourneyOption[] = [];
  const seenDirectRoutes = new Set<string>();

  // 1. Direct journeys (0 transfers) across all matching origin/destination stops
  for (const fromStop of fromStops) {
    const fromRoutes = gtfsStore.stopRouteIds.get(fromStop.stopId);
    if (!fromRoutes) continue;

    for (const toStop of toStops) {
      if (fromStop.stopId === toStop.stopId) continue;
      const toRoutes = gtfsStore.stopRouteIds.get(toStop.stopId);
      if (!toRoutes) continue;

      for (const routeId of fromRoutes) {
        if (!toRoutes.has(routeId) || seenDirectRoutes.has(routeId)) continue;
        seenDirectRoutes.add(routeId);
        const route = gtfsStore.routesById.get(routeId);
        options.push({
          journeyId: `direct-${routeId}-${options.length}`,
          origin: fromStop.stopName,
          destination: toStop.stopName,
          departureTime: 'Next available',
          arrivalTime: 'Scheduled',
          totalDurationMinutes: 35,
          transfers: 0,
          legs: [
            {
              legId: `leg-${routeId}-1`,
              mode: 'bus',
              routeId,
              routeShortName: route?.shortName ?? routeId,
              fromStop: fromStop.stopName,
              toStop: toStop.stopName,
              departureTime: 'Next available',
              arrivalTime: 'Scheduled',
              durationMinutes: 35,
            },
          ],
        });
        if (options.length >= 6) break;
      }
      if (options.length >= 6) break;
    }
    if (options.length >= 6) break;
  }

  // 2. Connecting journeys (1 transfer) when fewer than 6 direct options exist
  if (options.length < 6) {
    const seenTransferPairs = new Set<string>();
    const toStopRouteMap = new Map<string, { stop: (typeof toStops)[number]; routes: Set<string> }>();
    for (const ts of toStops) {
      const r = gtfsStore.stopRouteIds.get(ts.stopId);
      if (r && r.size > 0) toStopRouteMap.set(ts.stopId, { stop: ts, routes: r });
    }

    outer: for (const fromStop of fromStops.slice(0, 5)) {
      const fromRoutes = gtfsStore.stopRouteIds.get(fromStop.stopId);
      if (!fromRoutes) continue;

      for (const r1 of fromRoutes) {
        const r1Stops = gtfsStore.routeStopIds.get(r1);
        if (!r1Stops) continue;

        for (const midStopId of r1Stops) {
          if (midStopId === fromStop.stopId) continue;
          const midStop = gtfsStore.stopsById.get(midStopId);
          const midRoutes = gtfsStore.stopRouteIds.get(midStopId);
          if (!midStop || !midRoutes) continue;

          for (const { stop: toStop, routes: toRoutes } of toStopRouteMap.values()) {
            if (toStop.stopId === midStopId || toStop.stopId === fromStop.stopId) continue;
            for (const r2 of midRoutes) {
              if (r2 === r1 || !toRoutes.has(r2)) continue;
              const pairKey = `${r1}->${r2}`;
              if (seenTransferPairs.has(pairKey)) continue;
              seenTransferPairs.add(pairKey);

              const route1 = gtfsStore.routesById.get(r1);
              const route2 = gtfsStore.routesById.get(r2);
              options.push({
                journeyId: `transfer-${r1}-${r2}-${options.length}`,
                origin: fromStop.stopName,
                destination: toStop.stopName,
                departureTime: 'Next available',
                arrivalTime: 'Scheduled',
                totalDurationMinutes: 50,
                transfers: 1,
                legs: [
                  {
                    legId: `leg-${r1}-1`,
                    mode: 'bus',
                    routeId: r1,
                    routeShortName: route1?.shortName ?? r1,
                    fromStop: fromStop.stopName,
                    toStop: midStop.stopName,
                    departureTime: 'Next available',
                    arrivalTime: 'Transfer',
                    durationMinutes: 25,
                  },
                  {
                    legId: `leg-${r2}-2`,
                    mode: 'bus',
                    routeId: r2,
                    routeShortName: route2?.shortName ?? r2,
                    fromStop: midStop.stopName,
                    toStop: toStop.stopName,
                    departureTime: 'Transfer',
                    arrivalTime: 'Scheduled',
                    durationMinutes: 25,
                  },
                ],
              });

              if (options.length >= 8) break outer;
            }
          }
        }
      }
    }
  }

  res.json(options);
}

app.get('/api/journeys', handleJourneyPlan);
app.get('/api/journeys/plan', handleJourneyPlan);

async function start() {
  app.listen(config.port, () => {
    console.log(`[ZTransit API] Listening on http://localhost:${config.port}`);
  });
  void gtfsStore.ensureLoaded();
}

if (!process.env.VERCEL) {
  void start();
}

export default app;
