// LED WallPro — Studio Cabinet Catalog, Custom Builder, Mixed Matrix Solver,
// Curve Screen Planner & Immersive LED Room Configurator (Pure JS, Zero Dependencies)

import { CONTROLLER_ECOSYSTEMS } from './data.js';

export const MM_PER_FT = 304.8;
export const MM_PER_M = 1000;
export const M_TO_FT = 3.28084;

export function mmToFt(mm) {
  return (Number(mm) || 0) / MM_PER_FT;
}

export function mmToM(mm) {
  return (Number(mm) || 0) / MM_PER_M;
}

export function mToMm(m) {
  return (Number(m) || 0) * MM_PER_M;
}

export function ftToMm(ft) {
  return (Number(ft) || 0) * MM_PER_FT;
}

export function formatDimAll(wMm, hMm) {
  const wm = wMm / 1000;
  const hm = hMm / 1000;
  return {
    mm: `${roundTrim(wMm)}×${roundTrim(hMm)} mm`,
    ft: `${mmToFt(wMm).toFixed(2)}×${mmToFt(hMm).toFixed(2)} ft`,
    m: `${wm.toFixed(2)}×${hm.toFixed(2)} m`,
  };
}

function roundTrim(n) {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? String(v) : v.toFixed(1).replace(/\.0$/, '');
}

function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatAspectRatio(w, h) {
  const safeW = Math.max(1, Number(w) || 1);
  const safeH = Math.max(1, Number(h) || 1);
  const ratio = safeW / safeH;
  const common = [
    [16, 9], [32, 9], [21, 9], [16, 10], [4, 3], [5, 4], [1, 1], [9, 16], [3, 2], [2, 1],
  ];
  for (const [cw, ch] of common) {
    if (Math.abs(ratio - cw / ch) <= 0.03) return `${cw}:${ch}`;
  }
  const d = gcd(Math.round(safeW * 10), Math.round(safeH * 10));
  const rw = Math.round((safeW * 10) / d);
  const rh = Math.round((safeH * 10) / d);
  if (rw <= 40 && rh <= 40) return `${rw}:${rh}`;
  return `${ratio.toFixed(2)}:1`;
}

/**
 * Complete Fixed & Rental Cabinet Catalog (16 categorized presets).
 * All curves define concaveMinDeg (negative = concave toward viewer) and convexMaxDeg (positive = convex).
 * maxCurveLockDeg is the maximum absolute bend per cabinet joint.
 */
