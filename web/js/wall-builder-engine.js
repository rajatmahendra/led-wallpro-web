// LED WallPro — Unified Module → Cabinet → Segment-Based Wall & Curve Geometry Engine
// Pure zero-dependency ES module. Computes hinge-chained flat, smooth curve & 90° corner segments
// with zero silent cabinet overlap, exact filler remainders, and module-snapped custom cabinet specs.

export const MODULE_PITCH_OPTIONS = [1.25, 1.5, 1.86, 2.0, 2.5, 3.0, 4.0];

export const MODULE_SIZE_PRESETS = [
  { id: '320x160', label: '320×160 mm', wMm: 320, hMm: 160 },
  { id: '240x120', label: '240×120 mm', wMm: 240, hMm: 120 },
  { id: '250x250', label: '250×250 mm', wMm: 250, hMm: 250 },
  { id: 'CUSTOM', label: 'Custom W×H', wMm: 320, hMm: 160 },
];

// Realistic flexible (soft magnetic rubber/PCB) module engineering specs keyed by pitch
const FLEX_SPECS_BY_PITCH = {
  1.25: { minBendRadiusMm: 450, weightKg: 0.24, maxWatts: 22, avgWatts: 8, thicknessMm: 8.5 },
  1.5: { minBendRadiusMm: 420, weightKg: 0.23, maxWatts: 20, avgWatts: 7, thicknessMm: 8.5 },
  1.86: { minBendRadiusMm: 350, weightKg: 0.21, maxWatts: 18, avgWatts: 6.5, thicknessMm: 8.0 },
  2.0: { minBendRadiusMm: 320, weightKg: 0.20, maxWatts: 17, avgWatts: 6, thicknessMm: 8.0 },
  2.5: { minBendRadiusMm: 260, weightKg: 0.19, maxWatts: 16, avgWatts: 5.5, thicknessMm: 7.5 },
  3.0: { minBendRadiusMm: 220, weightKg: 0.18, maxWatts: 15, avgWatts: 5, thicknessMm: 7.5 },
  4.0: { minBendRadiusMm: 180, weightKg: 0.17, maxWatts: 14, avgWatts: 4.5, thicknessMm: 7.0 },
};

const RIGID_SPECS_BY_PITCH = {
  1.25: { weightKg: 0.48, maxWatts: 24, avgWatts: 9, thicknessMm: 18 },
  1.5: { weightKg: 0.46, maxWatts: 22, avgWatts: 8, thicknessMm: 18 },
  1.86: { weightKg: 0.44, maxWatts: 20, avgWatts: 7, thicknessMm: 17 },
  2.0: { weightKg: 0.42, maxWatts: 19, avgWatts: 6.5, thicknessMm: 17 },
  2.5: { weightKg: 0.40, maxWatts: 18, avgWatts: 6, thicknessMm: 16 },
  3.0: { weightKg: 0.38, maxWatts: 16, avgWatts: 5.5, thicknessMm: 16 },
  4.0: { weightKg: 0.36, maxWatts: 15, avgWatts: 5, thicknessMm: 16 },
};

export const CURVE_STUDIO_CABINETS = [
  {
    id: 'flex_mag_frame',
    sku: 'CMS-FLEX-MAG',
    name: 'Flexible Magnetic Frame (Continuous Curve)',
    isFlexible: true,
    wMm: 320,
    hMm: 160,
    dMm: 45,
    maxLockDeg: 90,
    material: 'Rolled MS / Curved Alu Sub-Frame + Magnetic Soft Modules',
    serviceAccess: 'Magnetic / Front Service',
    jointBendType: 'Continuous Flexible Bend',
  },
  {
    id: 'art_500x500_5',
    sku: 'CMS-ART-500x500-5',
    name: 'Articulated 500×500 mm (±5° lock)',
    isFlexible: false,
    wMm: 500,
    hMm: 500,
    dMm: 78,
    maxLockDeg: 5,
    material: 'Die-Cast Aluminum Curve-Lock (±5°)',
    serviceAccess: 'Front / Rear',
    jointBendType: 'Articulated Lock ±5°',
  },
  {
    id: 'art_500x500_10',
    sku: 'CMS-ART-500x500-10',
    name: 'Articulated 500×500 mm (±10° lock)',
    isFlexible: false,
    wMm: 500,
    hMm: 500,
    dMm: 78,
    maxLockDeg: 10,
    material: 'Die-Cast Aluminum Curve-Lock (±10°)',
    serviceAccess: 'Front / Rear',
    jointBendType: 'Articulated Lock ±10°',
  },
  {
    id: 'art_500x500_15',
    sku: 'CMS-ART-500x500-15',
    name: 'Articulated 500×500 mm (±15° lock)',
    isFlexible: false,
    wMm: 500,
    hMm: 500,
    dMm: 82,
    maxLockDeg: 15,
    material: 'Die-Cast Aluminum Curve-Lock (±15°)',
    serviceAccess: 'Front / Rear',
    jointBendType: 'Articulated Lock ±15°',
  },
  {
    id: 'art_500x1000_5',
    sku: 'CMS-ART-500x1000-5',
    name: 'Articulated 500×1000 mm (±5° lock)',
    isFlexible: false,
    wMm: 500,
    hMm: 1000,
    dMm: 82,
    maxLockDeg: 5,
    material: 'Die-Cast Aluminum Curve-Lock (±5°)',
    serviceAccess: 'Front / Rear',
    jointBendType: 'Articulated Lock ±5°',
  },
  {
    id: 'art_500x1000_10',
    sku: 'CMS-ART-500x1000-10',
    name: 'Articulated 500×1000 mm (±10° lock)',
    isFlexible: false,
    wMm: 500,
    hMm: 1000,
    dMm: 82,
    maxLockDeg: 10,
    material: 'Die-Cast Aluminum Curve-Lock (±10°)',
    serviceAccess: 'Front / Rear',
    jointBendType: 'Articulated Lock ±10°',
  },
  {
    id: 'art_500x1000_15',
    sku: 'CMS-ART-500x1000-15',
    name: 'Articulated 500×1000 mm (±15° lock)',
    isFlexible: false,
    wMm: 500,
    hMm: 1000,
    dMm: 86,
    maxLockDeg: 15,
    material: 'Die-Cast Aluminum Curve-Lock (±15°)',
    serviceAccess: 'Front / Rear',
    jointBendType: 'Articulated Lock ±15°',
  },
  {
    id: 'custom_curve',
    sku: 'CMS-CURVE-CUSTOM',
    name: 'Custom W×H Curve Cabinet',
    isFlexible: false,
    wMm: 500,
    hMm: 1000,
    dMm: 80,
    maxLockDeg: 10,
    material: 'Custom MS / Die-Cast Curve Frame',
    serviceAccess: 'Front',
    jointBendType: 'Custom Lock Angle',
  },
];

