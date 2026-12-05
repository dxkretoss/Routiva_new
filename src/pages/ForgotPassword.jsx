import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const { requestPasswordReset, resetPassword } = useAuth();
  const { addToast } = useNotifications();

  const [step, setStep] = useState(1); // 1: Enter email, 2: Enter OTP + New Password, 3: Success
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let timer;
    if (step === 2 && resendTimer > 0) {
      timer = setInterval(() => setResendTimer((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [step, resendTimer]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      addToast('Please enter a valid email address.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await requestPasswordReset(cleanEmail);
      if (res?.success) {
        setStep(2);
        setResendTimer(60);
        if (res.devOtp) {
          addToast(`Offline mode OTP: ${res.devOtp} (expires in 10 mins)`, 'info');
        } else {
          addToast('6-digit password reset OTP sent to your email!', 'success');
        }
      }
    } catch (err) {
      addToast(err.message || 'Could not send reset code.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setLoading(true);
    try {
      const res = await requestPasswordReset(email.trim());
      if (res?.success) {
        setResendTimer(60);
        if (res.devOtp) {
          addToast(`Offline mode OTP: ${res.devOtp}`, 'info');
        } else {
          addToast('A new 6-digit reset OTP has been sent to your email.', 'info');
        }
      }
    } catch (err) {
      addToast(err.message || 'Failed to resend OTP.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      addToast('Please enter the complete 6-digit OTP code.', 'error');
      return;
    }
    if (newPassword.length < 6) {
      addToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast('Passwords do not match.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword(email.trim(), cleanOtp, newPassword);
      if (res?.success) {
        setStep(3);
        addToast('Password updated successfully!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Failed to reset password.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-background text-foreground grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT SIDE: Scenic Background + Liquid Frosted Glass Recovery Showcase (Desktop Sticky) */}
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
              <span>Secure Account Recovery</span>
            </div>

            <h1 className="text-3xl xl:text-[2.25rem] font-black text-foreground tracking-tight leading-[1.15] xl:leading-[1.15]">
              <span className="block">Get back to your</span>
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-primary via-orange-600 to-amber-600">
                daily commute route.
              </span>
            </h1>

            <p className="text-foreground/85 text-sm leading-relaxed font-medium">
              Verify your registered email with a time-limited 6-digit OTP code and set a new password in seconds.
            </p>

            {/* Security Steps Card */}
            <div className="liquid-glass-card rounded-2xl p-4 space-y-2.5 text-xs font-semibold">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">3-Step Verification</span>
                <span className="text-[11px] font-bold text-primary bg-orange-500/10 px-2.5 py-0.5 rounded-full border border-orange-500/20">
                  10 Min Expiry
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/75 border border-white/80">
                  <Mail className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-foreground">Enter your verified account email address</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/75 border border-white/80">
                  <KeyRound className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-foreground">Verify the 6-digit OTP code from your inbox</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/75 border border-white/80">
                  <Lock className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-foreground">Choose a strong new password and sign back in</span>
                </div>
              </div>
            </div>

            {/* Benefit Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-center gap-2 p-2.5 rounded-2xl liquid-glass-card text-xs font-semibold text-foreground">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Bcrypt Encrypted</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-2xl liquid-glass-card text-xs font-semibold text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Instant Session Reset</span>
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

      {/* RIGHT SIDE: Forgot Password Form (Independently Scrollable) */}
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
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline mb-3"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>

              <h2 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                {step === 1 && 'Forgot Your Password?'}
                {step === 2 && 'Verify Code & Reset Password'}
                {step === 3 && 'Password Reset Complete'}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 font-medium">
                {step === 1 && 'Enter your registered email address and we will send you a 6-digit verification code.'}
                {step === 2 && `Enter the 6-digit code sent to ${email.trim().toLowerCase()} and choose a new password.`}
                {step === 3 && 'Your password has been securely updated. Use your new password to sign in.'}
              </p>
            </div>

            {/* Form Card */}
            <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-card space-y-5">
              {step === 1 && (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Registered Email Address *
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

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs sm:text-sm shadow-glow flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                  >
                    <KeyRound className="w-4 h-4" />
                    {loading ? 'Sending Reset OTP...' : 'Send 6-Digit Reset Code'}
                  </button>
                </form>
              )}

              {step === 2 && (
                <form onSubmit={handleResetSubmit} className="space-y-4 animate-fadeIn">
                  <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-500/25 text-xs text-foreground flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Reset Code Dispatched</span>
                      <span className="font-medium text-muted-foreground">
                        Check your inbox for <strong>{email.trim().toLowerCase()}</strong>. Code expires in 10 minutes.
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      6-Digit Reset OTP Code *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      placeholder="• • • • • •"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      className="w-full text-center tracking-[0.5em] text-xl font-black bg-secondary/50 border border-border rounded-xl py-2.5 text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        New Password *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          placeholder="At least 6 characters"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full bg-secondary/50 border border-border rounded-xl pl-10 pr-10 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Confirm Password *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full bg-secondary/50 border border-border rounded-xl pl-10 pr-10 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs sm:text-sm shadow-glow flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {loading ? 'Updating Password...' : 'Verify OTP & Update Password'}
                  </button>

                  <div className="flex items-center justify-between pt-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setStep(1);
                        setOtpCode('');
                      }}
                      className="text-muted-foreground hover:text-foreground font-semibold inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Change Email</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={resendTimer > 0 || loading}
                      className="text-primary hover:underline font-bold disabled:text-muted-foreground flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${resendTimer > 0 ? 'animate-spin' : ''}`} />
                      <span>{resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend Code'}</span>
                    </button>
                  </div>
                </form>
              )}

              {step === 3 && (
                <div className="py-4 text-center space-y-4 animate-fadeIn">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-foreground">All Set!</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground font-medium max-w-sm mx-auto">
                      Your password has been reset. Previous sessions have been signed out for security.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="w-full py-3.5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs sm:text-sm shadow-glow flex items-center justify-center gap-2 transition-all"
                  >
                    <span>Sign In with New Password</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="pt-4 border-t border-border text-center text-xs text-muted-foreground font-medium">
                Remembered your password?{' '}
                <Link to="/login" className="text-primary hover:underline font-bold ml-1">
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
