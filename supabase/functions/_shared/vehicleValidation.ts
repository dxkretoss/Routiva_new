// Shared Vehicle Security & Anti-Scam Validation Helpers for Edge Functions

export const ALLOWED_VEHICLE_TYPES = ["car", "ev_car", "bike", "scooter", "ev_scooter"];
export const TWO_WHEELER_TYPES = new Set(["bike", "scooter", "ev_scooter"]);

export function normalizePlateNumber(raw?: string | null): string {
  return (raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function formatPlateNumber(raw?: string | null): string {
  const clean = normalizePlateNumber(raw);
  const std = clean.match(/^([A-Z]{2})([0-9]{1,2})([A-Z]{1,3})([0-9]{4})$/);
  if (std) {
    return `${std[1]} ${std[2].padStart(2, "0")} ${std[3]} ${std[4]}`;
  }
  const bh = clean.match(/^([0-9]{2})(BH)([0-9]{4})([A-Z]{1,2})$/);
  if (bh) {
    return `${bh[1]} ${bh[2]} ${bh[3]} ${bh[4]}`;
  }
  return (raw || "").toUpperCase().trim();
}

export function normalizeDrivingLicense(raw?: string | null): string {
  return (raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function maskDrivingLicense(raw?: string | null): string | null {
  const clean = normalizeDrivingLicense(raw);
  if (clean.length < 4) return null;
  return `${clean.slice(0, 4)} •••••• ${clean.slice(-4)}`;
}

export function validateVehiclePayload(vehicleData: Record<string, any>): {
  valid: boolean;
  error?: string;
  normalized?: Record<string, any>;
} {
  if (!vehicleData || typeof vehicleData !== "object") {
    return { valid: false, error: "Vehicle details are required for riders." };
  }

  const vehicleType = String(vehicleData.vehicle_type || "").trim().toLowerCase();
  if (!ALLOWED_VEHICLE_TYPES.includes(vehicleType)) {
    return { valid: false, error: "Please select a valid vehicle type." };
  }

  const isTwoWheeler = TWO_WHEELER_TYPES.has(vehicleType);
  const brand = String(vehicleData.brand || "").trim();
  const model = String(vehicleData.model || "").trim();
  const colour = String(vehicleData.colour || vehicleData.color || "").trim();

  if (brand.length < 2) {
    return { valid: false, error: "Please enter a valid vehicle brand (e.g. Honda, Hyundai, Tata)." };
  }
  if (model.length < 2) {
    return { valid: false, error: "Please enter a valid vehicle model (e.g. Activa 6G, i20, Nexon)." };
  }
  if (colour.length < 3) {
    return { valid: false, error: "Please enter your vehicle colour so seekers can identify it safely." };
  }

  const rawPlate = vehicleData.registration_number || vehicleData.license_plate || "";
  const cleanPlate = normalizePlateNumber(rawPlate);
  const isStdPlate = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$/.test(cleanPlate);
  const isBhPlate = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/.test(cleanPlate);

  if (!isStdPlate && !isBhPlate) {
    return {
      valid: false,
      error: "Enter a valid Indian RTO registration number (e.g. GJ 01 AB 1234 or 22 BH 1234 AB).",
    };
  }

  if (cleanPlate.includes("XX") || cleanPlate.endsWith("0000")) {
    return {
      valid: false,
      error: "Placeholder registration numbers like XX or 0000 are not allowed for safety reasons.",
    };
  }

  const seats = Number(vehicleData.available_seats);
  if (!Number.isInteger(seats) || seats < 1) {
    return { valid: false, error: "Available seats must be at least 1." };
  }
  if (isTwoWheeler && seats > 1) {
    return {
      valid: false,
      error: "Two-wheelers (Bike / Scooter) can only offer 1 pillion seat.",
    };
  }
  if (!isTwoWheeler && seats > 6) {
    return { valid: false, error: "Cars can offer between 1 and 6 commute seats." };
  }

  const currentYear = new Date().getFullYear();
  const year = Number(vehicleData.vehicle_year);
  if (!Number.isInteger(year) || year < 2005 || year > currentYear + 1) {
    return {
      valid: false,
      error: `Please enter a valid manufacturing year between 2005 and ${currentYear + 1}.`,
    };
  }

  const cleanDl = normalizeDrivingLicense(vehicleData.driving_license_number);
  if (!/^[A-Z]{2}[0-9]{2}(19|20)[0-9]{2}[0-9]{7}$/.test(cleanDl)) {
    return {
      valid: false,
      error: "Enter a valid 15-character Indian Driving License number (e.g. GJ01 20200012345).",
    };
  }

  if (!vehicleData.has_valid_insurance) {
    return {
      valid: false,
      error: "You must confirm that the vehicle has active Insurance & PUC.",
    };
  }

  if (!vehicleData.safety_declaration) {
    return {
      valid: false,
      error: "You must accept the Rider Vehicle Authenticity & Safety Declaration.",
    };
  }

  const fuelType =
    vehicleType === "ev_car" || vehicleType === "ev_scooter"
      ? "electric"
      : ["petrol", "diesel", "cng", "electric"].includes(String(vehicleData.fuel_type || "").toLowerCase())
      ? String(vehicleData.fuel_type).toLowerCase()
      : "petrol";

  return {
    valid: true,
    normalized: {
      vehicle_type: vehicleType,
      brand,
      model,
      colour,
      registration_number: formatPlateNumber(cleanPlate),
      available_seats: isTwoWheeler ? 1 : seats,
      has_ac: isTwoWheeler ? false : Boolean(vehicleData.has_ac ?? true),
      smoking_allowed: Boolean(vehicleData.smoking_allowed ?? false),
      fuel_type: fuelType,
      vehicle_year: year,
      driving_license_number: cleanDl,
      has_valid_insurance: Boolean(vehicleData.has_valid_insurance),
      helmet_available: isTwoWheeler ? Boolean(vehicleData.helmet_available) : false,
      safety_declaration: Boolean(vehicleData.safety_declaration),
      rc_verified: Boolean(vehicleData.rc_verified ?? true),
      vehicle_image_url: vehicleData.vehicle_image_url || null,
    },
  };
}

export function sanitizeCandidateVehicle(v: Record<string, any> | null | undefined) {
  if (!v) return null;
  const { driving_license_number, ...rest } = v;
  return {
    ...rest,
    dl_verified: Boolean(driving_license_number),
    dl_masked: maskDrivingLicense(driving_license_number),
  };
}
