import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { getLocationCoords } from '../lib/geoUtils';

// Fix Leaflet Default Marker Icons in Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom Colored SVG Marker Factory
const createCustomIcon = (color, label) => {
  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 2px solid #ffffff;
        box-shadow: 0 0 12px ${color};
        display: flex;
        align-items: center;
        justify-content: center;
        color: #090d16;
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

export default function LeafletRouteMap({
  startLocation = 'Nikol',
  destLocation,
  destinationLocation,
  routePoints = [],
  height = '360px'
}) {
  const resolvedDest = destLocation || destinationLocation || 'Thaltej';
  const startCoord = getLocationCoords(startLocation);
  const destCoord = getLocationCoords(resolvedDest);

  // Build route polyline coordinates from Start -> Intermediate waypoints -> Destination
  const fullCoordinates = [
    [startCoord.lat, startCoord.lng],
    ...routePoints.map((p) => {
      const c = p.lat && p.lng ? { lat: Number(p.lat), lng: Number(p.lng) } : getLocationCoords(p.name);
      return [c.lat, c.lng];
    }),
    [destCoord.lat, destCoord.lng]
  ];

  // Center on midpoint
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

        {/* Start Point Marker */}
        <Marker position={[startCoord.lat, startCoord.lng]} icon={createCustomIcon('#10b981', 'S')}>
          <Popup>
            <div className="text-xs">
              <strong className="text-brand-400 block">Origin:</strong>
              {startLocation}
            </div>
          </Popup>
        </Marker>

        {/* Destination Marker */}
        <Marker position={[destCoord.lat, destCoord.lng]} icon={createCustomIcon('#f43f5e', 'E')}>
          <Popup>
            <div className="text-xs">
              <strong className="text-rose-400 block">Destination:</strong>
              {resolvedDest}
            </div>
          </Popup>
        </Marker>

        {/* Full Route Polyline */}
        <Polyline
          positions={fullCoordinates}
          pathOptions={{
            color: '#10b981',
            weight: 4,
            opacity: 0.85,
            dashArray: '8, 8'
          }}
        />
      </MapContainer>
    </div>
  );
}
