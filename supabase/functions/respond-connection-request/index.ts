// Supabase Edge Function: respond-connection-request
// Validates recipient/sender permissions, verifies & decrements Rider seats on accept,
// and initializes the shared conversation thread + acceptance notification.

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
    const { connectionId, status } = body;

    if (!connectionId || !["accepted", "rejected", "cancelled"].includes(status)) {
      return new Response(
        JSON.stringify({ success: false, error: "Valid connectionId and status are required." }),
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

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("connection_requests")
      .select("*")
      .eq("id", connectionId)
      .or(`from_user.eq.${userId},to_user.eq.${userId}`)
      .maybeSingle();

    if (fetchErr || !existing) {
      return new Response(
        JSON.stringify({ success: false, error: "Connection request not found or access denied." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if ((status === "accepted" || status === "rejected") && existing.to_user !== userId) {
      return new Response(
        JSON.stringify({ success: false, error: "Only the recipient can accept or reject this request." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (status === "accepted" && existing.status === "pending") {
      const commuteIds = [existing.from_commute_id, existing.to_commute_id].filter(Boolean);
      const { data: involvedCommutes } = await supabaseAdmin
        .from("commutes")
        .select("id, commute_type, available_seats")
        .in("id", commuteIds);

      const riderCommute = (involvedCommutes || []).find((c: any) => c.commute_type === "rider");
      const seekerCommute = (involvedCommutes || []).find((c: any) => c.commute_type === "seeker");
      const seatsNeeded = Math.max(Number(seekerCommute?.available_seats) || 1, 1);

      if (riderCommute) {
        const remaining = Number(riderCommute.available_seats) || 0;
        if (remaining < seatsNeeded) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "Not enough seats remaining on this commute to accept this request.",
            }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        await supabaseAdmin
          .from("commutes")
          .update({
            available_seats: Math.max(0, remaining - seatsNeeded),
            updated_at: new Date().toISOString(),
          })
          .eq("id", riderCommute.id);
      }
    }

    const { data: connection, error } = await supabaseAdmin
      .from("connection_requests")
      .update({
        status,
        responded_at: new Date().toISOString(),
      })
      .eq("id", connectionId)
      .select()
      .single();

    if (error) throw error;

    if (status === "accepted") {
      // Ensure conversation exists for accepted connection
      const { data: existingConv } = await supabaseAdmin
        .from("conversations")
        .select("id")
        .eq("connection_request_id", connection.id)
        .maybeSingle();

      if (!existingConv) {
        const { data: createdConv } = await supabaseAdmin
          .from("conversations")
          .insert({ connection_request_id: connection.id })
          .select("id")
          .single();

        if (createdConv?.id) {
          await supabaseAdmin.from("conversation_members").insert([
            { conversation_id: createdConv.id, user_id: existing.from_user },
            { conversation_id: createdConv.id, user_id: existing.to_user },
          ]);

          await supabaseAdmin.from("messages").insert({
            conversation_id: createdConv.id,
            sender_id: userId,
            message:
              "Connection accepted! Looking forward to sharing our daily commute. Let's coordinate exact pickup timing.",
            is_read: false,
          });
        }
      }

      // Notify requester
      await supabaseAdmin.from("notifications").insert({
        user_id: existing.from_user,
        type: "connection_accepted",
        title: "Commute Request Accepted",
        message: `${auth.profile.full_name || "Your route partner"} accepted your commute connection request!`,
        is_read: false,
      });
    }

    return new Response(
      JSON.stringify({ success: true, connection }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to respond to connection request" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
