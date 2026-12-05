import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Car, 
  Search, 
  ArrowRight, 
  User, 
  Camera, 
  UploadCloud, 
  CheckCircle2, 
  Sparkles, 
  ShieldCheck, 
  Route,
  Briefcase,
  Building,
  GraduationCap,
  ShieldAlert,
  FileCheck2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { invokeEdgeFunction } from '../lib/edgeFunctions';
import {
  VEHICLE_TYPE_OPTIONS,
  isTwoWheelerType,
  isElectricVehicleType,
  validateVehicleDetails
} from '../lib/vehicleValidation';
import SearchableLocalitySelect from '../components/SearchableLocalitySelect';
import SearchableProfessionSelect from '../components/SearchableProfessionSelect';
import VehicleSuggestInput from '../components/VehicleSuggestInput';
import { VEHICLE_COLOURS, getBrandSuggestions, getModelSuggestions } from '../lib/vehicleCatalog';
import { CITY_SUGGESTIONS, COMPANY_SUGGESTIONS } from '../lib/profileCatalog';

export default function Onboarding() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, profile, vehicle, updateProfile } = useAuth();
  const { addToast } = useNotifications();

  // Role is strictly 'rider' or 'seeker', passed from registration or session
  const roleParam = searchParams.get('role') || user?.role || 'rider';
  const role = roleParam === 'seeker' ? 'seeker' : 'rider';

  // For Rider: 2 Steps (1. Profile, 2. Vehicle). For Seeker: 1 Step (1. Profile)
  const totalSteps = role === 'rider' ? 2 : 1;
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingVehiclePhoto, setUploadingVehiclePhoto] = useState(false);

  // Helper to extract best initial name
  const getInitialName = () => {
    if (profile?.full_name) return profile.full_name;
    if (profile?.name) return profile.name;
    if (user?.full_name) return user.full_name;
    try {
      const saved = localStorage.getItem('routiva_current_session');
      if (saved) {
        const s = JSON.parse(saved);
        if (s.profile?.full_name) return s.profile.full_name;
        if (s.user?.full_name) return s.user.full_name;
      }
    } catch {}
    return '';
  };

  const initialProfession = profile?.profession || 'Corporate Employee';

  // Profile Form Data
  const [profileData, setProfileData] = useState({
    full_name: getInitialName(),
    age: profile?.age || 27,
    gender: profile?.gender || 'male',
    avatar_url: profile?.avatar_url || '',
    bio: profile?.bio || '',
    home_locality: profile?.home_locality || 'Nikol',
    work_locality: profile?.work_locality || 'Thaltej',
    profession: initialProfession,
    company_name: profile?.company_name || profile?.company || '',
    work_email: profile?.work_email || '',
    city: profile?.city || 'Ahmedabad',
    is_corporate_verified: profile?.is_corporate_verified || false
  });

  // Auto-sync full name and profile details when user/profile session becomes available
  useEffect(() => {
    const candidateName = profile?.full_name || profile?.name || user?.full_name;
    if (candidateName || profile) {
      setProfileData((prev) => ({
        ...prev,
        full_name: prev.full_name || candidateName || '',
        age: profile?.age || prev.age,
        gender: profile?.gender || prev.gender,
        profession: profile?.profession || prev.profession,
        company_name: profile?.company_name ?? profile?.company ?? prev.company_name
      }));
    }
  }, [profile, user]);

  // Vehicle Form Data (strictly empty defaults — no fake pre-filled values)
  const [vehicleData, setVehicleData] = useState({
    vehicle_type: vehicle?.vehicle_type || 'car',
    brand: vehicle?.brand || '',
    model: vehicle?.model || '',
    colour: vehicle?.colour || '',
    registration_number: vehicle?.registration_number || '',
    available_seats: vehicle?.available_seats || (isTwoWheelerType(vehicle?.vehicle_type) ? 1 : 2),
    has_ac: vehicle?.has_ac ?? true,
    smoking_allowed: vehicle?.smoking_allowed ?? false,
    fuel_type: vehicle?.fuel_type || 'petrol',
    vehicle_year: vehicle?.vehicle_year || '',
    driving_license_number: vehicle?.driving_license_number || '',
    has_valid_insurance: vehicle?.has_valid_insurance || false,
    helmet_available: vehicle?.helmet_available || false,
    safety_declaration: vehicle?.safety_declaration || false,
    vehicle_image_url: vehicle?.vehicle_image_url || ''
  });

  const isTwoWheeler = isTwoWheelerType(vehicleData.vehicle_type);
  const isEv = isElectricVehicleType(vehicleData.vehicle_type);
  const presetFuels = ['petrol', 'cng', 'diesel', 'electric', 'hybrid'];
  const [customFuelMode, setCustomFuelMode] = useState(
    Boolean(vehicle?.fuel_type && !presetFuels.includes(String(vehicle.fuel_type).toLowerCase()))
  );

  const handleVehicleTypeChange = (nextType) => {
    const twoWheelerNext = isTwoWheelerType(nextType);
    const evNext = isElectricVehicleType(nextType);
    if (evNext) setCustomFuelMode(false);
    setVehicleData((prev) => ({
      ...prev,
      vehicle_type: nextType,
      available_seats: twoWheelerNext ? 1 : Math.min(Math.max(Number(prev.available_seats) || 2, 1), 6),
      fuel_type: evNext ? 'electric' : prev.fuel_type === 'electric' ? 'petrol' : prev.fuel_type,
      has_ac: twoWheelerNext ? false : prev.has_ac
    }));
  };

  const handleVehiclePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      addToast('Vehicle photo size should be less than 5MB', 'error');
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
          bucket: 'routiva-media',
          folder: 'vehicles'
        });
        if (res?.success && res.imageUrl) {
          setVehicleData((prev) => ({ ...prev, vehicle_image_url: res.imageUrl }));
          addToast('Vehicle photo uploaded!', 'success');
        } else {
          setVehicleData((prev) => ({ ...prev, vehicle_image_url: base64 }));
        }
      } catch {
        setVehicleData((prev) => ({ ...prev, vehicle_image_url: base64 }));
      } finally {
        setUploadingVehiclePhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      addToast('Image size should be less than 5MB', 'error');
      return;
    }
    setUploadingAvatar(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result;
      try {
        const res = await invokeEdgeFunction('upload-image', {
          userId: user?.id,
          imageBase64: base64,
          bucket: 'routiva-media',
          folder: 'avatars'
        });
        if (res?.success && res.imageUrl) {
          setProfileData((prev) => ({ ...prev, avatar_url: res.imageUrl }));
          addToast('Profile photo uploaded!', 'success');
        } else {
          setProfileData((prev) => ({ ...prev, avatar_url: base64 }));
        }
      } catch (err) {
        setProfileData((prev) => ({ ...prev, avatar_url: base64 }));
      } finally {
        setUploadingAvatar(false);
      }
    };
    reader.readAsDataURL(file);
  };



  const handleNext = (e) => {
    e?.preventDefault();
    if (step === 1) {
      if (!profileData.full_name?.trim()) {
        addToast('Please enter your full name.', 'error');
        return;
      }
      if (!profileData.profession?.trim()) {
        addToast('Please select or enter your profession.', 'error');
        return;
      }
      if (!profileData.home_locality?.trim()) {
        addToast('Please select or enter your residential locality.', 'error');
        return;
      }
      if (!profileData.work_locality?.trim()) {
        addToast('Please select or enter your work/office locality.', 'error');
        return;
      }

      if (role === 'seeker') {
        handleSubmit();
      } else {
        setStep(2);
      }
    } else if (step === 2) {
      const validation = validateVehicleDetails(vehicleData);
      if (!validation.valid) {
        addToast(validation.error, 'error');
        return;
      }
      handleSubmit(validation.normalized);
    }
  };

  const handleSubmit = async (normalizedVehicle = null) => {
    setLoading(true);
    try {
      const res = await updateProfile(profileData, role, role === 'rider' ? (normalizedVehicle || vehicleData) : null);
      if (res?.success) {
        addToast('Profile & verified vehicle setup complete! Create your daily commute route.', 'success');
        navigate('/create-commute');
      } else {
        addToast(res?.error || 'Could not save profile details.', 'error');
      }
    } catch (err) {
      console.error(err);
      addToast(err?.message || 'An error occurred while saving setup.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT SIDE: Platform Graphic & Commute Setup Showcase (Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 bg-gradient-to-b from-secondary/80 via-secondary/40 to-background border-r border-border p-8 xl:p-12 flex-col justify-between sticky top-0 h-screen overflow-hidden">
        {/* Ambient Glows */}
        <div className="absolute top-10 left-10 w-72 h-72 bg-primary/15 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute bottom-10 right-10 w-72 h-72 bg-orange-400/15 rounded-full blur-[100px] pointer-events-none"></div>

        {/* Top Logo */}
        <div className="relative z-10">
          <Link to="/" className="inline-block group">
            <img
              src="/assets/images/routiva-logo-desktop.png"
              alt="Routiva Logo"
              className="h-9 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </Link>
        </div>

        {/* Center Showcase Content */}
        <div className="my-auto py-6 relative z-10 space-y-5 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-border text-secondary-foreground text-xs font-bold shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>Step {step} of {totalSteps} • {step === 1 ? 'Profile Setup' : 'Vehicle Setup'}</span>
          </div>

          <h1 className="text-3xl xl:text-4xl font-black text-foreground tracking-tight leading-tight">
            {step === 1 ? (
              <>
                Complete your profile. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-500">
                  Build verified trust.
                </span>
              </>
            ) : (
              <>
                Add vehicle details. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-500">
                  Share empty seats easily.
                </span>
              </>
            )}
          </h1>

          <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed font-medium">
            {step === 1 
              ? 'Your profile establishes mutual trust and helps pair you with verified coworkers and commuters along your exact corridor in Ahmedabad & Gandhinagar.'
              : 'Specify your vehicle model, seat capacity, and amenities so daily seekers know what to expect on their shared ride.'}
          </p>

          {/* Interactive Feature Showcase Cards */}
          <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-xs font-bold text-foreground">
                  {role === 'rider' ? 'Vehicle Owner Perks' : 'Daily Seeker Perks'}
                </span>
              </div>
              <span className="text-[10px] font-bold text-primary bg-secondary px-2.5 py-0.5 rounded-full border border-border">
                Ahmedabad Corridor
              </span>
            </div>

            <div className="space-y-2 text-xs font-semibold">
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-secondary/50 border border-border">
                <div className="p-1 rounded-lg bg-card text-primary border border-border shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-foreground text-xs font-medium">
                  {role === 'rider' ? 'Recover ₹3,000–₹5,000 in monthly petrol costs' : 'Save up to 65% compared to surge daily cab rides'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-secondary/50 border border-border">
                <div className="p-1 rounded-lg bg-card text-primary border border-border shrink-0">
                  <Route className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-foreground text-xs font-medium">
                  Intermediate route matching — drop partners along your path
                </span>
              </div>

              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-secondary/50 border border-border">
                <div className="p-1 rounded-lg bg-card text-primary border border-border shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-foreground text-xs font-medium">
                  100% verified corporate & office commuter community
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Safety & Trust */}
        <div className="pt-4 border-t border-border/80 flex items-center justify-between text-xs text-muted-foreground font-medium relative z-10">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-primary" />
            Verified & Privacy Protected
          </span>
          <span className="font-bold text-foreground">Routiva Commute</span>
        </div>
      </div>

      {/* RIGHT SIDE: Onboarding Steps Form */}
      <div className="col-span-12 lg:col-span-7 xl:col-span-7 flex flex-col justify-center items-center px-4 sm:px-8 xl:px-14 py-8 sm:py-12 relative min-h-screen">
        {/* Mobile Header Logo */}
        <div className="lg:hidden text-center mb-6 w-full">
          <Link to="/" className="inline-block group">
            <img 
              src="/assets/images/routiva-logo-desktop.png" 
              alt="Routiva Logo" 
              className="h-8 w-auto object-contain mx-auto transition-transform group-hover:scale-105" 
            />
          </Link>
        </div>

        <div className="w-full max-w-xl space-y-5">
          {/* Progress Header */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary bg-secondary px-2.5 py-0.5 rounded-full border border-border">
                Step {step} of {totalSteps} • {role === 'rider' ? 'Rider Onboarding' : 'Seeker Onboarding'}
              </span>
              <span className="text-xs font-bold text-muted-foreground">
                {totalSteps === 1 ? '100%' : (step === 1 ? '50%' : '100%')} Complete
              </span>
            </div>

            <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden border border-border">
              <div 
                className="h-full bg-gradient-to-r from-primary to-orange-500 rounded-full transition-all duration-300"
                style={{ width: totalSteps === 1 ? '100%' : (step === 1 ? '50%' : '100%') }}
              ></div>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-foreground pt-1.5 tracking-tight">
              {step === 1 ? 'Complete Your Profile' : 'Add Your Vehicle Details'}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground font-medium">
              {step === 1 
                ? 'This helps us find compatible office commuters along your path' 
                : 'Specify vehicle capacity and comfort for shared rides'}
            </p>
          </div>

          {/* Form Card */}
          <div className="bg-card border border-border rounded-3xl p-5 sm:p-7 shadow-card space-y-4">
            {/* STEP 1: PROFILE DETAILS */}
            {step === 1 && (
              <div className="space-y-4 animate-fadeIn">
                {/* Avatar Profile Photo Upload */}
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-secondary/30 border border-border">
                  <div className="relative w-16 h-16 rounded-2xl bg-secondary border border-border overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                    {profileData.avatar_url ? (
                      <img src={profileData.avatar_url} alt="Profile Preview" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-8 h-8 text-muted-foreground" />
                    )}
                    {uploadingAvatar && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="block text-xs font-bold text-foreground">Profile Photo</span>
                    <span className="text-[11px] text-muted-foreground block mb-1.5 font-medium">Upload a clear photo for identity verification</span>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card border border-border hover:border-primary text-xs font-bold text-foreground cursor-pointer transition-all shadow-sm">
                      <Camera className="w-3.5 h-3.5 text-primary" />
                      <span>{profileData.avatar_url ? 'Change Photo' : 'Upload Avatar'}</span>
                      <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={profileData.full_name}
                    onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Age
                    </label>
                    <input
                      type="number"
                      value={profileData.age}
                      onChange={(e) => setProfileData({ ...profileData, age: parseInt(e.target.value, 10) || 18 })}
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Gender
                    </label>
                    <select
                      value={profileData.gender}
                      onChange={(e) => setProfileData({ ...profileData, gender: e.target.value })}
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Profession (Searchable Dropdown with High-Level Roles & Custom Input) + City */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SearchableProfessionSelect
                    label="Profession / Job Category *"
                    value={profileData.profession}
                    onChange={(val) => setProfileData(prev => ({ ...prev, profession: val }))}
                    placeholder="Select or enter your profession..."
                    required
                  />

                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5 flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-primary" />
                      <span>City</span>
                    </label>
                    <VehicleSuggestInput
                      value={profileData.city}
                      onChange={(val) => setProfileData({ ...profileData, city: val })}
                      suggestions={CITY_SUGGESTIONS}
                      placeholder="Select or type your city"
                      required
                      emptyHint="Type your city name to add it as custom"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Company / Workplace / College (Optional)
                  </label>
                  <VehicleSuggestInput
                    value={profileData.company_name}
                    onChange={(val) => setProfileData({ ...profileData, company_name: val })}
                    suggestions={COMPANY_SUGGESTIONS}
                    placeholder="Select or type company / college (e.g. TCS, GIFT City)"
                    emptyHint="Type any company, office, or college name"
                  />
                </div>

                {/* Residential & Work Localities with Searchable Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <SearchableLocalitySelect
                    label="Residential Locality *"
                    value={profileData.home_locality}
                    onChange={(val) => setProfileData(prev => ({ ...prev, home_locality: val }))}
                    placeholder="Search or pick residential area..."
                    dropUp={true}
                    required
                  />

                  <SearchableLocalitySelect
                    label="Work / Office Locality *"
                    value={profileData.work_locality}
                    onChange={(val) => setProfileData(prev => ({ ...prev, work_locality: val }))}
                    placeholder="Search or pick office area..."
                    dropUp={true}
                    required
                  />
                </div>
              </div>
            )}

            {/* STEP 2: VEHICLE DETAILS (IF RIDER) */}
            {step === 2 && role === 'rider' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="p-3.5 rounded-2xl bg-orange-50/70 border border-primary/25 flex items-start gap-2.5 text-xs">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-foreground block">Anti-Scam Vehicle & Rider Verification</span>
                    <span className="text-[11px] text-muted-foreground font-medium">
                      Seekers see your vehicle brand, model, colour, plate number, and verification badges before accepting a ride.
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Vehicle Type *
                    </label>
                    <select
                      value={vehicleData.vehicle_type}
                      onChange={(e) => handleVehicleTypeChange(e.target.value)}
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
                    >
                      {VEHICLE_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Available Commute Seats *
                    </label>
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
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary disabled:opacity-70"
                    />
                    <span className="text-[10px] text-muted-foreground mt-1 block">
                      {isTwoWheeler ? 'Locked to 1 pillion seat for two-wheelers' : 'Between 1 and 6 seats'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Brand *
                    </label>
                    <VehicleSuggestInput
                      required
                      placeholder={isTwoWheeler ? 'e.g. Royal Enfield, Honda, Suzuki, Ather' : 'e.g. Hyundai, Tata, Maruti Suzuki'}
                      value={vehicleData.brand}
                      suggestions={getBrandSuggestions(vehicleData.vehicle_type)}
                      onChange={(val) => setVehicleData({ ...vehicleData, brand: val })}
                      emptyHint="Type your vehicle brand name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Model *
                    </label>
                    <VehicleSuggestInput
                      required
                      placeholder={isTwoWheeler ? 'e.g. Classic 350, Activa 6G, Pulsar' : 'e.g. i20, Nexon, Swift'}
                      value={vehicleData.model}
                      suggestions={getModelSuggestions(vehicleData.vehicle_type, vehicleData.brand)}
                      onChange={(val) => setVehicleData({ ...vehicleData, model: val })}
                      emptyHint="Type your vehicle model name"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Colour *
                    </label>
                    <VehicleSuggestInput
                      required
                      placeholder="e.g. Pearl White, Matte Grey"
                      value={vehicleData.colour}
                      suggestions={VEHICLE_COLOURS}
                      onChange={(val) => setVehicleData({ ...vehicleData, colour: val })}
                      emptyHint="Type your vehicle colour"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Manufacturing Year *
                    </label>
                    <input
                      type="number"
                      required
                      min="2005"
                      max={new Date().getFullYear() + 1}
                      placeholder="e.g. 2022"
                      value={vehicleData.vehicle_year}
                      onChange={(e) => setVehicleData({ ...vehicleData, vehicle_year: e.target.value })}
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Fuel Type *
                    </label>
                    {!isEv && customFuelMode ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          required
                          placeholder="e.g. LPG, Flex Fuel"
                          value={vehicleData.fuel_type}
                          onChange={(e) => setVehicleData({ ...vehicleData, fuel_type: e.target.value })}
                          className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setCustomFuelMode(false);
                            setVehicleData({ ...vehicleData, fuel_type: 'petrol' });
                          }}
                          className="px-2.5 py-2 rounded-xl bg-secondary border border-border text-[10px] font-bold text-foreground hover:bg-secondary/80 shrink-0"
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
                        className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary disabled:opacity-70"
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      RTO Registration Number *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GJ 01 AB 4821"
                      value={vehicleData.registration_number}
                      onChange={(e) => setVehicleData({ ...vehicleData, registration_number: e.target.value.toUpperCase() })}
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary uppercase font-mono"
                    />
                    <span className="text-[10px] text-muted-foreground mt-1 block">
                      Real RTO format required (dummy plates blocked)
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">
                      Driving License Number *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GJ01 20200012345"
                      value={vehicleData.driving_license_number}
                      onChange={(e) => setVehicleData({ ...vehicleData, driving_license_number: e.target.value.toUpperCase() })}
                      className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary uppercase font-mono"
                    />
                    <span className="text-[10px] text-muted-foreground mt-1 block">
                      Stored securely; masked for seekers as DL Verified
                    </span>
                  </div>
                </div>

                {/* Vehicle Photo Upload */}
                <div className="p-3.5 rounded-2xl bg-secondary/35 border border-border flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl bg-card border border-border flex items-center justify-center overflow-hidden shrink-0">
                      {vehicleData.vehicle_image_url ? (
                        <img src={vehicleData.vehicle_image_url} alt="Vehicle" className="w-full h-full object-cover" />
                      ) : (
                        <Car className="w-6 h-6 text-muted-foreground/60" />
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-foreground block">Vehicle Photo (Recommended)</span>
                      <span className="text-[11px] text-muted-foreground font-medium block">
                        Helps matched commuters verify your vehicle at the pickup point
                      </span>
                    </div>
                  </div>
                  <label className="px-3.5 py-2 rounded-xl bg-card hover:bg-secondary border border-border text-xs font-bold text-foreground cursor-pointer flex items-center gap-1.5 shrink-0 transition-all">
                    <UploadCloud className="w-3.5 h-3.5 text-primary" />
                    <span>{uploadingVehiclePhoto ? 'Uploading...' : vehicleData.vehicle_image_url ? 'Change Photo' : 'Upload Photo'}</span>
                    <input type="file" accept="image/*" onChange={handleVehiclePhotoUpload} className="hidden" />
                  </label>
                </div>

                {/* Comfort & Safety Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {isTwoWheeler ? (
                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-secondary/40 border border-border text-xs font-semibold text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(vehicleData.helmet_available)}
                        onChange={(e) => setVehicleData({ ...vehicleData, helmet_available: e.target.checked })}
                        className="accent-primary w-4 h-4"
                      />
                      <span>Extra Pillion Helmet Provided</span>
                    </label>
                  ) : (
                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-secondary/40 border border-border text-xs font-semibold text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(vehicleData.has_ac)}
                        onChange={(e) => setVehicleData({ ...vehicleData, has_ac: e.target.checked })}
                        className="accent-primary w-4 h-4"
                      />
                      <span>Air Conditioning (AC) Available</span>
                    </label>
                  )}

                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-secondary/40 border border-border text-xs font-semibold text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!vehicleData.smoking_allowed}
                      onChange={(e) => setVehicleData({ ...vehicleData, smoking_allowed: !e.target.checked })}
                      className="accent-primary w-4 h-4"
                    />
                    <span>Strict Non-Smoking Ride</span>
                  </label>
                </div>

                {/* Mandatory Security Policy Checkboxes */}
                <div className="p-4 rounded-2xl bg-secondary/30 border border-border space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <FileCheck2 className="w-4 h-4 text-primary" />
                    <span>Mandatory Security & Anti-Scam Policy</span>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(vehicleData.has_valid_insurance)}
                      onChange={(e) => setVehicleData({ ...vehicleData, has_valid_insurance: e.target.checked })}
                      className="accent-primary w-4 h-4 mt-0.5 shrink-0"
                    />
                    <span>I confirm this vehicle carries active Motor Insurance & valid PUC certificate. *</span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(vehicleData.safety_declaration)}
                      onChange={(e) => setVehicleData({ ...vehicleData, safety_declaration: e.target.checked })}
                      className="accent-primary w-4 h-4 mt-0.5 shrink-0"
                    />
                    <span>
                      I declare that all registration, driving license, and vehicle details are genuine. Submitting false information leads to permanent account suspension. *
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Navigation Controls */}
            <div className="mt-8 pt-5 border-t border-border flex items-center justify-between">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="px-4 py-2.5 rounded-xl bg-secondary border border-border text-foreground font-bold text-xs hover:bg-slate-200 transition-all"
                >
                  Previous Step
                </button>
              ) : <div />}

              <button
                type="button"
                onClick={handleNext}
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs shadow-glow flex items-center gap-1.5 transition-all disabled:opacity-50 ml-auto"
              >
                {loading 
                  ? 'Saving Setup...' 
                  : (step === totalSteps 
                      ? 'Complete Profile & Create Commute' 
                      : 'Continue to Vehicle Setup')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
