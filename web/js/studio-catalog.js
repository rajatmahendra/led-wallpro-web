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
 * Returns an effective cabinet spec applying optional inline W×H mm overrides and 90° rotation.
 * Preserves weight & wattage for pure 90° rotations; scales proportionally by area for custom W×H.
 */
export function buildEffectiveCabinetSpec(baseCab, { customWMm = null, customHMm = null, rotated = false } = {}) {
  const base = baseCab || STUDIO_CABINET_CATALOG[5];
  const rawW = Number(customWMm) >= 100 ? Math.round(Number(customWMm)) : base.wMm;
  const rawH = Number(customHMm) >= 100 ? Math.round(Number(customHMm)) : base.hMm;
  const wMm = rotated ? rawH : rawW;
  const hMm = rotated ? rawW : rawH;
  const areaScale = (wMm * hMm) / Math.max(1, base.wMm * base.hMm);
  const weightKg = Number((base.weightKg * areaScale).toFixed(2));
  const maxWatts = Math.max(20, Math.round(base.maxWatts * areaScale));
  const avgWatts = Math.max(10, Math.round(base.avgWatts * areaScale));
  return {
    ...base,
    wMm,
    hMm,
    rotated: Boolean(rotated),
    weightKg,
    maxWatts,
    avgWatts,
    displaySize: `${wMm}×${hMm}`,
    sku: (wMm !== base.wMm || hMm !== base.hMm)
      ? `${base.sku.split('-')[0] || 'CAB'}-${wMm}×${hMm}`
      : base.sku,
  };
}

const EXACT_TOL_MM = 2; // Tolerates ft↔mm conversion rounding (e.g. 10.5 ft = 3200.4 mm ≈ 3200 mm)

/**
 * Combinatorial Exact-Match Mixed Auto Solver.
 * Searches all available catalog + custom cabinets (including 90° rotated variants when allowed)
 * for combinations that hit targetWMm × targetHMm within EXACT_TOL_MM.
 * Prioritizes: (1) fewest cabinet types (1 before 2), (2) fewest total cabinets, (3) standard orientation.
 */
