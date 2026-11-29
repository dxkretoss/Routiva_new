import React, { useState, useEffect } from 'react';
import { 
  Car, 
  User, 
  MapPin, 
  CheckCircle2, 
  ArrowRight, 
  Play, 
  Pause, 
  RotateCcw,
  Sparkles,
  Users,
  Clock,
  Check
} from 'lucide-react';

const RIDER_STOPS = [
  { id: 1, name: 'Nikol', note: 'Start Point', seekerAction: 'Seeker Joins Ride' },
  { id: 2, name: 'Naroda', note: 'En Route Point', seekerAction: 'Traveling Together' },
  { id: 3, name: 'Memco', note: 'En Route Point', seekerAction: 'Traveling Together' },
  { id: 4, name: 'Shahibaug', note: 'En Route Point', seekerAction: 'Traveling Together' },
  { id: 5, name: 'Income Tax', note: 'Ashram Road', seekerAction: 'Traveling Together' },
  { id: 6, name: 'Vijay Cross Road', note: 'Seeker Destination', seekerAction: 'Seeker Dropped Off Successfully' },
  { id: 7, name: 'Gurukul', note: 'En Route Point', seekerAction: 'Rider Continues Solo' },
  { id: 8, name: 'Thaltej', note: 'Rider Final Destination', seekerAction: 'Trip Completed' }
];

