import React from 'react';
import { TrendingUp, AlertTriangle, Car, User, X, ArrowRight } from 'lucide-react';

export default function ProblemSection() {
  return (
    <section className="py-10 sm:py-12 relative bg-secondary/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <span className="px-3.5 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-bold uppercase tracking-wider border border-border inline-block mb-3">
            The Commuter Dilemma
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground tracking-tight">
            Daily Travel Shouldn't Be a Daily Problem.
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg mt-4 leading-relaxed font-medium">
            Thousands of commuters in Ahmedabad & Gandhinagar travel the exact same roads at the exact same hour every morning. 
            Yet riders drive with empty seats while seekers struggle with daily ride apps.
          </p>
        </div>

        {/* Two Commuter Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 max-w-5xl mx-auto">
          {/* Card 1: The Rider */}
          <div className="bg-card border border-border/80 hover:border-primary/60 rounded-3xl p-6 sm:p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg flex flex-col justify-between group shadow-card">
            <div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500/15 to-secondary text-primary flex items-center justify-center border border-orange-500/20 shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-105 transition-all duration-300 shadow-sm">
                    <Car className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary bg-orange-500/10 border border-orange-500/20 px-3 py-1 rounded-full">
                    Vehicle Owner
                  </span>
                </div>
                <span className="text-xs text-rose-600 font-semibold flex items-center gap-1 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-full shrink-0">
                  <TrendingUp className="w-3.5 h-3.5" /> ₹6,000+ Petrol/Mo
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-foreground mb-3">
                "I already travel this route every single day."
              </h3>
              <p className="text-muted-foreground text-sm leading-relaxed mb-5 font-medium">
                Driving alone every morning, absorbing 100% of rising petrol costs, servicing, tolls, and parking expenses with 3 empty seats in the car.
              </p>

              <ul className="space-y-2.5 text-xs text-muted-foreground font-semibold">
                <li className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-rose-500 shrink-0" /> High fuel bills on fixed daily commutes
                </li>
                <li className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-rose-500 shrink-0" /> Empty seats going to waste every day
                </li>
                <li className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-rose-500 shrink-0" /> Lonely, stressful drive in peak traffic
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-primary font-bold">Routiva Solution:</span>
              <span className="text-xs text-foreground font-semibold bg-secondary px-3.5 py-1.5 rounded-full border border-border">
                Recover 60% fuel cost with a verified buddy
              </span>
            </div>
          </div>

          {/* Card 2: The Seeker */}
          <div className="bg-card border border-border/80 hover:border-primary/60 rounded-3xl p-6 sm:p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg flex flex-col justify-between group shadow-card">
            <div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500/15 to-secondary text-primary flex items-center justify-center border border-orange-500/20 shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-105 transition-all duration-300 shadow-sm">
                    <User className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-orange-600 bg-orange-500/10 border border-orange-500/20 px-3 py-1 rounded-full">
                    Daily Commuter
                  </span>
                </div>
                <span className="text-xs text-rose-600 font-semibold flex items-center gap-1 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-full shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5" /> 2x Surge Pricing
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-foreground mb-3">
                "I need a reliable ride along this route."
              </h3>
              <p className="text-muted-foreground text-sm leading-relaxed mb-5 font-medium">
                Spending 30 minutes every morning waiting for cab drivers, dealing with peak surge charges, last-minute cancellations, and unpredictable daily costs.
              </p>

              <ul className="space-y-2.5 text-xs text-muted-foreground font-semibold">
                <li className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-rose-500 shrink-0" /> Unpredictable 2x to 3x surge fares
                </li>
                <li className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-rose-500 shrink-0" /> Driver cancellations right before work
                </li>
                <li className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-rose-500 shrink-0" /> Booking afresh every single morning
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-primary font-bold">Routiva Solution:</span>
              <span className="text-xs text-foreground font-semibold bg-secondary px-3.5 py-1.5 rounded-full border border-border">
                Fixed reliable commute with the same trusted partner
              </span>
            </div>
          </div>
        </div>

        {/* The Connection Formula */}
        <div className="mt-8 w-fit max-w-full mx-auto glass-panel-glow rounded-full px-4 py-2.5 sm:px-6 sm:py-3 text-center flex flex-wrap lg:flex-nowrap items-center justify-center gap-2.5 sm:gap-3 text-xs sm:text-sm font-bold text-foreground">
          <span className="px-4 py-1.5 rounded-full bg-secondary text-secondary-foreground border border-border whitespace-nowrap">
            Rider (Empty Seat)
          </span>
          <span className="text-primary text-lg leading-none shrink-0">+</span>
          <span className="px-4 py-1.5 rounded-full bg-secondary text-secondary-foreground border border-border whitespace-nowrap">
            Seeker (Shared Route)
          </span>
          <span className="text-primary text-lg leading-none shrink-0">=</span>
          <span className="px-5 py-1.5 rounded-full bg-primary text-primary-foreground font-extrabold shadow-glow whitespace-nowrap inline-flex items-center gap-1.5">
            <span>ROUTIVA (1 Match</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            <span>Months of Peace)</span>
          </span>
        </div>
      </div>
    </section>
  );
}