export const DEFAULT_UNIFIED_BUILDER_STATE = {
  moduleType: 'RIGID', // 'RIGID' | 'FLEXIBLE'
  pitchMm: 2.5,
  moduleSizePreset: '320x160', // '320x160' | '240x120' | '250x250' | 'CUSTOM'
  customModWMm: 320,
  customModHMm: 160,
  wallHeightMm: 1920,
  cabinetMode: 'AUTO_FIT', // 'AUTO_FIT' | 'MIXED_MATRIX' | 'FLEX_FRAME'
  autoFitTarget: '960x960', // '960x960' | '640x640' | '640x480'
  curveCabinetId: 'art_500x1000_10',
  curveCustomWMm: 500,
  curveCustomHMm: 1000,
  curveCustomLockDeg: 10,
  debugShowAllControls: false,
  customSpecOpen: false,
  customSpecDraft: null,
  camYaw: -34,
  camPitch: 24,
  camZoom: 1.0,
  segments: [
    {
      id: 'seg_1',
      label: 'Front Wall',
      type: 'FLAT', // 'FLAT' | 'CURVE' | 'CORNER_90'
      lengthMm: 2880,
      radiusMm: 2000,
      arcAngleDeg: 45,
      direction: 'CONCAVE', // 'CONCAVE' | 'CONVEX'
      turnDir: 'RIGHT', // 'RIGHT' | 'LEFT'
      cornerMode: 'POST_OFFSET', // 'POST_OFFSET' | 'MITRE_45' | 'FLEX_WRAP'
      postOffsetMm: 120,
      wrapRadiusMm: 260,
    },
    {
      id: 'seg_2',
      label: 'Feature Curve',
      type: 'CURVE',
      lengthMm: 1920,
      radiusMm: 2200,
      arcAngleDeg: 45,
      direction: 'CONCAVE',
      turnDir: 'RIGHT',
      cornerMode: 'POST_OFFSET',
      postOffsetMm: 120,
      wrapRadiusMm: 260,
    },
    {
      id: 'seg_3',
      label: 'Return Wing',
      type: 'CORNER_90',
      lengthMm: 1920,
      radiusMm: 2000,
      arcAngleDeg: 45,
      direction: 'CONCAVE',
      turnDir: 'RIGHT',
      cornerMode: 'POST_OFFSET',
      postOffsetMm: 120,
      wrapRadiusMm: 260,
    },
  ],
};

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Number(v) : lo));
}

function round1(v) {
  return Math.round((Number(v) || 0) * 10) / 10;
}

function nearestPitchKey(pitchMm) {
  const p = Number(pitchMm) || 2.5;
  return MODULE_PITCH_OPTIONS.reduce((best, cur) =>
    Math.abs(cur - p) < Math.abs(best - p) ? cur : best
  , 2.5);
}

/**
 * Ensures any persisted/loaded unifiedBuilder object has complete valid fields.
 */
