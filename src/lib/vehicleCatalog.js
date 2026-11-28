// Curated Vehicle Brand, Model & Colour Catalog by Vehicle Type (India / Gujarat)

export const VEHICLE_CATALOG = {
  car: {
    'Maruti Suzuki': ['Swift', 'Baleno', 'Wagon R', 'Dzire', 'Brezza', 'Ertiga', 'Fronx', 'Grand Vitara', 'Alto K10', 'Celerio', 'Ignis', 'Ciaz', 'XL6'],
    Hyundai: ['i20', 'Grand i10 Nios', 'Creta', 'Venue', 'Verna', 'Aura', 'Exter', 'Alcazar'],
    Tata: ['Nexon', 'Punch', 'Tiago', 'Tigor', 'Altroz', 'Harrier', 'Safari', 'Curvv'],
    Mahindra: ['XUV 3XO', 'XUV700', 'Scorpio-N', 'Thar', 'Bolero', 'XUV300'],
    Honda: ['City', 'Amaze', 'Elevate', 'Jazz', 'WR-V'],
    Kia: ['Seltos', 'Sonet', 'Carens', 'Syros'],
    Toyota: ['Innova Crysta', 'Innova Hycross', 'Glanza', 'Urban Cruiser Hyryder', 'Fortuner'],
    Skoda: ['Slavia', 'Kushaq', 'Kylaq'],
    Volkswagen: ['Virtus', 'Taigun'],
    MG: ['Hector', 'Astor', 'Gloster'],
    Renault: ['Kwid', 'Triber', 'Kiger'],
    Nissan: ['Magnite']
  },
  ev_car: {
    Tata: ['Nexon.ev', 'Tiago.ev', 'Punch.ev', 'Tigor.ev', 'Curvv.ev'],
    MG: ['ZS EV', 'Comet EV', 'Windsor EV'],
    Mahindra: ['XUV400 EV', 'BE 6', 'XEV 9e'],
    Hyundai: ['Creta Electric', 'Kona Electric', 'Ioniq 5'],
    BYD: ['Atto 3', 'Seal', 'eMAX 7'],
    Citroen: ['eC3']
  },
  bike: {
    'Royal Enfield': ['Classic 350', 'Hunter 350', 'Bullet 350', 'Meteor 350', 'Himalayan 450', 'Guerrilla 450', 'Interceptor 650', 'Continental GT 650'],
    Honda: ['Shine 125', 'SP 125', 'Unicorn', 'CB350', "H'ness CB350", 'Hornet 2.0', 'Livo'],
    Bajaj: ['Pulsar 150', 'Pulsar N160', 'Pulsar NS160', 'Pulsar NS200', 'Platina', 'Avenger 220', 'Dominar 400', 'Freedom 125'],
    Hero: ['Splendor Plus', 'HF Deluxe', 'Passion Pro', 'Glamour', 'Xtreme 125R', 'Xpulse 200'],
    TVS: ['Apache RTR 160', 'Apache RTR 200', 'Raider 125', 'Ronin', 'Sport', 'Star City Plus'],
    Yamaha: ['FZ-S FI', 'FZ-X', 'MT-15', 'R15 V4'],
    Suzuki: ['Gixxer', 'Gixxer SF', 'V-Strom SX'],
    KTM: ['Duke 200', 'Duke 250', 'Duke 390', 'RC 200']
  },
  scooter: {
    Honda: ['Activa 6G', 'Activa 125', 'Dio', 'Dio 125'],
    Suzuki: ['Access 125', 'Burgman Street', 'Avenis 125'],
    TVS: ['Jupiter', 'Jupiter 125', 'Ntorq 125', 'Zest 110'],
    Hero: ['Pleasure Plus', 'Destini 125', 'Maestro Edge', 'Xoom 110'],
    Yamaha: ['Fascino 125', 'RayZR 125', 'Aerox 155'],
    Vespa: ['VXL 125', 'SXL 125', 'ZX 125'],
    Aprilia: ['SR 125', 'SR 160', 'SXR 160']
  },
  ev_scooter: {
    'Ola Electric': ['S1 Pro', 'S1 Air', 'S1 X'],
    Ather: ['450X', '450S', 'Rizta'],
    TVS: ['iQube', 'iQube S', 'iQube ST'],
    Bajaj: ['Chetak', 'Chetak 2903', 'Chetak 3201'],
    'Hero Vida': ['V1 Pro', 'V1 Plus'],
    Ampere: ['Magnus EX', 'Nexus', 'Primus']
  }
};

export const VEHICLE_COLOURS = [
  'Pearl White',
  'Polar White',
  'Metallic Silver',
  'Matte Grey',
  'Granite Grey',
  'Jet Black',
  'Stealth Black',
  'Deep Blue',
  'Sky Blue',
  'Crimson Red',
  'Burgundy',
  'Emerald Green',
  'Champagne Gold',
  'Copper Orange'
];

export function getBrandSuggestions(vehicleType) {
  const catalog = VEHICLE_CATALOG[vehicleType];
  if (catalog) return Object.keys(catalog);
  return Array.from(new Set(Object.values(VEHICLE_CATALOG).flatMap((group) => Object.keys(group))));
}

export function getModelSuggestions(vehicleType, brand) {
  const catalog = VEHICLE_CATALOG[vehicleType] || {};
  const cleanBrand = String(brand || '').trim().toLowerCase();
  if (!cleanBrand) {
    return Array.from(new Set(Object.values(catalog).flat()));
  }
  const exactKey = Object.keys(catalog).find((k) => k.toLowerCase() === cleanBrand);
  if (exactKey) return catalog[exactKey];

  const partialMatches = Object.entries(catalog)
    .filter(([k]) => k.toLowerCase().includes(cleanBrand))
    .flatMap(([, models]) => models);
  if (partialMatches.length > 0) return Array.from(new Set(partialMatches));

  return Array.from(new Set(Object.values(catalog).flat()));
}
