// Supabase Edge Function: send-message
// Authenticates token, ensures authorized conversation exists, and stores a chat message

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest } from "../_shared/auth.ts";

async function ensureAuthorizedConversation(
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

    if (existingConv?.id) return { id: existingConv.id };

    const { data: createdConv, error: convErr } = await supabaseAdmin
      .from("conversations")
      .insert({ connection_request_id: conn.id })
      .select("id")
      .single();

    if (convErr) throw convErr;

    await supabaseAdmin.from("conversation_members").upsert([
      { conversation_id: createdConv.id, user_id: conn.from_user },
      { conversation_id: createdConv.id, user_id: conn.to_user },
    ]);

    return { id: createdConv.id };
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
    const body = await req.json();
    const { conversationId, message } = body;
    const cleanMsg = String(message || "").trim();

    if (!conversationId || !cleanMsg) {
      return new Response(
        JSON.stringify({ success: false, error: "conversationId and non-empty message are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (cleanMsg.length > 2000) {
      return new Response(
        JSON.stringify({ success: false, error: "Message is too long (max 2000 characters)." }),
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

    const resolved = await ensureAuthorizedConversation(supabaseAdmin, conversationId, auth.profile.id);
    if (resolved.forbidden || !resolved.id) {
      return new Response(
        JSON.stringify({ success: false, error: "Forbidden: Not authorized for this conversation." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: newMsg, error } = await supabaseAdmin
      .from("messages")
      .insert({
        conversation_id: resolved.id,
        sender_id: auth.profile.id,
        message: cleanMsg,
        is_read: false,
      })
      .select("*")
      .single();

    if (error) throw error;

    return new Response(
      JSON.stringify({ success: true, message: newMsg }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to send message" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
