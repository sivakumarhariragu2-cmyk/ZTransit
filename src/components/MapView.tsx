import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Stop, Vehicle } from '../types';
import { CHENNAI_CENTER, CHENNAI_DEFAULT_ZOOM } from '../services/transitService';

interface MapViewProps {
  vehicles?: Vehicle[];
  stops?: Stop[];
  routePath?: [number, number][];
  selectedVehicleId?: string | null;
  onSelectVehicle?: (vehicle: Vehicle) => void;
  className?: string;
}

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export function MapView({
  vehicles = [],
  stops = [],
  routePath,
  selectedVehicleId,
  onSelectVehicle,
  className = 'h-[480px] w-full rounded-2xl',
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const vehicleMarkersRef = useRef<
    Map<string, { marker: maplibregl.Marker; el: HTMLButtonElement; vehicle: Vehicle }>
  >(new Map());
  const stopMarkersRef = useRef<maplibregl.Marker[]>([]);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const onSelectVehicleRef = useRef(onSelectVehicle);
  onSelectVehicleRef.current = onSelectVehicle;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: CHENNAI_CENTER,
      zoom: CHENNAI_DEFAULT_ZOOM,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    mapRef.current = map;

    return () => {
      popupRef.current?.remove();
      popupRef.current = null;
      vehicleMarkersRef.current.forEach((entry) => entry.marker.remove());
      vehicleMarkersRef.current.clear();
      stopMarkersRef.current.forEach((m) => m.remove());
      stopMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const nextIds = new Set(vehicles.map((v) => v.vehicleId));

    // Remove markers no longer in dataset
    vehicleMarkersRef.current.forEach((entry, id) => {
      if (!nextIds.has(id)) {
        entry.marker.remove();
        vehicleMarkersRef.current.delete(id);
      }
    });

    const selectVehicle = (vehicle: Vehicle) => {
      onSelectVehicleRef.current?.(vehicle);

      popupRef.current?.remove();
      const isGps = vehicle.locationSource === 'gps';
      const sourceLabel = isGps ? 'GPS Confirmed' : 'Estimated';
      const statusLabel = vehicle.status.replace(/_/g, ' ');
      const tripLine = vehicle.tripId
        ? `<div><span style="color:#64748b">Trip:</span> ${vehicle.tripId}</div>`
        : '';

      const popup = new maplibregl.Popup({ offset: 18, closeButton: true, maxWidth: '280px' })
        .setLngLat([vehicle.longitude, vehicle.latitude])
        .setHTML(
          `<div style="font-family:Inter,system-ui,sans-serif;font-size:12px;line-height:1.5;color:#0f172a;padding:2px 4px;">
            <div style="font-weight:700;font-size:13px;margin-bottom:4px;">Bus ${vehicle.routeShortName ?? vehicle.routeId} &middot; ${vehicle.vehicleId}</div>
            <div><span style="color:#64748b">Source:</span> <strong>${sourceLabel}</strong></div>
            <div><span style="color:#64748b">Status:</span> ${statusLabel}</div>
            ${tripLine}
            <div><span style="color:#64748b">Coords:</span> ${vehicle.latitude.toFixed(5)}, ${vehicle.longitude.toFixed(5)}</div>
            <div><span style="color:#64748b">Updated:</span> ${vehicle.lastUpdated}</div>
          </div>`
        )
        .addTo(map);
      popupRef.current = popup;
    };

    // Update existing markers in place, or create new ones
    vehicles.forEach((vehicle) => {
      const existing = vehicleMarkersRef.current.get(vehicle.vehicleId);
      if (existing) {
        existing.vehicle = vehicle;
        existing.marker.setLngLat([vehicle.longitude, vehicle.latitude]);
        if (vehicle.vehicleId === selectedVehicleId && popupRef.current) {
          popupRef.current.setLngLat([vehicle.longitude, vehicle.latitude]);
        }
        return;
      }

      const el = document.createElement('button');
      el.type = 'button';
      el.ariaLabel = `Bus ${vehicle.routeShortName ?? vehicle.routeId} (${vehicle.vehicleId})`;
      el.className =
        'group flex h-10 w-10 items-center justify-center bg-transparent p-0 cursor-pointer focus:outline-none';

      const badge = document.createElement('span');
      const isGps = vehicle.locationSource === 'gps';
      badge.className = [
        'flex h-7 w-7 items-center justify-center rounded-full border-2 text-[10px] font-bold text-white shadow-md transition-transform',
        isGps ? 'bg-emerald-600 border-white' : 'bg-amber-500 border-white',
        'group-hover:scale-110',
      ].join(' ');
      badge.textContent = vehicle.routeShortName ?? 'B';
      el.appendChild(badge);

      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const latest = vehicleMarkersRef.current.get(vehicle.vehicleId)?.vehicle ?? vehicle;
        selectVehicle(latest);
      });

      el.addEventListener('click', (e) => {
        e.stopPropagation();
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([vehicle.longitude, vehicle.latitude])
        .addTo(map);

      vehicleMarkersRef.current.set(vehicle.vehicleId, { marker, el, vehicle });
    });
  }, [vehicles, selectedVehicleId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    stopMarkersRef.current.forEach((m) => m.remove());
    stopMarkersRef.current = [];

    stops.forEach((stop) => {
      const el = document.createElement('div');
      el.className =
        'h-3 w-3 rounded-full border-2 border-teal-700 bg-white shadow-sm';
      el.title = stop.stopName;

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([stop.longitude, stop.latitude])
        .addTo(map);

      stopMarkersRef.current.push(marker);
    });
  }, [stops]);

  useEffect(() => {
    vehicleMarkersRef.current.forEach(({ el }, vehicleId) => {
      const isSelected = vehicleId === selectedVehicleId;
      el.style.zIndex = isSelected ? '20' : '';
      const badge = el.firstElementChild as HTMLElement | null;
      if (badge) {
        badge.classList.toggle('scale-125', isSelected);
        badge.classList.toggle('ring-4', isSelected);
        badge.classList.toggle('ring-teal-500/40', isSelected);
      }
    });
  }, [selectedVehicleId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateRouteLayer = () => {
      const sourceId = 'route-path';
      const layerId = 'route-path-line';

      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);

      if (!routePath || routePath.length < 2) return;

      map.addSource(sourceId, {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: routePath,
          },
        },
      });

      map.addLayer({
        id: layerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#0d9488',
          'line-width': 4,
        },
      });
    };

    if (map.isStyleLoaded()) {
      updateRouteLayer();
    } else {
      map.once('load', updateRouteLayer);
    }
  }, [routePath]);

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 ${className}`}
    />
  );
}