export function findExactMixedSolutions({
  targetWMm = 3200,
  targetHMm = 1920,
  catalog = STUDIO_CABINET_CATALOG,
  allowRotate = true,
  maxOptions = 6,
  preferredPrimary = null,
  preferredSecondary = null,
} = {}) {
  const wT = Math.max(200, Math.round(Number(targetWMm) || 3200));
  const hT = Math.max(200, Math.round(Number(targetHMm) || 1920));

  // Build unique oriented variants by W×H mm (preferring catalog items & unrotated variants first)
  const sourceList = [...(catalog || STUDIO_CABINET_CATALOG)];
  if (preferredPrimary) sourceList.unshift(preferredPrimary);
  if (preferredSecondary) sourceList.unshift(preferredSecondary);

  const variantByKey = new Map();
  const addVariant = (cab, rotated) => {
    const wMm = Math.round(rotated ? cab.hMm : cab.wMm);
    const hMm = Math.round(rotated ? cab.wMm : cab.hMm);
    if (wMm < 150 || hMm < 150 || wMm > wT + EXACT_TOL_MM || hMm > hT + EXACT_TOL_MM) return;
    const key = `${wMm}x${hMm}`;
    if (!variantByKey.has(key)) {
      variantByKey.set(key, {
        key,
        cab,
        wMm,
        hMm,
        rotated,
        isPreferred: (preferredPrimary && cab.id === preferredPrimary.id) || (preferredSecondary && cab.id === preferredSecondary.id),
      });
    }
  };

  for (const cab of sourceList) addVariant(cab, false);
  if (allowRotate) {
    for (const cab of sourceList) {
      if (Math.round(cab.wMm) !== Math.round(cab.hMm)) addVariant(cab, true);
    }
  }

  const variants = Array.from(variantByKey.values());
  const byHeight = new Map();
  const byWidth = new Map();
  for (const v of variants) {
    if (!byHeight.has(v.hMm)) byHeight.set(v.hMm, []);
    byHeight.get(v.hMm).push(v);
    if (!byWidth.has(v.wMm)) byWidth.set(v.wMm, []);
    byWidth.get(v.wMm).push(v);
  }

  const solutionsMap = new Map();
  const registerSolution = (sol) => {
    const pKey = `${sol.primaryWMm}x${sol.primaryHMm}:${sol.primaryQty}`;
    const sKey = sol.secondaryQty > 0 ? `${sol.secondaryWMm}x${sol.secondaryHMm}:${sol.secondaryQty}` : 'none';
    const pairKey = sol.secondaryQty > 0
      ? [pKey, sKey].sort().join('+') + `:${sol.orientation}`
      : `${pKey}:SINGLE`;
    const prev = solutionsMap.get(pairKey);
    if (!prev || sol.rankScore < prev.rankScore) {
      solutionsMap.set(pairKey, sol);
    }
  };

  const makeLabel = (sol) => {
    const pPart = `${sol.primaryQty}× ${sol.primaryWMm}×${sol.primaryHMm}`;
    const sPart = sol.secondaryQty > 0 ? ` + ${sol.secondaryQty}× ${sol.secondaryWMm}×${sol.secondaryHMm}` : '';
    return `${pPart}${sPart} = EXACT ${sol.totalWMm}×${sol.totalHMm} mm / ${f2Local(mmToFt(sol.totalWMm))}×${f2Local(mmToFt(sol.totalHMm))} ft`;
  };

  const f2Local = (n) => Number(n).toFixed(2);

  // A. Exact Single-Cabinet Solutions
  for (const v of variants) {
    const cols = Math.round(wT / v.wMm);
    const rows = Math.round(hT / v.hMm);
    if (cols < 1 || rows < 1) continue;
    const totW = cols * v.wMm;
    const totH = rows * v.hMm;
    const errW = Math.abs(totW - wT);
    const errH = Math.abs(totH - hT);
    if (errW <= EXACT_TOL_MM && errH <= EXACT_TOL_MM) {
      const totalCabs = cols * rows;
      const rankScore = (1 * 100000) + (totalCabs * 100) + (v.rotated ? 15 : 0) + (errW + errH) * 5;
      const sol = {
        id: `exact_s_${v.key}_${cols}x${rows}`,
        orientation: 'SINGLE',
        typeCount: 1,
        primaryCabId: v.cab.id,
        primaryWMm: v.wMm,
        primaryHMm: v.hMm,
        primaryRotated: v.rotated,
        primaryCols: cols,
        primaryRows: rows,
        primaryQty: totalCabs,
        secondaryCabId: null,
        secondaryWMm: 0,
        secondaryHMm: 0,
        secondaryRotated: false,
        secondaryCols: 0,
        secondaryRows: 0,
        secondaryQty: 0,
        rows,
        cols,
        totalWMm: totW,
        totalHMm: totH,
        totalWFt: mmToFt(totW),
        totalHFt: mmToFt(totH),
        totalCabinets: totalCabs,
        maxAbsErrMm: Math.max(errW, errH),
        rankScore,
      };
      sol.label = makeLabel(sol);
      registerSolution(sol);
    }
  }

  // B. Horizontal 2-Type Exact Solutions (same row height H, mixed column widths hitting wT)
  byHeight.forEach((group, rowH) => {
    const rows = Math.round(hT / rowH);
    if (rows < 1 || Math.abs(rows * rowH - hT) > EXACT_TOL_MM) return;
    const totH = rows * rowH;
    const errH = Math.abs(totH - hT);
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        if (a.wMm === b.wMm) continue;
        // Put the smaller/square or unrotated cabinet first, or larger qty first later
        const maxA = Math.floor((wT + EXACT_TOL_MM) / a.wMm);
        for (let cA = 1; cA <= maxA; cA += 1) {
          const rem = wT - cA * a.wMm;
          if (rem < b.wMm - EXACT_TOL_MM) continue;
          const cB = Math.round(rem / b.wMm);
          if (cB < 1) continue;
          const totW = cA * a.wMm + cB * b.wMm;
          const errW = Math.abs(totW - wT);
          if (errW > EXACT_TOL_MM) continue;

          // Prefer unrotated & higher-count cabinet as Primary (placed on left)
          const pFirst = (cA > cB) || (cA === cB && (!a.rotated && b.rotated));
          const pV = pFirst ? a : b;
          const sV = pFirst ? b : a;
          const pCols = pFirst ? cA : cB;
          const sCols = pFirst ? cB : cA;
          const pQty = pCols * rows;
          const sQty = sCols * rows;
          const totalCabs = pQty + sQty;
          const rotPenalty = (pV.rotated ? 12 : 0) + (sV.rotated ? 12 : 0);
          const prefBonus = (pV.isPreferred ? -6 : 0) + (sV.isPreferred ? -6 : 0);
          const rankScore = (2 * 100000) + (totalCabs * 100) + rotPenalty + prefBonus + (errW + errH) * 5;
          const sol = {
            id: `exact_h_${pV.key}x${pCols}_${sV.key}x${sCols}_r${rows}`,
            orientation: 'HORIZONTAL',
            typeCount: 2,
            primaryCabId: pV.cab.id,
            primaryWMm: pV.wMm,
            primaryHMm: pV.hMm,
            primaryRotated: pV.rotated,
            primaryCols: pCols,
            primaryRows: rows,
            primaryQty: pQty,
            secondaryCabId: sV.cab.id,
            secondaryWMm: sV.wMm,
            secondaryHMm: sV.hMm,
            secondaryRotated: sV.rotated,
            secondaryCols: sCols,
            secondaryRows: rows,
            secondaryQty: sQty,
            rows,
            cols: pCols + sCols,
            totalWMm: totW,
            totalHMm: totH,
            totalWFt: mmToFt(totW),
            totalHFt: mmToFt(totH),
            totalCabinets: totalCabs,
            maxAbsErrMm: Math.max(errW, errH),
            rankScore,
          };
          sol.label = makeLabel(sol);
          registerSolution(sol);
        }
      }
    }
  });

  // C. Vertical 2-Type Exact Solutions (same column width W, mixed row heights hitting hT)
  byWidth.forEach((group, colW) => {
    const cols = Math.round(wT / colW);
    if (cols < 1 || Math.abs(cols * colW - wT) > EXACT_TOL_MM) return;
    const totW = cols * colW;
    const errW = Math.abs(totW - wT);
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        if (a.hMm === b.hMm) continue;
        const maxA = Math.floor((hT + EXACT_TOL_MM) / a.hMm);
        for (let rA = 1; rA <= maxA; rA += 1) {
          const rem = hT - rA * a.hMm;
          if (rem < b.hMm - EXACT_TOL_MM) continue;
          const rB = Math.round(rem / b.hMm);
          if (rB < 1) continue;
          const totH = rA * a.hMm + rB * b.hMm;
          const errH = Math.abs(totH - hT);
          if (errH > EXACT_TOL_MM) continue;

          const pFirst = (rA > rB) || (rA === rB && (!a.rotated && b.rotated));
          const pV = pFirst ? a : b;
          const sV = pFirst ? b : a;
          const pRows = pFirst ? rA : rB;
          const sRows = pFirst ? rB : rA;
          const pQty = pRows * cols;
          const sQty = sRows * cols;
          const totalCabs = pQty + sQty;
          const rotPenalty = (pV.rotated ? 14 : 0) + (sV.rotated ? 14 : 0);
          const prefBonus = (pV.isPreferred ? -6 : 0) + (sV.isPreferred ? -6 : 0);
          const rankScore = (2 * 100000) + (totalCabs * 100) + rotPenalty + prefBonus + 8 + (errW + errH) * 5;
          const sol = {
            id: `exact_v_${pV.key}x${pRows}_${sV.key}x${sRows}_c${cols}`,
            orientation: 'VERTICAL',
            typeCount: 2,
            primaryCabId: pV.cab.id,
            primaryWMm: pV.wMm,
            primaryHMm: pV.hMm,
            primaryRotated: pV.rotated,
            primaryCols: cols,
            primaryRows: pRows,
            primaryQty: pQty,
            secondaryCabId: sV.cab.id,
            secondaryWMm: sV.wMm,
            secondaryHMm: sV.hMm,
            secondaryRotated: sV.rotated,
            secondaryCols: cols,
            secondaryRows: sRows,
            secondaryQty: sQty,
            rows: pRows + sRows,
            cols,
            totalWMm: totW,
            totalHMm: totH,
            totalWFt: mmToFt(totW),
            totalHFt: mmToFt(totH),
            totalCabinets: totalCabs,
            maxAbsErrMm: Math.max(errW, errH),
            rankScore,
          };
          sol.label = makeLabel(sol);
          registerSolution(sol);
        }
      }
    }
  });

  return Array.from(solutionsMap.values())
    .sort((a, b) => a.rankScore - b.rankScore)
    .slice(0, maxOptions)
    .map((sol, idx) => ({
      ...sol,
      optionNum: idx + 1,
      displayLabel: `Option ${idx + 1}: ${sol.label}`,
    }));
}

