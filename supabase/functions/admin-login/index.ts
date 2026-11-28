// Supabase Edge Function: admin-login
// Authenticates platform administrators from unified `profiles` table using bcrypt and issues random token

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { generateAuthToken, hashPassword, sanitizeProfile, verifyPassword } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, password } = await req.json();
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanEmail || !password) {
      return new Response(
        JSON.stringify({ success: false, error: "Email and password are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // 1. Dynamic Database Verification from unified `profiles` table
    const { data: adminRecord } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("email", cleanEmail)
      .in("role", ["super_admin", "admin"])
      .maybeSingle();

    let isAuthenticated = false;
    let authenticatedAdmin: any = null;

    if (adminRecord && adminRecord.status !== "suspended") {
      if (verifyPassword(password, adminRecord.password_hash)) {
        isAuthenticated = true;
        authenticatedAdmin = adminRecord;
      }
    }

    // 2. Environment fallback (ADMIN_EMAIL & ADMIN_PASSWORD) if admin not yet seeded
    const envAdminEmail = (Deno.env.get("ADMIN_EMAIL") || "admin@routiva.com").trim().toLowerCase();
    const envAdminPassword = Deno.env.get("ADMIN_PASSWORD") || "wqlRtq5sTEOdD7wd";

    if (!isAuthenticated && !adminRecord && cleanEmail === envAdminEmail && password === envAdminPassword) {
      const { data: seededAdmin } = await supabaseAdmin
        .from("profiles")
        .upsert(
          {
            email: cleanEmail,
            phone: "+919876543210",
            password_hash: hashPassword(envAdminPassword),
            role: "super_admin",
            status: "active",
            is_email_verified: true,
            otp_verified: true,
            is_verified: true,
            onboarding_complete: true,
            full_name: "Super Administrator",
            profession: "Platform Operations & Governance",
            city: "Ahmedabad",
          },
          { onConflict: "email" }
        )
        .select("*")
        .single();

      isAuthenticated = true;
      authenticatedAdmin = seededAdmin;
    }

    if (isAuthenticated && authenticatedAdmin) {
      const { token, expiresAt } = generateAuthToken();
      const { data: updatedAdmin } = await supabaseAdmin
        .from("profiles")
        .update({
          auth_token: token,
          token_expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        })
        .eq("id", authenticatedAdmin.id)
        .select("*")
        .single();

      const safeAdmin = sanitizeProfile(updatedAdmin || authenticatedAdmin);

      return new Response(
        JSON.stringify({
          success: true,
          token,
          role: safeAdmin?.role || "super_admin",
          user: safeAdmin,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: false,
        error: "Invalid administrative credentials. Access restricted to platform administrators.",
      }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Authentication error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
