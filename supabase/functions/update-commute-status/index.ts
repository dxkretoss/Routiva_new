// Supabase Edge Function: update-commute-status
// Authenticates token and toggles commute status ('active' | 'paused' | 'completed') for the owner

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest } from "../_shared/auth.ts";

const ALLOWED_STATUSES = new Set(["active", "paused", "completed"]);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { commuteId, status } = body;

    if (!commuteId || !ALLOWED_STATUSES.has(status)) {
      return new Response(
        JSON.stringify({ success: false, error: "Valid commuteId and status ('active' | 'paused' | 'completed') are required." }),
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

    const { data: updated, error } = await supabaseAdmin
      .from("commutes")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", commuteId)
      .eq("user_id", auth.profile.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!updated) {
      return new Response(
        JSON.stringify({ success: false, error: "Commute not found or permission denied." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, status: updated.status, commute: updated }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to update commute status" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
