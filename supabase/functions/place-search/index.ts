// Supabase Edge Function: place-search
// Searches Google Places API (New) strictly bounded to Ahmedabad & Gandhinagar
// Falls back cleanly with empty array if GOOGLE_MAPS_API_KEY is not configured.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";

const BOUNDS = {
  low: { latitude: 22.88, longitude: 72.40 },
  high: { latitude: 23.32, longitude: 72.78 },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { query } = await req.json().catch(() => ({}));
    const raw = String(query || "").trim();

    if (raw.length < 2) {
      return new Response(
        JSON.stringify({ success: true, provider: "none", places: [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const googleApiKey =
      Deno.env.get("GOOGLE_MAPS_API_KEY") || Deno.env.get("GOOGLE_PLACES_API_KEY");

    if (!googleApiKey) {
      return new Response(
        JSON.stringify({ success: true, provider: "none", places: [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": googleApiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location",
      },
      body: JSON.stringify({
        textQuery: raw,
        pageSize: 10,
        regionCode: "IN",
        languageCode: "en",
        locationRestriction: {
          rectangle: BOUNDS,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("[place-search] Google Places API error:", response.status, errText);
      return new Response(
        JSON.stringify({ success: true, provider: "none", places: [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const places = (data.places || [])
      .filter((p: any) => p.displayName?.text && p.location)
      .map((p: any) => ({
        name: p.displayName.text,
        description: p.formattedAddress || "Ahmedabad / Gandhinagar",
        coords: {
          lat: Number(p.location.latitude),
          lng: Number(p.location.longitude),
        },
        source: "google",
      }));

    return new Response(
      JSON.stringify({ success: true, provider: "google", places }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: true, provider: "none", places: [], error: err.message }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
