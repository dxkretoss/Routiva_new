// Supabase Edge Function: auth-verify-otp
// Verifies 6-digit OTP stored on `profiles`, activates account, and issues random auth token

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { generateAuthToken, hashPassword, sanitizeProfile } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, phone, password, otp, fullName, role } = await req.json();

    if (!email || !otp) {
      return new Response(
        JSON.stringify({ success: false, error: "Email and OTP code are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: profile, error: fetchErr } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (fetchErr || !profile) {
      return new Response(
        JSON.stringify({ success: false, error: "Account not found. Please register first." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const isOtpValid =
      profile.otp_code === otp.trim() &&
      !profile.otp_verified &&
      profile.otp_expires_at &&
      new Date(profile.otp_expires_at) > new Date();

    if (!isOtpValid) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid or expired OTP code. Please check or request a new code.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { token, expiresAt: tokenExpiresAt } = generateAuthToken();
    const derivedName =
      (fullName && fullName.trim()) ||
      profile.full_name ||
      cleanEmail.split("@")[0].replace(/[^a-zA-Z]/g, " ").trim() ||
      "Routiva Commuter";

    const updatePayload: Record<string, any> = {
      otp_verified: true,
      otp_code: null,
      otp_expires_at: null,
      is_email_verified: true,
      phone_verified: true,
      status: "active",
      auth_token: token,
      token_expires_at: tokenExpiresAt,
      full_name: derivedName,
      city: profile.city || "Ahmedabad",
      area: profile.area || "Nikol",
      updated_at: new Date().toISOString(),
    };

    if (phone && phone.trim()) {
      updatePayload.phone = phone.trim();
    }
    if (role === "rider" || role === "seeker" || role === "both") {
      updatePayload.role = role;
    }
    if (!profile.password_hash && password) {
      updatePayload.password_hash = hashPassword(password);
    }

    const { data: updatedProfile, error: updateErr } = await supabaseAdmin
      .from("profiles")
      .update(updatePayload)
      .eq("id", profile.id)
      .select("*")
      .single();

    if (updateErr) throw updateErr;

    const safeProfile = sanitizeProfile(updatedProfile);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Email verified successfully!",
        token,
        userId: updatedProfile.id,
        role: updatedProfile.role,
        user: safeProfile,
        profile: safeProfile,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "OTP verification failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