export function normalizeUnifiedBuilderState(raw) {
  const base = structuredClone(DEFAULT_UNIFIED_BUILDER_STATE);
  if (!raw || typeof raw !== 'object') return base;
  const segs = Array.isArray(raw.segments) && raw.segments.length
    ? raw.segments.map((s, idx) => ({
        id: String(s?.id || `seg_${idx + 1}`),
        label: String(s?.label || `Segment ${idx + 1}`).slice(0, 40),
        type: ['FLAT', 'CURVE', 'CORNER_90'].includes(s?.type) ? s.type : 'FLAT',
        lengthMm: clamp(s?.lengthMm ?? 1920, 160, 40000),
        radiusMm: clamp(s?.radiusMm ?? 2000, 120, 25000),
        arcAngleDeg: clamp(s?.arcAngleDeg ?? 45, 5, 270),
        direction: s?.direction === 'CONVEX' ? 'CONVEX' : 'CONCAVE',
        turnDir: s?.turnDir === 'LEFT' ? 'LEFT' : 'RIGHT',
        cornerMode: ['POST_OFFSET', 'MITRE_45', 'FLEX_WRAP'].includes(s?.cornerMode) ? s.cornerMode : 'POST_OFFSET',
        postOffsetMm: clamp(s?.postOffsetMm ?? 120, 0, 1000),
        wrapRadiusMm: clamp(s?.wrapRadiusMm ?? 260, 80, 3000),
      }))
    : base.segments;

  return {
    ...base,
    ...raw,
    moduleType: raw.moduleType === 'FLEXIBLE' ? 'FLEXIBLE' : 'RIGID',
    pitchMm: clamp(raw.pitchMm ?? 2.5, 0.9, 10),
    moduleSizePreset: ['320x160', '240x120', '250x250', 'CUSTOM'].includes(raw.moduleSizePreset)
      ? raw.moduleSizePreset
      : '320x160',
    customModWMm: clamp(raw.customModWMm ?? 320, 80, 640),
    customModHMm: clamp(raw.customModHMm ?? 160, 80, 640),
    wallHeightMm: clamp(raw.wallHeightMm ?? 1920, 320, 12000),
    cabinetMode: ['AUTO_FIT', 'MIXED_MATRIX', 'FLEX_FRAME'].includes(raw.cabinetMode)
      ? raw.cabinetMode
      : 'AUTO_FIT',
    autoFitTarget: ['960x960', '640x640', '640x480'].includes(raw.autoFitTarget)
      ? raw.autoFitTarget
      : '960x960',
    curveCabinetId: CURVE_STUDIO_CABINETS.some((c) => c.id === raw.curveCabinetId)
      ? raw.curveCabinetId
      : 'art_500x1000_10',
    curveCustomWMm: clamp(raw.curveCustomWMm ?? 500, 120, 2000),
    curveCustomHMm: clamp(raw.curveCustomHMm ?? 1000, 120, 2000),
    curveCustomLockDeg: clamp(raw.curveCustomLockDeg ?? 10, 1, 45),
    debugShowAllControls: Boolean(raw.debugShowAllControls),
    customSpecOpen: Boolean(raw.customSpecOpen),
    customSpecDraft: raw.customSpecDraft && typeof raw.customSpecDraft === 'object' ? raw.customSpecDraft : null,
    camYaw: Number.isFinite(Number(raw.camYaw)) ? Number(raw.camYaw) : -34,
    camPitch: clamp(raw.camPitch ?? 24, 5, 85),
    camZoom: clamp(raw.camZoom ?? 1.0, 0.45, 2.6),
    segments: segs,
  };
}

/**
 * Step 1: Computes the active Rigid or Flexible module engineering specification.
 */
export function getModuleSpec(ub) {
  const s = normalizeUnifiedBuilderState(ub);
  const preset = MODULE_SIZE_PRESETS.find((p) => p.id === s.moduleSizePreset) || MODULE_SIZE_PRESETS[0];
  const wMm = preset.id === 'CUSTOM' ? s.customModWMm : preset.wMm;
  const hMm = preset.id === 'CUSTOM' ? s.customModHMm : preset.hMm;
  const pKey = nearestPitchKey(s.pitchMm);
  const isFlexible = s.moduleType === 'FLEXIBLE';
  const ref = isFlexible ? FLEX_SPECS_BY_PITCH[pKey] : RIGID_SPECS_BY_PITCH[pKey];
  // Scale weight & wattage relative to baseline 320x160 area
  const areaScale = clamp((wMm * hMm) / (320 * 160), 0.35, 4.0);
  const resW = Math.max(16, Math.round(wMm / s.pitchMm));
  const resH = Math.max(16, Math.round(hMm / s.pitchMm));

  return {
    moduleType: s.moduleType,
    isFlexible,
    pitchMm: s.pitchMm,
    sizePreset: preset.id,
    wMm,
    hMm,
    thicknessMm: ref.thicknessMm,
    resW,
    resH,
    pixelsPerMod: resW * resH,
    areaSqM: (wMm * hMm) / 1e6,
    weightKg: round1(ref.weightKg * areaScale),
    maxWatts: Math.round(ref.maxWatts * areaScale),
    avgWatts: round1(ref.avgWatts * areaScale),
    minBendRadiusMm: isFlexible ? ref.minBendRadiusMm : null,
    serviceAccess: isFlexible ? 'Magnetic / Front Service' : 'Front / Rear Service',
    badge: isFlexible ? 'Magnetic / Front Service' : 'Rigid PCB Module',
  };
}

/**
 * Step 2: Generates Auto-Fit cabinet candidates snapped to exact integer module multiples.
 */
export function getAutoFitCabinetCandidates(moduleSpec) {
  const targets = [
    { id: '960x960', targetW: 960, targetH: 960 },
    { id: '640x640', targetW: 640, targetH: 640 },
    { id: '640x480', targetW: 640, targetH: 480 },
  ];
  return targets.map((t) => {
    const cols = Math.max(1, Math.round(t.targetW / moduleSpec.wMm));
    const rows = Math.max(1, Math.round(t.targetH / moduleSpec.hMm));
    const wMm = cols * moduleSpec.wMm;
    const hMm = rows * moduleSpec.hMm;
    const isExact = Math.abs(wMm - t.targetW) <= 1 && Math.abs(hMm - t.targetH) <= 1;
    const modCount = cols * rows;
    const frameWeightKg = moduleSpec.isFlexible ? (wMm * hMm / 1e6) * 14 : (wMm * hMm / 1e6) * 20;
    return {
      id: t.id,
      targetLabel: `${t.targetW}×${t.targetH} mm`,
      wMm,
      hMm,
      dMm: moduleSpec.isFlexible ? 52 : 78,
      cols,
      rows,
      modCount,
      isExact,
      weightKg: round1(modCount * moduleSpec.weightKg + frameWeightKg),
      maxWatts: Math.round(modCount * moduleSpec.maxWatts * 1.05),
      avgWatts: Math.round(modCount * moduleSpec.avgWatts),
      pixels: modCount * moduleSpec.pixelsPerMod,
      material: moduleSpec.isFlexible ? 'Curved Alu Magnetic Frame' : 'MS / Die-Cast Aluminum Cabinet',
      serviceAccess: moduleSpec.serviceAccess,
    };
  });
}

