import type {
  ArrivalPrediction,
  JourneyOption,
  JourneySearchParams,
  Route,
  Stop,
  Vehicle,
} from '../types';
import { apiGet } from './apiClient';

export const CHENNAI_CENTER: [number, number] = [80.2707, 13.0827];
export const CHENNAI_DEFAULT_ZOOM = 12;

export const transitService = {
  getVehicles(routeId?: string, signal?: AbortSignal): Promise<Vehicle[]> {
    const query = routeId ? `?routeId=${encodeURIComponent(routeId)}` : '';
    return apiGet<Vehicle[]>(`/vehicles${query}`, signal);
  },

  getRoutes(query?: string, signal?: AbortSignal): Promise<Route[]> {
    const qs = query ? `?q=${encodeURIComponent(query)}` : '';
    return apiGet<Route[]>(`/routes${qs}`, signal);
  },

  getRouteById(routeId: string, signal?: AbortSignal): Promise<Route> {
    return apiGet<Route>(`/routes/${encodeURIComponent(routeId)}`, signal);
  },

  getRouteArrivals(
    routeId: string,
    signal?: AbortSignal
  ): Promise<{ routeId: string; activeTripId: string | null; predictions: ArrivalPrediction[] }> {
    return apiGet<{
      routeId: string;
      activeTripId: string | null;
      predictions: ArrivalPrediction[];
    }>(`/routes/${encodeURIComponent(routeId)}/arrivals`, signal);
  },

  getStops(query?: string, signal?: AbortSignal): Promise<Stop[]> {
    const qs = query ? `?q=${encodeURIComponent(query)}` : '';
    return apiGet<Stop[]>(`/stops${qs}`, signal);
  },

  getStopById(stopId: string, signal?: AbortSignal): Promise<Stop> {
    return apiGet<Stop>(`/stops/${encodeURIComponent(stopId)}`, signal);
  },

  getStopArrivals(stopId: string, signal?: AbortSignal): Promise<ArrivalPrediction[]> {
    return apiGet<ArrivalPrediction[]>(
      `/stops/${encodeURIComponent(stopId)}/arrivals`,
      signal
    );
  },

  getSchedules(routeId?: string, stopId?: string, signal?: AbortSignal): Promise<ArrivalPrediction[]> {
    const params = new URLSearchParams();
    if (routeId) params.set('routeId', routeId);
    if (stopId) params.set('stopId', stopId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiGet<ArrivalPrediction[]>(`/schedules${qs}`, signal);
  },

  planJourney(params: JourneySearchParams, signal?: AbortSignal): Promise<JourneyOption[]> {
    const search = new URLSearchParams({
      from: params.from,
      to: params.to,
    });
    if (params.departureTime) {
      search.set('departureTime', params.departureTime);
    }
    return apiGet<JourneyOption[]>(`/journeys/plan?${search.toString()}`, signal);
  },
};
