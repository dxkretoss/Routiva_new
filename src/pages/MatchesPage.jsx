import React, { useState, useMemo } from 'react';
import { RefreshCw, Route, Info, Car, Bike, Repeat } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import MatchResultCard from '../components/MatchResultCard';
import { useCommute } from '../context/CommuteContext';
import { isTwoWheelerType } from '../lib/vehicleValidation';

export default function MatchesPage() {
  const { matches, activeCommute, loadingMatches, refreshMatches } = useCommute();
  const [minScore] = useState(60);
  const [vehicleFilter, setVehicleFilter] = useState('all'); // 'all' | 'car' | 'two_wheeler'
  const [roundTripOnly, setRoundTripOnly] = useState(false);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if ((m.matchScore ?? 0) < minScore) return false;
      if (roundTripOnly && !m.scoreBreakdown?.returnTimeMatch) return false;

      if (vehicleFilter !== 'all') {
        const vType = m.vehicle?.vehicle_type;
        if (!vType) return false;
        const isTwoWheeler = isTwoWheelerType(vType);
        if (vehicleFilter === 'two_wheeler' && !isTwoWheeler) return false;
        if (vehicleFilter === 'car' && isTwoWheeler) return false;
      }
      return true;
    });
  }, [matches, minScore, vehicleFilter, roundTripOnly]);

  return (
    <DashboardLayout
      title="Find Compatible Matches"
      subtitle={activeCommute ? `${activeCommute.start_location} → ${activeCommute.destination_location}` : 'Ahmedabad Corridor'}
    >
      <div className="space-y-6">
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              Live Compatible Commute Partners
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5 font-medium">
              Matching for: <strong className="text-foreground">{activeCommute ? `${activeCommute.start_location} → ${activeCommute.destination_location}` : 'Default Route'}</strong>
            </p>
          </div>

          <button
            onClick={() => refreshMatches(activeCommute?.id)}
            disabled={loadingMatches}
            className="px-4 py-2 rounded-xl bg-card border border-border hover:border-primary text-xs font-bold text-foreground flex items-center gap-1.5 transition-all self-start sm:self-auto shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMatches ? 'animate-spin text-primary' : ''}`} />
            Refresh Algorithm
          </button>
        </div>

        {/* Informational Banner on Partial Matching */}
        <div className="p-4 rounded-2xl bg-orange-50 border border-primary/30 text-xs text-foreground flex items-start gap-3 shadow-sm">
          <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <p className="font-medium">
            <strong>Core Matching Principle:</strong> You are matched if your journey overlaps the Rider's full route. 
            The Rider does not need to have the same destination as you — you will be dropped off at your designated stop along their path!
          </p>
        </div>

        {/* Vehicle & Round-Trip Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border rounded-2xl p-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Vehicles', Icon: null },
              { id: 'car', label: 'Car / EV Car', Icon: Car },
              { id: 'two_wheeler', label: 'Bike / Scooter', Icon: Bike }
            ].map(({ id, label, Icon }) => {
              const selected = vehicleFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVehicleFilter(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    selected
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" />}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setRoundTripOnly(!roundTripOnly)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              roundTripOnly
                ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30'
                : 'bg-secondary/50 text-muted-foreground border-border hover:text-foreground'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>Round-Trip Return Match</span>
          </button>
        </div>

        {/* Results Stream */}
        {loadingMatches ? (
          <div className="text-center py-16 space-y-3">
            <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs text-muted-foreground font-medium">Evaluating sequenced route coordinates & proximity...</p>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="bg-card border border-border rounded-3xl p-10 text-center space-y-3 shadow-card">
            <div className="w-12 h-12 rounded-2xl bg-secondary border border-border flex items-center justify-center mx-auto text-primary">
              <Route className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-foreground">No Direct Matches Found Right Now</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto font-medium">
              We couldn't find a partner along your exact corridor at this moment. 
              Try expanding your time flexibility or pickup tolerance in your commute settings.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredMatches.map((m, idx) => (
              <MatchResultCard key={idx} match={m} />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
