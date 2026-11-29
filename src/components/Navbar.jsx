import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Route,
  Menu,
  X,
  User,
  LogOut,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

export default function Navbar() {
  const { user, profile, isAuthenticated, logoutUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isAuthPage = location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/register') ||
    location.pathname.startsWith('/forgot-password') ||
    location.pathname.startsWith('/onboarding');

  return (
    <header className="fixed top-3 left-0 right-0 z-40 px-4 sm:px-6 lg:px-8 pointer-events-none">
      <div
        className={`max-w-7xl mx-auto pointer-events-auto rounded-2xl backdrop-blur-2xl backdrop-saturate-150 px-4 sm:px-5 py-2.5 transition-all duration-300 ${
          scrolled
            ? 'bg-[#fffaf2]/90 border border-border shadow-[0_14px_34px_-8px_rgba(32,18,6,0.18),inset_0_1px_0_0_rgba(255,255,255,0.95)]'
            : 'bg-white/65 border border-white/80 shadow-[0_10px_30px_-8px_rgba(32,18,6,0.14),inset_0_1px_0_0_rgba(255,255,255,0.9)]'
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center shrink-0 group">
            <img
              src="/assets/images/routiva-logo-desktop.png"
              alt="Routiva Logo"
              className="h-7 md:h-8 w-auto object-contain hidden sm:block transition-transform group-hover:scale-105"
            />
            <img
              src="/assets/images/routiva-logo-mobile.png"
              alt="Routiva Logo"
              className="h-7 w-auto object-contain sm:hidden transition-transform group-hover:scale-105"
            />
          </Link>

          {/* Desktop Navigation */}
          {!isAuthPage && (
            <nav className="hidden lg:flex items-center gap-1.5 text-[13px] xl:text-sm font-semibold text-foreground whitespace-nowrap">
              <a
                href="/#how-it-works"
                className="px-3.5 py-1.5 rounded-full hover:bg-white/80 hover:text-primary transition-all"
              >
                How It Works
              </a>
              <a
                href="/#full-route"
                className="px-3.5 py-1.5 rounded-full hover:bg-white/80 hover:text-primary transition-all"
              >
                Route Points
              </a>
              <a
                href="/#plans"
                className="px-3.5 py-1.5 rounded-full hover:bg-white/80 hover:text-primary transition-all"
              >
                Plans
              </a>
              <a
                href="/#faq"
                className="px-3.5 py-1.5 rounded-full hover:bg-white/80 hover:text-primary transition-all"
              >
                FAQs
              </a>
            </nav>
          )}

          {/* Action CTAs */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="px-4 py-2 text-xs xl:text-sm font-bold text-primary-foreground bg-primary hover:bg-primary-hover rounded-full shadow-glow transition-all flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Route className="w-4 h-4" />
                  Go to Dashboard
                </Link>

                <Link
                  to="/profile"
                  className="w-9 h-9 rounded-full bg-white/80 border border-border hover:border-primary p-0.5 flex items-center justify-center overflow-hidden transition-all shadow-sm"
                  title="My Profile"
                >
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <User className="w-4 h-4 text-foreground" />
                  )}
                </Link>

                <button
                  onClick={logoutUser}
                  className="w-9 h-9 rounded-full text-foreground/75 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-full text-xs xl:text-sm font-bold text-foreground hover:bg-white/80 hover:text-primary transition-all whitespace-nowrap"
                >
                  Log In
                </Link>

                <Link
                  to="/register"
                  className="px-5 py-2 text-xs xl:text-sm font-bold text-primary-foreground bg-primary hover:bg-primary-hover rounded-full shadow-glow transition-all flex items-center gap-1 whitespace-nowrap"
                >
                  Get Started
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2 md:hidden">
            {isAuthenticated && (
              <Link
                to="/dashboard"
                className="p-2 text-primary bg-secondary rounded-lg border border-border"
              >
                <Route className="w-5 h-5" />
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-foreground bg-card border border-border rounded-xl shadow-sm"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden glass-panel border-b border-border px-4 pt-3 pb-6 mt-3 space-y-4 animate-fadeIn">
          <nav className="flex flex-col gap-2 text-base font-semibold text-foreground">
            <a
              href="/#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-secondary"
            >
              How It Works
            </a>
            <a
              href="/#full-route"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-secondary text-primary flex items-center justify-between"
            >
              <span>Full Route Feature</span>
              <span className="text-xs px-2 py-0.5 rounded bg-secondary text-secondary-foreground font-bold">Unique</span>
            </a>
            <a
              href="/#plans"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-secondary"
            >
              Plans
            </a>
            <a
              href="/#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-secondary"
            >
              FAQs
            </a>
          </nav>

          <div className="pt-3 border-t border-border flex flex-col gap-2.5">
            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3 text-center font-bold text-primary-foreground bg-primary rounded-xl"
                >
                  Go to Dashboard
                </Link>
                <button
                  onClick={() => { logoutUser(); setMobileMenuOpen(false); }}
                  className="w-full py-2.5 text-center font-semibold text-rose-600 bg-rose-50 rounded-xl"
                >
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3 text-center font-bold text-primary-foreground bg-primary rounded-xl shadow-glow"
                >
                  Create Account (Email OTP)
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-2.5 text-center font-bold text-foreground bg-card border border-border rounded-xl"
                >
                  Log In
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
