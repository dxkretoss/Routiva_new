// Multi-Source Places, Streets, Societies & Landmarks Search strictly within Ahmedabad & Gandhinagar
import {
  AHMEDABAD_GANDHINAGAR_BOUNDS,
  AHMEDABAD_LOCATIONS,
  calculateHaversineKm,
  isInsideAhmedabadGandhinagar
} from './geoUtils.js';
import { invokeEdgeFunction } from './edgeFunctions.js';

function normalizeQuery(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\biscon\b/g, 'iskcon')
    .replace(/\bsg\b/g, 'sg highway')
    .trim();
}

export function getLocalLocationSuggestions(query = '', limit = 8) {
  const raw = String(query || '').trim().toLowerCase();
  const norm = normalizeQuery(query);
  const all = Object.keys(AHMEDABAD_LOCATIONS).map((key) => ({
    name: key,
    description: AHMEDABAD_LOCATIONS[key].label,
    coords: {
      lat: AHMEDABAD_LOCATIONS[key].lat,
      lng: AHMEDABAD_LOCATIONS[key].lng
    },
    source: 'local'
  }));

  if (!raw) return all;

  return all
    .filter((loc) => {
      const n = loc.name.toLowerCase();
      const d = loc.description.toLowerCase();
      return n.includes(raw) || d.includes(raw) || n.includes(norm) || d.includes(norm);
    })
    .slice(0, limit);
}

function formatNominatimResult(item) {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!isInsideAhmedabadGandhinagar(lat, lng)) return null;

  const addr = item.address || {};
  const primary =
    item.name ||
    addr.road ||
    addr.neighbourhood ||
    addr.residential ||
    addr.suburb ||
    (item.display_name ? item.display_name.split(',')[0].trim() : '');

  if (!primary) return null;

  const areaParts = [
    addr.road && addr.road !== primary ? addr.road : null,
    addr.neighbourhood || addr.residential || addr.suburb || addr.city_district,
    addr.city || addr.town || addr.state_district || 'Ahmedabad / Gandhinagar'
  ].filter(Boolean);

  const dedupParts = Array.from(new Set(areaParts));

  return {
    name: primary,
    description: dedupParts.join(', ') || item.display_name,
    coords: { lat, lng },
    source: 'osm'
  };
}

function formatPhotonResult(feature) {
  const coords = feature?.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  const [lng, lat] = coords;
  if (!isInsideAhmedabadGandhinagar(lat, lng)) return null;

  const props = feature.properties || {};
  const primary = props.name || props.street || props.locality || props.district || props.city;
  if (!primary) return null;

  const areaParts = [
    props.street && props.street !== primary ? props.street : null,
    props.locality || props.suburb || props.district,
    props.city || props.county
  ].filter(Boolean);

  const dedupParts = Array.from(new Set(areaParts));

  return {
    name: primary,
    description: dedupParts.join(', ') || 'Ahmedabad / Gandhinagar',
    coords: { lat, lng },
    source: 'photon'
  };
}

let googlePlacesAvailable = null;

/**
 * Searches Google Places (via server-side `place-search` Edge Function when configured),
 * local catalog, OpenStreetMap Nominatim, and Photon strictly inside Ahmedabad & Gandhinagar bounds.
 */
export async function searchAhmedabadGandhinagarPlaces(query, signal) {
  const raw = String(query || '').trim();
  const localMatches = getLocalLocationSuggestions(raw, 6);

  if (raw.length < 2) {
    return localMatches;
  }

  // 1. Try Google Places API via Supabase Edge Function only if available/untested
  if (googlePlacesAvailable !== false) {
    try {
      const googleRes = await invokeEdgeFunction('place-search', { query: raw });
      if (googleRes?.provider === 'google' && Array.isArray(googleRes.places) && googleRes.places.length > 0) {
        googlePlacesAvailable = true;
        const mergedGoogle = [...googleRes.places];
        for (const local of localMatches) {
          const exists = mergedGoogle.some(
            (g) => g.name.toLowerCase() === local.name.toLowerCase()
          );
          if (!exists) mergedGoogle.push(local);
        }
        return mergedGoogle.slice(0, 10);
      }
      if (googleRes?.provider === 'none') {
        googlePlacesAvailable = false;
      }
    } catch {
      googlePlacesAvailable = false;
    }
  }

  const { minLng, maxLat, maxLng, minLat } = AHMEDABAD_GANDHINAGAR_BOUNDS;
  const viewbox = `${minLng},${maxLat},${maxLng},${minLat}`; // left,top,right,bottom
  const bbox = `${minLng},${minLat},${maxLng},${maxLat}`; // minLon,minLat,maxLon,maxLat

  // 2. Fallback: Query Nominatim (strictly bounded to Ahmedabad + Gandhinagar) and Photon in parallel
  const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&bounded=1&viewbox=${viewbox}&countrycodes=in&limit=10&q=${encodeURIComponent(
    raw
  )}`;

  const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    raw
  )}&lat=23.06&lon=72.60&bbox=${bbox}&limit=10`;

  const hasCityWord = /\b(ahmedabad|gandhinagar)\b/i.test(raw);
  const nominatimCityUrl = hasCityWord
    ? null
    : `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&bounded=1&viewbox=${viewbox}&countrycodes=in&limit=8&q=${encodeURIComponent(
        `${raw}, Ahmedabad`
      )}`;

  const [nomRes, nomCityRes, photonRes] = await Promise.allSettled([
    fetch(nominatimUrl, { signal, headers: { 'Accept-Language': 'en' } }).then((r) => (r.ok ? r.json() : [])),
    nominatimCityUrl
      ? fetch(nominatimCityUrl, { signal, headers: { 'Accept-Language': 'en' } }).then((r) => (r.ok ? r.json() : []))
      : Promise.resolve([]),
    fetch(photonUrl, { signal }).then((r) => (r.ok ? r.json() : { features: [] }))
  ]);

  const remoteResults = [];

  if (nomRes.status === 'fulfilled' && Array.isArray(nomRes.value)) {
    for (const item of nomRes.value) {
      const formatted = formatNominatimResult(item);
      if (formatted) remoteResults.push(formatted);
    }
  }

  if (nomCityRes.status === 'fulfilled' && Array.isArray(nomCityRes.value)) {
    for (const item of nomCityRes.value) {
      const formatted = formatNominatimResult(item);
      if (formatted) remoteResults.push(formatted);
    }
  }

  if (photonRes.status === 'fulfilled' && Array.isArray(photonRes.value?.features)) {
    for (const feat of photonRes.value.features) {
      const formatted = formatPhotonResult(feat);
      if (formatted) remoteResults.push(formatted);
    }
  }

  // Merge and deduplicate while preserving order
  const merged = [...localMatches];
  for (const item of remoteResults) {
    const isDuplicate = merged.some((existing) => {
      const sameName = existing.name.toLowerCase() === item.name.toLowerCase();
      const closeCoords =
        existing.coords &&
        item.coords &&
        calculateHaversineKm(existing.coords.lat, existing.coords.lng, item.coords.lat, item.coords.lng) < 0.12;
      return sameName && closeCoords;
    });
    if (!isDuplicate) {
      merged.push(item);
    }
  }

  return merged.slice(0, 10);
}
