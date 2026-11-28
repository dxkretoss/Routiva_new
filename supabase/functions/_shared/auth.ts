// Shared Auth, Bcrypt Hashing & Random Bearer Token Helpers for Supabase Edge Functions
import bcrypt from "https://esm.sh/bcryptjs@2.4.3";

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Hash a plaintext password using bcrypt (cost factor 10).
 */
export function hashPassword(password: string): string {
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(password, salt);
}

/**
 * Verify a plaintext password against a stored bcrypt hash.
 */
export function verifyPassword(password: string, storedHash?: string | null): boolean {
  if (!password || !storedHash) return false;
  if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$")) {
    return bcrypt.compareSync(password, storedHash);
  }
  return false;
}

/**
 * Generate a cryptographically random opaque session token + expiry timestamp.
 */
export function generateAuthToken(): { token: string; expiresAt: string } {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return {
    token: `rtv_${hex}`,
    expiresAt: new Date(Date.now() + TOKEN_TTL_MS).toISOString(),
  };
}

/**
 * Extract the custom session token from headers or request payload.
 * Supports `x-routiva-token` (preferred for Supabase gateway compatibility)
 * as well as standard `Authorization: Bearer <token>`.
 */
export function extractAuthToken(req: Request, body?: Record<string, any> | null): string | null {
  const customHeader = req.headers.get("x-routiva-token")?.trim();
  if (customHeader) return customHeader;

  const authHeader = req.headers.get("authorization")?.trim();
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")?.trim();
    if (bearerToken && bearerToken !== anonKey && bearerToken.startsWith("rtv_")) {
      return bearerToken;
    }
  }

  if (body && typeof body.token === "string" && body.token.trim()) {
    return body.token.trim();
  }

  return null;
}

/**
 * Validate the bearer token against `public.profiles` and return the authenticated profile.
 */
export async function authenticateRequest(
  req: Request,
  supabaseAdmin: any,
  body?: Record<string, any> | null
): Promise<{ authenticated: true; profile: any; token: string } | { authenticated: false; error: string }> {
  const token = extractAuthToken(req, body);
  if (!token) {
    return { authenticated: false, error: "Unauthorized: Missing authentication token." };
  }

  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("auth_token", token)
    .maybeSingle();

  if (error || !profile) {
    return { authenticated: false, error: "Unauthorized: Invalid session token." };
  }

  if (profile.status === "suspended") {
    return { authenticated: false, error: "Account is suspended. Please contact support." };
  }

  if (!profile.token_expires_at || new Date(profile.token_expires_at) <= new Date()) {
    return { authenticated: false, error: "Unauthorized: Session token has expired. Please sign in again." };
  }

  return { authenticated: true, profile, token };
}

/**
 * Strip sensitive credential, OTP, and token fields before sending a profile object to clients.
 */
export function sanitizeProfile(profile: Record<string, any> | null | undefined): Record<string, any> | null {
  if (!profile) return null;
  const {
    password_hash: _pw,
    otp_code: _otp,
    otp_expires_at: _otpExp,
    auth_token: _tok,
    token_expires_at: _tokExp,
    ...safeProfile
  } = profile;
  return safeProfile;
}
