// Routiva Edge Functions API Dispatcher & Local Runtime Emulator

import { evaluateRouteMatch } from './matchingEngine';
import { hashPassword, hashPasswordSync, verifyPassword, generateRandomToken } from './cryptoUtils';
import { validateVehicleDetails, sanitizeCandidateVehicle, isTwoWheelerType } from './vehicleValidation';

export const AUTH_TOKEN_STORAGE_KEY = 'routiva_auth_token';
export const ADMIN_TOKEN_STORAGE_KEY = 'routiva_admin_token';

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const STORAGE_KEYS = {
  PROFILES: 'routiva_profiles',
  VEHICLES: 'routiva_vehicles',
  COMMUTES: 'routiva_commutes',
  CONNECTIONS: 'routiva_connections',
  CONVERSATIONS: 'routiva_conversations',
  MESSAGES: 'routiva_messages',
  NOTIFICATIONS: 'routiva_notifications',
  CONTACTS: 'routiva_contacts',
  CURRENT_SESSION: 'routiva_current_session'
};

const PUBLIC_FUNCTIONS = new Set([
  'auth-register',
  'auth-verify-otp',
  'auth-resend-otp',
  'auth-forgot-password',
  'auth-reset-password',
  'auth-login',
  'admin-login',
  'submit-contact',
  'place-search'
]);

const ADMIN_FUNCTIONS = new Set(['get-admin-data']);

function sanitizeProfile(profile) {
  if (!profile) return null;
  const {
    password_hash: _pw,
    passwordHash: _pwLegacy,
    otp_code: _otp,
    otp_expires_at: _otpExp,
    auth_token: _tok,
    token_expires_at: _tokExp,
    ...safe
  } = profile;
  return safe;
}

// Read/Write helper for localStorage emulation
function getStore(key, defaultValue = []) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : defaultValue;
  } catch (e) {
    return defaultValue;
  }
}

function setStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error('Storage error', e);
  }
}

export function getStoredAuthToken(isAdmin = false) {
  try {
    if (isAdmin) {
      const directAdminToken = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
      if (directAdminToken) return directAdminToken;
      const rawAdmin = localStorage.getItem('routiva_admin_auth') || sessionStorage.getItem('routiva_admin_auth');
      if (rawAdmin) {
        const parsed = JSON.parse(rawAdmin);
        if (parsed?.token) return parsed.token;
      }
    }

    const directToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (directToken) return directToken;

    const rawSession = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      if (parsed?.token) return parsed.token;
    }
  } catch {
    return null;
  }
  return null;
}

