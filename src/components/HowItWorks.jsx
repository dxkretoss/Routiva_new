import React from 'react';
import { 
  UserCheck, 
  ToggleLeft, 
  MapPin, 
  Navigation, 
  Sparkles, 
  MessageSquare
} from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Create Your Profile & Verify Email OTP',
    desc: 'Enter your name, profession, city, and verify your email with a secure 6-digit OTP code.',
    icon: UserCheck,
    tag: 'Quick & Secure'
  },
  {
    step: '02',
    title: 'Choose Your Commute Role',
    desc: 'Select whether you are a Rider (offering empty vehicle seats), a Seeker (looking for a ride), or Both.',
    icon: ToggleLeft,
    tag: 'Flexible'
  },
  {
    step: '03',
    title: 'Add Your Origin, Destination & Route',
    desc: 'Specify your daily departure time, schedule, and all intermediate transit hubs you pass through.',
    icon: Navigation,
    tag: 'Full Route Sequence'
  },
  {
    step: '04',
    title: 'Set Preferred Pickup & Drop Points',
    desc: 'Define convenient landmarks or cross-roads near your route where you feel comfortable picking up or dropping buddies.',
    icon: MapPin,
    tag: 'Proximity Matching'
  },
  {
    step: '05',
    title: 'Routiva Finds Compatible Route Matches',
    desc: 'Our engine evaluates route overlap, sequence order (drop after pickup), time flexibility, and seat capacity.',
    icon: Sparkles,
    tag: 'Smart Algorithm'
  },
  {
    step: '06',
    title: 'Connect, Coordinate & Commute Daily',
    desc: 'Send a connection request. Once accepted, coordinate via in-app chat and travel together every day!',
    icon: MessageSquare,
    tag: 'Daily Partner'
  }
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-10 sm:py-12 relative bg-secondary/30 border-t border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <span className="px-3.5 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-bold uppercase tracking-wider border border-border inline-block mb-3">
            Simple 6-Step Workflow
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground tracking-tight">
            From Lonely Commute to Daily Route Buddy
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg mt-3 leading-relaxed font-medium">
            Here is the exact step-by-step journey of finding your ideal daily ride partner on Routiva.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.step}
                className="bg-card border border-border/80 hover:border-primary/60 rounded-3xl p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg relative overflow-hidden group shadow-card"
              >
                {/* Extra-bold Background Corner Number */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -top-1 right-4 text-6xl sm:text-7xl font-black tracking-tighter text-primary opacity-[0.14] group-hover:opacity-[0.24] transition-opacity duration-300 font-mono leading-none z-0"
                >
                  {step.step}
                </span>

                <div className="relative z-10 flex flex-col h-full">
                  <div className="mb-3">
                    <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider text-primary bg-orange-500/10 px-2.5 py-0.5 rounded-full border border-orange-500/20">
                      {step.tag}
                    </span>
                  </div>

                  {/* Icon + Title in One Line */}
                  <div className="flex items-center gap-3.5 mb-3 pr-10">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500/15 to-secondary text-primary flex items-center justify-center border border-orange-500/20 shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-105 transition-all duration-300 shadow-sm">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-[15px] sm:text-base font-extrabold text-foreground leading-snug group-hover:text-primary transition-colors">
                      {step.title}
                    </h3>
                  </div>

                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-medium">
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
