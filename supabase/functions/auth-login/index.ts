// Supabase Edge Function: auth-login
// Verifies bcrypt password hash on `profiles`, generates random auth token, and returns session

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { generateAuthToken, sanitizeProfile, verifyPassword } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return new Response(
        JSON.stringify({ success: false, error: "Email and password are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (error || !profile) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid email or password." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (profile.status === "suspended") {
      return new Response(
        JSON.stringify({ success: false, error: "Your account has been suspended. Please contact support." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!profile.is_email_verified) {
      return new Response(
        JSON.stringify({ success: false, error: "Please verify your email OTP before signing in." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const isPasswordValid = verifyPassword(password, profile.password_hash);
    if (!isPasswordValid) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid email or password." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate cryptographically random token and persist on `profiles`
    const { token, expiresAt } = generateAuthToken();
    const { data: updatedProfile, error: tokenErr } = await supabaseAdmin
      .from("profiles")
      .update({
        auth_token: token,
        token_expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id)
      .select("*")
      .single();

    if (tokenErr) throw tokenErr;

    const { data: vehicle } = await supabaseAdmin
      .from("vehicles")
      .select("*")
      .eq("user_id", profile.id)
      .maybeSingle();

    const safeProfile = sanitizeProfile(updatedProfile);

    return new Response(
      JSON.stringify({
        success: true,
        token,
        userId: updatedProfile.id,
        role: updatedProfile.role,
        user: safeProfile,
        profile: safeProfile,
        vehicle: vehicle || null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Login failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
