import React from 'react';
import {
  ShieldCheck,
  Lock,
  UserCheck,
  PhoneCall,
  AlertOctagon,
  Clock,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

const TRUST_FEATURES = [
  {
    title: 'Email & Phone OTP',
    desc: 'Every member verifies their email and mobile number before communicating or initiating connection requests.',
    icon: PhoneCall,
    label: 'Active Verification',
    tone: 'live'
  },
  {
    title: 'Row Level Security (RLS)',
    desc: 'Strict database isolation. Your exact home address and contact details are shielded until a mutual connection request is accepted.',
    icon: Lock,
    label: 'Encrypted Isolation',
    tone: 'live'
  },
  {
    title: 'Govt ID & Driving License RC',
    desc: 'Aadhaar, Driving License, and Vehicle RC verification pipelines designed for automated KYC integration.',
    icon: UserCheck,
    label: 'KYC Pipeline Ready',
    tone: 'ready'
  },
  {
    title: 'Instant Report & Block',
    desc: 'Users can instantly report inappropriate behavior or block users to maintain a respectful, safe commuting environment.',
    icon: AlertOctagon,
    label: '24x7 Moderation',
    tone: 'live'
  },
  {
    title: 'Corporate Badges',
    desc: 'Connect with fellow commuters from GIFT City, Infocity, and SG Highway IT parks with verified corporate work emails.',
    icon: ShieldCheck,
    label: 'Workplace Network',
    tone: 'upcoming'
  },
  {
    title: 'Live Route Sharing SOS',
    desc: 'Share your daily commute status and estimated time of arrival with family members via SMS or WhatsApp.',
    icon: Clock,
    label: 'Safety Telemetry',
    tone: 'upcoming'
  }
];

export default function TrustSafety() {
  return (
    <section id="trust" className="py-10 sm:py-12 relative bg-secondary/30 border-t border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <span className="px-3.5 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-bold uppercase tracking-wider border border-border inline-block mb-3">
            Trust, Privacy & Safety
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground tracking-tight">
            Built for Trusted Community Commutes
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg mt-4 leading-relaxed font-medium">
            Your safety and privacy come first. We combine strict profile verification architectures,
            encrypted communications, and community feedback.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 max-w-6xl mx-auto">
          {TRUST_FEATURES.map((item) => {
            const Icon = item.icon;
            const isLive = item.tone === 'live';
            const isReady = item.tone === 'ready';

            return (
              <div
                key={item.title}
                className="bg-card border border-border/80 hover:border-primary/60 rounded-3xl p-5 sm:p-6 shadow-card hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group relative overflow-hidden flex flex-col justify-between"
              >
                {/* Top Decorative Gradient Accent Bar */}
                <div
                  className={`absolute top-0 left-0 right-0 h-1 ${
                    isLive
                      ? 'bg-gradient-to-r from-emerald-500/70 via-primary/70 to-orange-400/70'
                      : isReady
                      ? 'bg-gradient-to-r from-amber-500/70 to-orange-400/60'
                      : 'bg-gradient-to-r from-primary/40 to-amber-300/40'
                  }`}
                />

                <div>
                  {/* Icon + Title in One Line */}
                  <div className="flex items-center gap-3.5 mb-3 pt-1">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500/15 to-secondary text-primary flex items-center justify-center border border-orange-500/20 shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-105 transition-all duration-300 shadow-sm">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-[15px] sm:text-base font-extrabold text-foreground leading-snug group-hover:text-primary transition-colors">
                      {item.title}
                    </h3>
                  </div>

                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-medium">
                    {item.desc}
                  </p>
                </div>

                {/* Sleek Footer Micro-Indicator */}
                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-foreground/80">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isLive
                          ? 'bg-emerald-500'
                          : isReady
                          ? 'bg-amber-500'
                          : 'bg-orange-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 text-primary">
                    {isLive ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Enabled</span>
                      </>
                    ) : isReady ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                        <span className="text-amber-700">Ready</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-primary" />
                        <span>Roadmap</span>
                      </>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
