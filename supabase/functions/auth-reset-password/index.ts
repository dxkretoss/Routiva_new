// Supabase Edge Function: auth-reset-password
// Verifies the 6-digit password reset OTP and updates the bcrypt password hash on `profiles`

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { hashPassword } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, otp, newPassword } = await req.json();

    if (!email || !otp || !newPassword) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Email, 6-digit OTP code, and new password are required.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "New password must be at least 6 characters.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanOtp = String(otp).trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Please enter a valid 6-digit numeric OTP code.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: profile, error: fetchErr } = await supabaseAdmin
      .from("profiles")
      .select("id, email, status, is_email_verified, otp_code, otp_expires_at")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (fetchErr || !profile) {
      return new Response(
        JSON.stringify({ success: false, error: "Account not found." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (profile.status === "suspended") {
      return new Response(
        JSON.stringify({ success: false, error: "This account is suspended. Please contact support." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const isOtpValid =
      profile.otp_code === cleanOtp &&
      profile.otp_expires_at &&
      new Date(profile.otp_expires_at) > new Date();

    if (!isOtpValid) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid or expired OTP code. Please check the code or request a new one.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const newPasswordHash = hashPassword(newPassword);

    const { error: updateErr } = await supabaseAdmin
      .from("profiles")
      .update({
        password_hash: newPasswordHash,
        otp_code: null,
        otp_expires_at: null,
        auth_token: null,
        token_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);

    if (updateErr) throw updateErr;

    return new Response(
      JSON.stringify({
        success: true,
        message: "Your password has been reset successfully. You can now sign in.",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to reset password." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
