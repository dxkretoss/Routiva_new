import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin,
  Clock,
  Navigation,
  Plus,
  Trash2,
  ArrowRight,
  Sparkles,
  Car,
  Fuel,
  Users,
  CheckCircle2,
  Calendar,
  ShieldCheck,
  Check,
  Info,
  User,
  X,
  LocateFixed,
  Flag,
  Maximize2,
  ArrowLeft,
  ExternalLink
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import LeafletRouteMap from '../components/LeafletRouteMap';
import SearchableLocationSelect from '../components/SearchableLocationSelect';
import RoutePointSuggestInput from '../components/RoutePointSuggestInput';
import TimePickerInput from '../components/TimePickerInput';
import { useCommute } from '../context/CommuteContext';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { AHMEDABAD_LOCATIONS, getLocationCoords } from '../lib/geoUtils';
import { getVehicleTypeLabel, isTwoWheelerType } from '../lib/vehicleValidation';

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const formatToTimePicker = (timeStr, fallback) => {
  if (!timeStr) return fallback;
  const trimmed = String(timeStr).trim();
  if (/am|pm/i.test(trimmed)) return trimmed;
  const [hStr, mStr] = trimmed.split(':');
  const hour24 = parseInt(hStr, 10);
  if (Number.isNaN(hour24)) return fallback;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  const min = String(parseInt(mStr || '0', 10) || 0).padStart(2, '0');
  return `${hour12}:${min} ${period}`;
};