export default function HeroRouteVisualizer() {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % RIDER_STOPS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const currentStop = RIDER_STOPS[currentStep];
  const isSeekerOnboard = currentStep >= 0 && currentStep <= 5;
  const isSeekerDropped = currentStep > 5;

  return (
    <div className="w-full h-full flex flex-col justify-between liquid-glass rounded-3xl p-4 sm:p-5 overflow-hidden relative">
      {/* Background Decorative Subtle Glow */}
      <div className="absolute top-0 right-0 w-72 h-72 bg-primary/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
      <div className="absolute bottom-0 left-0 w-72 h-72 bg-amber-400/15 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>

      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4 relative z-10 border-b border-white/60 pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full liquid-glass-card text-foreground text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              Live Route Overlap Simulation
            </span>
          </div>
          <p className="text-xs sm:text-sm font-bold text-foreground mt-1">
            "Same route doesn't mean same destination."
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="w-9 h-9 rounded-full liquid-glass-card hover:bg-white/90 text-foreground flex items-center justify-center transition-all"
            title={isPlaying ? 'Pause simulation' : 'Play simulation'}
          >
            {isPlaying ? <Pause className="w-4 h-4 text-foreground" /> : <Play className="w-4 h-4 text-primary" />}
          </button>
          <button
            type="button"
            onClick={() => { setCurrentStep(0); setIsPlaying(true); }}
            className="w-9 h-9 rounded-full liquid-glass-card hover:bg-white/90 text-foreground flex items-center justify-center transition-all"
            title="Reset"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Top Commuter Profiles Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 relative z-10">
        {/* Rider Card */}
        <div className="liquid-glass-card rounded-2xl p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/75 border border-white/80 flex items-center justify-center text-primary font-bold shadow-sm shrink-0">
              <Car className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-foreground text-xs sm:text-sm">Rahul (Rider)</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/70 text-secondary-foreground font-semibold border border-white/80">
                  Hyundai i20
                </span>
              </div>
              <div className="text-[11px] text-foreground/75 flex items-center gap-1 mt-0.5 font-medium truncate">
                <span className="text-foreground font-bold">Nikol</span>
                <ArrowRight className="w-3 h-3 text-primary shrink-0" />
                <span className="text-foreground font-bold">Thaltej</span>
                <span>• 8:30 AM</span>
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] text-foreground/65 block font-semibold">Full Route</span>
            <span className="text-xs font-bold text-primary">8 Stops</span>
          </div>
        </div>

        {/* Seeker Card */}
        <div className="liquid-glass-card rounded-2xl p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/75 border border-white/80 flex items-center justify-center text-primary font-bold shadow-sm shrink-0">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-foreground text-xs sm:text-sm">Ananya (Seeker)</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/70 text-secondary-foreground font-semibold border border-white/80">
                  Needs Ride
                </span>
              </div>
              <div className="text-[11px] text-foreground/75 flex items-center flex-wrap gap-x-1 gap-y-0.5 mt-0.5 font-medium">
                <span className="text-foreground font-bold">Nikol</span>
                <ArrowRight className="w-3 h-3 text-primary shrink-0" />
                <span className="text-foreground font-bold">Vijay Cross Rd</span>
                <span>• 8:35 AM</span>
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] text-foreground/65 block font-semibold">Match Status</span>
            <span className="text-xs font-bold text-primary flex items-center justify-end gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 98%
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Animated Route Progress Bar */}
      <div className="relative z-10 liquid-glass-card rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/80 mb-2">
          <span className="font-semibold flex items-center gap-1 text-foreground">
            <MapPin className="w-3.5 h-3.5 text-primary" />
            Current Vehicle Location:
          </span>
          <span className="font-bold text-foreground bg-white/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/80 shadow-sm">
            {currentStop.name} ({currentStop.note})
          </span>
        </div>

        {/* Horizontal Node Track */}
        <div className="relative pt-6 pb-4">
          {/* Base Track Line */}
          <div className="absolute top-10 left-3 right-3 h-2 bg-border rounded-full -translate-y-1/2"></div>
          
          {/* Traveled Rider Route Line */}
          <div 
            className="absolute top-10 left-3 h-2 bg-gradient-to-r from-primary to-orange-400 rounded-full -translate-y-1/2 transition-all duration-700 shadow-glow"
            style={{ width: `${(currentStep / (RIDER_STOPS.length - 1)) * 100}%` }}
          ></div>

          {/* Shared Seeker Segment Highlight */}
          <div 
            className="absolute top-10 left-3 h-2 bg-primary/30 rounded-full -translate-y-1/2 pointer-events-none"
            style={{ width: `${(5 / (RIDER_STOPS.length - 1)) * 100}%` }}
          ></div>

          {/* Route Stop Nodes */}
          <div className="relative flex justify-between">
            {RIDER_STOPS.map((stop, index) => {
              const isPassed = index <= currentStep;
              const isCurrent = index === currentStep;
              const isSeekerSegment = index <= 5;

              return (
                <div 
                  key={stop.id}
                  onClick={() => { setCurrentStep(index); setIsPlaying(false); }}
                  className="flex flex-col items-center cursor-pointer group"
                  style={{ width: `${100 / RIDER_STOPS.length}%` }}
                >
                  {/* Node Circle */}
                  <div 
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                      isCurrent 
                        ? 'bg-primary text-primary-foreground ring-4 ring-primary/30 scale-125 z-20 shadow-glow' 
                        : isPassed 
                        ? 'bg-primary text-primary-foreground z-10' 
                        : isSeekerSegment
                        ? 'bg-card border-2 border-primary text-primary'
                        : 'bg-card border border-border text-muted-foreground'
                    }`}
                  >
                    {isPassed && !isCurrent ? <Check className="w-3.5 h-3.5" /> : index + 1}
                  </div>

                  {/* Node Label */}
                  <div className="mt-2 text-center">
                    <span className={`text-[11px] sm:text-xs font-semibold block transition-colors leading-tight ${
                      isCurrent 
                        ? 'text-primary font-bold' 
                        : isPassed 
                        ? 'text-foreground' 
                        : 'text-muted-foreground'
                    }`}>
                      {stop.name}
                    </span>
                    {index === 0 && (
                      <span className="text-[9px] text-primary font-bold block">Pickup</span>
                    )}
                    {index === 5 && (
                      <span className="text-[9px] text-orange-600 font-bold block">Drop Point</span>
                    )}
                    {index === 7 && (
                      <span className="text-[9px] text-muted-foreground font-medium block">Final Stop</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dynamic Status Message */}
        <div className="mt-3 p-3 rounded-xl bg-white/65 backdrop-blur-lg border border-white/80 flex flex-col sm:flex-row items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <span className="px-2.5 py-1 rounded-lg bg-white/80 text-secondary-foreground font-semibold flex items-center gap-1.5 border border-white/80">
              {isSeekerOnboard ? (
                <>
                  <Users className="w-4 h-4 text-primary" />
                  <span>In Vehicle Together</span>
                </>
              ) : isSeekerDropped ? (
                <>
                  <Car className="w-4 h-4 text-primary" />
                  <span>Rider Solo Segment</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 text-primary" />
                  <span>Waiting at Pickup</span>
                </>
              )}
            </span>
            <span className="text-foreground font-bold">
              {currentStop.seekerAction}
            </span>
          </div>

          <div className="text-[11px] text-primary font-bold bg-white/75 px-2.5 py-1 rounded-lg border border-white/80">
            Matched via Vijay Cross Road
          </div>
        </div>
      </div>
    </div>
  );
}
