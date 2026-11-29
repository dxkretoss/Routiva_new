import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { getLocationCoords, parseTimeToMinutes } from '../lib/geoUtils';

/**
 * Estimates realistic urban Ahmedabad/Gandhinagar driving duration (in minutes)
 * from road distance, intermediate stops, and departure time-of-day.
 * Public OSRM assumes idealized ~52 km/h free-flow speed and underestimates city traffic.
 */
function estimateUrbanDurationMin(distanceKm, osrmSeconds, stopCount = 0, departureTime = '8:30 AM') {
  const minsFromMidnight = parseTimeToMinutes(departureTime);
  const isPeakMorning = minsFromMidnight >= 8 * 60 && minsFromMidnight <= 11 * 60;
  const isPeakEvening = minsFromMidnight >= 17 * 60 && minsFromMidnight <= 20 * 60 + 30;
  const isPeak = isPeakMorning || isPeakEvening;

  // Urban corridor speed (~23 km/h peak, ~28 km/h off-peak) + highway blend beyond 16 km
  const citySpeedKmh = isPeak ? 23 : 28;
  const highwaySpeedKmh = isPeak ? 36 : 42;

  const citySegmentKm = Math.min(distanceKm, 16);
  const outerSegmentKm = Math.max(0, distanceKm - 16);

  const drivingMinutes = (citySegmentKm / citySpeedKmh + outerSegmentKm / highwaySpeedKmh) * 60;
  const stopPenaltyMinutes = stopCount * 2;
  const osrmFloorMinutes = Math.round((osrmSeconds / 60) * (isPeak ? 1.85 : 1.5));

  return Math.max(2, Math.round(Math.max(drivingMinutes, osrmFloorMinutes) + stopPenaltyMinutes));
}

// Fix Leaflet Default Marker Icons in Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom Colored Marker Factory
const createCustomIcon = (color, label, textColor = '#ffffff') => {
  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 2px solid #ffffff;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
        display: flex;
        align-items: center;
        justify-content: center;
        color: ${textColor};
        font-weight: 800;
        font-size: 11px;
      ">
        ${label}
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14]
  });
};

function FitRouteBounds({ coordinates, maxZoom = 13 }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
      if (!coordinates || coordinates.length < 2) return;
      const bounds = L.latLngBounds(coordinates);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [44, 44], maxZoom });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [map, coordinates, maxZoom]);

  return null;
}

