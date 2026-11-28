// Supabase Edge Function: get-admin-data
// Authenticates admin token against unified `profiles` table and supplies aggregated stats
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest, sanitizeProfile } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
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

    if (auth.profile.role !== "super_admin" && auth.profile.role !== "admin") {
      return new Response(
        JSON.stringify({ success: false, error: "Forbidden: Administrator access required." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const [profilesRes, commutesRes, connectionsRes, vehiclesRes, contactsRes] = await Promise.all([
      supabaseAdmin.from("profiles").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("commutes").select("*, route_points(*)").order("created_at", { ascending: false }),
      supabaseAdmin.from("connection_requests").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("vehicles").select("*"),
      supabaseAdmin.from("contact_messages").select("*").order("created_at", { ascending: false }),
    ]);

    const profiles = profilesRes.data || [];
    const commutes = commutesRes.data || [];
    const connections = connectionsRes.data || [];
    const vehicles = vehiclesRes.data || [];
    const contacts = contactsRes.data || [];

    const commuters = profiles.map((p: any) => {
      const safe = sanitizeProfile(p) || {};
      const v = vehicles.find((veh: any) => veh.user_id === p.id);
      const userCommutes = commutes.filter((c: any) => c.user_id === p.id);
      return {
        ...safe,
        full_name: safe.full_name || "Commuter",
        city: safe.city || "Ahmedabad",
        area: safe.area || safe.home_locality || "Nikol",
        status: safe.status || "active",
        vehicle: v || null,
        commute_count: userCommutes.length,
      };
    });

    const stats = {
      totalUsers: profiles.length,
      activeCommutes: commutes.filter((c: any) => c.status === "active").length,
      totalRiders: commutes.filter((c: any) => c.commute_type === "rider").length,
      totalSeekers: commutes.filter((c: any) => c.commute_type === "seeker").length,
      totalConnections: connections.length,
      acceptedConnections: connections.filter((c: any) => c.status === "accepted").length,
      totalVehicles: vehicles.length,
      totalInquiries: contacts.length,
    };

    return new Response(
      JSON.stringify({
        success: true,
        stats,
        commuters,
        commutes,
        connections,
        vehicles,
        contacts,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to load admin data" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
