// Supabase Edge Function: find-matches
// Authenticates request via token and executes multi-factor Route Overlap & Sequential Point Matching

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest } from "../_shared/auth.ts";
import { sanitizeCandidateVehicle } from "../_shared/vehicleValidation.ts";

function calculateHaversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(/\s+/);
  const time = parts[0] || "0:0";
  const modifier = parts[1] ? parts[1].toUpperCase() : null;
  let [hours, minutes] = time.split(":").map(Number);
  if (modifier) {
    if (modifier === "PM" && hours < 12) hours += 12;
    if (modifier === "AM" && hours === 12) hours = 0;
  }
  return (hours || 0) * 60 + (minutes || 0);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { commuteId } = body;

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const auth = await authenticateRequest(req, supabaseAdmin, body);
    if (!auth.authenticated) {
      return new Response(
        JSON.stringify({ success: false, unauthorized: true, error: auth.error }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = auth.profile.id;

    // 1. Fetch user's commute
    let myCommute = null;
    if (commuteId) {
      const { data, error: commuteErr } = await supabaseAdmin
        .from("commutes")
        .select("*, route_points(*), preferred_route_points(*)")
        .eq("id", commuteId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!commuteErr && data) myCommute = data;
    }

    if (!myCommute) {
      const { data, error: userCommuteErr } = await supabaseAdmin
        .from("commutes")
        .select("*, route_points(*), preferred_route_points(*)")
        .eq("user_id", userId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!userCommuteErr && data) myCommute = data;
    }

    if (!myCommute) {
      return new Response(
        JSON.stringify({ success: true, matches: [], message: "No active commute found" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const targetType = myCommute.commute_type === "rider" ? "seeker" : "rider";

    // 2. Fetch candidate commutes
    const { data: rawCandidates, error: candidateErr } = await supabaseAdmin
      .from("commutes")
      .select("*, route_points(*), preferred_route_points(*)")
      .eq("commute_type", targetType)
      .eq("status", "active")
      .neq("user_id", myCommute.user_id);

    if (candidateErr) throw candidateErr;

    const candidates = rawCandidates || [];
    const candUserIds = Array.from(new Set(candidates.map((c: any) => c.user_id).filter(Boolean)));

    // Fetch public commuter profile columns (never expose password_hash, otp_code, or auth_token)
    const profilesMap: Record<string, any> = {};
    const vehiclesMap: Record<string, any> = {};

    if (candUserIds.length > 0) {
      const [profilesRes, vehiclesRes] = await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select(
            "id, full_name, age, gender, occupation_type, profession, company_name, city, area, home_locality, work_locality, landmark, avatar_url, phone_verified, identity_verified, is_corporate_verified, is_verified, rating, trips_completed, role"
          )
          .in("id", candUserIds),
        supabaseAdmin.from("vehicles").select("*").in("user_id", candUserIds),
      ]);

      (profilesRes.data || []).forEach((p: any) => {
        profilesMap[p.id] = p;
      });

      (vehiclesRes.data || []).forEach((v: any) => {
        vehiclesMap[v.user_id] = v;
      });
    }

    const matches = [];

    for (const candidate of candidates) {
      const candProfile = profilesMap[candidate.user_id] || {
        full_name: "Verified Commuter",
        profession: "Corporate Professional",
        city: "Ahmedabad",
        rating: 5.0,
      };
      const candVehicle = sanitizeCandidateVehicle(vehiclesMap[candidate.user_id]);

      const riderCommute = myCommute.commute_type === "rider" ? myCommute : candidate;
      const seekerCommute = myCommute.commute_type === "seeker" ? myCommute : candidate;

      if ((riderCommute.available_seats || 0) < (seekerCommute.available_seats || 1)) {
        continue;
      }

      // Enforce verified-only preference if specified by either commuter
      const myVerified = Boolean(auth.profile.phone_verified || auth.profile.identity_verified || auth.profile.is_verified);
      const candVerified = Boolean(candProfile.phone_verified || candProfile.identity_verified || candProfile.is_verified);
      if (myCommute.verified_only && !candVerified) continue;
      if (candidate.verified_only && !myVerified) continue;

      // Enforce gender preference if specified by either commuter
      const myGender = String(auth.profile.gender || "").toLowerCase();
      const candGender = String(candProfile.gender || "").toLowerCase();
      const myPref = String(myCommute.gender_preference || "any").toLowerCase();
      const candPref = String(candidate.gender_preference || "any").toLowerCase();
      if (myPref === "female_only" && candGender && candGender !== "female") continue;
      if (candPref === "female_only" && myGender && myGender !== "female") continue;
      if (myPref === "same_gender" && myGender && candGender && myGender !== candGender) continue;
      if (candPref === "same_gender" && myGender && candGender && myGender !== candGender) continue;

      // Enforce occupation background preference if specified by either commuter
      const myOcc = String(auth.profile.occupation_type || "").toLowerCase();
      const candOcc = String(candProfile.occupation_type || "").toLowerCase();
      const myOccPref = String(myCommute.occupation_preference || "any").toLowerCase();
      const candOccPref = String(candidate.occupation_preference || "any").toLowerCase();
      if (myOccPref !== "any" && candOcc && !candOcc.includes(myOccPref)) continue;
      if (candOccPref !== "any" && myOcc && !myOcc.includes(candOccPref)) continue;

      const sharedDays = (myCommute.days || myCommute.days_of_week || []).filter((d: string) =>
        (candidate.days || candidate.days_of_week || []).includes(d)
      );
      if (sharedDays.length === 0) continue;

      const myMinutes = parseTimeToMinutes(myCommute.departure_time);
      const candMinutes = parseTimeToMinutes(candidate.departure_time);
      const timeDiff = Math.abs(myMinutes - candMinutes);
      const maxFlex = Math.max(myCommute.flexibility_minutes || 15, candidate.flexibility_minutes || 15);
      if (timeDiff > maxFlex) continue;

      // Optional evening return trip compatibility
      let returnTimeDiff: number | null = null;
      let returnTimeMatch = false;
      if (myCommute.return_time && candidate.return_time) {
        const myRetMin = parseTimeToMinutes(myCommute.return_time);
        const candRetMin = parseTimeToMinutes(candidate.return_time);
        returnTimeDiff = Math.abs(myRetMin - candRetMin);
        returnTimeMatch = returnTimeDiff <= maxFlex;
      }

      const riderRouteLen = (riderCommute.route_points || []).length;
      const riderPoints = [
        { name: riderCommute.start_location, lat: Number(riderCommute.start_lat), lng: Number(riderCommute.start_lng), seq: 0, isPreferred: false },
        ...(riderCommute.route_points || [])
          .sort((a: any, b: any) => (a.sequence_order || 0) - (b.sequence_order || 0))
          .map((p: any, idx: number) => ({ name: p.name, lat: Number(p.latitude || p.lat), lng: Number(p.longitude || p.lng), seq: idx + 1, isPreferred: false })),
        { name: riderCommute.destination_location, lat: Number(riderCommute.destination_lat), lng: Number(riderCommute.destination_lng), seq: riderRouteLen + 1, isPreferred: false },
      ];

      const riderPrefPickups = (riderCommute.preferred_route_points || [])
        .filter((p: any) => p.point_type === "pickup")
        .map((p: any) => ({ name: p.name, lat: Number(p.latitude ?? p.lat), lng: Number(p.longitude ?? p.lng), seq: 0.5, isPreferred: true }));

      const riderPrefDrops = (riderCommute.preferred_route_points || [])
        .filter((p: any) => p.point_type === "drop")
        .map((p: any) => ({ name: p.name, lat: Number(p.latitude ?? p.lat), lng: Number(p.longitude ?? p.lng), seq: riderRouteLen + 0.5, isPreferred: true }));

      const seekerPickupCandidates = [
        { name: seekerCommute.start_location, lat: Number(seekerCommute.start_lat), lng: Number(seekerCommute.start_lng), isPreferred: false },
        ...(seekerCommute.preferred_route_points || [])
          .filter((p: any) => p.point_type === "pickup")
          .map((p: any) => ({ name: p.name, lat: Number(p.latitude ?? p.lat), lng: Number(p.longitude ?? p.lng), isPreferred: true })),
      ];

      const seekerDropCandidates = [
        { name: seekerCommute.destination_location, lat: Number(seekerCommute.destination_lat), lng: Number(seekerCommute.destination_lng), isPreferred: false },
        ...(seekerCommute.preferred_route_points || [])
          .filter((p: any) => p.point_type === "drop")
          .map((p: any) => ({ name: p.name, lat: Number(p.latitude ?? p.lat), lng: Number(p.longitude ?? p.lng), isPreferred: true })),
      ];

      let bestPickupPoint: any = null;
      let minPickupDist = Infinity;
      let matchedByFavPickup = false;
      for (const rp of [...riderPoints, ...riderPrefPickups]) {
        for (const sp of seekerPickupCandidates) {
          const sameName = rp.name && sp.name && rp.name.trim().toLowerCase() === sp.name.trim().toLowerCase();
          const d = sameName ? 0 : calculateHaversineKm(rp.lat, rp.lng, sp.lat, sp.lng);
          if (d < minPickupDist) {
            minPickupDist = d;
            matchedByFavPickup = Boolean(rp.isPreferred || sp.isPreferred);
            bestPickupPoint = { ...rp, name: rp.isPreferred ? rp.name : sp.isPreferred ? sp.name : rp.name };
          }
        }
      }

      let bestDropPoint: any = null;
      let minDropDist = Infinity;
      let matchedByFavDrop = false;
      for (const rp of [...riderPoints, ...riderPrefDrops]) {
        for (const sp of seekerDropCandidates) {
          const sameName = rp.name && sp.name && rp.name.trim().toLowerCase() === sp.name.trim().toLowerCase();
          const d = sameName ? 0 : calculateHaversineKm(rp.lat, rp.lng, sp.lat, sp.lng);
          if (d < minDropDist) {
            minDropDist = d;
            matchedByFavDrop = Boolean(rp.isPreferred || sp.isPreferred);
            bestDropPoint = { ...rp, name: rp.isPreferred ? rp.name : sp.isPreferred ? sp.name : rp.name };
          }
        }
      }

      const maxAllowedPickup = Math.max(Number(myCommute.max_pickup_km) || 3.0, Number(candidate.max_pickup_km) || 3.0);
      const maxAllowedDrop = Math.max(Number(myCommute.max_drop_km) || 3.0, Number(candidate.max_drop_km) || 3.0);

      if (minPickupDist > maxAllowedPickup || minDropDist > maxAllowedDrop) {
        continue;
      }

      if (bestPickupPoint && bestDropPoint && bestPickupPoint.seq >= bestDropPoint.seq) {
        continue;
      }

      const distScore = Math.max(0, 100 - (minPickupDist + minDropDist) * 12);
      const morningTimeScore = Math.max(0, 100 - (timeDiff / maxFlex) * 30);
      const timeScore =
        returnTimeDiff !== null
          ? Math.round(morningTimeScore * 0.7 + Math.max(0, 100 - (returnTimeDiff / Math.max(maxFlex, 15)) * 30) * 0.3)
          : morningTimeScore;
      const myDaysCount = (myCommute.days || myCommute.days_of_week || []).length || 1;
      const daysScore = (sharedDays.length / myDaysCount) * 100;

      // Cost / budget alignment score (both Rider ask & Seeker budget)
      const riderPrice = riderCommute.contribution_type === "free" ? 0 : Number(riderCommute.contribution_amount || 0);
      const seekerBudget = seekerCommute.contribution_type === "free" ? 0 : Number(seekerCommute.contribution_amount || 0);
      let costScore = 100;
      if (riderPrice > 0 && seekerBudget > 0 && riderPrice > seekerBudget) {
        const overRatio = (riderPrice - seekerBudget) / Math.max(seekerBudget, 1);
        costScore = Math.max(40, Math.round(100 - overRatio * 45));
      } else if (riderPrice > 0 && seekerCommute.contribution_type === "free") {
        costScore = 55;
      }

      const overallScore = Math.min(
        99,
        Math.round(distScore * 0.40 + timeScore * 0.30 + daysScore * 0.15 + costScore * 0.15)
      );
      const favNote = matchedByFavPickup || matchedByFavDrop ? " using your saved favourite pickup/drop areas" : "";

      matches.push({
        candidate_commute_id: candidate.id,
        candidateCommute: candidate,
        user_id: candidate.user_id,
        commute_type: candidate.commute_type,
        start_location: candidate.start_location,
        destination_location: candidate.destination_location,
        departure_time: candidate.departure_time,
        days: candidate.days,
        contribution_amount: candidate.contribution_amount,
        available_seats: candidate.available_seats,
        match_score: overallScore,
        matchScore: overallScore,
        pickup_point: bestPickupPoint?.name || candidate.start_location,
        drop_point: bestDropPoint?.name || candidate.destination_location,
        pickup_distance_km: Math.round(minPickupDist * 10) / 10,
        drop_distance_km: Math.round(minDropDist * 10) / 10,
        time_difference_minutes: timeDiff,
        shared_days: sharedDays,
        scoreBreakdown: {
          routeCompatibility: minPickupDist < 1.0 && minDropDist < 1.0 ? "Excellent" : "Good",
          pickupDistanceKm: Math.round(minPickupDist * 10) / 10,
          dropDistanceKm: Math.round(minDropDist * 10) / 10,
          pickupPointName: bestPickupPoint?.name || candidate.start_location,
          dropPointName: bestDropPoint?.name || candidate.destination_location,
          matchedByFavoriteLocation: matchedByFavPickup || matchedByFavDrop,
          timeDeltaMinutes: timeDiff,
          returnTimeMatch,
          returnTimeDiffMinutes: returnTimeDiff,
          sharedDaysCount: sharedDays.length,
        },
        return_time: candidate.return_time || null,
        explanation: `Matched because your journey overlaps the Rider's route${favNote}${returnTimeMatch ? " (morning + evening return match)" : ""}.`,
        profile: candProfile,
        vehicle: candVehicle,
      });
    }

    matches.sort((a, b) => b.match_score - a.match_score);

    return new Response(
      JSON.stringify({ success: true, matches }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