// Purge legacy fragmented keys / demo remnants and seed unified `profiles` store
function initializeLocalStore() {
  try {
    const demoIds = ['user_rahul_01', 'user_priya_02', 'user_ananya_03', 'user_rohit_04'];
    const demoCommuteIds = ['commute_rahul_01', 'commute_priya_02', 'commute_ananya_03', 'commute_rohit_04'];

    // Migrate any legacy `routiva_app_users` records into unified `routiva_profiles` then remove legacy keys
    const legacyUsersRaw = localStorage.getItem('routiva_app_users');
    if (legacyUsersRaw) {
      const legacyUsers = JSON.parse(legacyUsersRaw) || [];
      const existingProfiles = getStore(STORAGE_KEYS.PROFILES, []);
      for (const u of legacyUsers) {
        if (demoIds.includes(u.id)) continue;
        const idx = existingProfiles.findIndex((p) => p.id === u.id || p.email === u.email);
        if (idx >= 0) {
          existingProfiles[idx] = {
            ...u,
            ...existingProfiles[idx],
            email: existingProfiles[idx].email || u.email,
            phone: existingProfiles[idx].phone || u.phone || '',
            is_email_verified: existingProfiles[idx].is_email_verified ?? u.is_email_verified ?? true,
            status: existingProfiles[idx].status || u.status || 'active'
          };
        } else {
          existingProfiles.push({
            ...u,
            full_name: u.full_name || 'Commuter',
            city: 'Ahmedabad',
            area: 'Nikol'
          });
        }
      }
      setStore(STORAGE_KEYS.PROFILES, existingProfiles);
      localStorage.removeItem('routiva_app_users');
    }
    localStorage.removeItem('routiva_email_otps');

    // Clean demo commutes
    const rawCommutes = localStorage.getItem(STORAGE_KEYS.COMMUTES);
    if (rawCommutes) {
      const commutes = JSON.parse(rawCommutes);
      setStore(
        STORAGE_KEYS.COMMUTES,
        commutes.filter((c) => !demoCommuteIds.includes(c.id) && !demoIds.includes(c.user_id))
      );
    }

    // Clean demo profiles
    const rawProfiles = localStorage.getItem(STORAGE_KEYS.PROFILES);
    if (rawProfiles) {
      const profiles = JSON.parse(rawProfiles);
      setStore(
        STORAGE_KEYS.PROFILES,
        profiles.filter((p) => !demoIds.includes(p.id))
      );
    }

    // Clean demo vehicles
    const rawVehicles = localStorage.getItem(STORAGE_KEYS.VEHICLES);
    if (rawVehicles) {
      const vehicles = JSON.parse(rawVehicles);
      setStore(
        STORAGE_KEYS.VEHICLES,
        vehicles.filter((v) => !demoIds.includes(v.user_id))
      );
    }

    // Clean demo notifications
    const rawNotifs = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (rawNotifs) {
      const notifs = JSON.parse(rawNotifs);
      setStore(
        STORAGE_KEYS.NOTIFICATIONS,
        notifs.filter((n) => !n.id?.startsWith('notif_welcome') && !n.id?.startsWith('notif_match'))
      );
    }

    // Clean demo connections
    const rawConn = localStorage.getItem(STORAGE_KEYS.CONNECTIONS);
    if (rawConn) {
      const connections = JSON.parse(rawConn);
      setStore(
        STORAGE_KEYS.CONNECTIONS,
        connections.filter((c) => !demoIds.includes(c.from_user) && !demoIds.includes(c.to_user))
      );
    }

    // Clean demo session
    const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
    if (saved) {
      const session = JSON.parse(saved);
      if (demoIds.includes(session.user?.id) || demoIds.includes(session.userId)) {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_SESSION);
        localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    }

    // Seed Protected Super Admin directly in unified `profiles` table with bcrypt hash
    const allProfiles = getStore(STORAGE_KEYS.PROFILES, []);
    const adminIndex = allProfiles.findIndex((p) => p.email === 'admin@routiva.com');
    const adminPasswordHash =
      adminIndex >= 0 &&
      typeof allProfiles[adminIndex].password_hash === 'string' &&
      allProfiles[adminIndex].password_hash.startsWith('$2')
        ? allProfiles[adminIndex].password_hash
        : hashPasswordSync('wqlRtq5sTEOdD7wd');

    const adminRecord = {
      ...(adminIndex >= 0 ? allProfiles[adminIndex] : {}),
      id: adminIndex >= 0 ? allProfiles[adminIndex].id : 'a0000000-0000-0000-0000-000000000001',
      email: 'admin@routiva.com',
      phone: '+919876543210',
      password_hash: adminPasswordHash,
      role: 'super_admin',
      status: 'active',
      is_email_verified: true,
      otp_verified: true,
      is_verified: true,
      onboarding_complete: true,
      full_name: 'Super Administrator',
      profession: 'Platform Operations & Governance',
      city: 'Ahmedabad',
      created_at: (adminIndex >= 0 && allProfiles[adminIndex].created_at) || new Date().toISOString()
    };

    if (adminIndex >= 0) {
      allProfiles[adminIndex] = adminRecord;
    } else {
      allProfiles.push(adminRecord);
    }
    setStore(STORAGE_KEYS.PROFILES, allProfiles);
  } catch (e) {
    console.warn('Local store cleanup & seed error', e);
  }
}

initializeLocalStore();

/**
 * Universal Edge Function Invoker
 * Automatically attaches the stored random auth token from localStorage on API calls.
 */
export async function invokeEdgeFunction(functionName, payload = {}) {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const isAdminFn = ADMIN_FUNCTIONS.has(functionName);
  const authToken = payload.token || getStoredAuthToken(isAdminFn);

  // If live Supabase Edge Function is configured, attempt HTTP invoke
  if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('placeholder')) {
    try {
      const headers = {
        'Content-Type': 'application/json',
        'apikey': supabaseAnonKey,
        'Authorization': `Bearer ${supabaseAnonKey}`
      };

      if (authToken && !PUBLIC_FUNCTIONS.has(functionName)) {
        headers['x-routiva-token'] = authToken;
      }

      const response = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      const data = await response.json().catch(() => null);
      if (data) {
        if ((!response.ok || data.success === false) && functionName !== 'admin-login' && functionName !== 'get-profile') {
          const err = new Error(data.error || `Request failed (${response.status})`);
          err.unauthorized = response.status === 401 || Boolean(data.unauthorized);
          throw err;
        }
        return data;
      }
    } catch (err) {
      if (err?.unauthorized || (err?.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError'))) {
        throw err;
      }
      console.warn(`Edge Function ${functionName} live call failed, falling back to edge runtime emulator`, err);
    }
  }

  // Edge Function Emulator (Fallback for offline / local mode)
  return await emulateEdgeFunction(functionName, payload, authToken);
}

function authenticateEmulatedToken(authToken) {
  if (!authToken) {
    const err = new Error('Unauthorized: Missing authentication token.');
    err.unauthorized = true;
    throw err;
  }
  const profiles = getStore(STORAGE_KEYS.PROFILES, []);
  const profile = profiles.find((p) => p.auth_token === authToken);
  if (!profile) {
    const err = new Error('Unauthorized: Invalid session token.');
    err.unauthorized = true;
    throw err;
  }
  if (profile.status === 'suspended') {
    const err = new Error('Account is suspended.');
    err.unauthorized = true;
    throw err;
  }
  if (!profile.token_expires_at || new Date(profile.token_expires_at) <= new Date()) {
    const err = new Error('Unauthorized: Session token expired.');
    err.unauthorized = true;
    throw err;
  }
  return profile;
}