export const STUDIO_CABINET_CATALOG = [
  // ── FIXED INSTALLATION CABINETS (12) ──────────────────────────────────────
  {
    id: 'fx_600x337_5',
    sku: 'CMS-FX-600x337',
    name: '600×337.5 mm (16:9 Fine-Pitch / COB)',
    category: 'FIXED',
    env: 'INDOOR',
    wMm: 600,
    hMm: 337.5,
    dMm: 42,
    defaultPitch: 1.25,
    pitchOptions: [0.93, 1.25, 1.56, 1.87],
    weightKg: 6.2,
    maxWatts: 135,
    avgWatts: 48,
    serviceAccess: 'Front',
    ipRating: 'IP40 / COB IP54',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Die-Cast Aluminum CNC',
    unitRateInr: 0,
    notes: 'Native 16:9 cabinet — 2×2 = 1200×675, 4×4 = FHD/4K seamless.',
    tags: ['16:9', 'COB', 'fine-pitch', 'boardroom', 'broadcast', 'front service'],
    pairIds: ['fx_1200x675'],
    isCustom: false,
  },
  {
    id: 'fx_1200x675',
    sku: 'CMS-FX-1200x675',
    name: '1200×675 mm (16:9 Modular Fixed)',
    category: 'FIXED',
    env: 'INDOOR',
    wMm: 1200,
    hMm: 675,
    dMm: 52,
    defaultPitch: 1.56,
    pitchOptions: [1.25, 1.56, 1.87, 2.5],
    weightKg: 17.5,
    maxWatts: 340,
    avgWatts: 120,
    serviceAccess: 'Front',
    ipRating: 'IP30',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Die-Cast Al Modular Frame',
    unitRateInr: 0,
    notes: '4× faster install than 600×337.5; exact 2×2 footprint match.',
    tags: ['16:9', 'modular', 'command center', 'conference', 'front service'],
    pairIds: ['fx_600x337_5'],
    isCustom: false,
  },
  {
    id: 'fx_576x576',
    sku: 'CMS-FX-576x576',
    name: '576×576 mm (Indoor Fixed)',
    category: 'FIXED',
    env: 'INDOOR',
    wMm: 576,
    hMm: 576,
    dMm: 85,
    defaultPitch: 2.5,
    pitchOptions: [1.86, 2.0, 2.5, 3.0],
    weightKg: 11.8,
    maxWatts: 190,
    avgWatts: 68,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP30',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Die-Cast Al / MS Sheet',
    unitRateInr: 0,
    notes: 'Classic 3×3 array of 192×192mm modules; wide indoor inventory.',
    tags: ['indoor', 'fixed', '192x192', 'retail', 'mall'],
    pairIds: [],
    isCustom: false,
  },
  {
    id: 'fx_640x480',
    sku: 'CMS-FX-640x480',
    name: '640×480 mm (Commercial Fixed)',
    category: 'FIXED',
    env: 'INDOOR',
    wMm: 640,
    hMm: 480,
    dMm: 68,
    defaultPitch: 2.0,
    pitchOptions: [1.25, 1.53, 1.86, 2.0, 2.5, 4.0],
    weightKg: 8.6,
    maxWatts: 165,
    avgWatts: 58,
    serviceAccess: 'Front',
    ipRating: 'IP30 / IP54 opt',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Die-Cast Aluminum',
    unitRateInr: 0,
    notes: 'Standard 4:3 cabinet for 320×160mm modules (2×3 layout).',
    tags: ['4:3', '320x160', 'commercial', 'front service', 'showroom'],
    pairIds: ['fx_640x640'],
    isCustom: false,
  },
  {
    id: 'fx_640x640',
    sku: 'CMS-FX-640x640',
    name: '640×640 mm (Fixed Grid)',
    category: 'FIXED',
    env: 'INDOOR',
    wMm: 640,
    hMm: 640,
    dMm: 78,
    defaultPitch: 2.5,
    pitchOptions: [1.53, 1.86, 2.0, 2.5, 4.0],
    weightKg: 10.8,
    maxWatts: 220,
    avgWatts: 76,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP30 / IP65 opt',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Die-Cast Al / Mag',
    unitRateInr: 0,
    notes: 'Square 2×4 layout of 320×160mm modules; clean lobby matrix.',
    tags: ['square', '320x160', 'fixed', 'grid'],
    pairIds: ['fx_640x480'],
    isCustom: false,
  },
  {
    id: 'fx_960x960',
    sku: 'CMS-FX-960x960',
    name: '960×960 mm (MS / Die-Cast Fixed & Outdoor)',
    category: 'FIXED',
    env: 'OUTDOOR',
    wMm: 960,
    hMm: 960,
    dMm: 108,
    defaultPitch: 4.0,
    pitchOptions: [2.5, 3.07, 4.0, 5.0, 6.67, 8.0, 10.0],
    weightKg: 28.0,
    maxWatts: 680,
    avgWatts: 230,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65 Front / IP54 Rear',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Mag-Al Die-Cast / HDG MS',
    unitRateInr: 0,
    notes: 'Workhorse 3×6 array of 320×160mm modules; indoor/outdoor DOOH standard.',
    tags: ['outdoor', 'ms', 'die-cast', '320x160', 'billboard', 'ip65'],
    pairIds: ['fx_1920x960', 'fx_960x1280'],
    isCustom: false,
  },
  {
    id: 'fx_1920x960',
    sku: 'CMS-FX-1920x960',
    name: '1920×960 mm (Wide Commercial Cabinet)',
    category: 'FIXED',
    env: 'OUTDOOR',
    wMm: 1920,
    hMm: 960,
    dMm: 120,
    defaultPitch: 4.0,
    pitchOptions: [3.07, 4.0, 5.0, 6.67, 8.0, 10.0],
    weightKg: 54.0,
    maxWatts: 1320,
    avgWatts: 450,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65 Front / IP54 Rear',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Powder-Coated / HDG MS',
    unitRateInr: 0,
    notes: '2:1 wide billboard cabinet — pairs cleanly with 960×960 mm end caps.',
    tags: ['wide', 'billboard', 'hoarding', 'commercial', 'outdoor', 'mixed'],
    pairIds: ['fx_960x960'],
    isCustom: false,
  },
  {
    id: 'fx_960x1280',
    sku: 'CMS-FX-960x1280',
    name: '960×1280 mm (Tall Commercial Cabinet)',
    category: 'FIXED',
    env: 'OUTDOOR',
    wMm: 960,
    hMm: 1280,
    dMm: 120,
    defaultPitch: 4.0,
    pitchOptions: [3.07, 4.0, 5.0, 6.67, 8.0, 10.0],
    weightKg: 37.5,
    maxWatts: 890,
    avgWatts: 300,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65 Front / IP54 Rear',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'HDG MS / Aluminum Profile',
    unitRateInr: 0,
    notes: '3:4 portrait totem / pylon cabinet — 3×8 array of 320×160mm modules.',
    tags: ['tall', 'portrait', 'totem', 'pylon', 'outdoor'],
    pairIds: ['fx_960x960'],
    isCustom: false,
  },
  {
    id: 'fx_1000x1000',
    sku: 'CMS-FX-1000x1000',
    name: '1000×1000 mm (DOOH / Heavy Fixed)',
    category: 'FIXED',
    env: 'OUTDOOR',
    wMm: 1000,
    hMm: 1000,
    dMm: 115,
    defaultPitch: 4.81,
    pitchOptions: [3.91, 4.81, 6.25, 8.0, 10.0],
    weightKg: 31.0,
    maxWatts: 760,
    avgWatts: 260,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65 / IP66 Front',
    maxCurveLockDeg: 0,
    concaveMinDeg: 0,
    convexMaxDeg: 0,
    material: 'Heavy Aluminum / HDG MS',
    unitRateInr: 0,
    notes: '1 m² DOOH standard — simplifies structural wind load & billing math.',
    tags: ['dooh', '1m2', 'heavy', 'outdoor', 'unipole'],
    pairIds: ['rn_500x500', 'rn_1000x500'],
    isCustom: false,
  },
  {
    id: 'fx_250x1000',
    sku: 'CMS-AR-250x1000',
    name: '250×1000 mm (Architectural Strip / Louver)',
    category: 'FIXED',
    env: 'OUTDOOR',
    wMm: 250,
    hMm: 1000,
    dMm: 56,
    defaultPitch: 3.91,
    pitchOptions: [2.97, 3.91, 4.81, 7.8],
    weightKg: 4.8,
    maxWatts: 160,
    avgWatts: 55,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65',
    maxCurveLockDeg: 10,
    concaveMinDeg: -10,
    convexMaxDeg: 10,
    material: 'Slim Extruded Aluminum',
    unitRateInr: 0,
    notes: 'Narrow media facade strip — wraps curved columns & building fins.',
    tags: ['strip', 'louver', 'architectural', 'facade', 'column', 'curve'],
    pairIds: ['rn_500x1000'],
    isCustom: false,
  },
  {
    id: 'fx_250x1200',
    sku: 'CMS-AR-250x1200',
    name: '250×1200 mm (Architectural Strip / Louver)',
    category: 'FIXED',
    env: 'OUTDOOR',
    wMm: 250,
    hMm: 1200,
    dMm: 56,
    defaultPitch: 3.91,
    pitchOptions: [2.97, 3.91, 4.81, 7.8],
    weightKg: 5.6,
    maxWatts: 190,
    avgWatts: 65,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65',
    maxCurveLockDeg: 10,
    concaveMinDeg: -10,
    convexMaxDeg: 10,
    material: 'Slim Extruded Aluminum',
    unitRateInr: 0,
    notes: 'Extended 1.2 m architectural blade for atrium soffits & glass facades.',
    tags: ['strip', 'louver', 'architectural', 'facade', 'curve'],
    pairIds: [],
    isCustom: false,
  },
  {
    id: 'fx_250x1500',
    sku: 'CMS-AR-250x1500',
    name: '250×1500 mm (Architectural Strip / Louver)',
    category: 'FIXED',
    env: 'OUTDOOR',
    wMm: 250,
    hMm: 1500,
    dMm: 58,
    defaultPitch: 4.81,
    pitchOptions: [3.91, 4.81, 6.25, 10.0],
    weightKg: 6.9,
    maxWatts: 235,
    avgWatts: 82,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65',
    maxCurveLockDeg: 10,
    concaveMinDeg: -10,
    convexMaxDeg: 10,
    material: 'Slim Extruded Aluminum',
    unitRateInr: 0,
    notes: 'Tall 1.5 m curtain-wall louver with minimal wind sail area.',
    tags: ['strip', 'louver', 'architectural', 'tall', 'facade', 'curve'],
    pairIds: [],
    isCustom: false,
  },

  // ── RENTAL & STAGING CABINETS (4) ─────────────────────────────────────────
  {
    id: 'rn_500x500',
    sku: 'CMS-RN-500x500',
    name: '500×500 mm (Fast-Lock Rental)',
    category: 'RENTAL',
    env: 'INDOOR',
    wMm: 500,
    hMm: 500,
    dMm: 72,
    defaultPitch: 2.97,
    pitchOptions: [1.95, 2.6, 2.97, 3.91, 4.81],
    weightKg: 7.4,
    maxWatts: 175,
    avgWatts: 62,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP40 / IP65 opt',
    maxCurveLockDeg: 10,
    concaveMinDeg: -5,
    convexMaxDeg: 10,
    material: 'Die-Cast Al / Mag Quick-Lock',
    unitRateInr: 0,
    notes: 'Industry-standard fast-lock rental cabinet; pairs seamlessly with 500×1000.',
    tags: ['rental', 'staging', 'fast-lock', 'curve', 'event'],
    pairIds: ['rn_500x1000', 'rn_1000x500'],
    isCustom: false,
  },
  {
    id: 'rn_500x1000',
    sku: 'CMS-RN-500x1000',
    name: '500×1000 mm (Curve-Lock Rental)',
    category: 'RENTAL',
    env: 'OUTDOOR',
    wMm: 500,
    hMm: 1000,
    dMm: 78,
    defaultPitch: 3.91,
    pitchOptions: [2.6, 2.97, 3.91, 4.81],
    weightKg: 13.6,
    maxWatts: 340,
    avgWatts: 118,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65 Front / IP54 Rear',
    maxCurveLockDeg: 10,
    concaveMinDeg: -5,
    convexMaxDeg: 10,
    material: 'Die-Cast Al Curve-Lock',
    unitRateInr: 0,
    notes: 'Precision arc locks (-5° convex / +10° concave) — best choice for smooth curved walls.',
    tags: ['rental', 'curve-lock', 'concave', 'convex', 'stage', 'concert'],
    pairIds: ['rn_500x500'],
    isCustom: false,
  },
  {
    id: 'rn_1000x500',
    sku: 'CMS-RN-1000x500',
    name: '1000×500 mm (Horizontal Rental)',
    category: 'RENTAL',
    env: 'OUTDOOR',
    wMm: 1000,
    hMm: 500,
    dMm: 78,
    defaultPitch: 3.91,
    pitchOptions: [2.97, 3.91, 4.81],
    weightKg: 13.2,
    maxWatts: 340,
    avgWatts: 118,
    serviceAccess: 'Front/Rear',
    ipRating: 'IP65 Front / IP54 Rear',
    maxCurveLockDeg: 5,
    concaveMinDeg: -5,
    convexMaxDeg: 5,
    material: 'Die-Cast Al Horizontal Lock',
    unitRateInr: 0,
    notes: 'Ideal for DJ fascias, wide stage headers & ribbon banners.',
    tags: ['rental', 'horizontal', 'banner', 'stage', 'ribbon'],
    pairIds: ['rn_500x500', 'rn_1000x1000'],
    isCustom: false,
  },
  {
    id: 'rn_1000x1000',
    sku: 'CMS-RN-1000x1000',
    name: '1000×1000 mm (Large Event / Festival)',
    category: 'RENTAL',
    env: 'OUTDOOR',
    wMm: 1000,
    hMm: 1000,
    dMm: 86,
    defaultPitch: 3.91,
    pitchOptions: [2.97, 3.91, 4.81, 6.25],
    weightKg: 21.8,
    maxWatts: 620,
    avgWatts: 215,
    serviceAccess: 'Rear',
    ipRating: 'IP65 Front / IP54 Rear',
    maxCurveLockDeg: 5,
    concaveMinDeg: -2.5,
    convexMaxDeg: 5,
    material: 'Touring Mag-Al Frame',
    unitRateInr: 0,
    notes: 'Fast rigging for large concerts & festival main walls; supports touring wind bracing.',
    tags: ['rental', 'festival', 'touring', 'concert', 'outdoor'],
    pairIds: ['rn_500x500', 'rn_1000x500'],
    isCustom: false,
  },
];

