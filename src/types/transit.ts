export type LocationSource = 'gps' | 'estimated';

export type VehicleTrackingStatus =
  | 'in_transit'
  | 'stopped_at'
  | 'incoming_at'
  | 'offline'
  | 'unknown';

export interface Vehicle {
  vehicleId: string;
  routeId: string;
  routeShortName?: string;
  tripId?: string;
  latitude: number;
  longitude: number;
  bearing?: number;
  speedKmh?: number;
  lastUpdated: string;
  locationSource: LocationSource;
  status: VehicleTrackingStatus;
  currentStopName?: string;
}

export interface Stop {
  stopId: string;
  stopCode?: string;
  stopName: string;
  latitude: number;
  longitude: number;
  zoneId?: string;
  wheelchairBoarding?: boolean;
  routes?: string[];
}

export interface Route {
  routeId: string;
  shortName: string;
  longName: string;
  description?: string;
  routeType: 'bus';
  color?: string;
  textColor?: string;
  origin?: string;
  destination?: string;
  stops?: Stop[];
  path?: [number, number][];
}

export interface Trip {
  tripId: string;
  routeId: string;
  serviceId: string;
  headsign?: string;
  directionId?: 0 | 1;
  shapeId?: string;
}

export interface ArrivalPrediction {
  predictionId: string;
  tripId: string;
  routeId: string;
  routeShortName: string;
  headsign?: string;
  stopId: string;
  stopName: string;
  vehicleId?: string;
  scheduledTime: string;
  predictedTime?: string;
  delayMinutes?: number;
  isPredicted: boolean;
  status: 'on_time' | 'delayed' | 'early' | 'scheduled';
}

export interface JourneyLeg {
  legId: string;
  mode: 'bus' | 'walk';
  routeId?: string;
  routeShortName?: string;
  fromStop: string;
  toStop: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  stopsCount?: number;
}

export interface JourneyOption {
  journeyId: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  totalDurationMinutes: number;
  transfers: number;
  legs: JourneyLeg[];
}

export interface JourneySearchParams {
  from: string;
  to: string;
  departureTime?: string;
}