/**
 * Resolves the active Curve Studio cabinet (Flexible Magnetic Frame, Articulated 500x500/500x1000, or Custom).
 */
export function getCurveStudioCabinet(ub, moduleSpec) {
  const s = normalizeUnifiedBuilderState(ub);
  const preset = CURVE_STUDIO_CABINETS.find((c) => c.id === s.curveCabinetId) || CURVE_STUDIO_CABINETS[5];
  if (preset.id === 'flex_mag_frame') {
    return {
      ...preset,
      wMm: moduleSpec.wMm,
      hMm: s.wallHeightMm,
      maxLockDeg: 90,
      minBendRadiusMm: moduleSpec.minBendRadiusMm || 260,
    };
  }
  if (preset.id === 'custom_curve') {
    return {
      ...preset,
      wMm: s.curveCustomWMm,
      hMm: s.curveCustomHMm,
      maxLockDeg: s.curveCustomLockDeg,
      jointBendType: `Custom Lock ±${s.curveCustomLockDeg}°`,
    };
  }
  return { ...preset, minBendRadiusMm: null };
}

/**
 * Resolves active flat-segment cabinet dimensions & metadata from Step 2.
 */
export function getActiveFlatCabinet(ub, moduleSpec) {
  const s = normalizeUnifiedBuilderState(ub);
  if (s.cabinetMode === 'FLEX_FRAME') {
    return {
      id: 'flex_mag_frame',
      sku: 'CMS-FLEX-FRAME',
      name: `Flexible Magnetic Frame (${moduleSpec.wMm}×${moduleSpec.hMm} mod)`,
      wMm: moduleSpec.wMm,
      hMm: Math.max(moduleSpec.hMm, Math.round(s.wallHeightMm / moduleSpec.hMm) * moduleSpec.hMm),
      dMm: 45,
      isFlexible: true,
      material: 'Curved Steel / Magnetic Sub-Frame',
      serviceAccess: 'Magnetic / Front Service',
      jointBendType: 'Continuous Flexible Bend',
      maxLockDeg: 90,
    };
  }
  const cands = getAutoFitCabinetCandidates(moduleSpec);
  const picked = cands.find((c) => c.id === s.autoFitTarget) || cands[0];
  return {
    id: `autofit_${picked.id}`,
    sku: `CMS-AF-${picked.wMm}x${picked.hMm}`,
    name: `Auto-Fit ${picked.wMm}×${picked.hMm} mm (${picked.cols}×${picked.rows} mod)`,
    wMm: picked.wMm,
    hMm: picked.hMm,
    dMm: picked.dMm,
    isFlexible: moduleSpec.isFlexible,
    material: picked.material,
    serviceAccess: picked.serviceAccess,
    jointBendType: 'Straight Rigid Seam',
    maxLockDeg: 0,
  };
}

/**
 * Helper to check if two 2D line segments intersect properly (ignoring touching endpoints).
 */
function segmentsIntersect(a, b, c, d) {
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  const eps = 1e-3;
  return ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps))
    && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps));
}

function worstStatus(a, b) {
  const rank = { ALIGNED: 0, FILLER_NEEDED: 1, OVERLAP_OVERBEND: 2 };
  return (rank[b] || 0) > (rank[a] || 0) ? b : a;
}

/**
 * Builds an auto-filled Custom Cabinet draft snapped strictly to Step 1 module multiples.
 */
export function buildAutoCustomCabinetDraft({
  ub,
  targetWidthMm,
  targetHeightMm,
  reason = 'Manual Custom Cabinet',
  segmentIndex = null,
  jointBendType = null,
}) {
  const s = normalizeUnifiedBuilderState(ub);
  const mod = getModuleSpec(s);
  const rawW = Math.max(mod.wMm, Number(targetWidthMm) || mod.wMm);
  const rawH = Math.max(mod.hMm, Number(targetHeightMm) || s.wallHeightMm || mod.hMm);
  const cols = Math.max(1, Math.round(rawW / mod.wMm));
  const rows = Math.max(1, Math.round(rawH / mod.hMm));
  const wMm = cols * mod.wMm;
  const hMm = rows * mod.hMm;
  const modCount = cols * rows;
  const areaSqM = (wMm * hMm) / 1e6;
  const frameKg = mod.isFlexible ? areaSqM * 14 : areaSqM * 20;
  const weightKg = round1(modCount * mod.weightKg + frameKg);
  const maxWatts = Math.round(modCount * mod.maxWatts * 1.05);
  const avgWatts = Math.round(modCount * mod.avgWatts);
  const resW = cols * mod.resW;
  const resH = rows * mod.resH;
  const pixels = resW * resH;
  const receivingCards = Math.max(1, Math.ceil(pixels / 260000));
  const portsNeeded = Math.max(1, Math.ceil(pixels / 650000));

  const isFlex = mod.isFlexible || s.cabinetMode === 'FLEX_FRAME';
  const resolvedJoint = jointBendType || (isFlex ? 'Flexible Magnetic Curve' : 'Straight / Custom Filler');

  return {
    name: `Custom ${wMm}×${hMm} mm (${cols}×${rows} mod)`,
    sku: `CMS-CUST-${wMm}x${hMm}`,
    wMm,
    hMm,
    dMm: isFlex ? 50 : 78,
    cols,
    rows,
    modWMm: mod.wMm,
    modHMm: mod.hMm,
    pitchMm: mod.pitchMm,
    modCount,
    weightKg,
    maxWatts,
    avgWatts,
    material: isFlex ? 'Rolled MS / Curved Alu Magnetic Frame' : 'CNC MS / Die-Cast Custom Housing',
    serviceAccess: mod.serviceAccess,
    jointBendType: resolvedJoint,
    receivingCards,
    resW,
    resH,
    pixels,
    portsNeeded,
    maxCurveLockDeg: isFlex ? 15 : 0,
    env: 'INDOOR',
    reason,
    segmentIndex,
  };
}