export const DEFAULT_FLOOR_CABINET = {
  id: 'flr_500x500_p39',
  sku: 'CMS-FLR-500x500',
  name: '500×500 mm (Load-Rated LED Floor Tile)',
  category: 'FLOOR',
  env: 'INDOOR',
  wMm: 500,
  hMm: 500,
  dMm: 82,
  defaultPitch: 3.91,
  pitchOptions: [2.97, 3.91, 4.81],
  weightKg: 11.5,
  maxWatts: 195,
  avgWatts: 75,
  serviceAccess: 'Front',
  ipRating: 'IP65 (1,500 kg/m² Load)',
  maxCurveLockDeg: 0,
  concaveMinDeg: 0,
  convexMaxDeg: 0,
  material: 'Tempered PC Mask + Die-Cast Frame',
  unitRateInr: 0,
  notes: 'Anti-slip, high-load interactive floor cabinet with optional IR/piezo sensor rail.',
  tags: ['floor', 'interactive', 'cave', 'load-rated'],
  pairIds: [],
  isCustom: false,
};

export function getAllCabinets(customCabinets = []) {
  const safeCustom = Array.isArray(customCabinets) ? customCabinets : [];
  return [...safeCustom, ...STUDIO_CABINET_CATALOG];
}

export function findCabinetById(id, customCabinets = []) {
  if (id === DEFAULT_FLOOR_CABINET.id) return DEFAULT_FLOOR_CABINET;
  const all = getAllCabinets(customCabinets);
  return all.find((c) => c.id === id) || STUDIO_CABINET_CATALOG.find((c) => c.id === 'rn_500x1000') || STUDIO_CABINET_CATALOG[0];
}

