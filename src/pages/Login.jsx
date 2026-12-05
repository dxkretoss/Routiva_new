import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Route,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  Sparkles,
  ShieldCheck,
  KeyRound,
  CheckCircle2,
  User,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginUser } = useAuth();
  const { addToast } = useNotifications();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      addToast('Please provide your email and password.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await loginUser(email, password);
      if (res.success) {
        addToast('Welcome back to Routiva!', 'success');
        navigate(from, { replace: true });
      }
    } catch (err) {
      addToast(err.message || 'Login failed. Check your credentials.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-background text-foreground grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT SIDE: Scenic Background + Liquid Frosted Glass Commute Showcase (Desktop Sticky) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 lg:h-screen border-r border-white/60 p-6 xl:p-8 flex-col justify-between relative overflow-hidden">
        {/* Full-Bleed Scenic Background Image */}
        <img
          src="/assets/images/hero-commute-bg.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.03] select-none pointer-events-none"
        />

        {/* Atmospheric Overlay & Warm Glows */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/35 via-amber-950/10 to-white/40 pointer-events-none" />
        <div className="absolute top-12 left-10 w-72 h-72 bg-primary/25 rounded-full blur-[110px] pointer-events-none" />
        <div className="absolute bottom-12 right-10 w-72 h-72 bg-amber-300/25 rounded-full blur-[110px] pointer-events-none" />

        {/* Top Logo */}
        <div className="relative z-10 w-full max-w-lg mx-auto">
          <Link to="/" className="inline-flex items-center min-h-[48px] px-4 py-2 rounded-2xl liquid-glass-card group">
            <img
              src="/assets/images/routiva-logo-desktop.png"
              alt="Routiva Logo"
              className="h-7 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </Link>
        </div>

        {/* Center Liquid Glass Showcase Card */}
        <div className="my-auto py-4 relative z-10 max-w-lg w-full mx-auto">
          <div className="liquid-glass rounded-3xl p-6 xl:p-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-card text-foreground text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span>Welcome Back Commuter</span>
            </div>

            <h1 className="text-3xl xl:text-[2.25rem] font-black text-foreground tracking-tight leading-[1.15] xl:leading-[1.15]">
              <span className="block">Your daily route buddy is</span>
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-primary via-orange-600 to-amber-600">
                ready to travel.
              </span>
            </h1>

            <p className="text-foreground/85 text-sm leading-relaxed font-medium">
              Sign in to check live compatible commute matches, review pending requests, and manage shared petrol splits.
            </p>

            {/* Frosted Commute Preview Card */}
            <div className="liquid-glass-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-bold text-foreground">Active Daily Route</span>
                </div>
                <span className="text-[11px] font-bold text-primary bg-orange-500/10 px-2.5 py-0.5 rounded-full border border-orange-500/20">
                  Mon - Fri Regular
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white/75 border border-white/80 space-y-1.5 text-xs font-semibold">
                <div className="flex items-center justify-between text-foreground">
                  <span className="font-bold inline-flex items-center gap-1.5">
                    <span>Nikol</span>
                    <ArrowRight className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>Thaltej (via Vijay Cross Rd)</span>
                  </span>
                  <span className="text-primary font-bold">8:30 AM</span>
                </div>
                <p className="text-[11px] text-foreground/75 font-medium">
                  Recurring route with 2 matched verified companions
                </p>
              </div>
            </div>

            {/* Benefit Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-center gap-2 p-2.5 rounded-2xl liquid-glass-card text-xs font-semibold text-foreground">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Zero Surge Pricing</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-2xl liquid-glass-card text-xs font-semibold text-foreground">
                <KeyRound className="w-4 h-4 text-primary shrink-0" />
                <span>Predictable Daily Buddy</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Tagline */}
        <div className="relative z-10 w-full max-w-lg mx-auto min-h-[48px] px-4 py-2 rounded-2xl liquid-glass-card flex items-center justify-between text-xs text-foreground font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span>Ahmedabad</span>
            <ArrowRight className="w-3 h-3 text-primary" />
            <span>Gandhinagar Corridor</span>
          </span>
          <span className="text-primary font-bold">Routiva Community</span>
        </div>
      </div>

      {/* RIGHT SIDE: Auth Form (Independently Scrollable) */}
      <div className="col-span-12 lg:col-span-7 xl:col-span-7 lg:h-screen lg:overflow-y-auto px-4 sm:px-8 xl:px-16 py-8 sm:py-10 relative">
        <div className="min-h-full flex flex-col justify-center items-center">
          <div className="w-full max-w-xl">
          {/* Mobile Logo View */}
          <div className="lg:hidden text-center mb-6">
            <Link to="/" className="inline-block group">
              <img
                src="/assets/images/routiva-logo-desktop.png"
                alt="Routiva Logo"
                className="h-8 w-auto object-contain mx-auto"
              />
            </Link>
          </div>

          <div className="text-left mb-6">
            <h2 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
              Sign In to Your Commute
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 font-medium">
              Access your active route, live matches and connected daily ride buddies
            </p>
          </div>

          {/* Form Card */}
          <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-card space-y-5">
            {/* Login Form */}
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-secondary/50 border border-border rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-secondary/50 border border-border rounded-xl pl-10 pr-10 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs sm:text-sm shadow-glow flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-2"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Authenticating...' : 'Sign In'}
              </button>
            </form>

            <div className="pt-4 border-t border-border text-center text-xs text-muted-foreground font-medium">
              Don't have an account yet?{' '}
              <Link to="/register" className="text-primary hover:underline font-bold ml-1">
                Create Account
              </Link>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