/**
 * Step 3: Core hinge-chained segment solver.
 * Every segment after Segment 1 anchors strictly to the previous segment's end point & tangent angle.
 * Surfaces exact fillers, 90° corner clearances, flexible min-bend warnings, and pairwise overlaps.
 */
export function solveWallSegments(ub) {
  const s = normalizeUnifiedBuilderState(ub);
  const mod = getModuleSpec(s);
  const flatCab = getActiveFlatCabinet(s, mod);
  const curveCab = getCurveStudioCabinet(s, mod);
  const wallHeightMm = Math.max(mod.hMm, Math.round(s.wallHeightMm / mod.hMm) * mod.hMm);
  const modRows = Math.max(1, Math.round(wallHeightMm / mod.hMm));

  let x = 0;
  let y = 0;
  let heading = 0; // radians; 0 = +X right; viewer stands at +Y looking toward -Y

  const results = [];
  const fillers = [];
  const collisionEdges = [];
  const warnings = [];

  let totalPathMm = 0;
  let totalCabinets = 0;
  let totalModules = 0;
  let overallStatus = 'ALIGNED';

  s.segments.forEach((seg, idx) => {
    const startAnchor = { x: round1(x), y: round1(y), headingRad: heading, headingDeg: round1((heading * 180) / Math.PI) };
    const pieces = [];
    const polyline = [{ x, y }];
    let segStatus = 'ALIGNED';
    let segNote = '';
    let segLengthMm = 0;
    let segCabCount = 0;
    let segModCols = 0;
    let remainderMm = 0;
    let jointAngleDeg = 0;
    let cornerAllowanceMm = 0;

    if (seg.type === 'FLAT') {
      const len = seg.lengthMm;
      const cabW = flatCab.wMm;
      segCabCount = Math.floor((len + 0.5) / cabW);
      remainderMm = Math.max(0, round1(len - segCabCount * cabW));
      segModCols = Math.ceil(len / mod.wMm);
      segLengthMm = len;

      const cos = Math.cos(heading);
      const sin = Math.sin(heading);

      let cursor = 0;
      for (let i = 0; i < segCabCount; i++) {
        const p1 = { x: x + cos * cursor, y: y + sin * cursor };
        cursor += cabW;
        const p2 = { x: x + cos * cursor, y: y + sin * cursor };
        pieces.push({
          kind: 'CABINET',
          p1, p2, heading,
          wMm: cabW, hMm: wallHeightMm, dMm: flatCab.dMm,
          sku: flatCab.sku, isFlexible: flatCab.isFlexible,
          status: 'ALIGNED',
        });
        polyline.push(p2);
        collisionEdges.push({ segIdx: idx, a: p1, b: p2 });
      }
      if (remainderMm > 2) {
        const p1 = { x: x + cos * cursor, y: y + sin * cursor };
        cursor += remainderMm;
        const p2 = { x: x + cos * cursor, y: y + sin * cursor };
        pieces.push({
          kind: 'FILLER',
          p1, p2, heading,
          wMm: remainderMm, hMm: wallHeightMm, dMm: flatCab.dMm,
          sku: `FILL-${Math.round(remainderMm)}`, isFlexible: false,
          status: 'FILLER_NEEDED',
        });
        polyline.push(p2);
        collisionEdges.push({ segIdx: idx, a: p1, b: p2 });
        segStatus = worstStatus(segStatus, 'FILLER_NEEDED');
        segNote = `${segCabCount}× ${cabW}mm cabs + ${remainderMm}mm custom filler needed`;
        fillers.push({
          segmentId: seg.id,
          segmentIndex: idx + 1,
          segmentLabel: seg.label,
          kind: 'FLAT_REMAINDER',
          widthMm: remainderMm,
          heightMm: wallHeightMm,
          suggestedCols: Math.max(1, Math.round(remainderMm / mod.wMm)),
          suggestedRows: modRows,
          note: `Remaining ${remainderMm} mm on flat segment "${seg.label}".`,
        });
      } else {
        segNote = `Exact fit: ${segCabCount}× ${flatCab.wMm}mm (${segLengthMm}mm total)`;
      }

      x += cos * len;
      y += sin * len;
    } else if (seg.type === 'CURVE') {
      const R = seg.radiusMm;
      const arcDeg = seg.arcAngleDeg;
      const arcRad = (arcDeg * Math.PI) / 180;
      const arcLen = R * arcRad;
      segLengthMm = round1(arcLen);

      const useFlex = curveCab.isFlexible || s.cabinetMode === 'FLEX_FRAME';
      const pieceW = useFlex ? mod.wMm : curveCab.wMm;
      segCabCount = Math.max(1, Math.floor((arcLen + 0.5) / pieceW));
      remainderMm = Math.max(0, round1(arcLen - segCabCount * pieceW));
      segModCols = Math.ceil(arcLen / mod.wMm);
      jointAngleDeg = segCabCount > 1 ? round1(arcDeg / (segCabCount - 1)) : round1(arcDeg);

      // CONCAVE bends toward viewer (+Y side when heading=0 → left/CCW in screen-Y-down is -heading)
      // We use standard math XY with viewer at +Y looking -Y: turning toward +Y is +deltaHeading
      const sign = seg.direction === 'CONCAVE' ? 1 : -1;
      const nx = -Math.sin(heading) * sign;
      const ny = Math.cos(heading) * sign;
      const cx = x + nx * R;
      const cy = y + ny * R;
      const startAngleFromCenter = Math.atan2(y - cy, x - cx);

      const steps = Math.max(segCabCount + (remainderMm > 2 ? 1 : 0), 12);
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const a = startAngleFromCenter + sign * (arcRad * (i / steps));
        pts.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R });
      }
      pts.forEach((pt, i) => { if (i > 0) polyline.push(pt); });

      let arcCursor = 0;
      for (let i = 0; i < segCabCount; i++) {
        const a1 = startAngleFromCenter + sign * (arcCursor / R);
        arcCursor += pieceW;
        const a2 = startAngleFromCenter + sign * (arcCursor / R);
        const p1 = { x: cx + Math.cos(a1) * R, y: cy + Math.sin(a1) * R };
        const p2 = { x: cx + Math.cos(a2) * R, y: cy + Math.sin(a2) * R };
        const midHeading = heading + sign * ((arcCursor - pieceW / 2) / R);
        pieces.push({
          kind: 'CABINET',
          p1, p2, heading: midHeading,
          wMm: pieceW, hMm: wallHeightMm, dMm: curveCab.dMm,
          sku: curveCab.sku, isFlexible: useFlex,
          status: 'ALIGNED',
        });
        collisionEdges.push({ segIdx: idx, a: p1, b: p2 });
      }

      if (remainderMm > 2) {
        const a1 = startAngleFromCenter + sign * (arcCursor / R);
        const a2 = startAngleFromCenter + sign * arcRad;
        const p1 = { x: cx + Math.cos(a1) * R, y: cy + Math.sin(a1) * R };
        const p2 = { x: cx + Math.cos(a2) * R, y: cy + Math.sin(a2) * R };
        const midHeading = heading + sign * ((arcCursor + remainderMm / 2) / R);
        pieces.push({
          kind: 'FILLER',
          p1, p2, heading: midHeading,
          wMm: remainderMm, hMm: wallHeightMm, dMm: curveCab.dMm,
          sku: `C-FILL-${Math.round(remainderMm)}`, isFlexible: useFlex,
          status: 'FILLER_NEEDED',
        });
        collisionEdges.push({ segIdx: idx, a: p1, b: p2 });
        segStatus = worstStatus(segStatus, 'FILLER_NEEDED');
        fillers.push({
          segmentId: seg.id,
          segmentIndex: idx + 1,
          segmentLabel: seg.label,
          kind: 'CURVE_REMAINDER',
          widthMm: remainderMm,
          heightMm: wallHeightMm,
          suggestedCols: Math.max(1, Math.round(remainderMm / mod.wMm)),
          suggestedRows: modRows,
          note: `Arc ${round1(arcLen)}mm ÷ ${pieceW}mm leaves ${remainderMm}mm edge filler.`,
        });
      }

      // Safety checks: over-bend (Flexible min radius) or lock angle (Articulated rigid)
      if (useFlex) {
        const minR = mod.minBendRadiusMm || 260;
        if (R < minR) {
          segStatus = 'OVERLAP_OVERBEND';
          const msg = `Over-bend on "${seg.label}": R=${R}mm is below module min bending radius (${minR}mm).`;
          warnings.push({ segIdx: idx, message: msg });
          segNote = msg;
        } else {
          segNote = `Arc ${round1(arcLen)}mm • ${segCabCount}× ${pieceW}mm flex cols${remainderMm > 2 ? ` + ${remainderMm}mm filler` : ''} • Safe (min R=${minR}mm)`;
        }
      } else {
        const limit = curveCab.maxLockDeg || 10;
        if (jointAngleDeg > limit + 0.05) {
          segStatus = 'OVERLAP_OVERBEND';
          const msg = `Joint lock exceeded on "${seg.label}": ${jointAngleDeg}°/joint > ±${limit}° limit for ${curveCab.sku}.`;
          warnings.push({ segIdx: idx, message: msg });
          segNote = msg;
        } else {
          segNote = `Arc ${round1(arcLen)}mm • ${segCabCount}× ${pieceW}mm @ ${jointAngleDeg}°/joint (limit ±${limit}°)${remainderMm > 2 ? ` + ${remainderMm}mm filler` : ''}`;
        }
      }

      const endPt = pts[pts.length - 1];
      x = endPt.x;
      y = endPt.y;
      heading += sign * arcRad;

      // Save center metadata for CAD arc annotation
      pieces.arcMeta = { cx, cy, R, startAngleFromCenter, endAngle: startAngleFromCenter + sign * arcRad, sign };
    } else if (seg.type === 'CORNER_90') {
      const sign = seg.turnDir === 'LEFT' ? -1 : 1;
      const depth = flatCab.dMm;
      const nextHeading = heading + sign * (Math.PI / 2);

      if (seg.cornerMode === 'POST_OFFSET') {
        const off = seg.postOffsetMm;
        cornerAllowanceMm = off;
        const pMid = { x: x + Math.cos(heading) * off, y: y + Math.sin(heading) * off };
        const pEnd = { x: pMid.x + Math.cos(nextHeading) * off, y: pMid.y + Math.sin(nextHeading) * off };
        pieces.push({
          kind: 'CORNER_POST',
          p1: { x, y }, p2: pMid, p3: pEnd,
          heading, nextHeading, dMm: depth, postOffsetMm: off,
          status: off < depth ? 'OVERLAP_OVERBEND' : 'ALIGNED',
        });
        polyline.push(pMid, pEnd);
        segLengthMm = round1(off * 2);

        if (off < depth) {
          segStatus = 'OVERLAP_OVERBEND';
          const msg = `Rigid 90° corner overlap on "${seg.label}": offset ${off}mm < cabinet depth ${depth}mm.`;
          warnings.push({ segIdx: idx, message: msg });
          segNote = msg;
        } else {
          segNote = `90° Post Offset: ${off}mm clearance (min ${depth}mm) — Zero cabinet overlap`;
        }
        x = pEnd.x;
        y = pEnd.y;
        heading = nextHeading;
      } else if (seg.cornerMode === 'MITRE_45') {
        const bevelLeg = round1(depth * 0.72);
        cornerAllowanceMm = round1(depth * Math.SQRT2);
        const mitreHeading = heading + sign * (Math.PI / 4);
        const bevelChord = round1(bevelLeg * Math.SQRT2);
        const pEnd = { x: x + Math.cos(mitreHeading) * bevelChord, y: y + Math.sin(mitreHeading) * bevelChord };
        pieces.push({
          kind: 'CORNER_MITRE',
          p1: { x, y }, p2: pEnd, heading: mitreHeading, dMm: depth, bevelMm: cornerAllowanceMm,
          status: 'FILLER_NEEDED',
        });
        polyline.push(pEnd);
        segLengthMm = bevelChord;
        segStatus = worstStatus(segStatus, 'FILLER_NEEDED');
        segNote = `45° Mitre Bevel: ${cornerAllowanceMm}mm diagonal allowance (zero rigid cabinet overlap)`;
        fillers.push({
          segmentId: seg.id,
          segmentIndex: idx + 1,
          segmentLabel: seg.label,
          kind: 'CORNER_MITRE',
          widthMm: round1(cornerAllowanceMm),
          heightMm: wallHeightMm,
          suggestedCols: 1,
          suggestedRows: modRows,
          note: `45° bevelled corner trim / mitre housing (${cornerAllowanceMm}mm diag) at "${seg.label}".`,
        });
        x = pEnd.x;
        y = pEnd.y;
        heading = nextHeading;
      } else {
        // FLEX_WRAP smooth 90° wrap
        const wrapR = seg.wrapRadiusMm;
        const wrapArc = (Math.PI / 2) * wrapR;
        segLengthMm = round1(wrapArc);
        cornerAllowanceMm = wrapR;
        const nx = -Math.sin(heading) * sign;
        const ny = Math.cos(heading) * sign;
        const cx = x + nx * wrapR;
        const cy = y + ny * wrapR;
        const startA = Math.atan2(y - cy, x - cx);
        const steps = 10;
        const pts = [];
        for (let i = 0; i <= steps; i++) {
          const a = startA + sign * ((Math.PI / 2) * (i / steps));
          pts.push({ x: cx + Math.cos(a) * wrapR, y: cy + Math.sin(a) * wrapR });
        }
        pts.forEach((pt, i) => { if (i > 0) polyline.push(pt); });

        segCabCount = Math.max(1, Math.floor((wrapArc + 0.5) / mod.wMm));
        remainderMm = Math.max(0, round1(wrapArc - segCabCount * mod.wMm));
        segModCols = Math.ceil(wrapArc / mod.wMm);
        const flexMinR = mod.minBendRadiusMm || 260;

        pieces.push({
          kind: 'CORNER_FLEX',
          pts, dMm: 45, wrapR,
          status: wrapR < flexMinR ? 'OVERLAP_OVERBEND' : (remainderMm > 2 ? 'FILLER_NEEDED' : 'ALIGNED'),
        });

        if (wrapR < flexMinR) {
          segStatus = 'OVERLAP_OVERBEND';
          const msg = `Flexible corner wrap too tight on "${seg.label}": R=${wrapR}mm < min bend radius ${flexMinR}mm.`;
          warnings.push({ segIdx: idx, message: msg });
          segNote = msg;
        } else {
          if (remainderMm > 2) {
            segStatus = worstStatus(segStatus, 'FILLER_NEEDED');
            fillers.push({
              segmentId: seg.id,
              segmentIndex: idx + 1,
              segmentLabel: seg.label,
              kind: 'FLEX_CORNER_REMAINDER',
              widthMm: remainderMm,
              heightMm: wallHeightMm,
              suggestedCols: 1,
              suggestedRows: modRows,
              note: `Flexible 90° wrap arc ${round1(wrapArc)}mm leaves ${remainderMm}mm trim.`,
            });
          }
          segNote = `Flexible 90° Wrap: R=${wrapR}mm (arc ${round1(wrapArc)}mm, ${segCabCount} flex cols${remainderMm > 2 ? ` + ${remainderMm}mm trim` : ''})`;
        }

        const endPt = pts[pts.length - 1];
        x = endPt.x;
        y = endPt.y;
        heading = nextHeading;
      }
    }

    const endAnchor = { x: round1(x), y: round1(y), headingRad: heading, headingDeg: round1((heading * 180) / Math.PI) };
    totalPathMm += segLengthMm;
    totalCabinets += segCabCount;
    totalModules += segModCols * modRows;
    overallStatus = worstStatus(overallStatus, segStatus);

    results.push({
      index: idx,
      seg,
      startAnchor,
      endAnchor,
      polyline,
      pieces,
      arcMeta: pieces.arcMeta || null,
      lengthMm: round1(segLengthMm),
      cabinetCount: segCabCount,
      modCols: segModCols,
      modRows,
      remainderMm: round1(remainderMm),
      jointAngleDeg,
      cornerAllowanceMm: round1(cornerAllowanceMm),
      status: segStatus,
      note: segNote,
    });
  });

  // Pairwise non-adjacent segment overlap / self-intersection check
  for (let i = 0; i < collisionEdges.length; i++) {
    for (let j = i + 2; j < collisionEdges.length; j++) {
      const e1 = collisionEdges[i];
      const e2 = collisionEdges[j];
      if (e1.segIdx === e2.segIdx) continue;
      if (segmentsIntersect(e1.a, e1.b, e2.a, e2.b)) {
        results[e1.segIdx].status = 'OVERLAP_OVERBEND';
        results[e2.segIdx].status = 'OVERLAP_OVERBEND';
        overallStatus = 'OVERLAP_OVERBEND';
        const msg = `Cabinet path collision detected between Segment ${e1.segIdx + 1} and Segment ${e2.segIdx + 1}.`;
        if (!warnings.some((w) => w.message === msg)) {
          warnings.push({ segIdx: e2.segIdx, message: msg });
        }
      }
    }
  }

  // Compute bounding box for 2D/3D auto-framing
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  results.forEach((r) => {
    r.polyline.forEach((pt) => {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    });
  });

  const totalAreaSqM = (totalPathMm * wallHeightMm) / 1e6;
  const totalPixels = totalModules * mod.pixelsPerMod;
  const megapixels = round1(totalPixels / 1e6);
  const weightKg = round1(totalModules * mod.weightKg + totalAreaSqM * (mod.isFlexible ? 14 : 20));
  const maxKw = Math.round(((totalModules * mod.maxWatts * 1.05) / 1000) * 100) / 100;
  const avgKw = Math.round(((totalModules * mod.avgWatts) / 1000) * 100) / 100;
  const receivingCards = Math.max(1, Math.ceil(totalPixels / 260000));
  const dataPorts = Math.max(1, Math.ceil(totalPixels / 650000));

  return {
    moduleSpec: mod,
    flatCabinet: flatCab,
    curveCabinet: curveCab,
    autoFitCandidates: getAutoFitCabinetCandidates(mod),
    wallHeightMm,
    modRows,
    segments: results,
    fillers,
    warnings,
    overallStatus,
    bounds: { minX, maxX, minY, maxY, widthMm: Math.max(500, maxX - minX), depthMm: Math.max(500, maxY - minY) },
    totals: {
      pathLengthMm: round1(totalPathMm),
      pathLengthM: round1(totalPathMm / 1000),
      pathLengthFt: round1(totalPathMm / 304.8),
      areaSqM: round1(totalAreaSqM),
      cabinets: totalCabinets,
      modules: totalModules,
      fillersCount: fillers.length,
      pixels: totalPixels,
      megapixels,
      weightKg,
      maxKw,
      avgKw,
      receivingCards,
      dataPorts,
    },
  };
}

