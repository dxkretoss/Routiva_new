import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Car,
  Clock,
  Edit3,
  Eye,
  IndianRupee,
  MapPin,
  Navigation,
  PauseCircle,
  PlayCircle,
  Plus,
  Route,
  Search,
  Sparkles,
  Trash2,
  User,
  Users,
  X
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import LeafletRouteMap from '../components/LeafletRouteMap';
import { useCommute } from '../context/CommuteContext';
import { useNotifications } from '../context/NotificationContext';

const formatTime12h = (timeStr) => {
  if (!timeStr) return '--';
  const [hStr, mStr] = String(timeStr).split(':');
  const hour = parseInt(hStr, 10);
  if (Number.isNaN(hour)) return timeStr;
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${(mStr || '00').slice(0, 2)} ${period}`;
};

const formatPricingLabel = (commute) => {
  const type = commute?.contribution_type || 'petrol_split';
  const amount = Number(commute?.contribution_amount ?? 0);
  if (type === 'free' || amount <= 0) {
    return 'Free Ride (₹0/day)';
  }
  if (type === 'fixed_daily') {
    return `Fixed: ₹${amount}/day`;
  }
  return `Petrol Split: ₹${amount}/day`;
};

const normalizePoints = (points = []) =>
  (points || [])
    .slice()
    .sort((a, b) => (a.sequence_order ?? 0) - (b.sequence_order ?? 0))
    .map((p) => ({
      ...p,
      lat: Number(p.lat ?? p.latitude),
      lng: Number(p.lng ?? p.longitude)
    }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));

export default function MyCommutesPage() {
  const navigate = useNavigate();
  const {
    commutes,
    activeCommute,
    setActiveCommute,
    loadingCommutes,
    toggleCommuteStatus,
    deleteCommute
  } = useCommute();
  const { addToast } = useNotifications();

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewCommute, setPreviewCommute] = useState(null);
  const [commuteToDelete, setCommuteToDelete] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const counts = useMemo(() => {
    const total = commutes.length;
    const active = commutes.filter((c) => c.status === 'active').length;
    const paused = commutes.filter((c) => c.status !== 'active').length;
    return { total, active, paused };
  }, [commutes]);

  const filteredCommutes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return commutes.filter((c) => {
      if (statusFilter === 'active' && c.status !== 'active') return false;
      if (statusFilter === 'paused' && c.status === 'active') return false;

      if (!query) return true;
      const inStart = (c.start_location || '').toLowerCase().includes(query);
      const inDest = (c.destination_location || '').toLowerCase().includes(query);
      const inStops = (c.route_points || []).some((p) =>
        (p.name || '').toLowerCase().includes(query)
      );
      const inFavs = (c.preferred_route_points || []).some((p) =>
        (p.name || '').toLowerCase().includes(query)
      );
      return inStart || inDest || inStops || inFavs;
    });
  }, [commutes, statusFilter, searchQuery]);

  const handleToggleStatus = async (commute) => {
    const nextStatus = commute.status === 'active' ? 'paused' : 'active';
    setTogglingId(commute.id);
    const res = await toggleCommuteStatus(commute.id, nextStatus);
    setTogglingId(null);

    if (res?.success) {
      addToast(
        nextStatus === 'active'
          ? 'Commute activated for daily matching.'
          : 'Commute paused.',
        'success'
      );
    } else {
      addToast(res?.error || 'Could not update commute status.', 'error');
    }
  };

  const handleFindMatches = (commute) => {
    setActiveCommute(commute);
    navigate('/matches');
  };

  const handleConfirmDelete = async () => {
    if (!commuteToDelete) return;
    setDeletingId(commuteToDelete.id);
    const res = await deleteCommute(commuteToDelete.id);
    setDeletingId(null);

    if (res?.success) {
      addToast('Commute deleted successfully.', 'success');
      if (previewCommute?.id === commuteToDelete.id) {
        setPreviewCommute(null);
      }
      setCommuteToDelete(null);
    } else {
      addToast(res?.error || 'Failed to delete commute.', 'error');
    }
  };

  const previewMapData = useMemo(() => {
    if (!previewCommute) return null;
    const stops = normalizePoints(previewCommute.route_points);
    const preferred = previewCommute.preferred_route_points || [];
    const pickups = normalizePoints(preferred.filter((p) => p.point_type === 'pickup'));
    const drops = normalizePoints(preferred.filter((p) => p.point_type === 'drop'));

    return {
      startLocation: {
        name: previewCommute.start_location,
        lat: Number(previewCommute.start_lat),
        lng: Number(previewCommute.start_lng)
      },
      destinationLocation: {
        name: previewCommute.destination_location,
        lat: Number(previewCommute.dest_lat),
        lng: Number(previewCommute.dest_lng)
      },
      routePoints: stops,
      preferredPickups: pickups,
      preferredDrops: drops,
      departureTime: previewCommute.departure_time
    };
  }, [previewCommute]);

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card border border-border rounded-3xl p-5 sm:p-6 shadow-card">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary bg-secondary px-2.5 py-1 rounded-full border border-border">
              <Route className="w-3.5 h-3.5" />
              <span>Corridor Management</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground mt-2">
              My Created Commutes
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              View, inspect route maps, pause, edit, or delete your saved daily commute corridors.
            </p>
          </div>

          <Link
            to="/create-commute"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 shadow-sm transition-all shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Commute</span>
          </Link>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-card border border-border rounded-2xl p-3.5 shadow-card">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: `All (${counts.total})` },
              { id: 'active', label: `Active (${counts.active})` },
              { id: 'paused', label: `Paused (${counts.paused})` }
            ].map((tab) => {
              const selected = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    selected
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search start, destination, or stops..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Loading State */}
        {loadingCommutes ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="bg-card border border-border rounded-3xl p-6 shadow-card animate-pulse space-y-4"
              >
                <div className="h-5 w-36 bg-secondary rounded-lg" />
                <div className="h-6 w-2/3 bg-secondary rounded-lg" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-14 bg-secondary/70 rounded-xl" />
                  <div className="h-14 bg-secondary/70 rounded-xl" />
                </div>
                <div className="h-10 bg-secondary/70 rounded-xl" />
              </div>
            ))}
          </div>
        ) : filteredCommutes.length === 0 ? (
          /* Empty State */
          <div className="bg-card border border-border rounded-3xl p-10 text-center shadow-card">
            <div className="w-12 h-12 rounded-2xl bg-secondary border border-border text-primary flex items-center justify-center mx-auto mb-3">
              <Route className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-foreground">
              {commutes.length === 0
                ? 'No commutes created yet'
                : 'No commutes match your filter'}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto mt-1">
              {commutes.length === 0
                ? 'Create your daily route corridor to discover compatible co-commuters travelling along your path.'
                : 'Try switching the status tab or clearing your search query to see all saved commutes.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {commutes.length === 0 ? (
                <Link
                  to="/create-commute"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Your First Commute</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary text-foreground text-xs font-semibold hover:bg-secondary/80 border border-border transition-all"
                >
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Commute Cards Grid */
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {filteredCommutes.map((commute) => {
              const isSelectedForMatching = activeCommute?.id === commute.id;
              const isActive = commute.status === 'active';
              const isRider = commute.commute_type === 'rider';
              const stops = normalizePoints(commute.route_points);
              const preferred = commute.preferred_route_points || [];
              const favPickups = preferred.filter((p) => p.point_type === 'pickup');
              const favDrops = preferred.filter((p) => p.point_type === 'drop');

              return (
                <div
                  key={commute.id}
                  className={`bg-card border rounded-3xl p-5 sm:p-6 shadow-card flex flex-col justify-between gap-4 transition-all ${
                    isSelectedForMatching
                      ? 'border-primary/50 ring-1 ring-primary/20'
                      : 'border-border hover:border-primary/30'
                  }`}
                >
                  {/* Top Header & Badges */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary bg-secondary px-2.5 py-1 rounded-lg border border-border">
                          {isRider ? (
                            <Car className="w-3.5 h-3.5" />
                          ) : (
                            <User className="w-3.5 h-3.5" />
                          )}
                          <span>{isRider ? 'Rider Commute' : 'Seeker Commute'}</span>
                        </span>

                        {isSelectedForMatching && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/20">
                            <Sparkles className="w-3 h-3" />
                            <span>Selected on Dashboard</span>
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={togglingId === commute.id}
                        onClick={() => handleToggleStatus(commute)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all disabled:opacity-60 ${
                          isActive
                            ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30 hover:bg-emerald-500/20'
                            : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                        }`}
                      >
                        {isActive ? (
                          <PlayCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PauseCircle className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {togglingId === commute.id
                            ? 'Updating...'
                            : isActive
                            ? 'Active'
                            : 'Paused'}
                        </span>
                      </button>
                    </div>

                    {/* Route Title */}
                    <div className="flex flex-wrap items-center gap-2 text-base sm:text-lg font-bold text-foreground">
                      <span>{commute.start_location}</span>
                      <ArrowRight className="w-4 h-4 text-primary shrink-0" />
                      <span>{commute.destination_location}</span>
                    </div>

                    {/* Key Details Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="bg-secondary/40 border border-border/80 rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          <span>Departure</span>
                        </div>
                        <div className="text-xs font-semibold text-foreground mt-0.5">
                          {formatTime12h(commute.departure_time)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          ±{commute.flexibility_minutes ?? 15} min flex
                        </div>
                      </div>

                      <div className="bg-secondary/40 border border-border/80 rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          <span>Days</span>
                        </div>
                        <div className="text-xs font-semibold text-foreground mt-0.5 truncate">
                          {(commute.days_of_week || []).join(', ') || 'Mon-Fri'}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {(commute.days_of_week || []).length} days/week
                        </div>
                      </div>

                      <div className="bg-secondary/40 border border-border/80 rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Users className="w-3 h-3" />
                          <span>{isRider ? 'Seats Offered' : 'Seats Needed'}</span>
                        </div>
                        <div className="text-xs font-semibold text-foreground mt-0.5">
                          {commute.available_seats ?? 1} seat
                          {(commute.available_seats ?? 1) === 1 ? '' : 's'}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {isRider ? 'Available' : 'Required'}
                        </div>
                      </div>

                      <div className="bg-secondary/40 border border-border/80 rounded-xl p-2.5">
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <IndianRupee className="w-3 h-3" />
                          <span>Contribution</span>
                        </div>
                        <div className="text-xs font-semibold text-foreground mt-0.5 truncate">
                          {formatPricingLabel(commute)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          Per seat / day
                        </div>
                      </div>
                    </div>

                    {/* Intermediate Stops */}
                    <div className="bg-background/70 border border-border rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Navigation className="w-3 h-3 text-primary" />
                          <span>En-Route Stops ({stops.length})</span>
                        </span>
                      </div>
                      {stops.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                            {commute.start_location}
                          </span>
                          {stops.map((stop, idx) => (
                            <React.Fragment key={stop.id || `${stop.name}-${idx}`}>
                              <ArrowRight className="w-3 h-3 text-muted-foreground" />
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-secondary text-foreground border border-border">
                                {idx + 1}. {stop.name}
                              </span>
                            </React.Fragment>
                          ))}
                          <ArrowRight className="w-3 h-3 text-muted-foreground" />
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-700 border border-rose-500/20">
                            {commute.destination_location}
                          </span>
                        </div>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          Direct corridor from {commute.start_location} to {commute.destination_location}.
                        </p>
                      )}

                      {(favPickups.length > 0 || favDrops.length > 0) && (
                        <div className="pt-2 border-t border-border/60 flex flex-wrap gap-1.5">
                          {favPickups.map((p, idx) => (
                            <span
                              key={`pk-${idx}`}
                              className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-800 border border-amber-500/25"
                            >
                              <MapPin className="w-2.5 h-2.5" />
                              <span>Pickup: {p.name}</span>
                            </span>
                          ))}
                          {favDrops.map((p, idx) => (
                            <span
                              key={`dp-${idx}`}
                              className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-800 border border-sky-500/25"
                            >
                              <MapPin className="w-2.5 h-2.5" />
                              <span>Drop: {p.name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* CRUD Action Footer */}
                  <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewCommute(commute)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground transition-all"
                      >
                        <Eye className="w-3.5 h-3.5 text-primary" />
                        <span>View Map</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate(`/create-commute?edit=${commute.id}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground transition-all"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-primary" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCommuteToDelete(commute)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-destructive/10 hover:bg-destructive/15 border border-destructive/20 text-xs font-semibold text-destructive transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleFindMatches(commute)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold shadow-sm transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Use & Find Matches</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* View Route Map Modal */}
      {previewCommute && previewMapData && (
        <div
          className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewCommute(null)}
        >
          <div
            className="bg-card border border-border rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {previewCommute.commute_type === 'rider'
                    ? 'Rider Corridor Preview'
                    : 'Seeker Corridor Preview'}
                </div>
                <h3 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2 mt-0.5">
                  <span>{previewCommute.start_location}</span>
                  <ArrowRight className="w-4 h-4 text-primary" />
                  <span>{previewCommute.destination_location}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCommute(null)}
                className="p-2 rounded-xl bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground border border-border transition-all"
                aria-label="Close map preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <LeafletRouteMap
                startLocation={previewMapData.startLocation}
                destinationLocation={previewMapData.destinationLocation}
                routePoints={previewMapData.routePoints}
                preferredPickups={previewMapData.preferredPickups}
                preferredDrops={previewMapData.preferredDrops}
                departureTime={previewMapData.departureTime}
                showStopLabels={true}
                height="360px"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-muted-foreground">
                  Departure at <span className="font-semibold text-foreground">{formatTime12h(previewCommute.departure_time)}</span>
                  {' '}•{' '}
                  <span className="font-semibold text-foreground">{formatPricingLabel(previewCommute)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = previewCommute.id;
                      setPreviewCommute(null);
                      navigate(`/create-commute?edit=${targetId}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground transition-all"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-primary" />
                    <span>Edit Corridor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewCommute(null)}
                    className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {commuteToDelete && (
        <div
          className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deletingId && setCommuteToDelete(null)}
        >
          <div
            className="bg-card border border-border rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-11 h-11 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-foreground">Delete this commute?</h3>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                This will permanently remove{' '}
                <span className="font-semibold text-foreground">
                  {commuteToDelete.start_location} to {commuteToDelete.destination_location}
                </span>
                {' '}along with its stops and favourite pickup/drop landmarks.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setCommuteToDelete(null)}
                className="px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs font-semibold transition-all disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingId ? 'Deleting...' : 'Delete Commute'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
