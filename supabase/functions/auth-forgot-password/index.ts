// Supabase Edge Function: auth-forgot-password
// Generates a 6-digit password reset OTP on `profiles` and emails it via SMTP

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";
import { corsHeaders } from "../_shared/cors.ts";

async function sendResetOtpEmail(
  email: string,
  fullName: string,
  otpCode: string
): Promise<{ success: boolean; message?: string }> {
  const gmailUser = Deno.env.get("GMAIL_USER") || "dakshkretoss@gmail.com";
  const rawPassword = Deno.env.get("GMAIL_APP_PASSWORD") || "jkruremwwzdafmqy";
  const gmailPassword = rawPassword.replace(/\s+/g, "");

  if (gmailUser && gmailPassword) {
    try {
      const client = new SMTPClient({
        connection: {
          hostname: "smtp.gmail.com",
          port: 465,
          tls: true,
          auth: {
            username: gmailUser,
            password: gmailPassword,
          },
        },
      });

      const greetingName = fullName?.trim() || "Commuter";

      await client.send({
        from: `Routiva <${gmailUser}>`,
        to: email,
        subject: `Routiva Password Reset Code: ${otpCode}`,
        content: `Hello ${greetingName}, your 6-digit Routiva password reset code is: ${otpCode}. This code is valid for 10 minutes. If you did not request a password reset, please ignore this email.`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 20px;">
            <h1 style="color: #ea580c; font-size: 26px; font-weight: 900; margin: 0 0 12px 0;">ROUTIVA</h1>
            <p style="color: #1c1917; font-size: 15px; font-weight: 700; margin: 0 0 8px 0;">Password Reset Request</p>
            <p style="color: #57534e; font-size: 14px; line-height: 1.5; margin: 0 0 18px 0;">
              Hi ${greetingName}, use the 6-digit verification code below to reset your Routiva account password:
            </p>
            <div style="font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #ea580c; background: #fff7ed; padding: 14px 28px; border-radius: 14px; display: inline-block; border: 1px solid #ffedd5; font-family: monospace; margin: 8px 0 18px 0;">
              ${otpCode}
            </div>
            <p style="color: #78716c; font-size: 12px; margin: 0;">
              Valid for 10 minutes. If you did not request this, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      await client.close();
      return { success: true, message: "Reset OTP sent via Gmail SMTP" };
    } catch (err) {
      console.error("[Routiva Forgot Password] Gmail SMTP error", err);
    }
  }

  return { success: false, message: "Gmail SMTP delivery failed" };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email } = await req.json();

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return new Response(
        JSON.stringify({ success: false, error: "Please enter a valid email address." }),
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
      .select("id, full_name, status, is_email_verified")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (fetchErr || !profile) {
      return new Response(
        JSON.stringify({ success: false, error: "No account found with this email address." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (profile.status === "suspended") {
      return new Response(
        JSON.stringify({ success: false, error: "This account is suspended. Please contact support." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!profile.is_email_verified) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "This email has not completed signup verification yet. Please register again to verify your email.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: updateErr } = await supabaseAdmin
      .from("profiles")
      .update({
        otp_code: otpCode,
        otp_expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);

    if (updateErr) throw updateErr;

    const emailResult = await sendResetOtpEmail(cleanEmail, profile.full_name || "", otpCode);

    return new Response(
      JSON.stringify({
        success: true,
        message: "6-digit password reset code sent to your email.",
        email: cleanEmail,
        emailSent: emailResult.success,
        emailError: emailResult.success ? null : emailResult.message,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to send password reset OTP." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
