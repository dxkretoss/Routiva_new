import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Route,
  ArrowRight,
  Search,
  ShieldCheck,
  TrendingDown,
  Users,
  Sparkles
} from 'lucide-react';
import HeroRouteVisualizer from './HeroRouteVisualizer';
import { useAuth } from '../context/AuthContext';

export default function Hero() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleStartAs = (role) => {
    if (isAuthenticated) {
      navigate('/create-commute');
    } else {
      navigate(`/register?role=${role}`);
    }
  };

  return (
    <section className="relative min-h-[100dvh] lg:h-[100dvh] lg:min-h-[660px] lg:max-h-[940px] flex items-center pt-20 pb-8 lg:pt-20 lg:pb-6 overflow-hidden">
      {/* Full-Bleed Scenic Background Image */}
      <img
        src="/assets/images/hero-commute-bg.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02] select-none pointer-events-none"
      />

      {/* Atmospheric Vignette & Smooth Bottom Transition */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-[#fffcf5]/90 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-amber-950/20 via-transparent to-orange-950/15 pointer-events-none" />

      {/* Luminous Ambient Refraction Orbs Behind Glass Panels */}
      <div className="absolute top-1/4 left-1/4 w-[420px] h-[320px] bg-primary/25 rounded-full blur-[110px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/5 w-[460px] h-[340px] bg-amber-300/25 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* Left Column: Liquid Frosted Glass Hero Copy & Actions */}
          <div className="lg:col-span-5 liquid-glass rounded-3xl p-5 sm:p-6 xl:p-7 h-full flex flex-col justify-between">
            <div>
            {/* Top Glass Pill Badge */}
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full liquid-glass-card text-foreground text-[11px] sm:text-xs font-semibold mb-4">
              <span className="flex h-2 w-2 rounded-full bg-primary animate-ping" />
              <span>Routiva Daily Matcher</span>
              <span className="text-foreground/40">|</span>
              <span className="font-bold inline-flex items-center gap-1">
                <span>Ahmedabad</span>
                <ArrowRight className="w-3 h-3 text-primary" />
                <span>Gandhinagar</span>
              </span>
            </div>

            {/* Headline */}
            <h1 className="text-3xl sm:text-4xl xl:text-[2.75rem] font-black tracking-tight text-foreground leading-[1.15] sm:leading-[1.15] xl:leading-[1.15] mb-3.5 drop-shadow-sm">
              <span className="block">Your Daily Route.</span>
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-primary via-orange-600 to-amber-600">
                Your Ride Partner.
              </span>
            </h1>

            {/* Supporting Pitch */}
            <p className="text-xs sm:text-sm xl:text-[15px] text-foreground/85 leading-relaxed mb-5 font-medium">
              Routiva connects commuters traveling the same corridor every day — helping riders share empty seats and seekers lock in a reliable daily ride.
            </p>

            {/* Primary & Glass Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <button
                type="button"
                onClick={() => handleStartAs('seeker')}
                className="flex-1 sm:flex-none px-6 py-3 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-sm shadow-glow flex items-center justify-center gap-2 transform active:scale-95 transition-all"
              >
                <Search className="w-4 h-4" />
                <span>Find My Ride</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#interactive-demo"
                className="flex-1 sm:flex-none px-5 py-3 rounded-full liquid-glass-card hover:bg-white/80 text-foreground text-sm font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <Sparkles className="w-4 h-4 text-primary" />
                <span>How It Works</span>
              </a>
            </div>
            </div>

            {/* Compact 2x2 Frosted Glass Feature Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="liquid-glass-card rounded-2xl p-3">
                <div className="text-[11px] text-foreground/75 font-semibold flex items-center gap-1.5">
                  <Route className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Matching</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-foreground mt-0.5">
                  Full Route Points
                </div>
              </div>

              <div className="liquid-glass-card rounded-2xl p-3">
                <div className="text-[11px] text-foreground/75 font-semibold flex items-center gap-1.5">
                  <TrendingDown className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Cost Savings</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-foreground mt-0.5">
                  Save 60% Monthly
                </div>
              </div>

              <div className="liquid-glass-card rounded-2xl p-3">
                <div className="text-[11px] text-foreground/75 font-semibold flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Commute Model</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-foreground mt-0.5 inline-flex items-center gap-1">
                  <span>1 Match</span>
                  <ArrowRight className="w-3 h-3 text-primary" />
                  <span>Daily Buddy</span>
                </div>
              </div>

              <div className="liquid-glass-card rounded-2xl p-3">
                <div className="text-[11px] text-foreground/75 font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Safety</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-foreground mt-0.5">
                  Verified Profiles
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Liquid Glass Live Route Overlap Simulation */}
          <div className="lg:col-span-7 h-full">
            <HeroRouteVisualizer />
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
