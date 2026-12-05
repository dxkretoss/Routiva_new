// Supabase Edge Function: update-commute
// Authenticates token, validates inputs & vehicle seat limits, and updates commute + route points for owner

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest } from "../_shared/auth.ts";
import { TWO_WHEELER_TYPES } from "../_shared/vehicleValidation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { commuteId, commuteData } = body;

    if (!commuteId || !commuteData) {
      return new Response(
        JSON.stringify({ success: false, error: "commuteId and commuteData are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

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

    // Verify ownership
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("commutes")
      .select("id, user_id, commute_type")
      .eq("id", commuteId)
      .eq("user_id", userId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existing) {
      return new Response(
        JSON.stringify({ success: false, error: "Commute not found or permission denied." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { route_points, preferred_route_points, ...mainCommute } = commuteData;
    const commuteType = mainCommute.commute_type || existing.commute_type;

    const contributionType = mainCommute.contribution_type || "petrol_split";
    if (!["free", "petrol_split", "fixed_daily"].includes(contributionType)) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid contribution type selected." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const contributionAmount =
      contributionType === "free" ? 0 : Math.round(Number(mainCommute.contribution_amount) || 0);
    if (contributionType !== "free" && (contributionAmount < 1 || contributionAmount > 2000)) {
      return new Response(
        JSON.stringify({ success: false, error: "Daily contribution amount must be between ₹1 and ₹2,000." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let validatedSeats = Number(mainCommute.available_seats) || 1;
    if (commuteType === "rider") {
      const { data: userVehicle } = await supabaseAdmin
        .from("vehicles")
        .select("vehicle_type, available_seats")
        .eq("user_id", userId)
        .maybeSingle();

      if (userVehicle && TWO_WHEELER_TYPES.has(String(userVehicle.vehicle_type).toLowerCase())) {
        if (validatedSeats > 1) {
          return new Response(
            JSON.stringify({ success: false, error: "Two-wheelers (Bike / Scooter) cannot offer more than 1 pillion seat." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        validatedSeats = 1;
      } else {
        const maxSeats = Math.min(Math.max(Number(userVehicle?.available_seats) || 6, 1), 6);
        if (!Number.isInteger(validatedSeats) || validatedSeats < 1 || validatedSeats > maxSeats) {
          return new Response(
            JSON.stringify({ success: false, error: `Available seats must be between 1 and ${maxSeats} for your registered vehicle.` }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    } else {
      if (!Number.isInteger(validatedSeats) || validatedSeats < 1 || validatedSeats > 4) {
        return new Response(
          JSON.stringify({ success: false, error: "Seats needed must be between 1 and 4." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const updateFields: Record<string, any> = {
      start_location: mainCommute.start_location,
      start_lat: mainCommute.start_lat,
      start_lng: mainCommute.start_lng,
      destination_location: mainCommute.destination_location,
      destination_lat: mainCommute.destination_lat,
      destination_lng: mainCommute.destination_lng,
      days: mainCommute.days,
      departure_time: mainCommute.departure_time,
      flexibility_minutes: mainCommute.flexibility_minutes ?? 15,
      return_time: mainCommute.return_time || null,
      verified_only: Boolean(mainCommute.verified_only),
      gender_preference: mainCommute.gender_preference || "any",
      occupation_preference: mainCommute.occupation_preference || "any",
      max_pickup_km: mainCommute.max_pickup_km ?? 2.5,
      max_drop_km: mainCommute.max_drop_km ?? 2.5,
      contribution_type: contributionType,
      contribution_amount: contributionAmount,
      available_seats: validatedSeats,
      updated_at: new Date().toISOString(),
    };

    const { error: updateErr } = await supabaseAdmin
      .from("commutes")
      .update(updateFields)
      .eq("id", commuteId)
      .eq("user_id", userId);

    if (updateErr) throw updateErr;

    // Replace route_points
    const { error: delRpErr } = await supabaseAdmin.from("route_points").delete().eq("commute_id", commuteId);
    if (delRpErr) throw delRpErr;

    if (Array.isArray(route_points) && route_points.length > 0) {
      const formattedPoints = route_points.map((pt: any, idx: number) => ({
        commute_id: commuteId,
        name: pt.name,
        sequence_order: idx + 1,
        latitude: Number(pt.latitude ?? pt.lat ?? 0),
        longitude: Number(pt.longitude ?? pt.lng ?? 0),
      }));
      const { error: insRpErr } = await supabaseAdmin.from("route_points").insert(formattedPoints);
      if (insRpErr) throw insRpErr;
    }

    // Replace preferred_route_points
    const { error: delPrefErr } = await supabaseAdmin
      .from("preferred_route_points")
      .delete()
      .eq("commute_id", commuteId);
    if (delPrefErr) throw delPrefErr;

    if (Array.isArray(preferred_route_points) && preferred_route_points.length > 0) {
      const formattedPreferred = preferred_route_points.map((pt: any, idx: number) => ({
        commute_id: commuteId,
        name: pt.name,
        address: pt.address || null,
        latitude: Number(pt.latitude ?? pt.lat ?? 0),
        longitude: Number(pt.longitude ?? pt.lng ?? 0),
        point_type: String(pt.point_type || "pickup").toLowerCase() === "drop" ? "drop" : "pickup",
        sequence_order: idx + 1,
      }));
      const { error: insPrefErr } = await supabaseAdmin
        .from("preferred_route_points")
        .insert(formattedPreferred);

      if (insPrefErr) {
        const minimalPreferred = preferred_route_points.map((pt: any) => ({
          commute_id: commuteId,
          name: pt.name,
          latitude: Number(pt.latitude ?? pt.lat ?? 0),
          longitude: Number(pt.longitude ?? pt.lng ?? 0),
          point_type: String(pt.point_type || "pickup").toLowerCase() === "drop" ? "drop" : "pickup",
        }));
        const { error: retryPrefErr } = await supabaseAdmin
          .from("preferred_route_points")
          .insert(minimalPreferred);
        if (retryPrefErr) throw retryPrefErr;
      }
    }

    const { data: fullCommute } = await supabaseAdmin
      .from("commutes")
      .select("*, route_points(*), preferred_route_points(*)")
      .eq("id", commuteId)
      .single();

    return new Response(
      JSON.stringify({ success: true, commute: fullCommute }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to update commute" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
