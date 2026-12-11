import path from 'node:path';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  gtfsDir: path.resolve(process.env.GTFS_DIR ?? path.join(process.cwd(), 'data', 'gtfs')),
  gtfsIndexPath: path.resolve(
    process.env.GTFS_INDEX_PATH ?? path.join(process.cwd(), 'data', 'gtfs-index.json.gz')
  ),
  gtfsUrl: process.env.GTFS_URL ?? 'https://maps.reclaim.city/gtfs/mtc.zip',
  rtStatusUrl: process.env.RT_STATUS_URL ?? 'https://maps.reclaim.city/mapsv2/rt/status.json',
  rtVehiclesUrl:
    process.env.RT_VEHICLES_URL ?? 'https://maps.reclaim.city/mapsv2/rt/vehicle_positions.json',
  rtTripUpdatesUrl:
    process.env.RT_TRIP_UPDATES_URL ?? 'https://maps.reclaim.city/mapsv2/rt/trip_updates.json',
  rtCacheTtlMs: Number(process.env.RT_CACHE_TTL_MS ?? 15000),
  fetchTimeoutMs: Number(process.env.FETCH_TIMEOUT_MS ?? 25000),
};