/**
 * Generates a snapped, clean segment chain (e.g., ensures rigid 90° post offsets meet minimum cabinet depth).
 */
export function snapAndAlignSegments(ub) {
  const s = normalizeUnifiedBuilderState(ub);
  const mod = getModuleSpec(s);
  const flatCab = getActiveFlatCabinet(s, mod);
  const minFlexR = mod.minBendRadiusMm || 260;

  let snappedCount = 0;
  s.segments = s.segments.map((seg) => {
    const next = { ...seg };
    if (next.type === 'CORNER_90' && next.cornerMode === 'POST_OFFSET' && next.postOffsetMm < flatCab.dMm) {
      next.postOffsetMm = Math.max(100, Math.ceil(flatCab.dMm / 10) * 10);
      snappedCount++;
    }
    if (next.type === 'CORNER_90' && next.cornerMode === 'FLEX_WRAP' && next.wrapRadiusMm < minFlexR) {
      next.wrapRadiusMm = minFlexR;
      snappedCount++;
    }
    if (next.type === 'CURVE' && (mod.isFlexible || s.cabinetMode === 'FLEX_FRAME') && next.radiusMm < minFlexR) {
      next.radiusMm = minFlexR;
      snappedCount++;
    }
    return next;
  });
  return { state: s, snappedCount };
}
