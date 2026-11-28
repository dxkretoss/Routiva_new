// Shared Vehicle Security, Anti-Scam & RTO Validation Helpers

export const VEHICLE_TYPE_OPTIONS = [
  { value: 'car', label: 'Car (Petrol / Diesel / CNG)', isTwoWheeler: false, maxSeats: 6, isEv: false },
  { value: 'ev_car', label: 'EV Car (Electric)', isTwoWheeler: false, maxSeats: 6, isEv: true },
  { value: 'bike', label: 'Motorcycle / Bike', isTwoWheeler: true, maxSeats: 1, isEv: false },
  { value: 'scooter', label: 'Scooter / Activa', isTwoWheeler: true, maxSeats: 1, isEv: false },
  { value: 'ev_scooter', label: 'EV Scooter (Electric)', isTwoWheeler: true, maxSeats: 1, isEv: true }
];

export function isTwoWheelerType(vehicleType) {
  return ['bike', 'scooter', 'ev_scooter'].includes(String(vehicleType || '').toLowerCase());
}

export function isElectricVehicleType(vehicleType) {
  return ['ev_car', 'ev_scooter'].includes(String(vehicleType || '').toLowerCase());
}

export function getVehicleTypeLabel(vehicleType) {
  const found = VEHICLE_TYPE_OPTIONS.find((opt) => opt.value === vehicleType);
  return found ? found.label : 'Vehicle';
}

export function normalizePlateNumber(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatPlateNumber(raw) {
  const clean = normalizePlateNumber(raw);
  const std = clean.match(/^([A-Z]{2})([0-9]{1,2})([A-Z]{1,3})([0-9]{4})$/);
  if (std) {
    return `${std[1]} ${std[2].padStart(2, '0')} ${std[3]} ${std[4]}`;
  }
  const bh = clean.match(/^([0-9]{2})(BH)([0-9]{4})([A-Z]{1,2})$/);
  if (bh) {
    return `${bh[1]} ${bh[2]} ${bh[3]} ${bh[4]}`;
  }
  return String(raw || '').toUpperCase().trim();
}

export function normalizeDrivingLicense(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatDrivingLicense(raw) {
  const clean = normalizeDrivingLicense(raw);
  if (clean.length === 15) {
    return `${clean.slice(0, 4)} ${clean.slice(4)}`;
  }
  return String(raw || '').toUpperCase().trim();
}

export function maskDrivingLicense(raw) {
  const clean = normalizeDrivingLicense(raw);
  if (clean.length < 4) return null;
  return `${clean.slice(0, 4)} •••••• ${clean.slice(-4)}`;
}

export function validateVehicleDetails(vehicleData) {
  if (!vehicleData || typeof vehicleData !== 'object') {
    return { valid: false, error: 'Vehicle details are required for riders.' };
  }

  const vehicleType = String(vehicleData.vehicle_type || '').trim().toLowerCase();
  const allowedTypes = VEHICLE_TYPE_OPTIONS.map((o) => o.value);
  if (!allowedTypes.includes(vehicleType)) {
    return { valid: false, error: 'Please select a valid vehicle type.' };
  }

  const twoWheeler = isTwoWheelerType(vehicleType);
  const brand = String(vehicleData.brand || '').trim();
  const model = String(vehicleData.model || '').trim();
  const colour = String(vehicleData.colour || vehicleData.color || '').trim();

  if (brand.length < 2) {
    return { valid: false, error: 'Please enter a valid vehicle brand (e.g. Honda, Hyundai, Tata).' };
  }
  if (model.length < 2) {
    return { valid: false, error: 'Please enter a valid vehicle model (e.g. Activa 6G, i20, Nexon).' };
  }
  if (colour.length < 3) {
    return { valid: false, error: 'Please enter your vehicle colour so seekers can safely spot your vehicle.' };
  }

  const cleanPlate = normalizePlateNumber(vehicleData.registration_number || vehicleData.license_plate);
  const isStdPlate = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$/.test(cleanPlate);
  const isBhPlate = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/.test(cleanPlate);

  if (!isStdPlate && !isBhPlate) {
    return {
      valid: false,
      error: 'Enter a valid Indian RTO registration number (e.g. GJ 01 AB 1234 or 22 BH 1234 AB).'
    };
  }

  if (cleanPlate.includes('XX') || cleanPlate.endsWith('0000')) {
    return {
      valid: false,
      error: 'Placeholder plates like XX or 0000 are blocked by our safety policy. Enter your real RTO number.'
    };
  }

  const seats = Number(vehicleData.available_seats);
  if (!Number.isInteger(seats) || seats < 1) {
    return { valid: false, error: 'Available commute seats must be at least 1.' };
  }
  if (twoWheeler && seats > 1) {
    return {
      valid: false,
      error: 'Two-wheelers (Bike / Scooter) can only carry 1 pillion rider.'
    };
  }
  if (!twoWheeler && seats > 6) {
    return { valid: false, error: 'Cars can offer between 1 and 6 commute seats.' };
  }

  const currentYear = new Date().getFullYear();
  const year = Number(vehicleData.vehicle_year);
  if (!Number.isInteger(year) || year < 2005 || year > currentYear + 1) {
    return {
      valid: false,
      error: `Enter a valid vehicle manufacturing year between 2005 and ${currentYear + 1}.`
    };
  }

  const cleanDl = normalizeDrivingLicense(vehicleData.driving_license_number);
  if (!/^[A-Z]{2}[0-9]{2}(19|20)[0-9]{2}[0-9]{7}$/.test(cleanDl)) {
    return {
      valid: false,
      error: 'Enter a valid 15-character Indian Driving License number (e.g. GJ01 20200012345).'
    };
  }

  if (!vehicleData.has_valid_insurance) {
    return {
      valid: false,
      error: 'Please confirm that your vehicle has active Insurance & PUC.'
    };
  }

  if (!vehicleData.safety_declaration) {
    return {
      valid: false,
      error: 'Please accept the Rider Authenticity & Anti-Scam Safety Declaration.'
    };
  }

  const fuelType = isElectricVehicleType(vehicleType)
    ? 'electric'
    : ['petrol', 'diesel', 'cng', 'electric'].includes(String(vehicleData.fuel_type || '').toLowerCase())
    ? String(vehicleData.fuel_type).toLowerCase()
    : 'petrol';

  return {
    valid: true,
    normalized: {
      vehicle_type: vehicleType,
      brand,
      model,
      colour,
      registration_number: formatPlateNumber(cleanPlate),
      available_seats: twoWheeler ? 1 : seats,
      has_ac: twoWheeler ? false : Boolean(vehicleData.has_ac ?? true),
      smoking_allowed: Boolean(vehicleData.smoking_allowed ?? false),
      fuel_type: fuelType,
      vehicle_year: year,
      driving_license_number: cleanDl,
      has_valid_insurance: Boolean(vehicleData.has_valid_insurance),
      helmet_available: twoWheeler ? Boolean(vehicleData.helmet_available) : false,
      safety_declaration: Boolean(vehicleData.safety_declaration),
      rc_verified: Boolean(vehicleData.rc_verified ?? true),
      vehicle_image_url: vehicleData.vehicle_image_url || null
    }
  };
}

export function sanitizeCandidateVehicle(v) {
  if (!v) return null;
  const { driving_license_number, ...rest } = v;
  return {
    ...rest,
    dl_verified: Boolean(driving_license_number),
    dl_masked: maskDrivingLicense(driving_license_number)
  };
}