export default function CreateCommute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const { role, vehicle } = useAuth();
  const { commutes, createCommute, updateCommute } = useCommute();
  const { addToast } = useNotifications();

  const editingCommute = editId ? (commutes || []).find((c) => String(c.id) === String(editId)) : null;
  const isEditMode = Boolean(editId);
  const [initializedEditId, setInitializedEditId] = useState(null);

  const [step, setStep] = useState(1);
  const [selectedRoleType, setSelectedRoleType] = useState(role === 'seeker' ? 'seeker' : 'rider');
  const commuteType =
    editingCommute?.commute_type ||
    (role === 'both' ? selectedRoleType : role === 'seeker' ? 'seeker' : 'rider');
  const [loading, setLoading] = useState(false);
  const [routeSummary, setRouteSummary] = useState(null);
  const [showFullMapModal, setShowFullMapModal] = useState(false);

  // Commute Form Data (start clean without pre-filled intermediate stops)
  const [startLocation, setStartLocation] = useState('Nikol');
  const [destinationLocation, setDestinationLocation] = useState('Thaltej');
  const [routePoints, setRoutePoints] = useState([]);

  // Preferred Points
  const [preferredPickups, setPreferredPickups] = useState([]);
  const [preferredDrops, setPreferredDrops] = useState([]);

  // Schedule & Timing
  const [days, setDays] = useState(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [departureTime, setDepartureTime] = useState('8:30 AM');
  const [flexibilityMinutes, setFlexibilityMinutes] = useState(15);
  const [includeReturnTrip, setIncludeReturnTrip] = useState(false);
  const [returnTime, setReturnTime] = useState('6:30 PM');

  // Preferences & Contribution
  const [genderPreference, setGenderPreference] = useState('any');
  const [occupationPreference, setOccupationPreference] = useState('any');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [maxPickupKm, setMaxPickupKm] = useState(2.5);
  const [maxDropKm, setMaxDropKm] = useState(2.5);
  const [contributionType, setContributionType] = useState('petrol_split');
  const [contributionAmount, setContributionAmount] = useState(55);

  const isTwoWheelerVehicle = commuteType === 'rider' && isTwoWheelerType(vehicle?.vehicle_type);
  const maxAllowedSeats =
    commuteType === 'seeker'
      ? 4
      : isTwoWheelerVehicle
      ? 1
      : Math.min(Math.max(Number(vehicle?.available_seats) || 4, 1), 6);

  const [availableSeats, setAvailableSeats] = useState(
    commuteType === 'seeker'
      ? 1
      : isTwoWheelerVehicle
      ? 1
      : Math.min(Math.max(Number(vehicle?.available_seats) || 2, 1), maxAllowedSeats)
  );

  useEffect(() => {
    if (commuteType === 'seeker') {
      if (!isEditMode) {
        setAvailableSeats((prev) => Math.min(Math.max(Number(prev) || 1, 1), 4));
      }
      return;
    }
    if (isTwoWheelerVehicle) {
      setAvailableSeats(1);
    } else if (vehicle?.available_seats && !isEditMode) {
      setAvailableSeats((prev) => Math.min(Math.max(Number(prev) || Number(vehicle.available_seats), 1), maxAllowedSeats));
    }
  }, [vehicle, commuteType, isTwoWheelerVehicle, maxAllowedSeats, isEditMode]);

  useEffect(() => {
    if (!editId) {
      setInitializedEditId(null);
      return;
    }
    if (initializedEditId === editId || !editingCommute) return;

    setStartLocation(editingCommute.start_location || 'Nikol');
    setDestinationLocation(editingCommute.destination_location || 'Thaltej');

    const normalizedStops = (editingCommute.route_points || [])
      .slice()
      .sort((a, b) => (a.sequence_order ?? 0) - (b.sequence_order ?? 0))
      .map((p) => {
        const rawLat = Number(p.lat ?? p.latitude);
        const rawLng = Number(p.lng ?? p.longitude);
        const fallback = getLocationCoords(p.name);
        return {
          name: p.name,
          lat: Number.isFinite(rawLat) && rawLat !== 0 ? rawLat : fallback.lat,
          lng: Number.isFinite(rawLng) && rawLng !== 0 ? rawLng : fallback.lng,
          sequence_order: p.sequence_order
        };
      });
    setRoutePoints(normalizedStops);

    const preferred = editingCommute.preferred_route_points || [];
    const mapPreferred = (pt, type) => {
      const rawLat = Number(pt.lat ?? pt.latitude);
      const rawLng = Number(pt.lng ?? pt.longitude);
      const fallback = getLocationCoords(pt.name);
      return {
        name: pt.name,
        point_type: type,
        lat: Number.isFinite(rawLat) && rawLat !== 0 ? rawLat : fallback.lat,
        lng: Number.isFinite(rawLng) && rawLng !== 0 ? rawLng : fallback.lng
      };
    };

    setPreferredPickups(
      preferred
        .filter((p) => String(p.point_type || '').toLowerCase() === 'pickup')
        .map((p) => mapPreferred(p, 'pickup'))
    );
    setPreferredDrops(
      preferred
        .filter((p) => String(p.point_type || '').toLowerCase() === 'drop')
        .map((p) => mapPreferred(p, 'drop'))
    );

    const savedDays = editingCommute.days || editingCommute.days_of_week;
    if (Array.isArray(savedDays) && savedDays.length > 0) {
      setDays(savedDays);
    }
    setDepartureTime(formatToTimePicker(editingCommute.departure_time, '8:30 AM'));
    setFlexibilityMinutes(Number(editingCommute.flexibility_minutes) || 15);
    setIncludeReturnTrip(Boolean(editingCommute.return_time));
    setReturnTime(formatToTimePicker(editingCommute.return_time, '6:30 PM'));
    setGenderPreference(editingCommute.gender_preference || 'any');
    setOccupationPreference(editingCommute.occupation_preference || 'any');
    setVerifiedOnly(Boolean(editingCommute.verified_only));
    setMaxPickupKm(Number(editingCommute.max_pickup_km) || 2.5);
    setMaxDropKm(Number(editingCommute.max_drop_km) || 2.5);
    setContributionType(editingCommute.contribution_type || 'petrol_split');
    setContributionAmount(Number(editingCommute.contribution_amount ?? 0));
    setAvailableSeats(
      commuteType === 'seeker'
        ? Math.min(Math.max(Number(editingCommute.available_seats) || 1, 1), 4)
        : isTwoWheelerVehicle
        ? 1
        : Math.min(Math.max(Number(editingCommute.available_seats) || 1, 1), maxAllowedSeats)
    );

    setInitializedEditId(editId);
  }, [editId, editingCommute, initializedEditId, commuteType, isTwoWheelerVehicle, maxAllowedSeats]);

  const toggleDay = (d) => {
    if (days.includes(d)) {
      if (days.length > 1) setDays(days.filter((day) => day !== d));
    } else {
      setDays([...days, d]);
    }
  };

  const handleDeleteRoutePoint = (idx) => {
    setRoutePoints(routePoints.filter((_, i) => i !== idx));
  };

  const handleSubmitCommute = async () => {
    const seatsNum = Number(availableSeats);
    if (!Number.isInteger(seatsNum) || seatsNum < 1 || seatsNum > maxAllowedSeats) {
      addToast(
        commuteType === 'seeker'
          ? 'Seats needed must be between 1 and 4.'
          : isTwoWheelerVehicle
          ? 'Two-wheelers (Bike / Scooter) can only offer 1 pillion seat.'
          : `Available seats must be between 1 and ${maxAllowedSeats} for your vehicle.`,
        'error'
      );
      return;
    }

    if (contributionType !== 'free') {
      const amt = Number(contributionAmount);
      if (!Number.isFinite(amt) || amt < 1 || amt > 2000) {
        addToast('Please enter a valid daily amount between ₹1 and ₹2,000.', 'error');
        return;
      }
    }

    setLoading(true);
    const startCoord = getLocationCoords(startLocation);
    const destCoord = getLocationCoords(destinationLocation);
    const finalContributionAmount = contributionType === 'free' ? 0 : Math.round(Number(contributionAmount) || 0);

    const payload = {
      commute_type: commuteType,
      start_location: startLocation,
      start_lat: startCoord.lat,
      start_lng: startCoord.lng,
      destination_location: destinationLocation,
      destination_lat: destCoord.lat,
      destination_lng: destCoord.lng,
      days,
      departure_time: departureTime,
      flexibility_minutes: flexibilityMinutes,
      return_time: includeReturnTrip ? returnTime : null,
      verified_only: verifiedOnly,
      gender_preference: genderPreference,
      occupation_preference: occupationPreference,
      max_pickup_km: maxPickupKm,
      max_drop_km: maxDropKm,
      contribution_type: contributionType,
      contribution_amount: finalContributionAmount,
      available_seats: commuteType === 'rider' ? (isTwoWheelerVehicle ? 1 : seatsNum) : seatsNum,
      route_points: routePoints.map((pt, idx) => {
        const coord = pt.lat && pt.lng ? { lat: pt.lat, lng: pt.lng } : getLocationCoords(pt.name);
        return {
          name: pt.name,
          latitude: coord.lat,
          longitude: coord.lng,
          sequence_order: idx + 1
        };
      }),
      preferred_route_points: [...preferredPickups, ...preferredDrops].map((pt, idx) => {
        const coord = pt.lat && pt.lng ? { lat: pt.lat, lng: pt.lng } : getLocationCoords(pt.name);
        return {
          ...pt,
          latitude: coord.lat,
          longitude: coord.lng,
          sequence_order: idx + 1
        };
      })
    };

    try {
      if (isEditMode) {
        const res = await updateCommute(editId, payload);
        if (res && res.success === false) {
          throw new Error(res.error || 'Failed to update commute.');
        }
        addToast('Commute corridor updated successfully!', 'success');
        navigate('/commutes');
      } else {
        await createCommute(payload);
        addToast('Commute corridor created successfully!', 'success');
        navigate('/matches');
      }
    } catch (err) {
      addToast(err.message || (isEditMode ? 'Failed to update commute.' : 'Failed to create commute.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const stepsList = [
    { num: 1, title: 'Corridor Endpoints', desc: 'Origin & Destination' },
    { num: 2, title: 'En-Route Stops', desc: 'Intermediate Points' },
    { num: 3, title: 'Pickup & Drop', desc: 'Preferred Landmarks' },
    { num: 4, title: 'Schedule & Launch', desc: 'Timing & Cost Split' }
  ];

  return (
    <DashboardLayout
      title={isEditMode ? 'Edit Commute Corridor' : 'Create Commute Corridor'}
      subtitle={
        isEditMode
          ? 'Update your saved route endpoints, stops, schedule, or daily contribution'
          : 'Define your daily transit route, sequenced stops, and schedule for automated commuter matching'
      }
    >
      <div className="space-y-6">
        {/* Step Progress Tracker */}
        <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {stepsList.map((s) => {
              const isCompleted = step > s.num;
              const isCurrent = step === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => s.num < step && setStep(s.num)}
                  disabled={s.num > step}
                  className={`flex items-center gap-3 p-2.5 sm:p-3 rounded-xl text-left transition-all ${isCurrent
                    ? 'bg-primary/10 border border-primary/40 shadow-xs'
                    : isCompleted
                      ? 'bg-secondary/40 border border-border hover:bg-secondary cursor-pointer'
                      : 'opacity-50 border border-transparent cursor-not-allowed'
                    }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 transition-colors ${isCurrent
                      ? 'bg-primary text-primary-foreground shadow-glow'
                      : isCompleted
                        ? 'bg-emerald-500 text-white'
                        : 'bg-secondary text-muted-foreground'
                      }`}
                  >
                    {isCompleted ? <Check className="w-4 h-4" /> : s.num}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-xs font-black truncate ${isCurrent ? 'text-primary' : 'text-foreground'}`}>
                      {s.title}
                    </div>
                    <div className="text-[10px] text-muted-foreground truncate hidden sm:block">
                      {s.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Wizard Form & Live Map Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Card (7 Cols) */}
          <div className="lg:col-span-7 bg-card border border-border rounded-3xl p-5 sm:p-7 shadow-card space-y-6">
            {/* Step Header */}
            <div className="pb-4 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider border border-primary/20">
                  Step {step} of 4
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  {commuteType === 'rider' ? (
                    <>
                      <Car className="w-3.5 h-3.5 text-primary" />
                      <span>Vehicle Owner Corridor</span>
                    </>
                  ) : (
                    <>
                      <User className="w-3.5 h-3.5 text-primary" />
                      <span>Commuter Transit</span>
                    </>
                  )}
                </span>
              </div>
              <h2 className="text-xl font-black text-foreground mt-1">
                {step === 1 && 'Define Origin & Destination'}
                {step === 2 && 'Sequenced Route Checkpoints'}
                {step === 3 && 'Preferred Pickup & Drop Landmarks'}
                {step === 4 && 'Schedule, Timing & Cost Split'}
              </h2>
              <p className="text-xs text-muted-foreground font-medium mt-0.5">
                {step === 1 && 'Select your daily origin and workplace area in Ahmedabad / Gandhinagar'}
                {step === 2 && 'Add key checkpoints and cross roads along your driving corridor'}
                {step === 3 && 'Add nearby or favourite pickup & drop areas around your route (used by the matching engine)'}
                {step === 4 && 'Set departure time, operating days, and daily fuel split'}
              </p>
            </div>

            {/* STEP 1: LOCATIONS */}
            {step === 1 && (
              <div className="space-y-5 animate-fadeIn">
                {role === 'both' && !isEditMode && (
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-2">
                      Commute Role for This Corridor *
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'rider', label: 'Offer Seats (Rider)', Icon: Car },
                        { id: 'seeker', label: 'Find a Ride (Seeker)', Icon: User }
                      ].map(({ id, label, Icon }) => {
                        const active = selectedRoleType === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setSelectedRoleType(id)}
                            className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                              active
                                ? 'bg-primary/10 border-primary text-primary shadow-xs'
                                : 'bg-secondary/35 border-border text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <SearchableLocationSelect
                  label="Daily Origin / Start Area *"
                  icon={LocateFixed}
                  iconColorClass="text-emerald-600"
                  value={startLocation}
                  onChange={setStartLocation}
                  placeholder="Select daily start area..."
                />

                <SearchableLocationSelect
                  label="Daily Destination *"
                  icon={Flag}
                  iconColorClass="text-rose-500"
                  value={destinationLocation}
                  onChange={setDestinationLocation}
                  placeholder="Select destination area..."
                />

                <div className="p-3.5 rounded-2xl bg-secondary/30 border border-border text-xs text-muted-foreground flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    Routiva connects verified corporate professionals travelling along the same highway and metro corridors in Ahmedabad and Gandhinagar.
                  </span>
                </div>
              </div>
            )}

            {/* STEP 2: SEQUENCED ROUTE STOPS */}
            {step === 2 && (
              <div className="space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between pb-1 border-b border-border">
                  <span className="text-xs font-bold text-foreground">
                    Sequenced Route Points ({routePoints.length} stops)
                  </span>
                  <span className="text-[10px] text-primary font-bold">
                    Order from origin to destination
                  </span>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                  {routePoints.length === 0 ? (
                    <div className="p-4 rounded-xl bg-secondary/25 border border-dashed border-border text-center text-xs text-muted-foreground font-medium">
                      No stops added yet. Search and add intermediate stops below to mark them on your route map.
                    </div>
                  ) : (
                    routePoints.map((pt, idx) => (
                      <div
                        key={pt.name + idx}
                        className="p-3 bg-secondary/40 border border-border rounded-xl flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground font-bold text-[10px] flex items-center justify-center shadow-sm">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-foreground">{pt.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteRoutePoint(idx)}
                          className="text-muted-foreground hover:text-rose-600 p-1 transition-colors"
                          title="Remove Stop"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Live suggest input */}
                <div className="pt-2">
                  <RoutePointSuggestInput
                    placeholder="Search or type stop (e.g. Bapunagar, Memco, Shahibaug)..."
                    onAdd={(name, coords) => {
                      const resolved = coords || getLocationCoords(name.trim());
                      setRoutePoints([
                        ...routePoints,
                        {
                          name: name.trim(),
                          lat: resolved.lat,
                          lng: resolved.lng,
                          sequence_order: routePoints.length + 1
                        }
                      ]);
                    }}
                    buttonLabel="Add Stop"
                  />
                </div>
              </div>
            )}

            {/* STEP 3: PREFERRED PICKUP & DROP (FAVOURITE / NEARBY AREAS) */}
            {step === 3 && (
              <div className="space-y-5 animate-fadeIn">
                {/* Pickups */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-600" />
                      Favourite / Nearby Pickup Areas (Max 5)
                    </label>
                    <span className="text-[10px] text-muted-foreground font-semibold">{preferredPickups.length}/5</span>
                  </div>

                  {preferredPickups.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {preferredPickups.map((p, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black inline-flex items-center justify-center">
                            P
                          </span>
                          {p.name}
                          <button
                            type="button"
                            onClick={() => setPreferredPickups(preferredPickups.filter((_, i) => i !== idx))}
                            className="hover:text-rose-600 font-bold ml-1 inline-flex items-center"
                            aria-label="Remove pickup location"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {preferredPickups.length < 5 && (
                    <RoutePointSuggestInput
                      placeholder="Add nearby pickup area (e.g. Uttamnagar, Viratnagar, Bapunagar)..."
                      onAdd={(name, coords) => {
                        const trimmed = name.trim();
                        if (preferredPickups.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) return;
                        const resolved = coords || getLocationCoords(trimmed);
                        setPreferredPickups([
                          ...preferredPickups,
                          {
                            name: trimmed,
                            lat: resolved.lat,
                            lng: resolved.lng,
                            point_type: 'pickup',
                            sequence_order: preferredPickups.length + 1
                          }
                        ]);
                      }}
                      buttonLabel="Add Pickup"
                    />
                  )}
                </div>

                {/* Drops */}
                <div className="pt-3 border-t border-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-sky-600" />
                      Favourite / Nearby Drop Areas (Max 5)
                    </label>
                    <span className="text-[10px] text-muted-foreground font-semibold">{preferredDrops.length}/5</span>
                  </div>

                  {preferredDrops.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {preferredDrops.map((p, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-semibold flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-full bg-sky-600 text-white text-[9px] font-black inline-flex items-center justify-center">
                            D
                          </span>
                          {p.name}
                          <button
                            type="button"
                            onClick={() => setPreferredDrops(preferredDrops.filter((_, i) => i !== idx))}
                            className="hover:text-rose-600 font-bold ml-1 inline-flex items-center"
                            aria-label="Remove drop location"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {preferredDrops.length < 5 && (
                    <RoutePointSuggestInput
                      placeholder="Add nearby drop area (e.g. Bodakdev, Gurukul, SG Highway)..."
                      onAdd={(name, coords) => {
                        const trimmed = name.trim();
                        if (preferredDrops.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) return;
                        const resolved = coords || getLocationCoords(trimmed);
                        setPreferredDrops([
                          ...preferredDrops,
                          {
                            name: trimmed,
                            lat: resolved.lat,
                            lng: resolved.lng,
                            point_type: 'drop',
                            sequence_order: preferredDrops.length + 1
                          }
                        ]);
                      }}
                      buttonLabel="Add Drop"
                    />
                  )}
                </div>
              </div>
            )}

            {/* STEP 4: SCHEDULE, PREFERENCES & REVIEW */}
            {step === 4 && (
              <div className="space-y-4 animate-fadeIn">
                {/* Days */}
                <div>
                  <label className="block text-xs font-bold text-foreground mb-2">
                    Commute Days *
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS_OF_WEEK.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleDay(d)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${days.includes(d)
                          ? 'bg-primary text-primary-foreground shadow-glow'
                          : 'bg-secondary text-muted-foreground border border-border hover:bg-slate-200'
                          }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Timing with Interactive Time Picker */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <TimePickerInput
                    label="Departure Time *"
                    value={departureTime}
                    onChange={setDepartureTime}
                    dropUp={true}
                    required
                  />

                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                      <span>Flexibility Window</span>
                    </label>
                    <select
                      value={flexibilityMinutes}
                      onChange={(e) => setFlexibilityMinutes(parseInt(e.target.value, 10))}
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="10">± 10 minutes</option>
                      <option value="15">± 15 minutes (Recommended)</option>
                      <option value="20">± 20 minutes</option>
                      <option value="30">± 30 minutes</option>
                    </select>
                  </div>
                </div>

                {/* Contribution, Seats & Matching Preferences (Both Rider & Seeker) */}
                <div className="space-y-4 pt-3 border-t border-border">
                  {/* Pricing Mode Selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-foreground">
                      {commuteType === 'seeker'
                        ? 'Preferred Daily Cost Sharing Option *'
                        : 'Daily Cost Sharing Option *'}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[
                        {
                          value: 'petrol_split',
                          title: 'Petrol Split',
                          desc: commuteType === 'seeker' ? 'Share daily fuel cost' : 'Share fuel cost/day'
                        },
                        {
                          value: 'fixed_daily',
                          title: 'Fixed Daily Price',
                          desc: 'Flat rate (e.g. ₹80/day)'
                        },
                        {
                          value: 'free',
                          title: 'Free Ride',
                          desc: 'No charge (₹0/day)'
                        }
                      ].map((opt) => {
                        const isSelected = contributionType === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setContributionType(opt.value);
                              if (opt.value === 'free') {
                                setContributionAmount(0);
                              } else if (opt.value === 'fixed_daily' && (!contributionAmount || contributionAmount === 0 || contributionAmount === 55)) {
                                setContributionAmount(80);
                              } else if (opt.value === 'petrol_split' && (!contributionAmount || contributionAmount === 0)) {
                                setContributionAmount(55);
                              }
                            }}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              isSelected
                                ? 'bg-primary/10 border-primary text-foreground shadow-xs'
                                : 'bg-secondary/35 border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
                            }`}
                          >
                            <div className={`text-xs font-black ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                              {opt.title}
                            </div>
                            <div className="text-[10px] font-medium text-muted-foreground mt-0.5">
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1.5">
                        {commuteType === 'seeker' ? 'Seats Needed *' : 'Available Seats Offered *'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={maxAllowedSeats}
                        disabled={isTwoWheelerVehicle}
                        value={isTwoWheelerVehicle ? 1 : availableSeats}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (Number.isNaN(val)) {
                            setAvailableSeats('');
                          } else {
                            setAvailableSeats(Math.min(Math.max(val, 1), maxAllowedSeats));
                          }
                        }}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary disabled:opacity-70"
                      />
                      <span className="text-[10px] text-muted-foreground mt-1 block font-medium">
                        {commuteType === 'seeker'
                          ? 'How many seats you need (1 – 4 seats)'
                          : isTwoWheelerVehicle
                          ? `${getVehicleTypeLabel(vehicle?.vehicle_type)}: Locked to 1 pillion seat`
                          : `Max ${maxAllowedSeats} ${maxAllowedSeats === 1 ? 'seat' : 'seats'} based on your registered vehicle`}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1.5 flex items-center gap-1">
                        <Fuel className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          {contributionType === 'free'
                            ? 'Ride Cost / Day (₹)'
                            : commuteType === 'seeker'
                            ? contributionType === 'fixed_daily'
                              ? 'Max Fixed Budget / Day (₹) *'
                              : 'Max Petrol Split / Day (₹) *'
                            : contributionType === 'fixed_daily'
                            ? 'Fixed Daily Price (₹) *'
                            : 'Petrol Split / Day (₹) *'}
                        </span>
                      </label>
                      <input
                        type="number"
                        min={contributionType === 'free' ? 0 : 1}
                        max="2000"
                        disabled={contributionType === 'free'}
                        placeholder={contributionType === 'fixed_daily' ? 'e.g. 80' : 'e.g. 55'}
                        value={contributionType === 'free' ? 0 : contributionAmount}
                        onChange={(e) => {
                          const val = e.target.value;
                          setContributionAmount(val === '' ? '' : parseInt(val, 10));
                        }}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary disabled:opacity-70"
                      />
                      <span className="text-[10px] text-muted-foreground mt-1 block font-medium">
                        {contributionType === 'free'
                          ? 'Free community commute (₹0/day)'
                          : commuteType === 'seeker'
                          ? 'Max daily contribution you prefer per seat (₹1 – ₹2,000)'
                          : contributionType === 'fixed_daily'
                          ? 'Flat daily amount per seat (₹1 – ₹2,000)'
                          : 'Shared fuel contribution per seat (₹1 – ₹2,000)'}
                      </span>
                    </div>
                  </div>

                  {/* Matching Radius & Gender Preference */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/70">
                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1.5">
                        Pickup Tolerance Radius
                      </label>
                      <select
                        value={maxPickupKm}
                        onChange={(e) => setMaxPickupKm(parseFloat(e.target.value))}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                      >
                        <option value="1">Within 1.0 km</option>
                        <option value="2.5">Within 2.5 km</option>
                        <option value="4">Within 4.0 km</option>
                        <option value="5">Within 5.0 km</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1.5">
                        Drop Tolerance Radius
                      </label>
                      <select
                        value={maxDropKm}
                        onChange={(e) => setMaxDropKm(parseFloat(e.target.value))}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                      >
                        <option value="1">Within 1.0 km</option>
                        <option value="2.5">Within 2.5 km</option>
                        <option value="4">Within 4.0 km</option>
                        <option value="5">Within 5.0 km</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1.5">
                        Co-Commuter Preference
                      </label>
                      <select
                        value={genderPreference}
                        onChange={(e) => setGenderPreference(e.target.value)}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                      >
                        <option value="any">Any Commuter</option>
                        <option value="same_gender">Same Gender Only</option>
                        <option value="female_only">Female Only</option>
                      </select>
                    </div>
                  </div>

                  {/* Round-Trip Return Time, Background & Verified Filter */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/70 items-end">
                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1.5">
                        Return Trip Schedule
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIncludeReturnTrip(false)}
                          className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold transition-all ${
                            !includeReturnTrip
                              ? 'bg-primary/10 border-primary text-primary'
                              : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          One-Way
                        </button>
                        <button
                          type="button"
                          onClick={() => setIncludeReturnTrip(true)}
                          className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold transition-all ${
                            includeReturnTrip
                              ? 'bg-primary/10 border-primary text-primary'
                              : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Round Trip
                        </button>
                      </div>
                    </div>

                    {includeReturnTrip ? (
                      <TimePickerInput
                        label="Evening Return Time *"
                        value={returnTime}
                        onChange={setReturnTime}
                        dropUp={true}
                      />
                    ) : (
                      <div>
                        <label className="block text-xs font-bold text-foreground mb-1.5">
                          Occupation Preference
                        </label>
                        <select
                          value={occupationPreference}
                          onChange={(e) => setOccupationPreference(e.target.value)}
                          className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                        >
                          <option value="any">Any Background</option>
                          <option value="corporate">Working Professionals</option>
                          <option value="student">College / Students</option>
                        </select>
                      </div>
                    )}

                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-secondary/40 border border-border cursor-pointer hover:border-primary/50 transition-colors">
                      <input
                        type="checkbox"
                        checked={verifiedOnly}
                        onChange={(e) => setVerifiedOnly(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded shrink-0"
                      />
                      <span className="text-[11px] font-bold text-foreground leading-tight">
                        Verified Profiles Only
                      </span>
                    </label>
                  </div>

                  {includeReturnTrip && (
                    <div>
                      <label className="block text-xs font-bold text-foreground mb-1.5">
                        Occupation Preference
                      </label>
                      <select
                        value={occupationPreference}
                        onChange={(e) => setOccupationPreference(e.target.value)}
                        className="w-full sm:w-1/2 bg-secondary/50 border border-border rounded-xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                      >
                        <option value="any">Any Background</option>
                        <option value="corporate">Working Professionals</option>
                        <option value="student">College / Students</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Wizard Navigation Footer */}
            <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="px-4 py-2.5 rounded-xl bg-secondary border border-border hover:bg-slate-200 text-foreground font-bold text-xs transition-all"
                >
                  Previous
                </button>
              ) : <div />}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 2) {
                      setShowFullMapModal(true);
                    } else {
                      setStep(step + 1);
                    }
                  }}
                  className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs shadow-glow flex items-center gap-1.5 transition-all"
                >
                  {step === 2 ? 'Preview Full Route Map' : 'Next Step'} <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitCommute}
                  disabled={loading}
                  className="px-7 py-3 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs shadow-glow flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {loading
                    ? (isEditMode ? 'Saving Changes...' : 'Creating Commute...')
                    : (isEditMode ? 'Save Commute Changes' : 'Publish Corridor & Find Matches')}
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Interactive Leaflet Route Map Preview */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-card border border-border rounded-3xl p-5 shadow-card space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-primary" /> Interactive Route Map
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-secondary-foreground bg-secondary px-2 py-0.5 rounded border border-border font-bold">
                    Live Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFullMapModal(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border bg-card hover:bg-secondary text-[10px] font-bold text-foreground transition-colors"
                    title="Open Route Map Modal"
                  >
                    <Maximize2 className="w-3 h-3 text-primary" />
                    <span>Expand Map</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border border-border h-72 shadow-inner">
                <LeafletRouteMap
                  startLocation={startLocation}
                  destLocation={destinationLocation}
                  routePoints={routePoints}
                  preferredPickups={preferredPickups}
                  preferredDrops={preferredDrops}
                  departureTime={departureTime}
                  onRouteSummary={setRouteSummary}
                  height="100%"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border text-xs text-muted-foreground space-y-1.5">
                <div className="flex justify-between font-bold text-foreground">
                  <span>Start: <strong className="text-primary">{startLocation}</strong></span>
                  <span>End: <strong className="text-primary">{destinationLocation}</strong></span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
                  <span className="text-primary font-bold">
                    {`${routePoints.length} ${routePoints.length === 1 ? 'Stop' : 'Stops'}${routeSummary ? ` • ${routeSummary.distanceKm} km (~${routeSummary.durationMin} min)` : ''}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {departureTime} • {days.length} Days/Wk
                    </span>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(startLocation + ', Ahmedabad')}&destination=${encodeURIComponent(destinationLocation + ', Ahmedabad')}${routePoints.length ? `&waypoints=${encodeURIComponent(routePoints.map((p) => p.name + ', Ahmedabad').join('|'))}` : ''}&travelmode=driving`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:underline"
                    >
                      <span>Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* INTERACTIVE ROUTE & STOPS PREVIEW MODAL */}
      {showFullMapModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
          onClick={() => setShowFullMapModal(false)}
        >
          <div
            className="relative w-full max-w-5xl h-[86vh] max-h-[760px] bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-3.5 bg-card border-b border-border flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                  <Navigation className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-black text-foreground truncate">
                    Complete Created Route: {startLocation} to {destinationLocation}
                  </h2>
                  <p className="text-[11px] text-muted-foreground font-medium truncate">
                    {routePoints.length} {routePoints.length === 1 ? 'Stop' : 'Stops'} marked along your corridor
                    {routeSummary ? ` • ${routeSummary.distanceKm} km (~${routeSummary.durationMin} min)` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFullMapModal(false)}
                  className="px-3.5 py-2 rounded-xl bg-secondary hover:bg-slate-200 border border-border text-xs font-bold text-foreground inline-flex items-center gap-1.5 transition-all"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{step === 2 ? 'Back & Edit Stops' : 'Close'}</span>
                </button>

                {step === 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowFullMapModal(false);
                      setStep(3);
                    }}
                    className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold shadow-glow inline-flex items-center gap-1.5 transition-all"
                  >
                    <span>Confirm Route & Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowFullMapModal(false)}
                  className="p-2 rounded-xl bg-secondary border border-border text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Close route preview modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Map Canvas */}
            <div className="flex-1 min-h-0 p-3 sm:p-4 bg-secondary/20">
              <LeafletRouteMap
                startLocation={startLocation}
                destLocation={destinationLocation}
                routePoints={routePoints}
                preferredPickups={preferredPickups}
                preferredDrops={preferredDrops}
                departureTime={departureTime}
                showStopLabels={true}
                onRouteSummary={setRouteSummary}
                height="100%"
              />
            </div>

            {/* Bottom Sequenced Route Stops Strip */}
            <div className="px-4 sm:px-6 py-3 bg-card border-t border-border shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  S: {startLocation}
                </span>
                {routePoints.map((pt, i) => (
                  <React.Fragment key={`full_strip_${pt.name}_${i}`}>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="px-2.5 py-1 rounded-xl bg-orange-50 text-orange-800 border border-orange-200 shrink-0">
                      {i + 1}. {pt.name}
                    </span>
                  </React.Fragment>
                ))}
                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                  E: {destinationLocation}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
