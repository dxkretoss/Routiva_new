import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  MapPin, 
  Briefcase, 
  Save, 
  CheckCircle2,
  Mail,
  Phone,
  Car,
  Route,
  Navigation,
  Building,
  User,
  Edit3,
  X,
  PlusCircle,
  Sparkles,
  Camera,
  UploadCloud,
  Fuel,
  FileCheck2
} from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useCommute } from '../context/CommuteContext';
import { useNotifications } from '../context/NotificationContext';
import { invokeEdgeFunction } from '../lib/edgeFunctions';
import VehicleSuggestInput from '../components/VehicleSuggestInput';
import SearchableProfessionSelect from '../components/SearchableProfessionSelect';
import { VEHICLE_COLOURS, getBrandSuggestions, getModelSuggestions } from '../lib/vehicleCatalog';
import { CITY_SUGGESTIONS, COMPANY_SUGGESTIONS } from '../lib/profileCatalog';
import {
  VEHICLE_TYPE_OPTIONS,
  isTwoWheelerType,
  isElectricVehicleType,
  getVehicleTypeLabel,
  maskDrivingLicense,
  validateVehicleDetails
} from '../lib/vehicleValidation';

export default function ProfilePage() {
  const { user, profile, vehicle, role, updateProfile } = useAuth();
  const { commutes, connections } = useCommute();
  const { addToast } = useNotifications();
  const fileInputRef = useRef(null);

  const [isEditing, setIsEditing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    profession: '',
    company: '',
    city: 'Ahmedabad',
    area: '',
    landmark: '',
    avatar_url: '',
    phone: '',
    gender: 'prefer_not_to_say'
  });

  const [vehicleData, setVehicleData] = useState({
    vehicle_type: 'car',
    brand: '',
    model: '',
    colour: '',
    registration_number: '',
    available_seats: 2,
    fuel_type: 'petrol',
    vehicle_year: '',
    driving_license_number: '',
    has_ac: true,
    smoking_allowed: false,
    helmet_available: false,
    has_valid_insurance: false,
    safety_declaration: false,
    vehicle_image_url: ''
  });
  const [uploadingVehiclePhoto, setUploadingVehiclePhoto] = useState(false);
  const [customFuelMode, setCustomFuelMode] = useState(false);

  const [selectedRole, setSelectedRole] = useState(role || 'seeker');
  const [saving, setSaving] = useState(false);

  // Sync state whenever profile, user, or vehicle changes
  useEffect(() => {
    if (profile || user) {
      setFormData({
        full_name: profile?.full_name || user?.full_name || '',
        profession: profile?.profession || 'Corporate Professional',
        company: profile?.company || profile?.company_name || '',
        city: profile?.city || 'Ahmedabad',
        area: profile?.area || profile?.home_locality || 'Nikol',
        landmark: profile?.landmark || '',
        avatar_url: profile?.avatar_url || '',
        phone: user?.phone || profile?.phone || '',
        gender: profile?.gender || 'prefer_not_to_say'
      });
      setSelectedRole(role || profile?.role || 'seeker');
    }

    if (vehicle) {
      setVehicleData({
        vehicle_type: vehicle.vehicle_type || 'car',
        brand: vehicle.brand || '',
        model: vehicle.model || '',
        colour: vehicle.colour || vehicle.color || '',
        registration_number: vehicle.registration_number || vehicle.license_plate || '',
        available_seats: isTwoWheelerType(vehicle.vehicle_type) ? 1 : vehicle.available_seats || 2,
        fuel_type: vehicle.fuel_type || 'petrol',
        vehicle_year: vehicle.vehicle_year || '',
        driving_license_number: vehicle.driving_license_number || '',
        has_ac: vehicle.has_ac ?? true,
        smoking_allowed: vehicle.smoking_allowed ?? false,
        helmet_available: vehicle.helmet_available ?? false,
        has_valid_insurance: vehicle.has_valid_insurance ?? false,
        safety_declaration: vehicle.safety_declaration ?? false,
        vehicle_image_url: vehicle.vehicle_image_url || ''
      });
      setCustomFuelMode(
        Boolean(
          vehicle.fuel_type &&
            !['petrol', 'cng', 'diesel', 'electric', 'hybrid'].includes(String(vehicle.fuel_type).toLowerCase())
        )
      );
    }
  }, [profile, user, vehicle, role]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      addToast('Image size must be under 5MB', 'error');
      return;
    }

    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result;
      try {
        const res = await invokeEdgeFunction('upload-image', {
          userId: user?.id,
          imageBase64: base64
        });
        const imageUrl = res?.imageUrl || base64;
        setFormData((prev) => ({ ...prev, avatar_url: imageUrl }));
        
        // Save immediately to profile
        await updateProfile(
          { ...formData, avatar_url: imageUrl }, 
          selectedRole, 
          selectedRole === 'rider' ? vehicleData : vehicle
        );
        addToast('Profile photo updated successfully!', 'success');
      } catch (err) {
        addToast('Failed to upload image.', 'error');
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVehiclePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      addToast('Vehicle photo must be under 5MB', 'error');
      return;
    }

    setUploadingVehiclePhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result;
      try {
        const res = await invokeEdgeFunction('upload-image', {
          userId: user?.id,
          imageBase64: base64,
          folder: 'vehicles'
        });
        const imageUrl = res?.imageUrl || base64;
        setVehicleData((prev) => ({ ...prev, vehicle_image_url: imageUrl }));
        addToast('Vehicle photo uploaded! Click Save Profile Changes to apply.', 'success');
      } catch {
        setVehicleData((prev) => ({ ...prev, vehicle_image_url: base64 }));
      } finally {
        setUploadingVehiclePhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    let payloadVehicle = null;
    if (selectedRole === 'rider') {
      const validation = validateVehicleDetails(vehicleData);
      if (!validation.valid) {
        addToast(validation.error, 'error');
        return;
      }
      payloadVehicle = validation.normalized;
    }

    setSaving(true);
    try {
      await updateProfile(
        formData,
        selectedRole,
        payloadVehicle
      );
      setIsEditing(false);
      addToast('Profile & verified vehicle details updated successfully!', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const displayName = profile?.full_name || user?.full_name || formData.full_name || 'Commuter';
  const displayAvatar = profile?.avatar_url || formData.avatar_url;
  const displayInitials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase() || 'U';

  const activeVehicle = vehicle || (vehicleData.brand ? vehicleData : null);

  return (
    <DashboardLayout
      title="My Profile & Vehicle"
      subtitle="Identity verification, commute preferences and vehicle details"
    >
      <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
        {/* Hidden File Input for Avatar Upload */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handlePhotoUpload}
          accept="image/*"
          className="hidden"
        />

        {/* TOP PROFILE HERO CARD */}
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-card space-y-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 pb-6 border-b border-border">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
              {/* Dynamic User Avatar with Upload Trigger */}
              <div className="relative group">
                <div className="w-20 sm:w-24 h-20 sm:h-24 rounded-3xl bg-primary/10 border-2 border-primary flex items-center justify-center font-black text-2xl sm:text-3xl text-primary overflow-hidden shadow-sm">
                  {displayAvatar ? (
                    <img
                      src={displayAvatar}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{displayInitials}</span>
                  )}
                </div>

                {/* Upload / Change Photo Overlay Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="absolute inset-0 rounded-3xl bg-black/50 text-white opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-all cursor-pointer text-[10px] font-bold"
                  title="Upload profile photo"
                >
                  <Camera className="w-5 h-5 mb-0.5" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Change'}</span>
                </button>

                <div
                  className="absolute -bottom-1 -right-1 bg-emerald-500 text-white p-1 rounded-xl shadow-md border-2 border-card"
                  title="OTP Verified Account"
                >
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>

              {/* Dynamic User Identity Information */}
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                    {displayName}
                  </h1>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    role === 'rider'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-orange-100 text-orange-800'
                  }`}>
                    {role === 'rider' ? (
                      <>
                        <Car className="w-3 h-3" />
                        <span>Vehicle Owner / Rider</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3 h-3" />
                        <span>Commuter / Seeker</span>
                      </>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-muted-foreground font-medium">
                  <span className="flex items-center gap-1.5 text-foreground font-semibold">
                    <Briefcase className="w-3.5 h-3.5 text-primary" />
                    {profile?.profession || formData.profession || 'Corporate Professional'}
                  </span>
                  {(profile?.company || profile?.company_name || formData.company) && (
                    <span className="flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-primary" />
                      {profile?.company || profile?.company_name || formData.company}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-primary" />
                    {profile?.area || profile?.home_locality || formData.area || 'Nikol'}, {profile?.city || formData.city || 'Ahmedabad'}
                  </span>
                </div>

                {/* Email & Phone Contact Bar */}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                  <span className="flex items-center gap-1 font-mono">
                    <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                    {user?.email || profile?.email || 'Registered Email'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                    {user?.phone || profile?.phone || '+91 Not Set'}
                  </span>
                </div>
              </div>
            </div>

            {/* Edit Profile Action Button */}
            <div>
              <button
                type="button"
                onClick={() => setIsEditing(!isEditing)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 ${
                  isEditing
                    ? 'bg-secondary text-foreground hover:bg-slate-200'
                    : 'bg-primary text-primary-foreground hover:bg-primary-hover shadow-glow'
                }`}
              >
                {isEditing ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </>
                ) : (
                  <>
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* DYNAMIC VERIFICATION & METRIC STATS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-secondary/40 p-3.5 rounded-2xl border border-border text-center space-y-1">
              <span className="text-muted-foreground block text-[10px] font-bold uppercase tracking-wider">
                Email Authentication
              </span>
              <span className="font-bold text-emerald-600 flex items-center justify-center gap-1 text-xs">
                <CheckCircle2 className="w-3.5 h-3.5" /> OTP Verified
              </span>
            </div>

            <div className="bg-secondary/40 p-3.5 rounded-2xl border border-border text-center space-y-1">
              <span className="text-muted-foreground block text-[10px] font-bold uppercase tracking-wider">
                Mobile Number
              </span>
              <span className="font-bold text-emerald-600 flex items-center justify-center gap-1 text-xs">
                <CheckCircle2 className="w-3.5 h-3.5" /> Active & Linked
              </span>
            </div>

            <div className="bg-secondary/40 p-3.5 rounded-2xl border border-border text-center space-y-1">
              <span className="text-muted-foreground block text-[10px] font-bold uppercase tracking-wider">
                Published Corridors
              </span>
              <span className="font-black text-primary block text-sm">
                {commutes.length} {commutes.length === 1 ? 'Route' : 'Routes'}
              </span>
            </div>

            <div className="bg-secondary/40 p-3.5 rounded-2xl border border-border text-center space-y-1">
              <span className="text-muted-foreground block text-[10px] font-bold uppercase tracking-wider">
                Ride Connections
              </span>
              <span className="font-black text-foreground block text-sm">
                {connections.length} Connections
              </span>
            </div>
          </div>

          {/* EDIT PROFILE FORM */}
          {isEditing && (
            <form onSubmit={handleSave} className="pt-6 border-t border-border space-y-5 animate-fadeIn">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-primary" />
                  <span>Update Profile & Vehicle Details</span>
                </h3>
              </div>

              {/* Commute Role Selection */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-2">Commute Role</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('seeker')}
                    className={`p-3 rounded-xl border text-xs font-bold transition-all text-left flex items-center gap-2.5 ${
                      selectedRole === 'seeker'
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="font-black">Daily Commuter / Seeker</div>
                      <div className="text-[10px] font-normal text-muted-foreground">Looking for rides & carpools</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole('rider')}
                    className={`p-3 rounded-xl border text-xs font-bold transition-all text-left flex items-center gap-2.5 ${
                      selectedRole === 'rider'
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Car className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="font-black">Vehicle Owner / Rider</div>
                      <div className="text-[10px] font-normal text-muted-foreground">Offering seats in my car/bike</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Personal Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <SearchableProfessionSelect
                    label="Profession / Job Title *"
                    value={formData.profession}
                    onChange={(val) => setFormData({ ...formData, profession: val })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">Company / Workplace</label>
                  <VehicleSuggestInput
                    value={formData.company}
                    onChange={(val) => setFormData({ ...formData, company: val })}
                    suggestions={COMPANY_SUGGESTIONS}
                    placeholder="Select or type company / college"
                    emptyHint="Type any company, office, or college name"
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">Residential Locality *</label>
                  <input
                    type="text"
                    required
                    value={formData.area}
                    onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                    placeholder="e.g. Nikol, Bopal, Vastrapur"
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">City</label>
                  <VehicleSuggestInput
                    value={formData.city}
                    onChange={(val) => setFormData({ ...formData, city: val })}
                    suggestions={CITY_SUGGESTIONS}
                    placeholder="Select or type your city"
                    emptyHint="Type your city name to add it as custom"
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Vehicle Form Fields (If Rider is selected) */}
              {selectedRole === 'rider' && (() => {
                const isTwoWheeler = isTwoWheelerType(vehicleData.vehicle_type);
                const isEv = isElectricVehicleType(vehicleData.vehicle_type);
                return (
                <div className="pt-4 border-t border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5" />
                      <span>Verified Vehicle & Anti-Scam Information</span>
                    </h4>
                    <span className="text-[10px] text-muted-foreground">All security fields required for riders</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Vehicle Type *</label>
                      <select
                        value={vehicleData.vehicle_type}
                        onChange={(e) => {
                          const nextType = e.target.value;
                          const twoW = isTwoWheelerType(nextType);
                          const ev = isElectricVehicleType(nextType);
                          if (ev) setCustomFuelMode(false);
                          setVehicleData({
                            ...vehicleData,
                            vehicle_type: nextType,
                            available_seats: twoW ? 1 : Math.min(Math.max(Number(vehicleData.available_seats) || 2, 1), 6),
                            fuel_type: ev ? 'electric' : vehicleData.fuel_type === 'electric' ? 'petrol' : vehicleData.fuel_type,
                            has_ac: twoW ? false : vehicleData.has_ac
                          });
                        }}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                      >
                        {VEHICLE_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Brand *</label>
                      <VehicleSuggestInput
                        required
                        value={vehicleData.brand}
                        suggestions={getBrandSuggestions(vehicleData.vehicle_type)}
                        onChange={(val) => setVehicleData({ ...vehicleData, brand: val })}
                        placeholder={isTwoWheeler ? 'e.g. Royal Enfield, Honda' : 'e.g. Hyundai, Tata'}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Model *</label>
                      <VehicleSuggestInput
                        required
                        value={vehicleData.model}
                        suggestions={getModelSuggestions(vehicleData.vehicle_type, vehicleData.brand)}
                        onChange={(val) => setVehicleData({ ...vehicleData, model: val })}
                        placeholder={isTwoWheeler ? 'e.g. Classic 350, Activa 6G' : 'e.g. i20, Nexon'}
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Colour *</label>
                      <VehicleSuggestInput
                        required
                        value={vehicleData.colour}
                        suggestions={VEHICLE_COLOURS}
                        onChange={(val) => setVehicleData({ ...vehicleData, colour: val })}
                        placeholder="e.g. Pearl White, Grey"
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">RTO Plate Number *</label>
                      <input
                        type="text"
                        required
                        value={vehicleData.registration_number}
                        onChange={(e) => setVehicleData({ ...vehicleData, registration_number: e.target.value.toUpperCase() })}
                        placeholder="e.g. GJ 01 AB 4821"
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary uppercase font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Driving License *</label>
                      <input
                        type="text"
                        required
                        value={vehicleData.driving_license_number}
                        onChange={(e) => setVehicleData({ ...vehicleData, driving_license_number: e.target.value.toUpperCase() })}
                        placeholder="e.g. GJ01 20200012345"
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary uppercase font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Year *</label>
                      <input
                        type="number"
                        required
                        min="2005"
                        max={new Date().getFullYear() + 1}
                        value={vehicleData.vehicle_year}
                        onChange={(e) => setVehicleData({ ...vehicleData, vehicle_year: e.target.value })}
                        placeholder="e.g. 2022"
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Available Seats *</label>
                      <input
                        type="number"
                        min="1"
                        max={isTwoWheeler ? 1 : 6}
                        disabled={isTwoWheeler}
                        value={isTwoWheeler ? 1 : vehicleData.available_seats}
                        onChange={(e) =>
                          setVehicleData({
                            ...vehicleData,
                            available_seats: isTwoWheeler ? 1 : Math.min(Math.max(parseInt(e.target.value, 10) || 1, 1), 6)
                          })
                        }
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary disabled:opacity-70"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                    <div>
                      <label className="block text-[11px] text-muted-foreground font-semibold mb-1">Fuel Type *</label>
                      {!isEv && customFuelMode ? (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            required
                            placeholder="e.g. LPG, Flex Fuel"
                            value={vehicleData.fuel_type}
                            onChange={(e) => setVehicleData({ ...vehicleData, fuel_type: e.target.value })}
                            className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setCustomFuelMode(false);
                              setVehicleData({ ...vehicleData, fuel_type: 'petrol' });
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-secondary border border-border text-[10px] font-bold text-foreground hover:bg-secondary/80 shrink-0"
                          >
                            List
                          </button>
                        </div>
                      ) : (
                        <select
                          value={isEv ? 'electric' : vehicleData.fuel_type}
                          disabled={isEv}
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setCustomFuelMode(true);
                              setVehicleData({ ...vehicleData, fuel_type: '' });
                            } else {
                              setCustomFuelMode(false);
                              setVehicleData({ ...vehicleData, fuel_type: e.target.value });
                            }
                          }}
                          className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary disabled:opacity-70"
                        >
                          <option value="petrol">Petrol</option>
                          {!isTwoWheeler && <option value="cng">CNG</option>}
                          {!isTwoWheeler && <option value="diesel">Diesel</option>}
                          {!isTwoWheeler && <option value="hybrid">Hybrid (Petrol + EV)</option>}
                          <option value="electric">Electric (EV)</option>
                          {!isEv && <option value="__custom__">+ Custom Fuel...</option>}
                        </select>
                      )}
                    </div>

                    {isTwoWheeler ? (
                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-secondary/40 border border-border text-xs font-semibold text-foreground cursor-pointer sm:mt-4">
                        <input
                          type="checkbox"
                          checked={Boolean(vehicleData.helmet_available)}
                          onChange={(e) => setVehicleData({ ...vehicleData, helmet_available: e.target.checked })}
                          className="accent-primary w-4 h-4"
                        />
                        <span>Extra Pillion Helmet</span>
                      </label>
                    ) : (
                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-secondary/40 border border-border text-xs font-semibold text-foreground cursor-pointer sm:mt-4">
                        <input
                          type="checkbox"
                          checked={Boolean(vehicleData.has_ac)}
                          onChange={(e) => setVehicleData({ ...vehicleData, has_ac: e.target.checked })}
                          className="accent-primary w-4 h-4"
                        />
                        <span>AC Available</span>
                      </label>
                    )}

                    <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-secondary/40 border border-border text-xs font-semibold text-foreground cursor-pointer sm:mt-4">
                      <span className="truncate">{uploadingVehiclePhoto ? 'Uploading Photo...' : vehicleData.vehicle_image_url ? 'Vehicle Photo Added' : 'Upload Vehicle Photo'}</span>
                      <UploadCloud className="w-4 h-4 text-primary shrink-0" />
                      <input type="file" accept="image/*" onChange={handleVehiclePhotoUpload} className="hidden" />
                    </label>
                  </div>

                  <div className="p-3 rounded-2xl bg-secondary/30 border border-border space-y-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(vehicleData.has_valid_insurance)}
                        onChange={(e) => setVehicleData({ ...vehicleData, has_valid_insurance: e.target.checked })}
                        className="accent-primary w-4 h-4"
                      />
                      <span>Active Motor Insurance & valid PUC confirmed *</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(vehicleData.safety_declaration)}
                        onChange={(e) => setVehicleData({ ...vehicleData, safety_declaration: e.target.checked })}
                        className="accent-primary w-4 h-4"
                      />
                      <span>I declare these vehicle & driving license details are genuine and accurate. *</span>
                    </label>
                  </div>
                </div>
                );
              })()}

              {/* Form Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl bg-secondary border border-border text-foreground text-xs font-bold hover:bg-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs shadow-glow flex items-center gap-1.5 transition-all disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* REGISTERED VEHICLE CARD (For Riders or Users with Registered Vehicle) */}
        {(role === 'rider' || activeVehicle?.brand) && (
          <div className="bg-card border border-border rounded-3xl p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="text-base font-black text-foreground flex items-center gap-2">
                  <Car className="w-4 h-4 text-primary" />
                  <span>My Registered Commute Vehicle</span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  Vehicle used for offering ride seats and fuel cost splits
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedRole('rider');
                  setIsEditing(true);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-secondary hover:bg-primary hover:text-primary-foreground text-foreground text-xs font-bold border border-border transition-all flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Vehicle</span>
              </button>
            </div>

            {activeVehicle?.brand ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">Brand & Model</span>
                    <span className="font-black text-foreground text-sm block truncate">
                      {activeVehicle.brand} {activeVehicle.model}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">Colour & Year</span>
                    <span className="font-black text-foreground text-sm block truncate">
                      {activeVehicle.colour || activeVehicle.color || 'N/A'}{activeVehicle.vehicle_year ? ` (${activeVehicle.vehicle_year})` : ''}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">License Plate</span>
                    <span className="font-black text-foreground font-mono text-sm block truncate">
                      {activeVehicle.registration_number || activeVehicle.license_plate}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">Seat Capacity</span>
                    <span className="font-black text-foreground text-sm block">
                      {activeVehicle.available_seats || 1} {activeVehicle.available_seats === 1 ? 'Seat' : 'Seats'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">Fuel & Type</span>
                    <span className="font-bold text-foreground capitalize text-sm block truncate">
                      {activeVehicle.fuel_type || 'Petrol'} • {getVehicleTypeLabel(activeVehicle.vehicle_type)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase block">DL Verification</span>
                    <span className="font-bold text-emerald-700 text-xs block truncate font-mono">
                      {maskDrivingLicense(activeVehicle.driving_license_number) || 'Pending'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  {activeVehicle.has_valid_insurance && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Insurance & PUC Confirmed
                    </span>
                  )}
                  {activeVehicle.safety_declaration && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5" /> Authenticity Pledge Signed
                    </span>
                  )}
                  {isTwoWheelerType(activeVehicle.vehicle_type) && activeVehicle.helmet_available && (
                    <span className="px-2.5 py-1 rounded-full bg-secondary text-foreground border border-border">
                      Pillion Helmet Provided
                    </span>
                  )}
                  {!isTwoWheelerType(activeVehicle.vehicle_type) && activeVehicle.has_ac && (
                    <span className="px-2.5 py-1 rounded-full bg-secondary text-foreground border border-border">
                      AC Equipped
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-secondary/20 border border-dashed border-border text-center space-y-2">
                <Car className="w-8 h-8 text-muted-foreground/40 mx-auto" />
                <h4 className="text-xs font-bold text-foreground">No Vehicle Registered Yet</h4>
                <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                  Add your car or two-wheeler details to start offering seats and split fuel costs.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('rider');
                    setIsEditing(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-xs shadow-glow inline-flex items-center gap-1.5 mt-2"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> Register Vehicle
                </button>
              </div>
            )}
          </div>
        )}

        {/* ACTIVE COMMUTE CORRIDORS CARD */}
        <div className="bg-card border border-border rounded-3xl p-6 sm:p-7 shadow-card space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div>
              <h3 className="text-base font-black text-foreground flex items-center gap-2">
                <Route className="w-4 h-4 text-primary" />
                <span>My Active Route Corridors ({commutes.length})</span>
              </h3>
              <p className="text-xs text-muted-foreground">
                Your registered daily transit corridors in Ahmedabad & Gandhinagar
              </p>
            </div>

            <Link
              to="/create-commute"
              className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Create New Route</span>
            </Link>
          </div>

          {commutes.length === 0 ? (
            <div className="p-8 rounded-2xl bg-secondary/20 border border-dashed border-border text-center space-y-3">
              <Navigation className="w-8 h-8 text-muted-foreground/50 mx-auto" />
              <h4 className="text-sm font-bold text-foreground">No Commute Corridors Created Yet</h4>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Publish your daily transit corridor to get automatically paired with verified colleagues on your route.
              </p>
              <Link
                to="/create-commute"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-glow"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Set Up Daily Corridor
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {commutes.map((commute, idx) => (
                <div
                  key={commute.id || idx}
                  className="p-4 sm:p-5 rounded-2xl bg-secondary/30 border border-border space-y-3 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/80">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        commute.commute_type === 'rider'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-orange-100 text-orange-800'
                      }`}>
                        {commute.commute_type === 'rider' ? (
                          <>
                            <Car className="w-3 h-3" />
                            <span>Vehicle Owner</span>
                          </>
                        ) : (
                          <>
                            <User className="w-3 h-3" />
                            <span>Passenger</span>
                          </>
                        )}
                      </span>
                      <span className="text-xs font-black text-foreground">
                        {commute.start_location} → {commute.destination_location}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-primary">
                      {commute.departure_time || '8:30 AM'} • {commute.days?.join(', ') || 'Mon-Fri'}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-muted-foreground">
                    <div>Origin: <strong className="text-foreground">{commute.start_location}</strong></div>
                    <div>Destination: <strong className="text-foreground">{commute.destination_location}</strong></div>
                    <div>Stops: <strong className="text-foreground">{commute.route_points?.length || 0} Points</strong></div>
                    <div>Split: <strong className="text-foreground">₹{commute.contribution_amount || 50}/day</strong></div>
                  </div>

                  {/* Waypoint chips */}
                  {commute.route_points && commute.route_points.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {commute.route_points.map((pt, pIdx) => (
                        <span key={pIdx} className="px-2 py-0.5 rounded-md bg-card border border-border text-[10px] font-semibold text-foreground">
                          {pIdx + 1}. {pt.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