export default function LeafletRouteMap({
  startLocation = 'Nikol',
  destLocation,
  destinationLocation,
  routePoints = [],
  preferredPickups = [],
  preferredDrops = [],
  departureTime = '8:30 AM',
  height = '360px',
  showStopLabels = false,
  onRouteSummary
}) {
  const resolvedDest = destLocation || destinationLocation || 'Thaltej';
  const startLabel =
    typeof startLocation === 'object'
      ? startLocation?.name || startLocation?.label || 'Origin'
      : String(startLocation || 'Nikol');
  const destLabel =
    typeof resolvedDest === 'object'
      ? resolvedDest?.name || resolvedDest?.label || 'Destination'
      : String(resolvedDest || 'Thaltej');
  const startCoord = getLocationCoords(startLocation);
  const destCoord = getLocationCoords(resolvedDest);

  const [roadCoordinates, setRoadCoordinates] = useState(null);

  const resolvedStops = useMemo(
    () =>
      (routePoints || []).map((p, idx) => {
        const lat = p.lat ?? p.latitude;
        const lng = p.lng ?? p.longitude;
        const coord = lat && lng ? { lat: Number(lat), lng: Number(lng) } : getLocationCoords(p.name);
        return {
          ...p,
          lat: coord.lat,
          lng: coord.lng,
          seq: idx + 1
        };
      }),
    [routePoints]
  );

  const resolvedPickups = useMemo(
    () =>
      (preferredPickups || []).map((p) => {
        const lat = p.lat ?? p.latitude;
        const lng = p.lng ?? p.longitude;
        const coord = lat && lng ? { lat: Number(lat), lng: Number(lng) } : getLocationCoords(p.name);
        return { ...p, lat: coord.lat, lng: coord.lng };
      }),
    [preferredPickups]
  );

  const resolvedDrops = useMemo(
    () =>
      (preferredDrops || []).map((p) => {
        const lat = p.lat ?? p.latitude;
        const lng = p.lng ?? p.longitude;
        const coord = lat && lng ? { lat: Number(lat), lng: Number(lng) } : getLocationCoords(p.name);
        return { ...p, lat: coord.lat, lng: coord.lng };
      }),
    [preferredDrops]
  );

  // Waypoint coordinates: Origin -> Added Stops -> Destination
  const waypointCoordinates = useMemo(
    () => [
      [startCoord.lat, startCoord.lng],
      ...resolvedStops.map((s) => [s.lat, s.lng]),
      [destCoord.lat, destCoord.lng]
    ],
    [startCoord.lat, startCoord.lng, destCoord.lat, destCoord.lng, resolvedStops]
  );

  const waypointKey = useMemo(
    () => waypointCoordinates.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(';'),
    [waypointCoordinates]
  );

  // Fetch road-following geometry via OSRM with graceful fallback to waypoint polyline
  useEffect(() => {
    if (waypointCoordinates.length < 2) {
      setRoadCoordinates(null);
      return;
    }

    const controller = new AbortController();
    const osrmCoords = waypointCoordinates.map(([lat, lng]) => `${lng},${lat}`).join(';');

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${osrmCoords}?overview=full&geometries=geojson`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('OSRM routing unavailable');
        const data = await res.json();
        const route = data?.routes?.[0];
        if (route?.geometry?.coordinates?.length) {
          const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          const distanceKm = Number((route.distance / 1000).toFixed(1));
          const durationMin = estimateUrbanDurationMin(
            distanceKm,
            route.duration || 0,
            resolvedStops.length,
            departureTime
          );
          setRoadCoordinates(coords);
          if (onRouteSummary) {
            onRouteSummary({
              distanceKm,
              durationMin
            });
          }
          return;
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
      setRoadCoordinates(null);
      if (onRouteSummary) onRouteSummary(null);
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [waypointKey, departureTime, resolvedStops.length]);

  const activePolyline = roadCoordinates && roadCoordinates.length > 1 ? roadCoordinates : waypointCoordinates;

  const centerLat = (startCoord.lat + destCoord.lat) / 2;
  const centerLng = (startCoord.lng + destCoord.lng) / 2;

  return (
    <div style={{ height }} className="w-full rounded-2xl overflow-hidden border border-dark-border relative z-0">
      <MapContainer
        center={[centerLat || 23.0450, centerLng || 72.5800]}
        zoom={12}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitRouteBounds coordinates={activePolyline} maxZoom={showStopLabels ? 14 : 13} />

        {/* Road Route Casing + Primary Line */}
        <Polyline
          positions={activePolyline}
          pathOptions={{
            color: '#065f46',
            weight: 7,
            opacity: 0.22
          }}
        />
        <Polyline
          positions={activePolyline}
          pathOptions={{
            color: '#10b981',
            weight: 4,
            opacity: 0.92,
            dashArray: roadCoordinates ? undefined : '8, 8'
          }}
        />

        {/* Origin Marker */}
        <Marker position={[startCoord.lat, startCoord.lng]} icon={createCustomIcon('#10b981', 'S', '#ffffff')}>
          {showStopLabels && (
            <Tooltip permanent direction="top" offset={[0, -14]}>
              <span className="text-[11px] font-bold text-emerald-700">Start: {startLabel}</span>
            </Tooltip>
          )}
          <Popup>
            <div className="text-xs">
              <strong className="text-emerald-600 block">Origin:</strong>
              {startLabel}
            </div>
          </Popup>
        </Marker>

        {/* User-Added Intermediate Stop Markers */}
        {resolvedStops.map((pt) => (
          <Marker
            key={`stop_${pt.name}_${pt.seq}`}
            position={[pt.lat, pt.lng]}
            icon={createCustomIcon('#f97316', pt.seq, '#ffffff')}
          >
            {showStopLabels && (
              <Tooltip permanent direction="top" offset={[0, -14]}>
                <span className="text-[11px] font-bold text-orange-700">{pt.seq}. {pt.name}</span>
              </Tooltip>
            )}
            <Popup>
              <div className="text-xs">
                <strong className="text-orange-600 block">Stop #{pt.seq}:</strong>
                {pt.name}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Preferred Pickup Markers (shown when added in Step 3) */}
        {resolvedPickups.map((p, idx) => (
          <Marker
            key={`pickup_${p.name}_${idx}`}
            position={[p.lat, p.lng]}
            icon={createCustomIcon('#f59e0b', 'P', '#ffffff')}
          >
            <Popup>
              <div className="text-xs">
                <strong className="text-amber-600 block">Preferred Pickup:</strong>
                {p.name}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Preferred Drop Markers (shown when added in Step 3) */}
        {resolvedDrops.map((p, idx) => (
          <Marker
            key={`drop_${p.name}_${idx}`}
            position={[p.lat, p.lng]}
            icon={createCustomIcon('#0284c7', 'D', '#ffffff')}
          >
            <Popup>
              <div className="text-xs">
                <strong className="text-sky-600 block">Preferred Drop:</strong>
                {p.name}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Destination Marker */}
        <Marker position={[destCoord.lat, destCoord.lng]} icon={createCustomIcon('#f43f5e', 'E', '#ffffff')}>
          {showStopLabels && (
            <Tooltip permanent direction="top" offset={[0, -14]}>
              <span className="text-[11px] font-bold text-rose-700">End: {destLabel}</span>
            </Tooltip>
          )}
          <Popup>
            <div className="text-xs">
              <strong className="text-rose-600 block">Destination:</strong>
              {destLabel}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}