/**
 * Recomputes all electrical, resolution, port routing, AC branch, spares,
 * exact-match gap badge, and grouped W×H BOM breakdown from ANY cabinet cell array.
 * Used by both solveCabinetMatrix() and interactive drag/swap/rotate/delete edits.
 */
export function recomputeMatrixFromCells(rawCells, {
  targetWMm = 3200,
  targetHMm = 1920,
  primaryCabinet = null,
  secondaryCabinet = null,
  fitMode = 'MIXED',
  rounding = 'EXACT',
  solverPriority = 'EXACT_ONLY',
  qtyMode = 'AUTO',
  mixedAxis = 'AUTO',
  pitchMm = 2.5,
  sparePct = 5,
  controllerBrand = 'NOVASTAR',
  bitDepth = 8,
  isManualLayout = false,
  exactOptions = [],
} = {}) {
  const activePitch = Math.max(0.5, Number(pitchMm) || primaryCabinet?.defaultPitch || 2.5);
  const wTarget = Math.max(200, Math.round(Number(targetWMm) || 3200));
  const hTarget = Math.max(200, Math.round(Number(targetHMm) || 1920));

  const validCells = Array.isArray(rawCells) ? rawCells.filter((c) => c && c.wMm > 0 && c.hMm > 0) : [];
  const minX = validCells.length ? Math.min(...validCells.map((c) => c.xMm)) : 0;
  const minY = validCells.length ? Math.min(...validCells.map((c) => c.yMm)) : 0;
  const normalized = validCells.map((c) => ({
    ...c,
    xMm: Math.round(c.xMm - minX),
    yMm: Math.round(c.yMm - minY),
    wMm: Math.round(c.wMm),
    hMm: Math.round(c.hMm),
  }));

  const totalWMm = normalized.length ? Math.max(...normalized.map((c) => c.xMm + c.wMm)) : 0;
  const totalHMm = normalized.length ? Math.max(...normalized.map((c) => c.yMm + c.hMm)) : 0;

  // Group into approximate horizontal rows for serpentine data/power run order
  const rowBands = [];
  const sortedByY = [...normalized].sort((a, b) => a.yMm - b.yMm || a.xMm - b.xMm);
  for (const cell of sortedByY) {
    const midY = cell.yMm + cell.hMm * 0.5;
    let band = rowBands.find((b) => Math.abs(b.midY - midY) < Math.min(b.minH, cell.hMm) * 0.55);
    if (!band) {
      band = { midY, minH: cell.hMm, items: [] };
      rowBands.push(band);
    }
    band.items.push(cell);
    band.minH = Math.min(band.minH, cell.hMm);
  }
  rowBands.sort((a, b) => a.midY - b.midY);

  const pxPerPort = bitDepth >= 10 ? 320000 : 650000;
  const maxWattsPerBreaker = 3000;
  let runningPortPx = 0;
  let portIdx = 0;
  let runningPowerW = 0;
  let powerGroupIdx = 0;
  let orderCounter = 0;

  let totalWeightKg = 0;
  let totalMaxWatts = 0;
  let totalAvgWatts = 0;
  const countsMap = new Map();
  const finalizedCells = [];
  let maxCols = 0;

  rowBands.forEach((band, rIdx) => {
    band.items.sort((a, b) => a.xMm - b.xMm);
    maxCols = Math.max(maxCols, band.items.length);
    const ordered = rIdx % 2 === 0 ? band.items : [...band.items].reverse();

    ordered.forEach((cell) => {
      const colPos = band.items.indexOf(cell);
      const cellResW = Math.max(16, Math.round(cell.wMm / activePitch));
      const cellResH = Math.max(16, Math.round(cell.hMm / activePitch));
      const cellPx = cellResW * cellResH;

      const baseW = Number(cell.baseWeightKg ?? cell.weightKg) || 18;
      const baseMaxW = Number(cell.baseMaxWatts ?? cell.maxWatts) || 400;
      const baseAvgW = Number(cell.baseAvgWatts ?? cell.avgWatts) || 160;
      const cellWeight = Number(baseW.toFixed(2));
      const cellMaxW = Math.round(baseMaxW);
      const cellAvgW = Math.round(baseAvgW);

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

      // Group BOM breakdown strictly by exact W×H mm size (+ sku/id tie-breaker if distinct)
      const sizeKey = `${cell.wMm}x${cell.hMm}`;
      const existing = countsMap.get(sizeKey) || {
        key: sizeKey,
        cabinet: {
          id: cell.cabinetId,
          sku: cell.sku,
          name: cell.cabinetName,
          category: cell.category || 'FIXED',
          isCustom: Boolean(cell.isCustom),
          wMm: cell.wMm,
          hMm: cell.hMm,
        },
        wMm: cell.wMm,
        hMm: cell.hMm,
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

      const id = cell.id || `C${colPos + 1}R${rIdx + 1}`;
      finalizedCells.push({
        ...cell,
        id,
        label: id,
        col: colPos,
        row: rIdx,
        resW: cellResW,
        resH: cellResH,
        weightKg: cellWeight,
        maxWatts: cellMaxW,
        avgWatts: cellAvgW,
        portIdx,
        powerGroupIdx,
        orderSeq: orderCounter++,
      });
    });
  });

  finalizedCells.sort((a, b) => a.yMm - b.yMm || a.xMm - b.xMm);

  const totalResW = Math.max(0, Math.round(totalWMm / activePitch));
  const totalResH = Math.max(0, Math.round(totalHMm / activePitch));
  const totalPixels = totalResW * totalResH;
  const totalCabinets = finalizedCells.length;
  const safeSparePct = Math.max(0, Math.min(20, Number(sparePct) || 0));
  const refCab = primaryCabinet || finalizedCells[0] || { wMm: 960, hMm: 960 };
  const estModulesPerCab = Math.max(1, Math.round((refCab.wMm / 320) * (refCab.hMm / 160)));
  const totalEstModules = totalCabinets * estModulesPerCab;
  const spareCabinets = safeSparePct > 0 && totalCabinets > 0 ? Math.max(1, Math.ceil((totalCabinets * safeSparePct) / 100)) : 0;
  const spareModules = safeSparePct > 0 && totalCabinets > 0 ? Math.max(2, Math.ceil((totalEstModules * safeSparePct) / 100)) : 0;
  const ctrlRec = pickControllerForPixels(totalPixels, controllerBrand, bitDepth);
  const totalCustomRateInr = finalizedCells.reduce((sum, c) => sum + (Number(c.unitRateInr) || 0), 0);

  const breakdown = Array.from(countsMap.values())
    .sort((a, b) => b.qty - a.qty || b.wMm - a.wMm)
    .map((b) => ({
      ...b,
      totalWeightKg: Number(b.totalWeightKg.toFixed(1)),
    }));

  const deltaWMm = totalWMm - wTarget;
  const deltaHMm = totalHMm - hTarget;
  const isExactMatch = totalCabinets > 0 && Math.abs(deltaWMm) <= EXACT_TOL_MM && Math.abs(deltaHMm) <= EXACT_TOL_MM;

  return {
    fitMode: breakdown.length > 1 ? 'MIXED' : fitMode,
    rounding,
    solverPriority,
    qtyMode,
    mixedAxis,
    isManualLayout,
    isExactMatch,
    pitchMm: activePitch,
    primaryCabinet,
    secondaryCabinet,
    cols: maxCols,
    rows: rowBands.length,
    targetWMm: wTarget,
    targetHMm: hTarget,
    totalWMm,
    totalHMm,
    totalWFt: mmToFt(totalWMm),
    totalHFt: mmToFt(totalHMm),
    totalWM: mmToM(totalWMm),
    totalHM: mmToM(totalHMm),
    deltaWMm,
    deltaHMm,
    areaSqM: Number(((totalWMm / 1000) * (totalHMm / 1000)).toFixed(2)),
    areaSqFt: Number((mmToFt(totalWMm) * mmToFt(totalHMm)).toFixed(1)),
    aspectRatio: totalWMm > 0 && totalHMm > 0 ? formatAspectRatio(totalWMm, totalHMm) : '—',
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
    dataPortsUsed: totalCabinets > 0 ? portIdx + 1 : 0,
    powerGroupsUsed: totalCabinets > 0 ? powerGroupIdx + 1 : 0,
    controllerRec: ctrlRec,
    totalCustomRateInr,
    breakdown,
    cells: finalizedCells,
    exactOptions,
  };
}

function makeMatrixCell(cab, { xMm, yMm, col, row, isSecondary, idSuffix = '' }) {
  const id = idSuffix || `C${col + 1}R${row + 1}`;
  return {
    id,
    label: id,
    col,
    row,
    xMm: Math.round(xMm),
    yMm: Math.round(yMm),
    wMm: Math.round(cab.wMm),
    hMm: Math.round(cab.hMm),
    cabinetId: cab.id,
    cabinetName: cab.name,
    sku: cab.sku,
    category: cab.category,
    isCustom: Boolean(cab.isCustom),
    serviceAccess: cab.serviceAccess,
    ipRating: cab.ipRating,
    maxCurveLockDeg: cab.maxCurveLockDeg,
    weightKg: cab.weightKg,
    baseWeightKg: cab.weightKg,
    maxWatts: cab.maxWatts,
    baseMaxWatts: cab.maxWatts,
    avgWatts: cab.avgWatts,
    baseAvgWatts: cab.avgWatts,
    isSecondary: Boolean(isSecondary),
    unitRateInr: cab.unitRateInr || 0,
  };
}

/**
 * Solves Cabinet Matrix supporting:
 *  - Exact-Match Mixed Auto Solver (combinatorial subset-sum across catalog + 90° rotated variants)
 *  - Nearest Fit Auto Solver (Single or Mixed)
 *  - Manual Primary/Secondary Quantity Overrides (Columns or Total Count), strictly ordered Primary (left) → Secondary (right)
 *  - Inline W×H overrides & 90° rotations
 *  - Interactive Drag-and-Drop manualCells override with full live recalculation
 */
export function solveCabinetMatrix({
  targetWMm = 3200,
  targetHMm = 1920,
  primaryCabinet,
  secondaryCabinet = null,
  fitMode = 'MIXED', // 'SINGLE' | 'MIXED'
  rounding = 'EXACT', // 'EXACT' | 'UP' | 'DOWN'
  solverPriority = 'EXACT_ONLY', // 'EXACT_ONLY' | 'NEAREST'
  qtyMode = 'AUTO', // 'AUTO' | 'COLUMNS' | 'TOTAL'
  primaryQty = null,
  secondaryQty = null,
  mixedAxis = 'AUTO', // 'AUTO' | 'HORIZONTAL' | 'VERTICAL'
  catalog = STUDIO_CABINET_CATALOG,
  pitchMm = null,
  sparePct = 5,
  controllerBrand = 'NOVASTAR',
  bitDepth = 8,
  manualCells = null,
} = {}) {
  const primary = primaryCabinet || STUDIO_CABINET_CATALOG[5];
  const secondary = secondaryCabinet || null;
  const activePitch = Math.max(0.5, Number(pitchMm) || primary.defaultPitch || 2.5);
  const wTarget = Math.max(200, Math.round(Number(targetWMm) || 3200));
  const hTarget = Math.max(200, Math.round(Number(targetHMm) || 1920));

  // Always compute exact-match options for the target so users can click chips anytime
  const exactOptions = findExactMixedSolutions({
    targetWMm: wTarget,
    targetHMm: hTarget,
    catalog,
    allowRotate: true,
    maxOptions: 6,
    preferredPrimary: primary,
    preferredSecondary: secondary,
  });

  const baseMeta = {
    targetWMm: wTarget,
    targetHMm: hTarget,
    primaryCabinet: primary,
    secondaryCabinet: fitMode === 'MIXED' ? secondary : null,
    fitMode,
    rounding,
    solverPriority,
    qtyMode,
    mixedAxis,
    pitchMm: activePitch,
    sparePct,
    controllerBrand,
    bitDepth,
    exactOptions,
  };

  // 1. If user dragged / swapped / rotated / deleted cells manually, preserve exact manual layout
  if (Array.isArray(manualCells) && manualCells.length > 0) {
    return recomputeMatrixFromCells(manualCells, { ...baseMeta, isManualLayout: true });
  }

  const pQtyNum = primaryQty !== null && primaryQty !== '' && Number(primaryQty) >= 0 ? Math.floor(Number(primaryQty)) : null;
  const sQtyNum = secondaryQty !== null && secondaryQty !== '' && Number(secondaryQty) >= 0 ? Math.floor(Number(secondaryQty)) : null;
  const hasQtyOverride = qtyMode !== 'AUTO' && (pQtyNum !== null || sQtyNum !== null);

  // 2. Explicit Manual Quantity Override — Primary strictly LEFT, Secondary strictly RIGHT
  if (hasQtyOverride) {
    const cells = [];
    const baseRows = Math.max(1, computeAxisCount(hTarget, primary.hMm, rounding));
    const pVal = pQtyNum ?? 0;
    const sVal = secondary && (fitMode === 'MIXED' || (sQtyNum ?? 0) > 0) ? (sQtyNum ?? 0) : 0;

    let xOffset = 0;
    let colCursor = 0;
    if (qtyMode === 'COLUMNS') {
      // Primary columns (left to right)
      for (let c = 0; c < pVal; c += 1) {
        const rowsForCol = Math.max(1, baseRows);
        for (let r = 0; r < rowsForCol; r += 1) {
          cells.push(makeMatrixCell(primary, { xMm: xOffset, yMm: r * primary.hMm, col: colCursor, row: r, isSecondary: false }));
        }
        xOffset += primary.wMm;
        colCursor += 1;
      }
      // Secondary columns (right edge)
      if (secondary && sVal > 0) {
        const totalPrimaryH = baseRows * primary.hMm;
        const secRows = Math.max(1, Math.round(totalPrimaryH / secondary.hMm));
        for (let c = 0; c < sVal; c += 1) {
          for (let r = 0; r < secRows; r += 1) {
            cells.push(makeMatrixCell(secondary, { xMm: xOffset, yMm: r * secondary.hMm, col: colCursor, row: r, isSecondary: true }));
          }
          xOffset += secondary.wMm;
          colCursor += 1;
        }
      }
    } else {
      // TOTAL count mode: place exact Primary pcs left-to-right, then Secondary pcs right edge
      const pCols = pVal > 0 ? Math.ceil(pVal / baseRows) : 0;
      let pPlaced = 0;
      for (let c = 0; c < pCols; c += 1) {
        for (let r = 0; r < baseRows && pPlaced < pVal; r += 1) {
          cells.push(makeMatrixCell(primary, { xMm: xOffset, yMm: r * primary.hMm, col: colCursor, row: r, isSecondary: false }));
          pPlaced += 1;
        }
        xOffset += primary.wMm;
        colCursor += 1;
      }
      if (secondary && sVal > 0) {
        const totalPrimaryH = pVal > 0 ? Math.min(pVal, baseRows) * primary.hMm : baseRows * primary.hMm;
        const secRows = Math.max(1, Math.round(totalPrimaryH / secondary.hMm));
        const sCols = Math.ceil(sVal / secRows);
        let sPlaced = 0;
        for (let c = 0; c < sCols; c += 1) {
          for (let r = 0; r < secRows && sPlaced < sVal; r += 1) {
            cells.push(makeMatrixCell(secondary, { xMm: xOffset, yMm: r * secondary.hMm, col: colCursor, row: r, isSecondary: true }));
            sPlaced += 1;
          }
          xOffset += secondary.wMm;
          colCursor += 1;
        }
      }
    }

    return recomputeMatrixFromCells(cells, { ...baseMeta, isManualLayout: false });
  }

  // 3. Exact-Match Mixed Auto Solver (checks selected pair first, then catalog top exact match)
  const useSecInAuto = fitMode === 'MIXED' && secondary && (secondary.wMm !== primary.wMm || secondary.hMm !== primary.hMm);

  if (solverPriority === 'EXACT_ONLY') {
    // Check if the currently chosen Primary/Secondary pair already hits EXACT target
    const pairHit = exactOptions.find((opt) => {
      if (opt.orientation === 'SINGLE') {
        return opt.primaryWMm === primary.wMm && opt.primaryHMm === primary.hMm && (!useSecInAuto || opt.typeCount === 1);
      }
      if (!useSecInAuto) return false;
      const sameOrder = opt.primaryWMm === primary.wMm && opt.primaryHMm === primary.hMm
        && opt.secondaryWMm === secondary.wMm && opt.secondaryHMm === secondary.hMm;
      const swappedOrder = opt.primaryWMm === secondary.wMm && opt.primaryHMm === secondary.hMm
        && opt.secondaryWMm === primary.wMm && opt.secondaryHMm === primary.hMm;
      return sameOrder || swappedOrder;
    });

    const chosenOpt = pairHit || (mixedAxis !== 'AUTO' ? exactOptions.find((o) => o.orientation === mixedAxis) : null) || exactOptions[0];
    if (chosenOpt) {
      const cells = [];
      const pBase = findCabinetById(chosenOpt.primaryCabId, catalog);
      const pEff = buildEffectiveCabinetSpec(pBase, {
        customWMm: chosenOpt.primaryRotated ? chosenOpt.primaryHMm : chosenOpt.primaryWMm,
        customHMm: chosenOpt.primaryRotated ? chosenOpt.primaryWMm : chosenOpt.primaryHMm,
        rotated: chosenOpt.primaryRotated,
      });

      if (chosenOpt.orientation === 'SINGLE') {
        for (let r = 0; r < chosenOpt.rows; r += 1) {
          for (let c = 0; c < chosenOpt.cols; c += 1) {
            cells.push(makeMatrixCell(pEff, { xMm: c * pEff.wMm, yMm: r * pEff.hMm, col: c, row: r, isSecondary: false }));
          }
        }
      } else {
        const sBase = findCabinetById(chosenOpt.secondaryCabId, catalog);
        const sEff = buildEffectiveCabinetSpec(sBase, {
          customWMm: chosenOpt.secondaryRotated ? chosenOpt.secondaryHMm : chosenOpt.secondaryWMm,
          customHMm: chosenOpt.secondaryRotated ? chosenOpt.secondaryWMm : chosenOpt.secondaryHMm,
          rotated: chosenOpt.secondaryRotated,
        });
        if (chosenOpt.orientation === 'HORIZONTAL') {
          let xOff = 0;
          let colCursor = 0;
          for (let c = 0; c < chosenOpt.primaryCols; c += 1) {
            for (let r = 0; r < chosenOpt.rows; r += 1) {
              cells.push(makeMatrixCell(pEff, { xMm: xOff, yMm: r * pEff.hMm, col: colCursor, row: r, isSecondary: false }));
            }
            xOff += pEff.wMm;
            colCursor += 1;
          }
          for (let c = 0; c < chosenOpt.secondaryCols; c += 1) {
            for (let r = 0; r < chosenOpt.rows; r += 1) {
              cells.push(makeMatrixCell(sEff, { xMm: xOff, yMm: r * sEff.hMm, col: colCursor, row: r, isSecondary: true }));
            }
            xOff += sEff.wMm;
            colCursor += 1;
          }
        } else {
          // VERTICAL stack: Primary rows on top, Secondary rows on bottom
          let yOff = 0;
          let rowCursor = 0;
          for (let r = 0; r < chosenOpt.primaryRows; r += 1) {
            for (let c = 0; c < chosenOpt.cols; c += 1) {
              cells.push(makeMatrixCell(pEff, { xMm: c * pEff.wMm, yMm: yOff, col: c, row: rowCursor, isSecondary: false }));
            }
            yOff += pEff.hMm;
            rowCursor += 1;
          }
          for (let r = 0; r < chosenOpt.secondaryRows; r += 1) {
            for (let c = 0; c < chosenOpt.cols; c += 1) {
              cells.push(makeMatrixCell(sEff, { xMm: c * sEff.wMm, yMm: yOff, col: c, row: rowCursor, isSecondary: true }));
            }
            yOff += sEff.hMm;
            rowCursor += 1;
          }
        }
      }
      return recomputeMatrixFromCells(cells, {
        ...baseMeta,
        primaryCabinet: pEff,
        secondaryCabinet: chosenOpt.secondaryCabId ? findCabinetById(chosenOpt.secondaryCabId, catalog) : baseMeta.secondaryCabinet,
        fitMode: chosenOpt.orientation === 'SINGLE' ? 'SINGLE' : 'MIXED',
        mixedAxis: chosenOpt.orientation,
        isManualLayout: false,
      });
    }
  }

  // 4. Nearest Fit Auto Solver (fallback when NEAREST mode or no exact combinatorial match exists)
  let colWidths = [];
  let rowHeights = [];
  if (useSecInAuto) {
    const canMixW = Math.abs(secondary.wMm - primary.wMm) > 1 && Math.abs(secondary.hMm - primary.hMm) <= 1;
    const canMixH = Math.abs(secondary.hMm - primary.hMm) > 1 && Math.abs(secondary.wMm - primary.wMm) <= 1;
    if (canMixW || (mixedAxis === 'HORIZONTAL' && Math.abs(secondary.wMm - primary.wMm) > 1)) {
      const seg = chooseMixedAxisSegments(wTarget, primary.wMm, secondary.wMm, rounding);
      for (let i = 0; i < seg.nP; i += 1) colWidths.push({ mm: primary.wMm, cab: primary, isSec: false });
      for (let i = 0; i < seg.nS; i += 1) colWidths.push({ mm: secondary.wMm, cab: secondary, isSec: true });
      const nR = computeAxisCount(hTarget, primary.hMm, rounding);
      rowHeights = Array.from({ length: nR }, () => ({ mm: primary.hMm, cab: primary, isSec: false }));
    } else if (canMixH || (mixedAxis === 'VERTICAL' && Math.abs(secondary.hMm - primary.hMm) > 1)) {
      const nC = computeAxisCount(wTarget, primary.wMm, rounding);
      colWidths = Array.from({ length: nC }, () => ({ mm: primary.wMm, cab: primary, isSec: false }));
      const seg = chooseMixedAxisSegments(hTarget, primary.hMm, secondary.hMm, rounding);
      for (let i = 0; i < seg.nP; i += 1) rowHeights.push({ mm: primary.hMm, cab: primary, isSec: false });
      for (let i = 0; i < seg.nS; i += 1) rowHeights.push({ mm: secondary.hMm, cab: secondary, isSec: true });
    } else {
      const segW = chooseMixedAxisSegments(wTarget, primary.wMm, secondary.wMm, rounding);
      for (let i = 0; i < segW.nP; i += 1) colWidths.push({ mm: primary.wMm, cab: primary, isSec: false });
      for (let i = 0; i < segW.nS; i += 1) colWidths.push({ mm: secondary.wMm, cab: secondary, isSec: true });
      const segH = chooseMixedAxisSegments(hTarget, primary.hMm, secondary.hMm, rounding);
      for (let i = 0; i < segH.nP; i += 1) rowHeights.push({ mm: primary.hMm, cab: primary, isSec: false });
      for (let i = 0; i < segH.nS; i += 1) rowHeights.push({ mm: secondary.hMm, cab: secondary, isSec: true });
    }
  } else {
    const nC = computeAxisCount(wTarget, primary.wMm, rounding);
    const nR = computeAxisCount(hTarget, primary.hMm, rounding);
    colWidths = Array.from({ length: nC }, () => ({ mm: primary.wMm, cab: primary, isSec: false }));
    rowHeights = Array.from({ length: nR }, () => ({ mm: primary.hMm, cab: primary, isSec: false }));
  }

  const cells = [];
  let yOff = 0;
  for (let r = 0; r < rowHeights.length; r += 1) {
    const rowMeta = rowHeights[r];
    let xOff = 0;
    for (let c = 0; c < colWidths.length; c += 1) {
      const colMeta = colWidths[c];
      const useSec = colMeta.isSec || rowMeta.isSec;
      const cab = useSec && secondary ? secondary : primary;
      const eff = buildEffectiveCabinetSpec(cab, { customWMm: colMeta.mm, customHMm: rowMeta.mm, rotated: false });
      cells.push(makeMatrixCell(eff, { xMm: xOff, yMm: yOff, col: c, row: r, isSecondary: useSec }));
      xOff += colMeta.mm;
    }
    yOff += rowMeta.mm;
  }

  return recomputeMatrixFromCells(cells, { ...baseMeta, isManualLayout: false });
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

export function buildStudioExportJson({ studioState, matrixResult, curveResult, roomResult, customCabinets, brandMeta, unifiedResult = null }) {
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
    unifiedWallBuilder: unifiedResult
      ? {
          moduleSpec: unifiedResult.moduleSpec,
          flatCabinet: unifiedResult.flatCabinet,
          curveCabinet: unifiedResult.curveCabinet,
          wallHeightMm: unifiedResult.wallHeightMm,
          overallStatus: unifiedResult.overallStatus,
          totals: unifiedResult.totals,
          warnings: unifiedResult.warnings,
          fillers: unifiedResult.fillers,
          segments: unifiedResult.segments.map((sr) => ({
            index: sr.index + 1,
            label: sr.seg.label,
            type: sr.seg.type,
            lengthMm: sr.lengthMm,
            cabinetCount: sr.cabinetCount,
            remainderMm: sr.remainderMm,
            jointAngleDeg: sr.jointAngleDeg,
            cornerAllowanceMm: sr.cornerAllowanceMm,
            status: sr.status,
            note: sr.note,
            startAnchor: sr.startAnchor,
            endAnchor: sr.endAnchor,
          })),
        }
      : null,
    activeStudioTab: studioState?.subTab || 'catalog',
  };
}