export function normalizeCustomCabinet(raw = {}) {
  const cleanNum = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const wMm = cleanNum(raw.wMm, 100, 3000, 640);
  const hMm = cleanNum(raw.hMm, 100, 3000, 480);
  const dMm = cleanNum(raw.dMm, 20, 400, 75);
  const pitch = cleanNum(raw.defaultPitch, 0.7, 20, 2.5);
  const maxCurve = cleanNum(raw.maxCurveLockDeg, 0, 25, 0);
  const cat = ['FIXED', 'RENTAL', 'FLOOR', 'CUSTOM'].includes(String(raw.category || '').toUpperCase())
    ? String(raw.category).toUpperCase()
    : 'CUSTOM';
  const name = String(raw.name || `Custom ${roundTrim(wMm)}×${roundTrim(hMm)} mm`).trim().slice(0, 80);
  const sku = String(raw.sku || `CUST-${Math.round(wMm)}x${Math.round(hMm)}`).trim().slice(0, 40);
  const maxWatts = cleanNum(raw.maxWatts, 10, 5000, Math.round((wMm * hMm) / 1e6 * 600));
  const avgWatts = cleanNum(raw.avgWatts, 5, maxWatts, Math.round(maxWatts * 0.36));
  const serviceAccess = ['Front', 'Rear', 'Front/Rear'].includes(raw.serviceAccess) ? raw.serviceAccess : 'Front/Rear';
  const id = raw.id && String(raw.id).startsWith('cust_')
    ? String(raw.id)
    : `cust_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  return {
    id,
    sku,
    name,
    category: cat,
    env: cat === 'RENTAL' || String(raw.env || '').toUpperCase() === 'OUTDOOR' ? 'OUTDOOR' : 'INDOOR',
    wMm,
    hMm,
    dMm,
    defaultPitch: pitch,
    pitchOptions: [pitch],
    weightKg: cleanNum(raw.weightKg, 0.5, 250, 12),
    maxWatts,
    avgWatts,
    serviceAccess,
    ipRating: String(raw.ipRating || (cat === 'FLOOR' ? 'IP65 Load-Rated' : 'IP40 / Custom')).slice(0, 32),
    maxCurveLockDeg: maxCurve,
    concaveMinDeg: -maxCurve,
    convexMaxDeg: maxCurve,
    material: String(raw.material || 'Custom Fabricated Frame').slice(0, 60),
    moqNote: String(raw.moqNote || '').trim().slice(0, 120),
    unitRateInr: cleanNum(raw.unitRateInr, 0, 5000000, 0),
    notes: String(raw.notes || raw.moqNote || 'Client custom-ordered cabinet specification.').trim().slice(0, 160),
    tags: ['custom', cat.toLowerCase(), sku.toLowerCase()],
    pairIds: [],
    isCustom: true,
  };
}

function getCabinetResolution(cab, pitchMm) {
  const safePitch = Math.max(0.5, Number(pitchMm) || cab.defaultPitch || 2.5);
  return {
    resW: Math.max(16, Math.round(cab.wMm / safePitch)),
    resH: Math.max(16, Math.round(cab.hMm / safePitch)),
  };
}

function computeAxisCount(targetMm, unitMm, rounding = 'EXACT') {
  const ratio = Math.max(0.01, targetMm / Math.max(1, unitMm));
  if (rounding === 'UP') return Math.max(1, Math.ceil(ratio - 1e-6));
  if (rounding === 'DOWN') return Math.max(1, Math.floor(ratio + 1e-6));
  return Math.max(1, Math.round(ratio));
}

function chooseMixedAxisSegments(targetMm, primaryMm, secondaryMm, rounding = 'EXACT') {
  const p = Math.max(1, primaryMm);
  const s = Math.max(1, secondaryMm);
  const maxP = Math.max(0, Math.ceil(targetMm / p) + 1);
  let best = { nP: Math.max(1, Math.round(targetMm / p)), nS: 0, totalMm: 0, err: Infinity };

  for (let nP = 0; nP <= maxP; nP += 1) {
    const rem = targetMm - nP * p;
    const rawS = rem / s;
    const candidates = rounding === 'UP'
      ? [Math.max(0, Math.ceil(rawS - 1e-6))]
      : rounding === 'DOWN'
        ? [Math.max(0, Math.floor(rawS + 1e-6))]
        : [Math.max(0, Math.floor(rawS)), Math.max(0, Math.ceil(rawS))];

    for (const nS of candidates) {
      if (nP === 0 && nS === 0) continue;
      const totalMm = nP * p + nS * s;
      if (rounding === 'UP' && totalMm < targetMm - 0.5) continue;
      if (rounding === 'DOWN' && totalMm > targetMm + 0.5) continue;
      const err = Math.abs(totalMm - targetMm);
      // Slight tie-breaker favoring fewer total cabinets (more primary cabinets)
      const score = err + (nS * 0.8) + (nP + nS) * 0.05;
      if (score < best.err) {
        best = { nP, nS, totalMm, err: score };
      }
    }
  }
  return { nP: best.nP, nS: best.nS, totalMm: best.nP * p + best.nS * s };
}

function pickControllerForPixels(totalPixels, brandKey = 'NOVASTAR', bitDepth = 8) {
  const eco = CONTROLLER_ECOSYSTEMS[brandKey] || CONTROLLER_ECOSYSTEMS.NOVASTAR;
  const pxPerPort = bitDepth >= 10 ? 320000 : 650000;
  const portsNeeded = Math.max(1, Math.ceil(totalPixels / pxPerPort));
  const match = eco.controllers.find((c) => c.maxPx >= totalPixels && c.ports >= portsNeeded);
  if (match) {
    return { controller: match, qty: 1, portsNeeded, pxPerPort, ecoLabel: eco.label, rxCard: eco.receivingCard, software: eco.software };
  }
  const top = eco.controllers[eco.controllers.length - 1];
  const qty = Math.max(1, Math.ceil(totalPixels / top.maxPx));
  return { controller: top, qty, portsNeeded, pxPerPort, ecoLabel: eco.label, rxCard: eco.receivingCard, software: eco.software };
}

/**
 * Solves exact Single-Cabinet or Mixed-Cabinet Auto-Fit layout with serpentine
 * power & data run assignments, spares toggle (0/5/8/10%), and controller port sizing.
 */
export function solveCabinetMatrix({
  targetWMm = 6000,
  targetHMm = 3000,
  primaryCabinet,
  secondaryCabinet = null,
  fitMode = 'SINGLE', // 'SINGLE' | 'MIXED'
  rounding = 'EXACT', // 'EXACT' | 'UP' | 'DOWN'
  pitchMm = null,
  sparePct = 5, // 0, 5, 8, 10
  controllerBrand = 'NOVASTAR',
  bitDepth = 8,
} = {}) {
  const primary = primaryCabinet || STUDIO_CABINET_CATALOG[5];
  const secondary = fitMode === 'MIXED' && secondaryCabinet && secondaryCabinet.id !== primary.id
    ? secondaryCabinet
    : null;
  const activePitch = Math.max(0.5, Number(pitchMm) || primary.defaultPitch || 2.5);
  const wTarget = Math.max(250, Number(targetWMm) || 6000);
  const hTarget = Math.max(250, Number(targetHMm) || 3000);

  // Build column & row strip sizes (exact physical mm coordinates)
  let colWidths = [];
  let rowHeights = [];

  if (secondary) {
    const canMixW = Math.abs(secondary.wMm - primary.wMm) > 1;
    const canMixH = Math.abs(secondary.hMm - primary.hMm) > 1;

    if (canMixW) {
      const seg = chooseMixedAxisSegments(wTarget, primary.wMm, secondary.wMm, rounding);
      for (let i = 0; i < seg.nP; i += 1) colWidths.push({ mm: primary.wMm, isSec: false });
      for (let i = 0; i < seg.nS; i += 1) colWidths.push({ mm: secondary.wMm, isSec: true });
    } else {
      const n = computeAxisCount(wTarget, primary.wMm, rounding);
      colWidths = Array.from({ length: n }, () => ({ mm: primary.wMm, isSec: false }));
    }

    if (canMixH) {
      const seg = chooseMixedAxisSegments(hTarget, primary.hMm, secondary.hMm, rounding);
      for (let i = 0; i < seg.nP; i += 1) rowHeights.push({ mm: primary.hMm, isSec: false });
      for (let i = 0; i < seg.nS; i += 1) rowHeights.push({ mm: secondary.hMm, isSec: true });
    } else {
      const n = computeAxisCount(hTarget, primary.hMm, rounding);
      rowHeights = Array.from({ length: n }, () => ({ mm: primary.hMm, isSec: false }));
    }
  } else {
    const nC = computeAxisCount(wTarget, primary.wMm, rounding);
    const nR = computeAxisCount(hTarget, primary.hMm, rounding);
    colWidths = Array.from({ length: nC }, () => ({ mm: primary.wMm, isSec: false }));
    rowHeights = Array.from({ length: nR }, () => ({ mm: primary.hMm, isSec: false }));
  }

  const totalWMm = colWidths.reduce((s, c) => s + c.mm, 0);
  const totalHMm = rowHeights.reduce((s, r) => s + r.mm, 0);

  // Build individual cell placement map + serpentine data port & power group assignments
  const cells = [];
  const countsMap = new Map();
  let curY = 0;
  let totalResW = 0;
  let totalResH = 0;
  let totalWeightKg = 0;
  let totalMaxWatts = 0;
  let totalAvgWatts = 0;

  const pxPerPort = bitDepth >= 10 ? 320000 : 650000;
  let runningPortPx = 0;
  let portIdx = 0;
  let runningPowerW = 0;
  let powerGroupIdx = 0;
  const maxWattsPerBreaker = 3000; // ~13–15A safe AC branch at 230V

  // Serpentine order across columns for neat cabling
  for (let r = 0; r < rowHeights.length; r += 1) {
    const rowMeta = rowHeights[r];
    let curX = 0;
    const colIndices = r % 2 === 0
      ? colWidths.map((_, i) => i)
      : colWidths.map((_, i) => colWidths.length - 1 - i);

    // Precompute x offsets strictly left-to-right
    const xStarts = [];
    for (let c = 0; c < colWidths.length; c += 1) {
      xStarts.push(curX);
      curX += colWidths[c].mm;
    }

    const rowResH = Math.max(16, Math.round(rowMeta.mm / activePitch));
    totalResH += rowResH;

    for (let step = 0; step < colIndices.length; step += 1) {
      const c = colIndices[step];
      const colMeta = colWidths[c];
      // Use secondary cabinet spec whenever column or row matches secondary size
      const useSec = Boolean(secondary) && (colMeta.isSec || rowMeta.isSec);
      const cab = useSec ? secondary : primary;
      const cellW = colMeta.mm;
      const cellH = rowMeta.mm;
      const areaScale = (cellW * cellH) / Math.max(1, cab.wMm * cab.hMm);
      const cellWeight = Number((cab.weightKg * areaScale).toFixed(2));
      const cellMaxW = Math.round(cab.maxWatts * areaScale);
      const cellAvgW = Math.round(cab.avgWatts * areaScale);
      const cellResW = Math.max(16, Math.round(cellW / activePitch));
      const cellResH = Math.max(16, Math.round(cellH / activePitch));
      const cellPx = cellResW * cellResH;

      if (r === 0) totalResW += cellResW;

      if (runningPortPx + cellPx > pxPerPort && runningPortPx > 0) {
        portIdx += 1;
        runningPortPx = 0;
      }
      runningPortPx += cellPx;

      if (runningPowerW + cellMaxW > maxWattsPerBreaker && runningPowerW > 0) {
        powerGroupIdx += 1;
        runningPowerW = 0;
      }
      runningPowerW += cellMaxW;

      totalWeightKg += cellWeight;
      totalMaxWatts += cellMaxW;
      totalAvgWatts += cellAvgW;

      const sizeKey = `${roundTrim(cellW)}x${roundTrim(cellH)}_${cab.id}`;
      const existing = countsMap.get(sizeKey) || {
        key: sizeKey,
        cabinet: cab,
        wMm: cellW,
        hMm: cellH,
        qty: 0,
        resW: cellResW,
        resH: cellResH,
        totalWeightKg: 0,
        totalMaxW: 0,
        totalAvgW: 0,
      };
      existing.qty += 1;
      existing.totalWeightKg += cellWeight;
      existing.totalMaxW += cellMaxW;
      existing.totalAvgW += cellAvgW;
      countsMap.set(sizeKey, existing);

      cells.push({
        id: `C${c + 1}R${r + 1}`,
        label: `C${c + 1}R${r + 1}`,
        col: c,
        row: r,
        xMm: xStarts[c],
        yMm: curY,
        wMm: cellW,
        hMm: cellH,
        cabinetId: cab.id,
        cabinetName: cab.name,
        sku: cab.sku,
        category: cab.category,
        serviceAccess: cab.serviceAccess,
        ipRating: cab.ipRating,
        maxCurveLockDeg: cab.maxCurveLockDeg,
        resW: cellResW,
        resH: cellResH,
        weightKg: cellWeight,
        maxWatts: cellMaxW,
        avgWatts: cellAvgW,
        portIdx,
        powerGroupIdx,
        isSecondary: useSec,
        orderSeq: r * colWidths.length + step,
        unitRateInr: cab.unitRateInr || 0,
      });
    }
    curY += rowMeta.mm;
  }

  // Sort cells top-left to bottom-right for clean rendering while preserving orderSeq for data cables
  cells.sort((a, b) => a.row - b.row || a.col - b.col);

  const breakdown = Array.from(countsMap.values()).map((b) => ({
    ...b,
    totalWeightKg: Number(b.totalWeightKg.toFixed(1)),
  }));
  const totalCabinets = cells.length;
  const totalPixels = totalResW * totalResH;
  const safeSparePct = Math.max(0, Math.min(20, Number(sparePct) || 0));
  const estModulesPerCab = Math.max(1, Math.round((primary.wMm / 320) * (primary.hMm / 160)));
  const totalEstModules = totalCabinets * estModulesPerCab;
  const spareCabinets = safeSparePct > 0 ? Math.max(1, Math.ceil((totalCabinets * safeSparePct) / 100)) : 0;
  const spareModules = safeSparePct > 0 ? Math.max(2, Math.ceil((totalEstModules * safeSparePct) / 100)) : 0;
  const ctrlRec = pickControllerForPixels(totalPixels, controllerBrand, bitDepth);
  const totalCustomRateInr = cells.reduce((sum, c) => sum + (Number(c.unitRateInr) || 0), 0);

  return {
    fitMode: secondary ? 'MIXED' : 'SINGLE',
    rounding,
    pitchMm: activePitch,
    primaryCabinet: primary,
    secondaryCabinet: secondary,
    cols: colWidths.length,
    rows: rowHeights.length,
    targetWMm: wTarget,
    targetHMm: hTarget,
    totalWMm,
    totalHMm,
    totalWFt: mmToFt(totalWMm),
    totalHFt: mmToFt(totalHMm),
    totalWM: mmToM(totalWMm),
    totalHM: mmToM(totalHMm),
    deltaWMm: totalWMm - wTarget,
    deltaHMm: totalHMm - hTarget,
    areaSqM: Number(((totalWMm / 1000) * (totalHMm / 1000)).toFixed(2)),
    areaSqFt: Number((mmToFt(totalWMm) * mmToFt(totalHMm)).toFixed(1)),
    aspectRatio: formatAspectRatio(totalWMm, totalHMm),
    totalResW,
    totalResH,
    totalPixels,
    megapixels: Number((totalPixels / 1e6).toFixed(2)),
    totalCabinets,
    totalWeightKg: Number(totalWeightKg.toFixed(1)),
    totalMaxKw: Number((totalMaxWatts / 1000).toFixed(2)),
    totalAvgKw: Number((totalAvgWatts / 1000).toFixed(2)),
    sparePct: safeSparePct,
    spareCabinets,
    spareModules,
    dataPortsUsed: portIdx + 1,
    powerGroupsUsed: powerGroupIdx + 1,
    controllerRec: ctrlRec,
    totalCustomRateInr,
    breakdown,
    cells,
  };
}

/**
 * Curved LED Screen Planner + Best Design Recommendation.
 */
export function planCurvedScreen({
  inputMode = 'ARC', // 'ARC' | 'CHORD'
  targetSpanM = 8.0,
  curveSpecMode = 'ANGLE', // 'ANGLE' | 'RADIUS'
  curveValue = 45, // deg if ANGLE, m if RADIUS
  direction = 'CONCAVE', // 'CONCAVE' | 'CONVEX'
  viewingDistM = 6.0,
  env = 'INDOOR', // 'INDOOR' | 'OUTDOOR'
  cabinet = null,
  customCabinets = [],
} = {}) {
  const cab = cabinet || findCabinetById('rn_500x1000', customCabinets);
  const cabWM = Math.max(0.1, cab.wMm / 1000);
  const spanM = Math.max(1.0, Number(targetSpanM) || 8.0);
  const viewM = Math.max(1.0, Number(viewingDistM) || 6.0);
  const safeVal = Math.max(0.5, Number(curveValue) || 45);

  let radiusM;
  let totalAngleDeg;
  let arcLengthM;
  let chordWidthM;

  if (curveSpecMode === 'ANGLE') {
    totalAngleDeg = Math.min(270, Math.max(1, safeVal));
    const rad = (totalAngleDeg * Math.PI) / 180;
    if (inputMode === 'CHORD') {
      chordWidthM = spanM;
      radiusM = chordWidthM / (2 * Math.sin(rad / 2));
      arcLengthM = radiusM * rad;
    } else {
      arcLengthM = spanM;
      radiusM = arcLengthM / rad;
      chordWidthM = 2 * radiusM * Math.sin(rad / 2);
    }
  } else {
    radiusM = Math.max(0.8, safeVal);
    if (inputMode === 'CHORD') {
      chordWidthM = Math.min(spanM, radiusM * 1.98);
      const rad = 2 * Math.asin(Math.min(0.999, chordWidthM / (2 * radiusM)));
      totalAngleDeg = (rad * 180) / Math.PI;
      arcLengthM = radiusM * rad;
    } else {
      arcLengthM = spanM;
      const rad = arcLengthM / radiusM;
      totalAngleDeg = Math.min(270, (rad * 180) / Math.PI);
      chordWidthM = 2 * radiusM * Math.sin((totalAngleDeg * Math.PI) / 360);
    }
  }

  const totalRad = (totalAngleDeg * Math.PI) / 180;
  const sagittaM = radiusM * (1 - Math.cos(totalRad / 2));
  const cols = Math.max(2, Math.round(arcLengthM / cabWM));
  const jointCount = Math.max(1, cols - 1);
  const requiredAnglePerJoint = totalAngleDeg / jointCount;
  const actualArcM = cols * cabWM;

  // Check against cabinet lock tolerance
  const directionalLimit = direction === 'CONCAVE'
    ? Math.max(0, Number(cab.maxCurveLockDeg) || 0)
    : Math.max(0, Math.abs(Number(cab.concaveMinDeg ?? cab.maxCurveLockDeg) || 0));

  let status = 'OK';
  let statusMessage = `Joint angle ${requiredAnglePerJoint.toFixed(2)}° fits cleanly inside ${cab.sku} lock limit (±${directionalLimit}°).`;
  if (cab.maxCurveLockDeg <= 0) {
    status = 'LIMIT_EXCEEDED';
    statusMessage = `Flat-cabinet limit: ${cab.name} has 0° curve lock tolerance. Use a curve-lock rental cabinet (500×500 / 500×1000) or faceted MS sub-frame wedges.`;
  } else if (requiredAnglePerJoint > directionalLimit + 0.01) {
    status = 'LIMIT_EXCEEDED';
    statusMessage = `Exceeds ${direction.toLowerCase()} lock limit: needs ${requiredAnglePerJoint.toFixed(2)}°/joint, cabinet supports max ${directionalLimit}°. Increase radius or switch to narrower 500mm / 250mm strip cabinets.`;
  } else if (requiredAnglePerJoint > directionalLimit * 0.85) {
    status = 'WARNING';
    statusMessage = `Near mechanical limit (${requiredAnglePerJoint.toFixed(2)}° vs ${directionalLimit}° max). Use precision angle gauges and verify seam gaps on-site.`;
  }

  // Recommend best cabinet across full catalog + custom cabinets
  const candidates = getAllCabinets(customCabinets).filter((c) => c.maxCurveLockDeg > 0 && (env === 'OUTDOOR' ? c.env === 'OUTDOOR' || c.ipRating.includes('IP65') : true));
  const pool = candidates.length > 0 ? candidates : getAllCabinets(customCabinets).filter((c) => c.maxCurveLockDeg > 0);
  const bestScored = pool
    .map((c) => {
      const cCols = Math.max(2, Math.round(arcLengthM / (c.wMm / 1000)));
      const jDeg = totalAngleDeg / Math.max(1, cCols - 1);
      const maxLim = direction === 'CONCAVE' ? c.maxCurveLockDeg : Math.abs(c.concaveMinDeg ?? c.maxCurveLockDeg);
      const fits = jDeg <= maxLim + 0.01;
      const smoothnessScore = fits ? (100 - Math.min(60, jDeg * 4) + (c.category === 'RENTAL' ? 14 : 0) + (c.hMm >= 1000 ? 6 : 0)) : (20 - (jDeg - maxLim) * 10);
      return { cabinet: c, cols: cCols, jointDeg: jDeg, maxLim, fits, score: smoothnessScore };
    })
    .sort((a, b) => b.score - a.score);

  const rec = bestScored[0] || { cabinet: cab, cols, jointDeg: requiredAnglePerJoint, maxLim: directionalLimit, fits: status === 'OK' };
  const recommendedPitch = viewM <= 2.5 ? 'P1.86' : viewM <= 4.0 ? 'P2.6' : viewM <= 6.0 ? 'P2.97' : viewM <= 9.0 ? 'P3.91' : 'P4.81';
  const framingGuidance = env === 'OUTDOOR'
    ? (rec.cabinet.category === 'RENTAL'
      ? `Pre-curved 290×290 / 400×400 Al-6061 box truss with radial wind-bracing ballast & ${Math.ceil(cols / 2)}× hanging/stacking base clamps.`
      : `Rolled HDG MS curved spine frame (${Math.max(2, Math.ceil(sagittaM * 3))} radial gussets) + wind-certified rear service catwalk.`)
    : (rec.cabinet.category === 'RENTAL'
      ? `Curved box-truss flying bar or rear ground-support ballast towers (every 1.5 m arc span).`
      : `Laser-bent aluminum/MS curved mounting brackets anchored on ${direction.toLowerCase()} wall radius (${radiusM.toFixed(2)} m).`);

  // Polyline points for top-down CAD view (normalized in meters)
  const arcPts = [];
  const halfRad = totalRad / 2;
  for (let i = 0; i <= cols; i += 1) {
    const a = -halfRad + (totalRad * i) / cols;
    const x = radiusM * Math.sin(a);
    const z = direction === 'CONCAVE'
      ? radiusM * (1 - Math.cos(a))
      : -radiusM * (1 - Math.cos(a));
    arcPts.push({ x, z, angleDeg: (a * 180) / Math.PI });
  }

  return {
    inputMode,
    curveSpecMode,
    direction,
    env,
    viewingDistM: viewM,
    cabinet: cab,
    radiusM: Number(radiusM.toFixed(2)),
    totalAngleDeg: Number(totalAngleDeg.toFixed(1)),
    arcLengthM: Number(arcLengthM.toFixed(2)),
    actualArcM: Number(actualArcM.toFixed(2)),
    chordWidthM: Number(chordWidthM.toFixed(2)),
    sagittaM: Number(sagittaM.toFixed(2)),
    cols,
    jointCount,
    requiredAnglePerJoint: Number(requiredAnglePerJoint.toFixed(2)),
    directionalLimit,
    status,
    statusMessage,
    arcPts,
    recommendation: {
      cabinet: rec.cabinet,
      cols: rec.cols,
      jointAngleDeg: Number(rec.jointDeg.toFixed(2)),
      maxLockDeg: rec.maxLim,
      recommendedPitch,
      fits: rec.fits,
      framingGuidance,
    },
  };
}

export const ROOM_MODES = {
  CAVE_3WALL: { key: 'CAVE_3WALL', label: '3-Wall Cave', surfaces: ['back', 'left', 'right'] },
  BOX_4WALL: { key: 'BOX_4WALL', label: '4-Wall Box', surfaces: ['back', 'left', 'right', 'front'] },
  WALL_FLOOR: { key: 'WALL_FLOOR', label: 'Wall + Floor', surfaces: ['back', 'floor'] },
  WALL_CEIL_FLOOR: { key: 'WALL_CEIL_FLOOR', label: 'Wall + Ceiling + Floor', surfaces: ['back', 'ceiling', 'floor'] },
};

/**
 * Immersive LED Room Configurator + Built-in Software & Hardware BOM Checklist.
 */
export function calculateImmersiveRoom({
  mode = 'CAVE_3WALL',
  lengthM = 6.0, // depth along Z
  widthM = 8.0, // width along X
  heightM = 4.0, // height along Y
  wallPitchMm = 1.86,
  ceilingPitchMm = 2.5,
  floorPitchMm = 3.91,
  wallCabinet = null,
  floorCabinet = DEFAULT_FLOOR_CABINET,
  controllerBrand = 'NOVASTAR',
  redundancy = true,
  customCabinets = [],
} = {}) {
  const modeMeta = ROOM_MODES[mode] || ROOM_MODES.CAVE_3WALL;
  const L = Math.max(2.0, Number(lengthM) || 6.0);
  const W = Math.max(2.0, Number(widthM) || 8.0);
  const H = Math.max(2.0, Number(heightM) || 4.0);
  const wCab = wallCabinet || findCabinetById('rn_500x500', customCabinets);
  const fCab = floorCabinet || DEFAULT_FLOOR_CABINET;

  const surfaceDefs = {
    back: { key: 'back', label: 'Back Wall', wM: W, hM: H, pitchMm: wallPitchMm, cab: wCab, isFloor: false },
    front: { key: 'front', label: 'Front Wall', wM: W, hM: H, pitchMm: wallPitchMm, cab: wCab, isFloor: false },
    left: { key: 'left', label: 'Left Wall', wM: L, hM: H, pitchMm: wallPitchMm, cab: wCab, isFloor: false },
    right: { key: 'right', label: 'Right Wall', wM: L, hM: H, pitchMm: wallPitchMm, cab: wCab, isFloor: false },
    ceiling: { key: 'ceiling', label: 'Ceiling', wM: W, hM: L, pitchMm: ceilingPitchMm, cab: wCab, isFloor: false },
    floor: { key: 'floor', label: 'Interactive Floor', wM: W, hM: L, pitchMm: floorPitchMm, cab: fCab, isFloor: true },
  };

  const surfaces = modeMeta.surfaces.map((key) => {
    const def = surfaceDefs[key];
    const cols = Math.max(1, Math.round((def.wM * 1000) / def.cab.wMm));
    const rows = Math.max(1, Math.round((def.hM * 1000) / def.cab.hMm));
    const qty = cols * rows;
    const actualWM = Number(((cols * def.cab.wMm) / 1000).toFixed(2));
    const actualHM = Number(((rows * def.cab.hMm) / 1000).toFixed(2));
    const resW = Math.round((actualWM * 1000) / Math.max(0.5, def.pitchMm));
    const resH = Math.round((actualHM * 1000) / Math.max(0.5, def.pitchMm));
    const pixels = resW * resH;
    const weightKg = Number((qty * def.cab.weightKg).toFixed(1));
    const maxKw = Number(((qty * def.cab.maxWatts) / 1000).toFixed(2));
    const avgKw = Number(((qty * def.cab.avgWatts) / 1000).toFixed(2));
    const ports = Math.max(1, Math.ceil(pixels / 650000));
    return {
      key: def.key,
      label: def.label,
      isFloor: def.isFloor,
      cabinetName: def.cab.name,
      cabinetSku: def.cab.sku,
      wMm: def.cab.wMm,
      hMm: def.cab.hMm,
      pitchMm: def.pitchMm,
      cols,
      rows,
      qty,
      actualWM,
      actualHM,
      areaSqM: Number((actualWM * actualHM).toFixed(2)),
      resW,
      resH,
      pixels,
      megapixels: Number((pixels / 1e6).toFixed(2)),
      weightKg,
      maxKw,
      avgKw,
      ports,
    };
  });

  const totalCabinets = surfaces.reduce((s, x) => s + x.qty, 0);
  const totalPixels = surfaces.reduce((s, x) => s + x.pixels, 0);
  const totalAreaSqM = Number(surfaces.reduce((s, x) => s + x.areaSqM, 0).toFixed(2));
  const totalWeightKg = Number(surfaces.reduce((s, x) => s + x.weightKg, 0).toFixed(1));
  const totalMaxKw = Number(surfaces.reduce((s, x) => s + x.maxKw, 0).toFixed(2));
  const totalAvgKw = Number(surfaces.reduce((s, x) => s + x.avgKw, 0).toFixed(2));
  const totalPorts = surfaces.reduce((s, x) => s + x.ports, 0);
  const hasFloor = modeMeta.surfaces.includes('floor');
  const eco = CONTROLLER_ECOSYSTEMS[controllerBrand] || CONTROLLER_ECOSYSTEMS.NOVASTAR;
  const ctrlRec = pickControllerForPixels(totalPixels, controllerBrand, 8);
  const finalCtrlQty = redundancy ? ctrlRec.qty * 2 : ctrlRec.qty;
  const fiberLinks = Math.max(2, Math.ceil(totalPorts / 4)) * (redundancy ? 2 : 1);
  const pduUnits = Math.max(1, Math.ceil((totalMaxKw * 1.2) / 11)); // ~16A/3-ph 11kW touring distro blocks
  const mediaServerTier = totalPixels > 16e6
    ? 'Disguise gx 3 / Dual Resolume Arena 4K-Sync Servers'
    : totalPixels > 8.2e6
      ? 'Resolume Arena (Dual 4K Output Workstation + Sync)'
      : 'Resolume Arena / TouchDesigner Pro Workstation (4K)';

  const bomChecklist = [
    {
      id: 'bom_ctrl',
      group: 'Controllers & Sending Cards',
      item: `${finalCtrlQty}× ${ctrlRec.controller.brand} ${ctrlRec.controller.model}${redundancy ? ' (1+1 Hot Backup)' : ''}`,
      note: `${totalPorts} active Ethernet ports (${redundancy ? `${totalPorts * 2} w/ backup` : 'single path'}) • ${(totalPixels / 1e6).toFixed(2)} MP total canvas`,
    },
    {
      id: 'bom_rx',
      group: 'Controllers & Sending Cards',
      item: `${totalCabinets}× ${eco.receivingCard.model} Receiving Cards (+${Math.max(2, Math.ceil(totalCabinets * 0.05))} spares)`,
      note: `Pre-flashed seam/color calibration per surface (${eco.receivingCard.capacityLabel})`,
    },
    {
      id: 'bom_media',
      group: 'Media Servers & Mapping',
      item: mediaServerTier,
      note: 'Edge blending, multi-surface UV canvas mapping, live playback & OSC/DMX cues',
    },
    {
      id: 'bom_sync',
      group: 'Media Servers & Mapping',
      item: 'Genlock / Tri-Level Sync Generator (e.g. Blackmagic Mini Converter Sync)',
      note: 'Frame-locks walls, ceiling & floor to eliminate corner tearing in cameras/VR',
    },
    {
      id: 'bom_cal',
      group: 'Calibration & Setup Software',
      item: `${eco.software.map((s) => s.name).join(' + ')}${controllerBrand === 'NOVASTAR' ? ' / SmartLCT' : ' / HDSet'}`,
      note: 'Brightness/chroma uniformity matching across wall vs floor pitch batches',
    },
    {
      id: 'bom_power',
      group: 'Power, Fiber & PDU',
      item: `${pduUnits}× 3-Phase Distro PDU (32A/63A MCB + ELCB) + ${Math.ceil(totalMaxKw * 1.25 / 0.8)} kVA DG/UPS`,
      note: `Peak ${totalMaxKw} kW / Avg ${totalAvgKw} kW (+20% headroom) • Surge protection & Earth pits`,
    },
    {
      id: 'bom_fiber',
      group: 'Power, Fiber & PDU',
      item: `${fiberLinks}× Armored OS2 Single-Mode Fiber Trunks + ${totalPorts * 2}× Cat6A STP Jumpers`,
      note: 'Zero EMI dropouts from FOH control rack to LED room truss',
    },
  ];

  if (hasFloor) {
    bomChecklist.push({
      id: 'bom_sensors',
      group: 'Floor Interactive Sensors',
      item: 'LiDAR / IR Optical Frame or Piezo Capacitive Tile Sensor Kit',
      note: `Covers ${W.toFixed(1)}×${L.toFixed(1)} m floor • OSC/TUIO stream directly into Resolume / TouchDesigner (<15 ms latency)`,
    });
  }

  return {
    mode: modeMeta.key,
    modeLabel: modeMeta.label,
    lengthM: L,
    widthM: W,
    heightM: H,
    wallPitchMm,
    ceilingPitchMm,
    floorPitchMm,
    redundancy,
    hasFloor,
    surfaces,
    totalCabinets,
    totalAreaSqM,
    totalPixels,
    megapixels: Number((totalPixels / 1e6).toFixed(2)),
    totalWeightKg,
    totalMaxKw,
    totalAvgKw,
    totalPorts,
    controllerBrand,
    bomChecklist,
  };
}

export function buildStudioExportJson({ studioState, matrixResult, curveResult, roomResult, customCabinets, brandMeta }) {
  return {
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    generator: 'LED WallPro — Cabinet Matrix, Curve & Immersive Room Studio',
    attribution: {
      lockedPlatform: 'Connect Media Solutions',
      gstin: '09AOXPR4212G1ZI',
      website: 'connectmediasolutions.in',
      activeBrandHeader: brandMeta?.displayName || 'Connect Media Solutions',
    },
    customCabinets: customCabinets || [],
    matrix: matrixResult
      ? {
          fitMode: matrixResult.fitMode,
          rounding: matrixResult.rounding,
          pitchMm: matrixResult.pitchMm,
          dimensions: {
            widthMm: matrixResult.totalWMm,
            heightMm: matrixResult.totalHMm,
            widthFt: Number(matrixResult.totalWFt.toFixed(2)),
            heightFt: Number(matrixResult.totalHFt.toFixed(2)),
            areaSqM: matrixResult.areaSqM,
            areaSqFt: matrixResult.areaSqFt,
            aspectRatio: matrixResult.aspectRatio,
          },
          resolution: {
            widthPx: matrixResult.totalResW,
            heightPx: matrixResult.totalResH,
            megapixels: matrixResult.megapixels,
          },
          totals: {
            cabinets: matrixResult.totalCabinets,
            sparePct: matrixResult.sparePct,
            spareCabinets: matrixResult.spareCabinets,
            spareModules: matrixResult.spareModules,
            weightKg: matrixResult.totalWeightKg,
            maxKw: matrixResult.totalMaxKw,
            avgKw: matrixResult.totalAvgKw,
            dataPorts: matrixResult.dataPortsUsed,
            powerGroups: matrixResult.powerGroupsUsed,
            controller: `${matrixResult.controllerRec.qty}x ${matrixResult.controllerRec.controller.brand} ${matrixResult.controllerRec.controller.model}`,
          },
          breakdown: matrixResult.breakdown.map((b) => ({
            sku: b.cabinet.sku,
            name: b.cabinet.name,
            sizeMm: `${b.wMm}x${b.hMm}`,
            qty: b.qty,
            weightKg: b.totalWeightKg,
            maxKw: Number((b.totalMaxW / 1000).toFixed(2)),
          })),
        }
      : null,
    curve: curveResult
      ? {
          direction: curveResult.direction,
          env: curveResult.env,
          cabinetSku: curveResult.cabinet.sku,
          radiusM: curveResult.radiusM,
          totalAngleDeg: curveResult.totalAngleDeg,
          arcLengthM: curveResult.arcLengthM,
          chordWidthM: curveResult.chordWidthM,
          sagittaM: curveResult.sagittaM,
          columns: curveResult.cols,
          anglePerJointDeg: curveResult.requiredAnglePerJoint,
          maxCurveLockDeg: curveResult.directionalLimit,
          status: curveResult.status,
          recommendation: {
            sku: curveResult.recommendation.cabinet.sku,
            name: curveResult.recommendation.cabinet.name,
            jointAngleDeg: curveResult.recommendation.jointAngleDeg,
            recommendedPitch: curveResult.recommendation.recommendedPitch,
            framingGuidance: curveResult.recommendation.framingGuidance,
          },
        }
      : null,
    immersiveRoom: roomResult
      ? {
          mode: roomResult.mode,
          dimensionsM: { L: roomResult.lengthM, W: roomResult.widthM, H: roomResult.heightM },
          redundancy: roomResult.redundancy,
          totals: {
            cabinets: roomResult.totalCabinets,
            areaSqM: roomResult.totalAreaSqM,
            megapixels: roomResult.megapixels,
            weightKg: roomResult.totalWeightKg,
            maxKw: roomResult.totalMaxKw,
            avgKw: roomResult.totalAvgKw,
            ports: roomResult.totalPorts,
          },
          surfaces: roomResult.surfaces,
          bomChecklist: roomResult.bomChecklist,
        }
      : null,
    activeStudioTab: studioState?.subTab || 'catalog',
  };
}
