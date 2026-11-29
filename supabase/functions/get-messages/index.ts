// Supabase Edge Function: get-messages
// Authenticates token, verifies conversation membership, and returns messages

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest } from "../_shared/auth.ts";

async function resolveAuthorizedConversationId(
  supabaseAdmin: any,
  rawConversationId: string,
  userId: string
): Promise<{ id: string | null; forbidden?: boolean }> {
  if (!rawConversationId) return { id: null };

  if (rawConversationId.startsWith("conv_")) {
    const connId = rawConversationId.slice(5);
    const { data: conn } = await supabaseAdmin
      .from("connection_requests")
      .select("id, from_user, to_user, status")
      .eq("id", connId)
      .maybeSingle();

    if (!conn || (conn.from_user !== userId && conn.to_user !== userId)) {
      return { id: null, forbidden: true };
    }

    const { data: existingConv } = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("connection_request_id", conn.id)
      .maybeSingle();

    return { id: existingConv?.id || null };
  }

  const { data: member } = await supabaseAdmin
    .from("conversation_members")
    .select("conversation_id")
    .eq("conversation_id", rawConversationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!member) return { id: null, forbidden: true };
  return { id: rawConversationId };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { conversationId } = body;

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

    const resolved = await resolveAuthorizedConversationId(supabaseAdmin, conversationId, auth.profile.id);
    if (resolved.forbidden) {
      return new Response(
        JSON.stringify({ success: false, error: "Forbidden: Not a member of this conversation." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!resolved.id) {
      return new Response(
        JSON.stringify({ success: true, messages: [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: messages, error } = await supabaseAdmin
      .from("messages")
      .select("*")
      .eq("conversation_id", resolved.id)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return new Response(
      JSON.stringify({ success: true, messages: messages || [] }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to load messages" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
