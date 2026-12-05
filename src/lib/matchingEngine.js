// Routiva Deterministic Route Sequence & Favourite Area Matching Engine

import { calculateHaversineKm, parseTimeToMinutes, getLocationCoords } from './geoUtils.js';

function resolvePointCoord(pt) {
  const lat = pt?.latitude ?? pt?.lat;
  const lng = pt?.longitude ?? pt?.lng;
  if (lat !== undefined && lat !== null && lng !== undefined && lng !== null && Number(lat) !== 0 && Number(lng) !== 0) {
    return { lat: Number(lat), lng: Number(lng) };
  }
  return getLocationCoords(pt?.name);
}

/**
 * Validates whether a Seeker journey is compatible with a Rider's full sequenced route
 * OR either user's favourite / preferred nearby pickup & drop areas.
 */
export function evaluateRouteMatch(riderCommute, seekerCommute) {
  // 1. Check Active Status
  if (riderCommute.status !== 'active' || seekerCommute.status !== 'active') {
    return { isMatch: false, reason: 'Commute is paused or inactive' };
  }

  // 2. Check Available Seats
  if ((riderCommute.available_seats || 0) < (seekerCommute.available_seats || 1)) {
    return { isMatch: false, reason: 'Rider does not have enough available seats' };
  }

  // 3. Check Shared Days
  const riderDays = riderCommute.days || riderCommute.days_of_week || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const seekerDays = seekerCommute.days || seekerCommute.days_of_week || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const sharedDays = riderDays.filter((d) => seekerDays.includes(d));
  if (sharedDays.length === 0) {
    return { isMatch: false, reason: 'No overlapping commute days' };
  }

  // 4. Check Departure Time Compatibility
  const riderTimeMin = parseTimeToMinutes(riderCommute.departure_time || '8:30 AM');
  const seekerTimeMin = parseTimeToMinutes(seekerCommute.departure_time || '8:35 AM');
  const timeDelta = Math.abs(riderTimeMin - seekerTimeMin);
  const maxAllowedFlex = Math.max(riderCommute.flexibility_minutes || 15, seekerCommute.flexibility_minutes || 15);

  let returnTimeDelta = null;
  let returnTimeMatch = false;
  if (riderCommute.return_time && seekerCommute.return_time) {
    const rRet = parseTimeToMinutes(riderCommute.return_time);
    const sRet = parseTimeToMinutes(seekerCommute.return_time);
    returnTimeDelta = Math.abs(rRet - sRet);
    returnTimeMatch = returnTimeDelta <= maxAllowedFlex;
  }

  if (timeDelta > maxAllowedFlex) {
    return { isMatch: false, reason: `Departure time difference (${timeDelta}m) exceeds flexibility (${maxAllowedFlex}m)` };
  }

  // 5. Build Complete Rider Ordered Sequence
  const riderStartCoord = riderCommute.start_lat
    ? { lat: Number(riderCommute.start_lat), lng: Number(riderCommute.start_lng) }
    : getLocationCoords(riderCommute.start_location);
  const riderDestCoord = riderCommute.destination_lat
    ? { lat: Number(riderCommute.destination_lat), lng: Number(riderCommute.destination_lng) }
    : getLocationCoords(riderCommute.destination_location);

  const fullRiderSequence = [
    { name: riderCommute.start_location, ...riderStartCoord, seq: 0, isStart: true },
    ...(riderCommute.route_points || []).map((p, idx) => ({
      name: p.name,
      ...resolvePointCoord(p),
      seq: idx + 1
    })),
    {
      name: riderCommute.destination_location,
      ...riderDestCoord,
      seq: (riderCommute.route_points?.length || 0) + 1,
      isDest: true
    }
  ];

  // Rider favourite / preferred pickup & drop points
  const riderPrefPickups = (riderCommute.preferred_route_points || [])
    .filter((p) => p.point_type === 'pickup')
    .map((p) => ({ name: p.name, ...resolvePointCoord(p), seq: 0.5, isPreferred: true }));
  const riderPrefDrops = (riderCommute.preferred_route_points || [])
    .filter((p) => p.point_type === 'drop')
    .map((p) => ({ name: p.name, ...resolvePointCoord(p), seq: (riderCommute.route_points?.length || 0) + 0.5, isPreferred: true }));

  // Seeker start, destination, AND Seeker's favourite / preferred pickup & drop areas
  const seekerStartCoord = seekerCommute.start_lat
    ? { lat: Number(seekerCommute.start_lat), lng: Number(seekerCommute.start_lng) }
    : getLocationCoords(seekerCommute.start_location);
  const seekerDestCoord = seekerCommute.destination_lat
    ? { lat: Number(seekerCommute.destination_lat), lng: Number(seekerCommute.destination_lng) }
    : getLocationCoords(seekerCommute.destination_location);

  const seekerPickupCandidates = [
    { name: seekerCommute.start_location, ...seekerStartCoord, isPreferred: false },
    ...(seekerCommute.preferred_route_points || [])
      .filter((p) => p.point_type === 'pickup')
      .map((p) => ({ name: p.name, ...resolvePointCoord(p), isPreferred: true }))
  ];

  const seekerDropCandidates = [
    { name: seekerCommute.destination_location, ...seekerDestCoord, isPreferred: false },
    ...(seekerCommute.preferred_route_points || [])
      .filter((p) => p.point_type === 'drop')
      .map((p) => ({ name: p.name, ...resolvePointCoord(p), isPreferred: true }))
  ];

  // 6. Find Best Pickup Match (comparing Rider sequence + Rider fav pickups against Seeker start + Seeker fav pickups)
  const riderPickupPoints = [...fullRiderSequence, ...riderPrefPickups];
  let bestPickup = null;
  let minPickupDist = Infinity;
  let matchedByFavPickup = false;

  for (const rPt of riderPickupPoints) {
    for (const sPt of seekerPickupCandidates) {
      const sameName =
        rPt.name && sPt.name && rPt.name.trim().toLowerCase() === sPt.name.trim().toLowerCase();
      const dist = sameName ? 0 : calculateHaversineKm(rPt.lat, rPt.lng, sPt.lat, sPt.lng);
      if (dist < minPickupDist) {
        minPickupDist = dist;
        matchedByFavPickup = Boolean(rPt.isPreferred || sPt.isPreferred);
        bestPickup = {
          ...rPt,
          name: rPt.isPreferred ? rPt.name : sPt.isPreferred ? sPt.name : rPt.name,
          distanceKm: dist
        };
      }
    }
  }

  // 7. Find Best Drop Match (comparing Rider sequence + Rider fav drops against Seeker dest + Seeker fav drops)
  const riderDropPoints = [...fullRiderSequence, ...riderPrefDrops];
  let bestDrop = null;
  let minDropDist = Infinity;
  let matchedByFavDrop = false;

  for (const rPt of riderDropPoints) {
    for (const sPt of seekerDropCandidates) {
      const sameName =
        rPt.name && sPt.name && rPt.name.trim().toLowerCase() === sPt.name.trim().toLowerCase();
      const dist = sameName ? 0 : calculateHaversineKm(rPt.lat, rPt.lng, sPt.lat, sPt.lng);
      if (dist < minDropDist) {
        minDropDist = dist;
        matchedByFavDrop = Boolean(rPt.isPreferred || sPt.isPreferred);
        bestDrop = {
          ...rPt,
          name: rPt.isPreferred ? rPt.name : sPt.isPreferred ? sPt.name : rPt.name,
          distanceKm: dist
        };
      }
    }
  }

  // Check Radius limits
  const maxPickupRadius = Math.max(Number(riderCommute.max_pickup_km || 3.0), Number(seekerCommute.max_pickup_km || 3.0));
  const maxDropRadius = Math.max(Number(riderCommute.max_drop_km || 3.0), Number(seekerCommute.max_drop_km || 3.0));

  if (minPickupDist > maxPickupRadius) {
    return { isMatch: false, reason: `Pickup is ${minPickupDist.toFixed(1)}km away (max ${maxPickupRadius}km)` };
  }
  if (minDropDist > maxDropRadius) {
    return { isMatch: false, reason: `Drop is ${minDropDist.toFixed(1)}km away (max ${maxDropRadius}km)` };
  }

  // 8. DIRECTION / SEQUENCE VALIDATION:
  // Drop sequence MUST be greater than Pickup sequence
  if (bestPickup && bestDrop && bestPickup.seq >= bestDrop.seq) {
    return { isMatch: false, reason: 'Opposite travel direction: drop point occurs before pickup point on route' };
  }

  // 9. Calculate Match Score (0 to 100)
  let score = 98;
  score -= Math.min(20, minPickupDist * 4);
  score -= Math.min(20, minDropDist * 4);
  score -= Math.min(15, (timeDelta / (maxAllowedFlex || 1)) * 12);
  if (sharedDays.length < 5) score -= (5 - sharedDays.length) * 3;

  const finalScore = Math.max(60, Math.min(99, Math.round(score)));
  const favNote =
    matchedByFavPickup || matchedByFavDrop
      ? ' using your saved favourite pickup/drop areas'
      : '';

  return {
    isMatch: true,
    matchScore: finalScore,
    scoreBreakdown: {
      routeCompatibility: minPickupDist < 1.0 && minDropDist < 1.0 ? 'Excellent' : 'Good',
      pickupDistanceKm: Number(minPickupDist.toFixed(1)),
      dropDistanceKm: Number(minDropDist.toFixed(1)),
      pickupPointName: bestPickup?.name || seekerCommute.start_location,
      dropPointName: bestDrop?.name || seekerCommute.destination_location,
      matchedByFavoriteLocation: matchedByFavPickup || matchedByFavDrop,
      timeDeltaMinutes: timeDelta,
      returnTimeMatch,
      returnTimeDiffMinutes: returnTimeDelta,
      sharedDaysCount: sharedDays.length,
      sharedDaysList: sharedDays,
      availableSeats: riderCommute.available_seats || 1
    },
    explanation: `Matched because your journey from ${seekerCommute.start_location} to ${seekerCommute.destination_location} overlaps the Rider's route${favNote}${returnTimeMatch ? ' (morning + evening return match)' : ''}.`
  };
}
