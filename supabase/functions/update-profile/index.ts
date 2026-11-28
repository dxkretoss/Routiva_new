// Supabase Edge Function: update-profile
// Authenticates request via token and updates user profile & vehicle on unified `profiles` table
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { authenticateRequest, sanitizeProfile } from "../_shared/auth.ts";
import { validateVehiclePayload } from "../_shared/vehicleValidation.ts";

const ALLOWED_PROFILE_FIELDS = [
  "full_name",
  "age",
  "gender",
  "occupation_type",
  "profession",
  "company_name",
  "work_email",
  "bio",
  "city",
  "area",
  "home_locality",
  "work_locality",
  "landmark",
  "avatar_url",
  "phone",
  "is_corporate_verified",
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { profileData = {}, role, vehicleData } = body;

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

    // Whitelist safe profile fields (never allow overwriting password_hash, auth_token, otp_code, or admin role)
    const safeUpdates: Record<string, any> = {
      onboarding_complete: true,
      updated_at: new Date().toISOString(),
    };

    for (const key of ALLOWED_PROFILE_FIELDS) {
      if (profileData[key] !== undefined) {
        safeUpdates[key] = profileData[key];
      }
    }

    if (profileData.company !== undefined && safeUpdates.company_name === undefined) {
      safeUpdates.company_name = profileData.company;
    }
    if (profileData.home_locality !== undefined && safeUpdates.area === undefined) {
      safeUpdates.area = profileData.home_locality;
    }
    if (role === "rider" || role === "seeker" || role === "both") {
      safeUpdates.role = role;
    }

    let normalizedVehicle: Record<string, any> | null = null;
    if (vehicleData) {
      const validation = validateVehiclePayload(vehicleData);
      if (!validation.valid) {
        return new Response(
          JSON.stringify({ success: false, error: validation.error }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      normalizedVehicle = validation.normalized!;
    }

    const { data: updatedProfile, error: profileErr } = await supabaseAdmin
      .from("profiles")
      .update(safeUpdates)
      .eq("id", userId)
      .select("*")
      .single();

    if (profileErr) throw profileErr;

    let updatedVehicle = null;
    if (normalizedVehicle) {
      const { data: veh, error: vehErr } = await supabaseAdmin
        .from("vehicles")
        .upsert(
          {
            user_id: userId,
            ...normalizedVehicle,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        )
        .select("*")
        .single();
      if (vehErr) throw vehErr;
      updatedVehicle = veh;
    }

    return new Response(
      JSON.stringify({
        success: true,
        profile: sanitizeProfile(updatedProfile),
        vehicle: updatedVehicle,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err.message || "Failed to update profile" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