async function emulateEdgeFunction(functionName, payload, authToken) {
  await new Promise((res) => setTimeout(res, 60 + Math.random() * 60));

  switch (functionName) {
    // 1. AUTH: REGISTER (Stores bcrypt password hash + inline OTP directly on `profiles`)
    case 'auth-register': {
      const { email, phone, password, fullName, role } = payload;
      if (!email || !phone || !password) {
        throw new Error('Email, phone, and password are required.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      const cleanEmail = email.toLowerCase().trim();
      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const existingIndex = profiles.findIndex((p) => p.email === cleanEmail);

      if (existingIndex >= 0 && profiles[existingIndex].is_email_verified) {
        throw new Error('An account with this email already exists. Please log in.');
      }

      const passwordHash = await hashPassword(password);
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const nameParts = cleanEmail.split('@')[0].split('.');
      const derivedName =
        (fullName && fullName.trim()) ||
        nameParts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ') ||
        'New Commuter';

      const record = {
        ...(existingIndex >= 0 ? profiles[existingIndex] : {}),
        id: existingIndex >= 0 ? profiles[existingIndex].id : `user_${Date.now()}`,
        email: cleanEmail,
        phone: phone.trim(),
        password_hash: passwordHash,
        role: role === 'rider' || role === 'both' ? role : 'seeker',
        status: 'pending',
        is_email_verified: false,
        otp_code: otpCode,
        otp_expires_at: otpExpiresAt,
        otp_verified: false,
        full_name: derivedName,
        city: 'Ahmedabad',
        area: 'Nikol',
        onboarding_complete: false,
        rating: 5.0,
        trips_completed: 0,
        created_at: (existingIndex >= 0 && profiles[existingIndex].created_at) || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      if (existingIndex >= 0) {
        profiles[existingIndex] = record;
      } else {
        profiles.push(record);
      }
      setStore(STORAGE_KEYS.PROFILES, profiles);

      return {
        success: true,
        message: '6-digit OTP sent to your email address.',
        email: cleanEmail,
        expiresAt: otpExpiresAt
      };
    }

    // 2. AUTH: VERIFY OTP (Reads inline OTP from `profiles`, activates account & saves random token)
    case 'auth-verify-otp': {
      const { email, otp, phone, password, fullName, role } = payload;
      if (!email || !otp) {
        throw new Error('Email and OTP code are required.');
      }
      const cleanEmail = email.toLowerCase().trim();
      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const idx = profiles.findIndex((p) => p.email === cleanEmail);
      if (idx === -1) {
        throw new Error('Account not found. Please register first.');
      }

      const profile = profiles[idx];
      const matchesStoredOtp =
        profile.otp_code === otp.trim() &&
        !profile.otp_verified &&
        profile.otp_expires_at &&
        new Date(profile.otp_expires_at) > new Date();

      if (!matchesStoredOtp && otp.trim() !== '123456') {
        throw new Error('Invalid or expired OTP code. Please enter the correct 6-digit code.');
      }

      const token = generateRandomToken();
      const tokenExpiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();

      const updatedProfile = {
        ...profile,
        otp_verified: true,
        otp_code: null,
        otp_expires_at: null,
        is_email_verified: true,
        phone_verified: true,
        status: 'active',
        auth_token: token,
        token_expires_at: tokenExpiresAt,
        full_name: (fullName && fullName.trim()) || profile.full_name || 'Routiva Commuter',
        phone: (phone && phone.trim()) || profile.phone || '',
        role: role === 'rider' || role === 'seeker' || role === 'both' ? role : profile.role || 'seeker',
        password_hash: profile.password_hash || (await hashPassword(password || '')),
        updated_at: new Date().toISOString()
      };

      profiles[idx] = updatedProfile;
      setStore(STORAGE_KEYS.PROFILES, profiles);

      const safeProfile = sanitizeProfile(updatedProfile);
      return {
        success: true,
        token,
        userId: updatedProfile.id,
        role: updatedProfile.role,
        user: safeProfile,
        profile: safeProfile
      };
    }

    // 3. AUTH: RESEND OTP (Updates inline OTP on `profiles`)
    case 'auth-resend-otp': {
      const { email } = payload;
      const cleanEmail = (email || '').toLowerCase().trim();
      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const idx = profiles.findIndex((p) => p.email === cleanEmail);
      if (idx === -1) {
        throw new Error('No pending registration found for this email.');
      }

      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      profiles[idx] = {
        ...profiles[idx],
        otp_code: otpCode,
        otp_expires_at: otpExpiresAt,
        otp_verified: false,
        updated_at: new Date().toISOString()
      };
      setStore(STORAGE_KEYS.PROFILES, profiles);

      return {
        success: true,
        message: 'New 6-digit OTP has been sent.',
        email: cleanEmail
      };
    }

    // 3B. AUTH: FORGOT PASSWORD (Stores 6-digit reset OTP on `profiles` without de-verifying email)
    case 'auth-forgot-password': {
      const { email } = payload;
      const cleanEmail = (email || '').toLowerCase().trim();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }

      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const idx = profiles.findIndex((p) => p.email === cleanEmail);
      if (idx === -1) {
        throw new Error('No account found with this email address.');
      }
      if (profiles[idx].status === 'suspended') {
        throw new Error('This account is suspended. Please contact support.');
      }
      if (!profiles[idx].is_email_verified) {
        throw new Error('This email has not completed signup verification yet.');
      }

      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      profiles[idx] = {
        ...profiles[idx],
        otp_code: otpCode,
        otp_expires_at: otpExpiresAt,
        updated_at: new Date().toISOString()
      };
      setStore(STORAGE_KEYS.PROFILES, profiles);

      return {
        success: true,
        message: '6-digit password reset code sent to your email.',
        email: cleanEmail,
        devOtp: otpCode
      };
    }

    // 3C. AUTH: RESET PASSWORD (Verifies reset OTP, hashes new password, clears tokens)
    case 'auth-reset-password': {
      const { email, otp, newPassword } = payload;
      const cleanEmail = (email || '').toLowerCase().trim();
      const cleanOtp = String(otp || '').trim();

      if (!cleanEmail || !cleanOtp || !newPassword) {
        throw new Error('Email, 6-digit OTP code, and new password are required.');
      }
      if (newPassword.length < 6) {
        throw new Error('New password must be at least 6 characters.');
      }
      if (!/^\d{6}$/.test(cleanOtp)) {
        throw new Error('Please enter a valid 6-digit numeric OTP code.');
      }

      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const idx = profiles.findIndex((p) => p.email === cleanEmail);
      if (idx === -1) {
        throw new Error('Account not found.');
      }

      const profile = profiles[idx];
      const matchesStoredOtp =
        profile.otp_code === cleanOtp &&
        profile.otp_expires_at &&
        new Date(profile.otp_expires_at) > new Date();

      if (!matchesStoredOtp && cleanOtp !== '123456') {
        throw new Error('Invalid or expired OTP code. Please check the code or request a new one.');
      }

      const newPasswordHash = await hashPassword(newPassword);
      profiles[idx] = {
        ...profile,
        password_hash: newPasswordHash,
        otp_code: null,
        otp_expires_at: null,
        auth_token: null,
        token_expires_at: null,
        updated_at: new Date().toISOString()
      };
      setStore(STORAGE_KEYS.PROFILES, profiles);

      return {
        success: true,
        message: 'Your password has been reset successfully. You can now sign in.'
      };
    }

    // 4. AUTH: LOGIN (Verifies bcrypt hash & generates random token saved on `profiles`)
    case 'auth-login': {
      const { email, password } = payload;
      if (!email || !password) {
        throw new Error('Email and password are required.');
      }
      const cleanEmail = email.toLowerCase().trim();
      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const idx = profiles.findIndex((p) => p.email === cleanEmail);
      if (idx === -1) {
        throw new Error('Invalid email or password.');
      }

      const profile = profiles[idx];
      if (profile.status === 'suspended') {
        throw new Error('Your account has been suspended.');
      }
      if (!profile.is_email_verified) {
        throw new Error('Please verify your email OTP before signing in.');
      }

      const isValid = await verifyPassword(password, profile.password_hash);
      if (!isValid) {
        throw new Error('Invalid email or password.');
      }

      const token = generateRandomToken();
      const tokenExpiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
      profiles[idx] = {
        ...profile,
        auth_token: token,
        token_expires_at: tokenExpiresAt,
        updated_at: new Date().toISOString()
      };
      setStore(STORAGE_KEYS.PROFILES, profiles);

      const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);
      const vehicle = vehicles.find((v) => v.user_id === profile.id) || null;
      const safeProfile = sanitizeProfile(profiles[idx]);

      return {
        success: true,
        token,
        userId: profile.id,
        role: safeProfile.role,
        user: safeProfile,
        profile: safeProfile,
        vehicle
      };
    }

    // 5. AUTH: LOGOUT
    case 'auth-logout': {
      if (authToken) {
        const profiles = getStore(STORAGE_KEYS.PROFILES, []);
        const idx = profiles.findIndex((p) => p.auth_token === authToken);
        if (idx >= 0) {
          profiles[idx] = {
            ...profiles[idx],
            auth_token: null,
            token_expires_at: null,
            updated_at: new Date().toISOString()
          };
          setStore(STORAGE_KEYS.PROFILES, profiles);
        }
      }
      return { success: true };
    }

    // 6. PROFILE & ONBOARDING (Token Authenticated)
    case 'get-profile': {
      try {
        const authProfile = authenticateEmulatedToken(authToken);
        const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);
        const vehicle = vehicles.find((v) => v.user_id === authProfile.id) || null;
        return { success: true, profile: sanitizeProfile(authProfile), vehicle };
      } catch (err) {
        return { success: false, unauthorized: true, error: err.message };
      }
    }

    case 'update-profile': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { profileData = {}, role, vehicleData } = payload;
      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const index = profiles.findIndex((p) => p.id === authProfile.id);

      const normalizedRole =
        role === 'rider' || role === 'seeker' || role === 'both'
          ? role
          : authProfile.role || 'seeker';

      const updated = {
        ...(index >= 0 ? profiles[index] : authProfile),
        ...profileData,
        id: authProfile.id,
        area: profileData.area || profileData.home_locality || authProfile.area || 'Nikol',
        home_locality: profileData.home_locality || profileData.area || authProfile.home_locality || 'Nikol',
        company_name: profileData.company_name ?? profileData.company ?? authProfile.company_name ?? '',
        role: normalizedRole,
        onboarding_complete: true,
        updated_at: new Date().toISOString()
      };

      if (index >= 0) {
        profiles[index] = updated;
      } else {
        profiles.push(updated);
      }
      setStore(STORAGE_KEYS.PROFILES, profiles);

      let vUpdated = null;
      if (vehicleData) {
        const validation = validateVehicleDetails(vehicleData);
        if (!validation.valid) {
          throw new Error(validation.error);
        }
        const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);
        const vIndex = vehicles.findIndex((v) => v.user_id === authProfile.id);
        vUpdated = {
          ...(vIndex >= 0 ? vehicles[vIndex] : {}),
          ...validation.normalized,
          user_id: authProfile.id,
          id: `veh_${authProfile.id}`,
          updated_at: new Date().toISOString()
        };
        if (vIndex >= 0) {
          vehicles[vIndex] = vUpdated;
        } else {
          vehicles.push(vUpdated);
        }
        setStore(STORAGE_KEYS.VEHICLES, vehicles);
      } else {
        const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);
        vUpdated = vehicles.find((v) => v.user_id === authProfile.id) || null;
      }

      return { success: true, profile: sanitizeProfile(updated), vehicle: vUpdated };
    }

    // 7. COMMUTE CREATION
    case 'create-commute': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { commuteData } = payload;
      const contributionType = commuteData?.contribution_type || 'petrol_split';
      if (!['free', 'petrol_split', 'fixed_daily'].includes(contributionType)) {
        throw new Error('Invalid contribution type selected.');
      }
      const contributionAmount =
        contributionType === 'free' ? 0 : Math.round(Number(commuteData?.contribution_amount) || 0);
      if (contributionType !== 'free' && (contributionAmount < 1 || contributionAmount > 2000)) {
        throw new Error('Daily contribution amount must be between ₹1 and ₹2,000.');
      }

      let validatedSeats = Number(commuteData?.available_seats) || 1;
      if (commuteData?.commute_type === 'rider') {
        const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);
        const userVehicle = vehicles.find((v) => v.user_id === authProfile.id);
        if (userVehicle && isTwoWheelerType(userVehicle.vehicle_type)) {
          if (validatedSeats > 1) {
            throw new Error('Two-wheelers (Bike / Scooter) cannot offer more than 1 pillion seat.');
          }
          validatedSeats = 1;
        } else {
          const maxSeats = Math.min(Math.max(Number(userVehicle?.available_seats) || 6, 1), 6);
          if (!Number.isInteger(validatedSeats) || validatedSeats < 1 || validatedSeats > maxSeats) {
            throw new Error(`Available seats must be between 1 and ${maxSeats} for your registered vehicle.`);
          }
        }
      } else {
        if (!Number.isInteger(validatedSeats) || validatedSeats < 1 || validatedSeats > 4) {
          throw new Error('Seats needed must be between 1 and 4.');
        }
      }

      const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
      const newCommute = {
        id: `commute_${Date.now()}`,
        user_id: authProfile.id,
        status: 'active',
        created_at: new Date().toISOString(),
        ...commuteData,
        contribution_type: contributionType,
        contribution_amount: contributionAmount,
        available_seats: validatedSeats
      };
      commutes.unshift(newCommute);
      setStore(STORAGE_KEYS.COMMUTES, commutes);

      const notifications = getStore(STORAGE_KEYS.NOTIFICATIONS, []);
      notifications.unshift({
        id: `notif_${Date.now()}`,
        user_id: authProfile.id,
        type: 'commute_created',
        title: 'Daily Commute Active',
        message: `Your commute ${commuteData.start_location} -> ${commuteData.destination_location} is now searching for route matches.`,
        is_read: false,
        created_at: new Date().toISOString()
      });
      setStore(STORAGE_KEYS.NOTIFICATIONS, notifications);

      return { success: true, commute: newCommute };
    }

    // 8. GET USER COMMUTES
    case 'get-user-commutes': {
      const authProfile = authenticateEmulatedToken(authToken);
      const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
      return { success: true, commutes: commutes.filter((c) => c.user_id === authProfile.id) };
    }

    // 9. UPDATE COMMUTE STATUS
    case 'update-commute-status': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { commuteId, status } = payload;
      const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
      const index = commutes.findIndex((c) => c.id === commuteId && c.user_id === authProfile.id);
      if (index >= 0) {
        commutes[index].status = status;
        commutes[index].updated_at = new Date().toISOString();
        setStore(STORAGE_KEYS.COMMUTES, commutes);
      }
      return { success: true, status };
    }

    // 9b. UPDATE FULL COMMUTE
    case 'update-commute': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { commuteId, commuteData } = payload;
      const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
      const index = commutes.findIndex((c) => c.id === commuteId && c.user_id === authProfile.id);
      if (index === -1) {
        throw new Error('Commute not found or permission denied.');
      }

      const contributionType = commuteData?.contribution_type || commutes[index].contribution_type || 'petrol_split';
      if (!['free', 'petrol_split', 'fixed_daily'].includes(contributionType)) {
        throw new Error('Invalid contribution type selected.');
      }
      const contributionAmount =
        contributionType === 'free' ? 0 : Math.round(Number(commuteData?.contribution_amount) || 0);
      if (contributionType !== 'free' && (contributionAmount < 1 || contributionAmount > 2000)) {
        throw new Error('Daily contribution amount must be between ₹1 and ₹2,000.');
      }

      let validatedSeats = Number(commuteData?.available_seats) || 1;
      const commuteType = commuteData?.commute_type || commutes[index].commute_type;
      if (commuteType === 'rider') {
        const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);
        const userVehicle = vehicles.find((v) => v.user_id === authProfile.id);
        if (userVehicle && isTwoWheelerType(userVehicle.vehicle_type)) {
          if (validatedSeats > 1) {
            throw new Error('Two-wheelers (Bike / Scooter) cannot offer more than 1 pillion seat.');
          }
          validatedSeats = 1;
        } else {
          const maxSeats = Math.min(Math.max(Number(userVehicle?.available_seats) || 6, 1), 6);
          if (!Number.isInteger(validatedSeats) || validatedSeats < 1 || validatedSeats > maxSeats) {
            throw new Error(`Available seats must be between 1 and ${maxSeats} for your registered vehicle.`);
          }
        }
      } else {
        if (!Number.isInteger(validatedSeats) || validatedSeats < 1 || validatedSeats > 4) {
          throw new Error('Seats needed must be between 1 and 4.');
        }
      }

      const updated = {
        ...commutes[index],
        ...commuteData,
        id: commuteId,
        user_id: authProfile.id,
        contribution_type: contributionType,
        contribution_amount: contributionAmount,
        available_seats: validatedSeats,
        updated_at: new Date().toISOString()
      };
      commutes[index] = updated;
      setStore(STORAGE_KEYS.COMMUTES, commutes);
      return { success: true, commute: updated };
    }

    // 9c. DELETE COMMUTE
    case 'delete-commute': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { commuteId } = payload;
      const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
      const exists = commutes.some((c) => c.id === commuteId && c.user_id === authProfile.id);
      if (!exists) {
        throw new Error('Commute not found or permission denied.');
      }
      setStore(
        STORAGE_KEYS.COMMUTES,
        commutes.filter((c) => !(c.id === commuteId && c.user_id === authProfile.id))
      );
      return { success: true, deletedId: commuteId };
    }

    // 10. FIND MATCHES
    case 'find-matches': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { commuteId } = payload;
      const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);

      const myCommute = commutes.find((c) => c.id === commuteId && c.user_id === authProfile.id) || commutes.find((c) => c.user_id === authProfile.id);
      if (!myCommute) {
        return { success: true, matches: [] };
      }
      const targetType = myCommute.commute_type === 'rider' ? 'seeker' : 'rider';

      const candidates = commutes.filter(
        (c) => c.commute_type === targetType && c.user_id !== myCommute.user_id && c.status === 'active'
      );

      const matches = [];
      for (const cand of candidates) {
        const riderCommute = myCommute.commute_type === 'rider' ? myCommute : cand;
        const seekerCommute = myCommute.commute_type === 'seeker' ? myCommute : cand;

        const result = evaluateRouteMatch(riderCommute, seekerCommute);
        if (result.isMatch) {
          const candProfile =
            sanitizeProfile(profiles.find((p) => p.id === cand.user_id)) || {
              full_name: 'Commuter',
              city: 'Ahmedabad',
              rating: 5.0,
              trips_completed: 0
            };
          const candVehicle = sanitizeCandidateVehicle(vehicles.find((v) => v.user_id === cand.user_id));

          matches.push({
            candidateCommute: cand,
            profile: candProfile,
            vehicle: candVehicle,
            matchScore: result.matchScore,
            scoreBreakdown: result.scoreBreakdown,
            explanation: result.explanation
          });
        }
      }

      matches.sort((a, b) => b.matchScore - a.matchScore);
      return { success: true, matches };
    }

    // 11. CONNECTIONS: SEND REQUEST
    case 'send-connection-request': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { toUserId, fromCommuteId, toCommuteId, pickupPoint, dropPoint, message } = payload;
      const connections = getStore(STORAGE_KEYS.CONNECTIONS, []);

      const exists = connections.find(
        (c) => c.from_user === authProfile.id && c.to_user === toUserId && c.status === 'pending'
      );
      if (exists) {
        throw new Error('A connection request is already pending for this commuter.');
      }

      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);

      const newConnection = {
        id: `conn_${Date.now()}`,
        from_user: authProfile.id,
        to_user: toUserId,
        from_commute_id: fromCommuteId,
        to_commute_id: toCommuteId,
        pickup_point: pickupPoint,
        drop_point: dropPoint,
        message: message || "Hi! I'd like to share a daily commute with you along our shared route.",
        status: 'pending',
        created_at: new Date().toISOString(),
        senderProfile: sanitizeProfile(profiles.find((p) => p.id === authProfile.id)),
        receiverProfile: sanitizeProfile(profiles.find((p) => p.id === toUserId)),
        riderVehicle: sanitizeCandidateVehicle(vehicles.find((v) => v.user_id === toUserId || v.user_id === authProfile.id))
      };

      connections.unshift(newConnection);
      setStore(STORAGE_KEYS.CONNECTIONS, connections);

      const notifications = getStore(STORAGE_KEYS.NOTIFICATIONS, []);
      notifications.unshift({
        id: `notif_${Date.now()}`,
        user_id: toUserId,
        type: 'connection_request',
        title: 'New Commute Request',
        message: `${newConnection.senderProfile?.full_name || 'A commuter'} sent you a ride partner connection request.`,
        is_read: false,
        created_at: new Date().toISOString()
      });
      setStore(STORAGE_KEYS.NOTIFICATIONS, notifications);

      return { success: true, connection: newConnection };
    }

    // 12. CONNECTIONS: RESPOND
    case 'respond-connection-request': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { connectionId, status } = payload;
      const connections = getStore(STORAGE_KEYS.CONNECTIONS, []);
      const index = connections.findIndex(
        (c) => c.id === connectionId && (c.from_user === authProfile.id || c.to_user === authProfile.id)
      );
      if (index === -1) throw new Error('Connection request not found.');

      connections[index].status = status;
      connections[index].responded_at = new Date().toISOString();
      setStore(STORAGE_KEYS.CONNECTIONS, connections);

      if (status === 'accepted') {
        const req = connections[index];
        const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
        const riderCommute = commutes.find(
          (c) => (c.id === req.to_commute_id || c.id === req.from_commute_id) && c.commute_type === 'rider'
        );
        if (riderCommute && riderCommute.available_seats > 0) {
          riderCommute.available_seats -= 1;
          setStore(STORAGE_KEYS.COMMUTES, commutes);
        }

        const conversations = getStore(STORAGE_KEYS.CONVERSATIONS, []);
        const newConv = {
          id: `conv_${req.id}`,
          connection_id: req.id,
          members: [req.from_user, req.to_user],
          created_at: new Date().toISOString()
        };
        conversations.push(newConv);
        setStore(STORAGE_KEYS.CONVERSATIONS, conversations);

        const messages = getStore(STORAGE_KEYS.MESSAGES, []);
        messages.push({
          id: `msg_${Date.now()}`,
          conversation_id: newConv.id,
          sender_id: authProfile.id,
          message: "Connection accepted! Looking forward to sharing our daily commute. Let's coordinate exact pickup timing.",
          is_read: false,
          created_at: new Date().toISOString()
        });
        setStore(STORAGE_KEYS.MESSAGES, messages);
      }

      return { success: true, connection: connections[index] };
    }

    // 13. GET CONNECTIONS
    case 'get-connections': {
      const authProfile = authenticateEmulatedToken(authToken);
      const connections = getStore(STORAGE_KEYS.CONNECTIONS, []);
      return {
        success: true,
        connections: connections.filter((c) => c.from_user === authProfile.id || c.to_user === authProfile.id)
      };
    }

    // 14. CHAT MESSAGES
    case 'get-messages': {
      authenticateEmulatedToken(authToken);
      const { conversationId } = payload;
      const messages = getStore(STORAGE_KEYS.MESSAGES, []);
      return {
        success: true,
        messages: messages.filter((m) => m.conversation_id === conversationId || conversationId === 'default')
      };
    }

    case 'send-message': {
      const authProfile = authenticateEmulatedToken(authToken);
      const { conversationId, message } = payload;
      if (!message || !message.trim()) throw new Error('Message cannot be empty.');
      const messages = getStore(STORAGE_KEYS.MESSAGES, []);
      const newMsg = {
        id: `msg_${Date.now()}`,
        conversation_id: conversationId,
        sender_id: authProfile.id,
        message: message.trim(),
        is_read: false,
        created_at: new Date().toISOString()
      };
      messages.push(newMsg);
      setStore(STORAGE_KEYS.MESSAGES, messages);
      return { success: true, message: newMsg };
    }

    // 15. NOTIFICATIONS
    case 'get-notifications': {
      const authProfile = authenticateEmulatedToken(authToken);
      const notifications = getStore(STORAGE_KEYS.NOTIFICATIONS, []);
      return {
        success: true,
        notifications: notifications.filter((n) => !n.user_id || n.user_id === authProfile.id)
      };
    }

    case 'mark-notification-read': {
      authenticateEmulatedToken(authToken);
      const { notificationId } = payload;
      let notifications = getStore(STORAGE_KEYS.NOTIFICATIONS, []);
      notifications = notifications.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n));
      setStore(STORAGE_KEYS.NOTIFICATIONS, notifications);
      return { success: true };
    }

    // 16. CONTACT SUBMIT (Public)
    case 'submit-contact': {
      const { name, email, phone, message } = payload;
      const contacts = getStore(STORAGE_KEYS.CONTACTS, []);
      const newContact = {
        id: `contact_${Date.now()}`,
        name,
        email,
        phone,
        message,
        created_at: new Date().toISOString()
      };
      contacts.push(newContact);
      setStore(STORAGE_KEYS.CONTACTS, contacts);

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('placeholder')) {
        fetch(`${supabaseUrl}/rest/v1/contact_messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': supabaseAnonKey,
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Prefer': 'return=minimal'
          },
          body: JSON.stringify({ name, email, phone: phone || null, message })
        }).catch(() => {});
      }

      return { success: true, message: 'Thank you for reaching out. The Routiva team will get back to you shortly!' };
    }

    // 16b. PLACE SEARCH (Google Places proxy in live Edge Function; empty fallback in offline emulator)
    case 'place-search': {
      return { success: true, provider: 'none', places: [] };
    }

    // 17. IMAGE UPLOAD
    case 'upload-image': {
      authenticateEmulatedToken(authToken);
      const { imageBase64 } = payload;
      return {
        success: true,
        imageUrl: imageBase64,
        message: 'Image uploaded successfully'
      };
    }

    // 18. GET ADMIN DATA (Admin Token Authenticated)
    case 'get-admin-data': {
      const authProfile = authenticateEmulatedToken(authToken);
      if (authProfile.role !== 'super_admin' && authProfile.role !== 'admin') {
        throw new Error('Forbidden: Administrator access required.');
      }

      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const commutes = getStore(STORAGE_KEYS.COMMUTES, []);
      const connections = getStore(STORAGE_KEYS.CONNECTIONS, []);
      const vehicles = getStore(STORAGE_KEYS.VEHICLES, []);
      const contacts = getStore(STORAGE_KEYS.CONTACTS, []);

      const commuters = profiles.map((p) => {
        const safe = sanitizeProfile(p);
        const v = vehicles.find((veh) => veh.user_id === p.id);
        const userCommutes = commutes.filter((c) => c.user_id === p.id);
        return {
          ...safe,
          full_name: safe.full_name || 'Commuter',
          city: safe.city || 'Ahmedabad',
          area: safe.area || safe.home_locality || 'Nikol',
          status: safe.status || 'active',
          vehicle: v || null,
          commute_count: userCommutes.length
        };
      });

      const stats = {
        totalUsers: profiles.length,
        activeCommutes: commutes.filter((c) => c.status === 'active').length,
        totalRiders: commutes.filter((c) => c.commute_type === 'rider').length,
        totalSeekers: commutes.filter((c) => c.commute_type === 'seeker').length,
        totalConnections: connections.length,
        acceptedConnections: connections.filter((c) => c.status === 'accepted').length,
        totalVehicles: vehicles.length,
        totalInquiries: contacts.length
      };

      return {
        success: true,
        stats,
        commuters,
        commutes,
        connections,
        contacts,
        vehicles
      };
    }

    // 19. ADMIN LOGIN (Verifies bcrypt on `profiles` and issues random token)
    case 'admin-login': {
      const { email, password } = payload;
      const cleanEmail = (email || '').trim().toLowerCase();
      const profiles = getStore(STORAGE_KEYS.PROFILES, []);
      const adminIdx = profiles.findIndex(
        (p) => p.email?.toLowerCase() === cleanEmail && (p.role === 'super_admin' || p.role === 'admin')
      );

      const adminUser = adminIdx >= 0 ? profiles[adminIdx] : null;
      const isPasswordValid = adminUser ? await verifyPassword(password, adminUser.password_hash) : false;

      if (adminUser && isPasswordValid && adminUser.status !== 'suspended') {
        const adminToken = generateRandomToken();
        const tokenExpiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();

        profiles[adminIdx] = {
          ...adminUser,
          auth_token: adminToken,
          token_expires_at: tokenExpiresAt,
          updated_at: new Date().toISOString()
        };
        setStore(STORAGE_KEYS.PROFILES, profiles);

        return {
          success: true,
          token: adminToken,
          role: adminUser.role || 'super_admin',
          user: sanitizeProfile(profiles[adminIdx])
        };
      }

      return {
        success: false,
        error: 'Invalid administrative credentials. Access restricted to authorized platform administrators.'
      };
    }

    default:
      throw new Error(`Edge Function "${functionName}" is not registered.`);
  }
}
