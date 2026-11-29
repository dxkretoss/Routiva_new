import React, { createContext, useContext, useState, useEffect } from 'react';
import { AUTH_TOKEN_STORAGE_KEY, invokeEdgeFunction } from '../lib/edgeFunctions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [vehicle, setVehicle] = useState(null);
  const [role, setRole] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSessionState = () => {
    setUser(null);
    setProfile(null);
    setVehicle(null);
    setRole(null);
    setToken(null);
    localStorage.removeItem('routiva_current_session');
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  };

  // Load session & auth token from localStorage on start
  useEffect(() => {
    try {
      const saved = localStorage.getItem('routiva_current_session');
      const storedToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);

      if (saved) {
        const session = JSON.parse(saved);
        const demoIds = ['user_rahul_01', 'user_priya_02', 'user_ananya_03', 'user_rohit_04'];
        if (demoIds.includes(session.user?.id) || demoIds.includes(session.userId)) {
          clearSessionState();
        } else {
          const activeToken = storedToken || session.token || null;
          if (activeToken && !storedToken) {
            localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, activeToken);
          }

          setUser(session.user);
          setProfile(session.profile);
          setVehicle(session.vehicle || null);
          setRole(session.role || session.profile?.role || 'seeker');
          setToken(activeToken);

          // Authenticate & fetch freshest profile via token
          if (activeToken) {
            invokeEdgeFunction('get-profile', { token: activeToken })
              .then((res) => {
                if (res?.unauthorized) {
                  clearSessionState();
                  return;
                }
                if (res?.success) {
                  if (res.profile) {
                    setProfile(res.profile);
                    setUser(res.profile);
                    if (res.profile.role) setRole(res.profile.role);
                  }
                  if (res.vehicle !== undefined) setVehicle(res.vehicle);
                }
              })
              .catch(() => {});
          }
        }
      }
    } catch (e) {
      console.error('Session load error', e);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveSession = (sessionData) => {
    setUser(sessionData.user);
    setProfile(sessionData.profile);
    setVehicle(sessionData.vehicle || null);
    setRole(sessionData.role || sessionData.profile?.role || 'seeker');
    setToken(sessionData.token);
    if (sessionData.token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, sessionData.token);
    }
    localStorage.setItem('routiva_current_session', JSON.stringify(sessionData));
  };

  // 1. Step 1 of Registration: Send Email + Phone + Password + Role -> Get OTP
  const registerUser = async (email, phone, password, fullName = '', userRole = 'seeker') => {
    return await invokeEdgeFunction('auth-register', { email, phone, password, fullName, role: userRole });
  };

  // 2. Step 2 of Registration: Verify 6-digit Email OTP -> Activate session & persist token in localStorage
  const verifyOtp = async (email, otp, phone, password, fullName = '', userRole = 'seeker') => {
    const res = await invokeEdgeFunction('auth-verify-otp', { email, otp, phone, password, fullName, role: userRole });
    if (res.success) {
      saveSession({
        user: res.user,
        profile: res.profile,
        vehicle: null,
        role: res.role || res.profile?.role || userRole || 'seeker',
        token: res.token
      });
    }
    return res;
  };

  // 3. Resend OTP
  const resendOtp = async (email) => {
    return await invokeEdgeFunction('auth-resend-otp', { email });
  };

  // 3B. Request Password Reset OTP
  const requestPasswordReset = async (email) => {
    return await invokeEdgeFunction('auth-forgot-password', { email });
  };

  // 3C. Verify Reset OTP & Update Password
  const resetPassword = async (email, otp, newPassword) => {
    return await invokeEdgeFunction('auth-reset-password', { email, otp, newPassword });
  };

  // 4. Login with Email + Password -> Save random token in localStorage
  const loginUser = async (email, password) => {
    const res = await invokeEdgeFunction('auth-login', { email, password });
    if (res.success) {
      saveSession({
        user: res.user,
        profile: res.profile,
        vehicle: res.vehicle || null,
        role: res.role || res.profile?.role || 'seeker',
        token: res.token
      });
    }
    return res;
  };

  // 5. Complete Onboarding / Update Profile & Vehicle (authenticated via token)
  const updateProfile = async (profileData, newRole, vehicleData) => {
    if (!user) return;
    const res = await invokeEdgeFunction('update-profile', {
      profileData,
      role: newRole || role,
      vehicleData
    });
    if (res.success) {
      const updatedProfile = res.profile || profileData;
      const updatedVehicle = res.vehicle !== undefined ? res.vehicle : vehicleData || vehicle;
      const updatedRole = newRole || updatedProfile?.role || role;
      setProfile(updatedProfile);
      setUser(updatedProfile);
      setVehicle(updatedVehicle);
      if (updatedRole) setRole(updatedRole);

      saveSession({
        user: updatedProfile,
        profile: updatedProfile,
        vehicle: updatedVehicle,
        role: updatedRole,
        token: token || localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
      });
    }
    return res;
  };

  // 6. Logout -> Revoke token on backend & clear localStorage
  const logoutUser = () => {
    const activeToken = token || localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (activeToken) {
      invokeEdgeFunction('auth-logout', { token: activeToken }).catch(() => {});
    }
    clearSessionState();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        vehicle,
        role,
        token,
        loading,
        isAuthenticated: !!user && !!(token || localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)),
        isOnboarded: !!profile?.onboarding_complete,
        registerUser,
        verifyOtp,
        resendOtp,
        requestPasswordReset,
        resetPassword,
        loginUser,
        updateProfile,
        logoutUser,
        logout: logoutUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
