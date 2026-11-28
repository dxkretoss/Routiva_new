// Supabase Edge Function: create-commute
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { commuteData } = body;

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

    if (!commuteData) {
      return new Response(
        JSON.stringify({ success: false, error: "commuteData is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = auth.profile.id;
    const { route_points, preferred_route_points, ...mainCommute } = commuteData;

    const { data: commute, error: commuteErr } = await supabaseAdmin
      .from("commutes")
      .insert({
        user_id: userId,
        ...mainCommute,
        status: "active",
      })
      .select()
      .single();

    if (commuteErr) throw commuteErr;

    if (route_points && route_points.length > 0) {
      const formattedPoints = route_points.map((pt: any, idx: number) => ({
        commute_id: commute.id,
        name: pt.name,
        sequence_order: idx + 1,
        latitude: pt.latitude || pt.lat || 0,
        longitude: pt.longitude || pt.lng || 0,
      }));
      await supabaseAdmin.from("route_points").insert(formattedPoints);
    }

    if (preferred_route_points && preferred_route_points.length > 0) {
      const formattedPreferred = preferred_route_points.map((pt: any, idx: number) => ({
        commute_id: commute.id,
        name: pt.name,
        address: pt.address || null,
        latitude: pt.latitude || pt.lat || 0,
        longitude: pt.longitude || pt.lng || 0,
        point_type: pt.point_type || "pickup",
        sequence_order: idx + 1,
      }));
      await supabaseAdmin.from("preferred_route_points").insert(formattedPreferred);
    }

    return new Response(
      JSON.stringify({ success: true, commute }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to create commute" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
