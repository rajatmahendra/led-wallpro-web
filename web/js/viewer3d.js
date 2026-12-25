// LED WallPro — Zero-Dependency WebGL 3D Engine (GPU Shader Module Grid) + Canvas 2D Fallback
// Works 100% offline on GitHub Pages with ZERO hardcoded module caps (60fps for 500–2,000+ modules).

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbCss(rgb, factor = 1, alpha = 1) {
  const r = clamp(Math.round(rgb[0] * factor), 0, 255);
  const g = clamp(Math.round(rgb[1] * factor), 0, 255);
  const b = clamp(Math.round(rgb[2] * factor), 0, 255);
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

const LIGHT_DIR = norm3([0.45, 0.55, 0.72]);
const FOV_SCALE = 1.65;

const PATTERN_IDS = {
  SHOWREEL: 0,
  CYAN_GRID: 1,
  COLOR_BARS: 2,
  PURE_WHITE: 3,
  POWER_OFF: 4,
};

function rotateVec(p, yawDeg, pitchDeg) {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const x1 = p[0] * cy + p[2] * sy;
  const z1 = -p[0] * sy + p[2] * cy;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const y2 = p[1] * cp - z1 * sp;
  const z2 = p[1] * sp + z1 * cp;
  return [x1, y2, z2];
}

/**
 * Computes exact minimum camera distance from the 3D bounding box so the entire wall
 * fits cleanly inside the viewport at zoom = 1.0 regardless of aspect ratio or rotation.
 */
export function computeAutoFitCamDist(bounds, viewAspect, yawDeg, pitchDeg, padding = 1.24) {
  const hx = Math.max(0.1, bounds.w * 0.5);
  const hy = Math.max(0.1, bounds.h * 0.5);
  const hz = Math.max(0.05, bounds.d * 0.5);
  const safeAspect = Math.max(0.35, viewAspect || 1.0);

  let required = 2.6;
  const signs = [-1, 1];
  for (const sx of signs) {
    for (const sy of signs) {
      for (const sz of signs) {
        const r = rotateVec([sx * hx, sy * hy, sz * hz], yawDeg, pitchDeg);
        const needY = (Math.abs(r[1]) * padding * FOV_SCALE) + r[2];
        const needX = (Math.abs(r[0]) * padding * FOV_SCALE) / safeAspect + r[2];
        if (needY > required) required = needY;
        if (needX > required) required = needX;
      }
    }
  }
  return Math.max(2.6, required);
}

export function buildSceneData(report, view) {
  const isOutdoor = report.env === 'OUTDOOR';
  const isMag = Boolean(report.isMagneticFrame);
  const isAlloy = String(report.primaryMetal?.id || '').includes('al') ||
    String(report.cabinet?.spec?.mat || '').toLowerCase().includes('al');

  const frameMetal = isAlloy ? hexToRgb('#475569') : hexToRgb('#2E3744');
  const frameSide = isAlloy ? hexToRgb('#334155') : hexToRgb('#1E293B');
  const frameTrim = isAlloy ? hexToRgb('#64748B') : hexToRgb('#334155');
  const structCol = isAlloy ? hexToRgb('#94A3B8') : hexToRgb('#525E6D');
  const smpsSilver = hexToRgb('#CBD5E1');
  const smpsDark = hexToRgb('#64748B');
  const rxGreen = hexToRgb('#0B6E4F');
  const pcbGreen = hexToRgb('#0F5132');
  const amber = hexToRgb('#FFB020');
  const cyan = hexToRgb('#00D1FF');
  const red = hexToRgb('#EF4444');
  const blue = hexToRgb('#0284C7');
  const darkFace = hexToRgb('#0A0F18');

  const exp = view.exploded ? 1.0 : 0.0;
  const boxes = [];

  // Exact calculated module counts — ZERO hardcoded caps
  const modWmm = Math.max(1, Number(report.modW) || 320);
  const modHmm = Math.max(1, Number(report.modH) || 160);
  const exactModCols = Math.max(1, Math.round(Number(report.modCols) || 4));
  const exactModRows = Math.max(1, Math.round(Number(report.modRows) || 3));

  const cabSpecWmm = Math.max(1, Number(report.cabinet?.spec?.w) || 960);
  const cabSpecHmm = Math.max(1, Number(report.cabinet?.spec?.h) || 960);
  const exactCabCols = Math.max(1, Math.round(Number(report.cabinet?.cabCols) || 1));
  const exactCabRows = Math.max(1, Math.round(Number(report.cabinet?.cabRows) || 1));
  const modsPerCabW = Math.max(1, Math.round(cabSpecWmm / modWmm));
  const modsPerCabH = Math.max(1, Math.round(cabSpecHmm / modHmm));

  let bounds = { w: 2.4, h: 1.8, d: 0.45 };
  let screenQuad = null;

  if (view.subject === 'FULL_WALL') {
    // True physical aspect ratio from exact module grid × actual module dimensions (zero aspect clamp!)
    const totalWmm = exactModCols * modWmm;
    const totalHmm = exactModRows * modHmm;
    const exactAspect = Math.max(0.05, totalWmm / Math.max(1, totalHmm));

    // Normalize largest wall dimension to 2.6 world units
    const maxSpan = 2.6;
    const wallW = exactAspect >= 1 ? maxSpan : maxSpan * exactAspect;
    const wallH = exactAspect >= 1 ? maxSpan / exactAspect : maxSpan;
    const wallD = isMag
      ? 0.055
      : clamp(((report.cabinet?.spec?.d || 100) / 1000) * 2.0, 0.12, 0.30);

    // Structural rear rails & stanchions
    const strutZ = isMag
      ? (-wallD * 0.5 - 0.06 - exp * 0.42)
      : (-wallD * 0.5 - 0.13 - exp * 0.52);

    // For Magnetic MS Frame: draw crisp horizontal MS rails matching module rows
    // (capped ONLY for extreme >48 row structural boxes so geometry stays tiny & 60fps;
    // the front LED module grid shader ALWAYS renders 100% exact modCols × modRows!)
    const hRailCount = isMag ? Math.min(exactModRows, 48) : Math.min(4, Math.max(2, exactCabRows));
    const hRailThick = isMag ? Math.max(0.012, Math.min(0.036, (wallH / Math.max(1, hRailCount)) * 0.24)) : 0.05;
    for (let r = 0; r <= hRailCount; r++) {
      const t = hRailCount === 0 ? 0.5 : r / hRailCount;
      const ry = -wallH * 0.5 + hRailThick * 0.5 + t * (wallH - hRailThick);
      boxes.push({
        cx: 0, cy: ry, cz: strutZ,
        sx: wallW * 1.02, sy: hRailThick, sz: isMag ? 0.032 : 0.05,
        f: structCol, b: structCol, s: frameSide, tag: '',
      });
    }

    const vCount = Math.max(2, Math.min(6, Math.round(wallW / 0.55) + 1));
    const vThick = isMag ? 0.038 : 0.05;
    for (let c = 0; c < vCount; c++) {
      const t = vCount === 1 ? 0.5 : c / (vCount - 1);
      const cx = -wallW * 0.46 + t * (wallW * 0.92);
      boxes.push({
        cx, cy: 0, cz: strutZ - 0.036,
        sx: vThick, sy: wallH * 1.04, sz: isMag ? 0.04 : 0.055,
        f: structCol, b: structCol, s: frameSide, tag: '',
      });
    }

    // Main slim backing body + bounded rear SMPS/RX bays so 500–2,000+ module walls stay 60fps
    if (isMag) {
      // Single clean dark backing chassis behind all magnetic modules
      boxes.push({
        cx: 0, cy: 0, cz: 0,
        sx: wallW, sy: wallH, sz: wallD,
        f: darkFace, b: frameSide, s: frameMetal, t: frameTrim,
        tag: 'cab_body',
      });
      // Group SMPS + RX cards cleanly onto rear bay matrix (≤ 6×6 visible bays for crispness & speed)
      const bayCols = clamp(Math.ceil(exactModCols / 3), 1, 6);
      const bayRows = clamp(Math.ceil(exactModRows / 6), 1, 6);
      const bw = wallW / bayCols;
      const bh = wallH / bayRows;
      for (let r = 0; r < bayRows; r++) {
        for (let c = 0; c < bayCols; c++) {
          const cx = -wallW * 0.5 + (c + 0.5) * bw;
          const cy = wallH * 0.5 - (r + 0.5) * bh;
          boxes.push({
            cx: cx - bw * 0.16, cy: cy + bh * 0.04, cz: -wallD * 0.5 - 0.02 - exp * 0.24,
            sx: bw * 0.30, sy: bh * 0.34, sz: 0.028,
            f: smpsSilver, b: smpsSilver, s: smpsDark, tag: 'smps',
          });
          boxes.push({
            cx: cx + bw * 0.18, cy: cy - bh * 0.04, cz: -wallD * 0.5 - 0.02 - exp * 0.24,
            sx: bw * 0.24, sy: bh * 0.26, sz: 0.024,
            f: rxGreen, b: rxGreen, s: hexToRgb('#064E3B'), tag: 'rx',
          });
        }
      }
    } else {
      // Cabinet chassis bays (cap only visual backing box count; shader draws exact grid lines)
      const drawCabCols = Math.min(exactCabCols, 8);
      const drawCabRows = Math.min(exactCabRows, 8);
      const cw = wallW / drawCabCols;
      const ch = wallH / drawCabRows;
      for (let r = 0; r < drawCabRows; r++) {
        for (let c = 0; c < drawCabCols; c++) {
          const cx = -wallW * 0.5 + (c + 0.5) * cw;
          const cy = wallH * 0.5 - (r + 0.5) * ch;
          boxes.push({
            cx, cy, cz: 0,
            sx: cw - 0.012, sy: ch - 0.012, sz: wallD,
            f: darkFace, b: frameMetal, s: frameSide, t: frameTrim,
            stroke: cyan, tag: 'cab_body',
          });
          boxes.push({
            cx: cx - cw * 0.16, cy: cy + ch * 0.05, cz: -wallD * 0.5 - 0.024 - exp * 0.28,
            sx: cw * 0.34, sy: ch * 0.44, sz: 0.03,
            f: smpsSilver, b: smpsSilver, s: smpsDark, tag: 'smps',
          });
          boxes.push({
            cx: cx + cw * 0.20, cy: cy - ch * 0.05, cz: -wallD * 0.5 - 0.024 - exp * 0.28,
            sx: cw * 0.26, sy: ch * 0.32, sz: 0.026,
            f: rxGreen, b: rxGreen, s: hexToRgb('#064E3B'), tag: 'rx',
          });
        }
      }
    }

    // Front display casing thin backing slab (screen shader renders exact modCols × modRows on +Z face!)
    const screenZ = wallD * 0.5 + 0.022 + exp * 0.48;
    const screenW = wallW - 0.008;
    const screenH = wallH - 0.008;
    boxes.push({
      cx: 0, cy: 0, cz: screenZ - 0.01,
      sx: screenW, sy: screenH, sz: 0.014,
      f: darkFace, b: frameSide, s: frameSide, tag: 'screen_body',
    });

    screenQuad = {
      cx: 0, cy: 0, cz: screenZ,
      w: screenW, h: screenH,
      tileCols: exactModCols,
      tileRows: exactModRows,
      cabCols: isMag ? 1 : exactCabCols,
      cabRows: isMag ? 1 : exactCabRows,
      isMagnetic: isMag,
    };

    bounds = {
      w: wallW * 1.06,
      h: wallH * 1.08,
      d: Math.abs(strutZ - 0.08) + screenZ,
    };
  } else if (view.subject === 'CABINET') {
    const aspect = Math.max(0.25, cabSpecWmm / Math.max(1, cabSpecHmm));
    const cabW = aspect >= 1 ? 1.95 : 1.95 * aspect;
    const cabH = cabW / aspect;
    const cabD = clamp((report.cabinet?.spec?.d || 110) / 260, 0.28, 0.62);

    boxes.push({ cx: 0, cy: 0, cz: 0, sx: cabW, sy: cabH, sz: cabD, f: darkFace, b: frameMetal, s: frameSide, t: frameTrim, tag: 'cab_body' });
    [-cabH * 0.28, cabH * 0.28].forEach((ly) => {
      boxes.push({ cx: -cabW * 0.5 - 0.032, cy: ly, cz: 0, sx: 0.064, sy: 0.16, sz: cabD * 0.38, f: amber, b: amber, s: amber, tag: '' });
      boxes.push({ cx: cabW * 0.5 + 0.032, cy: ly, cz: 0, sx: 0.064, sy: 0.16, sz: cabD * 0.38, f: amber, b: amber, s: amber, tag: '' });
    });
    boxes.push({ cx: -cabW * 0.28, cy: cabH * 0.5 + 0.035, cz: 0, sx: 0.16, sy: 0.07, sz: 0.09, f: structCol, b: structCol, s: frameSide, tag: '' });
    boxes.push({ cx: cabW * 0.28, cy: cabH * 0.5 + 0.035, cz: 0, sx: 0.16, sy: 0.07, sz: 0.09, f: structCol, b: structCol, s: frameSide, tag: '' });

    const screenZ = cabD * 0.5 + 0.04 + exp * 0.52;
    boxes.push({ cx: 0, cy: 0, cz: screenZ - 0.015, sx: cabW * 0.96, sy: cabH * 0.96, sz: 0.025, f: darkFace, b: pcbGreen, s: frameSide, tag: 'screen_body' });

    const ez = -cabD * 0.5 - 0.05 - exp * 0.52;
    boxes.push({ cx: -cabW * 0.20, cy: 0.06 * cabH, cz: ez, sx: cabW * 0.34, sy: cabH * 0.52, sz: 0.085, f: smpsSilver, b: smpsSilver, s: smpsDark, tag: 'smps' });
    boxes.push({ cx: -cabW * 0.20, cy: -0.16 * cabH, cz: ez - 0.045, sx: cabW * 0.28, sy: 0.065, sz: 0.025, f: amber, b: amber, s: amber, tag: '' });
    boxes.push({ cx: cabW * 0.22, cy: 0.10 * cabH, cz: ez - 0.008, sx: cabW * 0.30, sy: cabH * 0.36, sz: 0.055, f: rxGreen, b: rxGreen, s: hexToRgb('#064E3B'), tag: 'rx' });
    boxes.push({ cx: -cabW * 0.24, cy: -cabH * 0.34, cz: ez - 0.025, sx: 0.14, sy: 0.10, sz: 0.06, f: blue, b: blue, s: blue, tag: '' });
    boxes.push({ cx: -cabW * 0.04, cy: -cabH * 0.34, cz: ez - 0.025, sx: 0.14, sy: 0.10, sz: 0.06, f: smpsSilver, b: smpsSilver, s: smpsDark, tag: '' });
    boxes.push({ cx: cabW * 0.18, cy: -cabH * 0.34, cz: ez - 0.025, sx: 0.12, sy: 0.10, sz: 0.055, f: cyan, b: cyan, s: blue, tag: '' });
    boxes.push({ cx: cabW * 0.34, cy: -cabH * 0.34, cz: ez - 0.025, sx: 0.12, sy: 0.10, sz: 0.055, f: cyan, b: cyan, s: blue, tag: '' });
    if (isOutdoor) {
      boxes.push({ cx: cabW * 0.22, cy: -cabH * 0.16, cz: ez - 0.026, sx: cabW * 0.28, sy: 0.14, sz: 0.045, f: frameSide, b: frameSide, s: darkFace, tag: 'fan' });
    }

    screenQuad = {
      cx: 0, cy: 0, cz: screenZ,
      w: cabW * 0.96, h: cabH * 0.96,
      tileCols: modsPerCabW, tileRows: modsPerCabH,
      cabCols: 1, cabRows: 1,
      isMagnetic: isMag,
    };
    bounds = { w: cabW * 1.15, h: cabH * 1.15, d: Math.abs(ez) + screenZ + 0.2 };
  } else {
    // MODULE view — exact module aspect ratio
    const aspect = Math.max(0.25, modWmm / Math.max(1, modHmm));
    const modW = aspect >= 1 ? 2.2 : 2.2 * aspect;
    const modH = modW / aspect;
    const modD = isOutdoor ? 0.16 : 0.11;

    boxes.push({ cx: 0, cy: 0, cz: 0, sx: modW, sy: modH, sz: 0.055, f: darkFace, b: pcbGreen, s: hexToRgb('#14532D'), tag: '' });
    const screenZ = modD * 0.48 + (isOutdoor ? 0.036 : 0.02) + exp * 0.45;
    boxes.push({ cx: 0, cy: 0, cz: screenZ - (isOutdoor ? 0.032 : 0.018), sx: modW * 1.01, sy: modH * 1.01, sz: isOutdoor ? 0.064 : 0.034, f: darkFace, b: frameSide, s: darkFace, tag: 'screen_body' });

    // HUB75E headers, red 5V power header, and corner magnet posts
    boxes.push({ cx: -modW * 0.28, cy: 0, cz: -0.062 - exp * 0.26, sx: 0.14, sy: modH * 0.32, sz: 0.08, f: frameSide, b: amber, s: darkFace, tag: 'hub75' });
    boxes.push({ cx: modW * 0.28, cy: 0, cz: -0.062 - exp * 0.26, sx: 0.14, sy: modH * 0.32, sz: 0.08, f: frameSide, b: amber, s: darkFace, tag: 'hub75' });
    boxes.push({ cx: 0, cy: modH * 0.27, cz: -0.062 - exp * 0.26, sx: 0.26, sy: 0.12, sz: 0.075, f: red, b: red, s: hexToRgb('#991B1B'), tag: '' });
    [[-0.42, -0.36], [0.42, -0.36], [-0.42, 0.36], [0.42, 0.36]].forEach(([px, py]) => {
      boxes.push({ cx: px * modW, cy: py * modH, cz: -0.07 - exp * 0.42, sx: 0.09, sy: 0.09, sz: 0.095, f: smpsSilver, b: smpsSilver, s: smpsDark, tag: '' });
    });

    screenQuad = {
      cx: 0, cy: 0, cz: screenZ,
      w: modW * 1.01, h: modH * 1.01,
      tileCols: 1, tileRows: 1,
      cabCols: 1, cabRows: 1,
      isMagnetic: true,
    };
    bounds = { w: modW * 1.12, h: modH * 1.16, d: 0.55 + exp * 0.8 };
  }

  return { boxes, bounds, screenQuad };
}

export function buildSceneGeometry(report, view) {
  return buildSceneData(report, view).boxes;
}

function sampleScreenColor(pattern, u, v, phase) {
  if (pattern === 'POWER_OFF') return [18, 25, 36];
  if (pattern === 'PURE_WHITE') return [236, 242, 249];
  if (pattern === 'COLOR_BARS') {
    const bars = ['#E2E8F0', '#FACC15', '#06B6D4', '#22C55E', '#D946EF', '#EF4444', '#2563EB'];
    return hexToRgb(bars[clamp(Math.floor(u * 7), 0, 6)]);
  }
  if (pattern === 'CYAN_GRID') {
    const major = (u * 8) % 1 < 0.08 || (v * 6) % 1 < 0.10;
    const ctr = Math.abs(u - 0.5) < 0.018 || Math.abs(v - 0.5) < 0.022;
    if (ctr) return [255, 176, 32];
    if (major) return [0, 209, 255];
    return [11, 28, 43];
  }
  const wave = Math.sin(u * 5.2 + phase * 1.1) * 0.5 + 0.5;
  const vert = Math.cos(v * 4.0 - phase * 0.7) * 0.5 + 0.5;
  return [
    Math.round(12 + wave * 68 + (1 - v) * 34),
    Math.round(70 + vert * 138),
    Math.round(148 + (1 - wave) * 102),
  ];
}

// ── CANVAS 2D PERSPECTIVE FALLBACK ENGINE (Exact Module Grid + Auto-Fit) ────
function renderCanvas2D(ctx, w, h, report, view, phase, blinkOn) {
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, '#182235');
  grad.addColorStop(0.65, '#0A0E17');
  grad.addColorStop(1, '#05070B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle studio floor perspective lines
  const horizonY = h * 0.70;
  ctx.strokeStyle = 'rgba(0, 209, 255, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const y = horizonY + t * t * (h - horizonY);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * w * 0.08, horizonY);
    ctx.lineTo(w * 0.5 + i * w * 0.24, h);
    ctx.stroke();
  }

  const { boxes, bounds, screenQuad } = buildSceneData(report, view);
  const viewAspect = Math.max(0.35, w / Math.max(1, h));
  const autoDist = computeAutoFitCamDist(bounds, viewAspect, view.yaw, view.pitch, 1.24);
  const camDist = Math.max(1.2, autoDist / clamp(view.zoom || 1, 0.45, 3.0));
  const halfH = h * 0.5;
  const project = (p) => {
    const zp = Math.max(0.35, camDist - p[2]);
    const f = (halfH * FOV_SCALE) / zp;
    return [w * 0.5 + p[0] * f, h * 0.5 - p[1] * f];
  };

  const bilerp = (pts, u, v) => [
    pts[0][0] + (pts[1][0] - pts[0][0]) * u + ((pts[3][0] + (pts[2][0] - pts[3][0]) * u) - (pts[0][0] + (pts[1][0] - pts[0][0]) * u)) * v,
    pts[0][1] + (pts[1][1] - pts[0][1]) * u + ((pts[3][1] + (pts[2][1] - pts[3][1]) * u) - (pts[0][1] + (pts[1][1] - pts[0][1]) * u)) * v,
  ];

  const quads = [];
  for (const b of boxes) {
    const hx = b.sx * 0.5, hy = b.sy * 0.5, hz = b.sz * 0.5;
    const corners = [
      [b.cx - hx, b.cy + hy, b.cz + hz],
      [b.cx + hx, b.cy + hy, b.cz + hz],
      [b.cx + hx, b.cy - hy, b.cz + hz],
      [b.cx - hx, b.cy - hy, b.cz + hz],
      [b.cx - hx, b.cy + hy, b.cz - hz],
      [b.cx + hx, b.cy + hy, b.cz - hz],
      [b.cx + hx, b.cy - hy, b.cz - hz],
      [b.cx - hx, b.cy - hy, b.cz - hz],
    ];
    const rot = corners.map((c) => rotateVec(c, view.yaw, view.pitch));
    const prj = rot.map(project);
    const faces = [
      { idx: [0, 1, 2, 3], col: b.f, tag: b.tag },
      { idx: [5, 4, 7, 6], col: b.b, tag: b.tag === 'cab_body' ? 'cab_back' : b.tag },
      { idx: [4, 0, 3, 7], col: b.s, tag: '' },
      { idx: [1, 5, 6, 2], col: b.s, tag: '' },
      { idx: [4, 5, 1, 0], col: b.t || b.s, tag: '' },
      { idx: [3, 2, 6, 7], col: b.t || b.s, tag: '' },
    ];
    for (const fc of faces) {
      const p0 = rot[fc.idx[0]], p1 = rot[fc.idx[1]], p2 = rot[fc.idx[2]], p3 = rot[fc.idx[3]];
      const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      const n = norm3(cross3(e2, e1));
      if (n[2] < -0.05) continue;
      const depth = (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
      const shade = clamp(0.56 + Math.max(0, dot3(n, LIGHT_DIR)) * 0.44, 0.45, 1.05);
      quads.push({ pts: fc.idx.map((i) => prj[i]), depth, col: fc.col, shade, tag: fc.tag });
    }
  }

  // Queue front screen surface quad
  if (screenQuad) {
    const hw = screenQuad.w * 0.5, hh = screenQuad.h * 0.5;
    const sc = [
      [screenQuad.cx - hw, screenQuad.cy + hh, screenQuad.cz],
      [screenQuad.cx + hw, screenQuad.cy + hh, screenQuad.cz],
      [screenQuad.cx + hw, screenQuad.cy - hh, screenQuad.cz],
      [screenQuad.cx - hw, screenQuad.cy - hh, screenQuad.cz],
    ];
    const srot = sc.map((c) => rotateVec(c, view.yaw, view.pitch));
    const e1 = [srot[1][0] - srot[0][0], srot[1][1] - srot[0][1], srot[1][2] - srot[0][2]];
    const e2 = [srot[2][0] - srot[0][0], srot[2][1] - srot[0][1], srot[2][2] - srot[0][2]];
    const sn = norm3(cross3(e2, e1));
    if (sn[2] >= -0.02) {
      const sdepth = (srot[0][2] + srot[1][2] + srot[2][2] + srot[3][2]) * 0.25 + 0.002;
      const sshade = clamp(0.68 + Math.max(0, dot3(sn, LIGHT_DIR)) * 0.34, 0.62, 1.02);
      quads.push({ pts: srot.map(project), depth: sdepth, col: [10, 15, 24], shade: sshade, tag: 'screen', meta: screenQuad });
    }
  }

  quads.sort((a, b) => a.depth - b.depth);

  for (const q of quads) {
    ctx.beginPath();
    ctx.moveTo(q.pts[0][0], q.pts[0][1]);
    ctx.lineTo(q.pts[1][0], q.pts[1][1]);
    ctx.lineTo(q.pts[2][0], q.pts[2][1]);
    ctx.lineTo(q.pts[3][0], q.pts[3][1]);
    ctx.closePath();
    ctx.fillStyle = rgbCss(q.col, q.shade);
    ctx.fill();

    if (q.tag === 'screen' && q.meta) {
      // Smooth pattern tiles (fast fixed sampling for visual gradient)
      const pCols = 16, pRows = 16;
      for (let r = 0; r < pRows; r++) {
        for (let c = 0; c < pCols; c++) {
          const u0 = c / pCols, u1 = (c + 1) / pCols;
          const v0 = r / pRows, v1 = (r + 1) / pRows;
          const col = sampleScreenColor(view.pattern, (u0 + u1) * 0.5, (v0 + v1) * 0.5, phase);
          const a = bilerp(q.pts, u0, v0), b = bilerp(q.pts, u1, v0);
          const d = bilerp(q.pts, u1, v1), e = bilerp(q.pts, u0, v1);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
          ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]);
          ctx.closePath();
          ctx.fillStyle = rgbCss(col, q.shade);
          ctx.fill();
        }
      }

      if (view.showGrid) {
        const tCols = q.meta.tileCols;
        const tRows = q.meta.tileRows;
        const estWpx = Math.hypot(q.pts[1][0] - q.pts[0][0], q.pts[1][1] - q.pts[0][1]);
        const estHpx = Math.hypot(q.pts[3][0] - q.pts[0][0], q.pts[3][1] - q.pts[0][1]);
        const cellMinPx = Math.min(estWpx / Math.max(1, tCols), estHpx / Math.max(1, tRows));

        // Exact modCols × modRows module grid — zero hardcoded caps!
        ctx.strokeStyle = q.meta.isMagnetic
          ? (view.pattern === 'PURE_WHITE' ? 'rgba(15,23,42,0.55)' : 'rgba(0,209,255,0.68)')
          : (view.pattern === 'PURE_WHITE' ? 'rgba(15,23,42,0.34)' : 'rgba(125,211,252,0.44)');
        ctx.lineWidth = clamp(cellMinPx * 0.08, 0.45, 1.15);
        ctx.beginPath();
        for (let c = 1; c < tCols; c++) {
          const p0 = bilerp(q.pts, c / tCols, 0), p1 = bilerp(q.pts, c / tCols, 1);
          ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
        }
        for (let r = 1; r < tRows; r++) {
          const p0 = bilerp(q.pts, 0, r / tRows), p1 = bilerp(q.pts, 1, r / tRows);
          ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
        }
        ctx.stroke();

        // Bold cabinet seams only when non-magnetic cabinet system
        const cCols = q.meta.cabCols, cRows = q.meta.cabRows;
        if (cCols > 1 || cRows > 1) {
          ctx.beginPath();
          for (let c = 1; c < cCols; c++) {
            const p0 = bilerp(q.pts, c / cCols, 0), p1 = bilerp(q.pts, c / cCols, 1);
            ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
          }
          for (let r = 1; r < cRows; r++) {
            const p0 = bilerp(q.pts, 0, r / cRows), p1 = bilerp(q.pts, 1, r / cRows);
            ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
          }
          ctx.strokeStyle = 'rgba(0,0,0,0.82)'; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.strokeStyle = 'rgba(0,209,255,0.88)'; ctx.lineWidth = 1.2; ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(0,209,255,0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(q.pts[0][0], q.pts[0][1]);
      ctx.lineTo(q.pts[1][0], q.pts[1][1]);
      ctx.lineTo(q.pts[2][0], q.pts[2][1]);
      ctx.lineTo(q.pts[3][0], q.pts[3][1]);
      ctx.closePath();
      ctx.stroke();
      continue;
    } else if (q.tag === 'rx') {
      const led = bilerp(q.pts, 0.78, 0.22);
      ctx.beginPath(); ctx.arc(led[0], led[1], 3.2, 0, Math.PI * 2);
      ctx.fillStyle = blinkOn ? '#22C55E' : '#064E3B';
      ctx.fill();
    } else if (q.tag === 'smps') {
      ctx.strokeStyle = 'rgba(30,41,59,0.68)'; ctx.lineWidth = 1.0;
      for (let i = 1; i <= 4; i++) {
        const p0 = bilerp(q.pts, 0.16, i * 0.18), p1 = bilerp(q.pts, 0.84, i * 0.18);
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
    }

    ctx.strokeStyle = 'rgba(71,85,105,0.65)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(q.pts[0][0], q.pts[0][1]);
    ctx.lineTo(q.pts[1][0], q.pts[1][1]);
    ctx.lineTo(q.pts[2][0], q.pts[2][1]);
    ctx.lineTo(q.pts[3][0], q.pts[3][1]);
    ctx.closePath();
    ctx.stroke();
  }
}

// ── HARDWARE WEBGL Z-BUFFER + GPU FRAGMENT SHADER GRID (60fps AT 2,000+ MODS) ─
function createWebGLRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
    || canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return null;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  }

  function link(vsSrc, fsSrc) {
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }

  // Shared 3D perspective projection matching computeAutoFitCamDist exactly
  const solidVsSrc = `
    attribute vec3 aPos;
    attribute vec3 aCol;
    attribute vec3 aNorm;
    uniform float uYaw;
    uniform float uPitch;
    uniform float uCamDist;
    uniform float uFar;
    uniform float uAspect;
    varying vec3 vCol;
    varying vec3 vNorm;
    void main() {
      float cy = cos(uYaw), sy = sin(uYaw);
      float x1 = aPos.x * cy + aPos.z * sy;
      float z1 = -aPos.x * sy + aPos.z * cy;
      float cp = cos(uPitch), sp = sin(uPitch);
      float y2 = aPos.y * cp - z1 * sp;
      float z2 = aPos.y * sp + z1 * cp;

      float nx1 = aNorm.x * cy + aNorm.z * sy;
      float nz1 = -aNorm.x * sy + aNorm.z * cy;
      float ny2 = aNorm.y * cp - nz1 * sp;
      float nz2 = aNorm.y * sp + nz1 * cp;

      float zView = max(0.25, uCamDist - z2);
      float fov = ${FOV_SCALE.toFixed(2)};
      gl_Position = vec4((x1 * fov) / (uAspect * zView), (y2 * fov) / zView, -z2 / uFar, 1.0);
      vCol = aCol;
      vNorm = normalize(vec3(nx1, ny2, nz2));
    }
  `;
  const solidFsSrc = `
    precision mediump float;
    varying vec3 vCol;
    varying vec3 vNorm;
    void main() {
      vec3 lightDir = normalize(vec3(0.45, 0.55, 0.72));
      float d = max(dot(vNorm, lightDir), 0.0);
      float shade = 0.58 + d * 0.44;
      gl_FragColor = vec4(vCol * shade, 1.0);
    }
  `;

  // Dedicated 1-quad GPU fragment shader for exact modCols × modRows (500–2,000+ modules at 60fps!)
  const screenVsSrc = `
    attribute vec3 aPos;
    attribute vec2 aUv;
    uniform float uYaw;
    uniform float uPitch;
    uniform float uCamDist;
    uniform float uFar;
    uniform float uAspect;
    varying vec2 vUv;
    varying float vShade;
    void main() {
      float cy = cos(uYaw), sy = sin(uYaw);
      float x1 = aPos.x * cy + aPos.z * sy;
      float z1 = -aPos.x * sy + aPos.z * cy;
      float cp = cos(uPitch), sp = sin(uPitch);
      float y2 = aPos.y * cp - z1 * sp;
      float z2 = aPos.y * sp + z1 * cp;

      // Front normal is (0, 0, 1)
      vec3 n = normalize(vec3(sy, -cy * sp, cy * cp));
      vec3 lightDir = normalize(vec3(0.45, 0.55, 0.72));
      vShade = clamp(0.68 + max(dot(n, lightDir), 0.0) * 0.34, 0.62, 1.02);

      float zView = max(0.25, uCamDist - z2);
      float fov = ${FOV_SCALE.toFixed(2)};
      gl_Position = vec4((x1 * fov) / (uAspect * zView), (y2 * fov) / zView, -(z2 + 0.004) / uFar, 1.0);
      vUv = aUv;
    }
  `;
  const screenFsSrc = `
    precision highp float;
    varying vec2 vUv;
    varying float vShade;
    uniform int uPattern;
    uniform float uPhase;
    uniform float uShowGrid;
    uniform float uIsMag;
    uniform vec2 uTileCount;
    uniform vec2 uCabCount;
    uniform vec2 uSeamTile;
    uniform vec2 uSeamCab;

    vec3 patternColor(vec2 uv) {
      if (uPattern == 4) return vec3(0.07, 0.10, 0.14); // POWER_OFF
      if (uPattern == 3) return vec3(0.92, 0.95, 0.98); // PURE_WHITE
      if (uPattern == 2) { // COLOR_BARS
        int idx = int(floor(clamp(uv.x, 0.0, 0.999) * 7.0));
        if (idx == 0) return vec3(0.89, 0.91, 0.94);
        if (idx == 1) return vec3(0.98, 0.80, 0.08);
        if (idx == 2) return vec3(0.02, 0.71, 0.83);
        if (idx == 3) return vec3(0.13, 0.77, 0.37);
        if (idx == 4) return vec3(0.85, 0.27, 0.94);
        if (idx == 5) return vec3(0.94, 0.27, 0.27);
        return vec3(0.15, 0.39, 0.92);
      }
      if (uPattern == 1) { // CYAN_GRID
        float mx = fract(uv.x * 8.0);
        float my = fract(uv.y * 6.0);
        if (abs(uv.x - 0.5) < 0.015 || abs(uv.y - 0.5) < 0.020) return vec3(1.0, 0.69, 0.13);
        if (mx < 0.06 || my < 0.08) return vec3(0.0, 0.82, 1.0);
        return vec3(0.04, 0.11, 0.17);
      }
      // SHOWREEL wave
      float wave = sin(uv.x * 5.2 + uPhase * 1.1) * 0.5 + 0.5;
      float vert = cos(uv.y * 4.0 - uPhase * 0.7) * 0.5 + 0.5;
      return vec3(
        (12.0 + wave * 68.0 + (1.0 - uv.y) * 34.0) / 255.0,
        (70.0 + vert * 138.0) / 255.0,
        (148.0 + (1.0 - wave) * 102.0) / 255.0
      );
    }

    void main() {
      vec3 col = patternColor(vUv) * vShade;

      if (uShowGrid > 0.5) {
        // Exact per-module grid (modCols × modRows) — zero caps, 1 draw call!
        vec2 tf = fract(vUv * uTileCount);
        float edgeX = min(tf.x, 1.0 - tf.x);
        float edgeY = min(tf.y, 1.0 - tf.y);
        float isTileLine = (edgeX < uSeamTile.x || edgeY < uSeamTile.y) ? 1.0 : 0.0;

        vec3 tileCol = (uPattern == 3)
          ? vec3(0.06, 0.12, 0.22)
          : (uIsMag > 0.5 ? vec3(0.0, 0.84, 1.0) : vec3(0.49, 0.83, 0.99));

        float tileMix = uIsMag > 0.5 ? 0.78 : 0.54;
        if (isTileLine > 0.5) {
          col = mix(col * 0.45, tileCol, tileMix);
        }

        // Bold cabinet seams only on cabinet-based builds (cabCols > 1 || cabRows > 1)
        if (uCabCount.x > 1.5 || uCabCount.y > 1.5) {
          vec2 cf = fract(vUv * uCabCount);
          float cEdgeX = (uCabCount.x > 1.5) ? min(cf.x, 1.0 - cf.x) : 1.0;
          float cEdgeY = (uCabCount.y > 1.5) ? min(cf.y, 1.0 - cf.y) : 1.0;
          // Dark outer bevel + cyan center seam
          if (cEdgeX < uSeamCab.x * 1.9 || cEdgeY < uSeamCab.y * 1.9) {
            col = vec3(0.02, 0.03, 0.06);
          }
          if (cEdgeX < uSeamCab.x || cEdgeY < uSeamCab.y) {
            col = (uPattern == 3) ? vec3(0.01, 0.52, 0.78) : vec3(0.0, 0.82, 1.0);
          }
        }
      }

      // Crisp outer frame border
      float bX = min(vUv.x, 1.0 - vUv.x);
      float bY = min(vUv.y, 1.0 - vUv.y);
      if (bX < 0.004 || bY < 0.004) {
        col = vec3(0.0, 0.82, 1.0);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const solidProg = link(solidVsSrc, solidFsSrc);
  const screenProg = link(screenVsSrc, screenFsSrc);
  if (!solidProg || !screenProg) return null;

  const sLoc = {
    pos: gl.getAttribLocation(solidProg, 'aPos'),
    col: gl.getAttribLocation(solidProg, 'aCol'),
    norm: gl.getAttribLocation(solidProg, 'aNorm'),
    yaw: gl.getUniformLocation(solidProg, 'uYaw'),
    pitch: gl.getUniformLocation(solidProg, 'uPitch'),
    camDist: gl.getUniformLocation(solidProg, 'uCamDist'),
    far: gl.getUniformLocation(solidProg, 'uFar'),
    aspect: gl.getUniformLocation(solidProg, 'uAspect'),
  };

  const scLoc = {
    pos: gl.getAttribLocation(screenProg, 'aPos'),
    uv: gl.getAttribLocation(screenProg, 'aUv'),
    yaw: gl.getUniformLocation(screenProg, 'uYaw'),
    pitch: gl.getUniformLocation(screenProg, 'uPitch'),
    camDist: gl.getUniformLocation(screenProg, 'uCamDist'),
    far: gl.getUniformLocation(screenProg, 'uFar'),
    aspect: gl.getUniformLocation(screenProg, 'uAspect'),
    pattern: gl.getUniformLocation(screenProg, 'uPattern'),
    phase: gl.getUniformLocation(screenProg, 'uPhase'),
    showGrid: gl.getUniformLocation(screenProg, 'uShowGrid'),
    isMag: gl.getUniformLocation(screenProg, 'uIsMag'),
    tileCount: gl.getUniformLocation(screenProg, 'uTileCount'),
    cabCount: gl.getUniformLocation(screenProg, 'uCabCount'),
    seamTile: gl.getUniformLocation(screenProg, 'uSeamTile'),
    seamCab: gl.getUniformLocation(screenProg, 'uSeamCab'),
  };

  const solidVbo = gl.createBuffer();
  const screenVbo = gl.createBuffer();

  function pushQuad(arr, p0, p1, p2, p3, col, n) {
    const c = [col[0] / 255, col[1] / 255, col[2] / 255];
    const verts = [p0, p1, p2, p0, p2, p3];
    for (const p of verts) arr.push(p[0], p[1], p[2], c[0], c[1], c[2], n[0], n[1], n[2]);
  }

  return {
    name: 'WebGL Z-Buffer',
    render(w, h, report, view, phase, blinkOn) {
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.04, 0.055, 0.09, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);

      const { boxes, bounds, screenQuad } = buildSceneData(report, view);
      const viewAspect = Math.max(0.35, w / Math.max(1, h));
      const autoDist = computeAutoFitCamDist(bounds, viewAspect, view.yaw, view.pitch, 1.24);
      const camDist = Math.max(1.2, autoDist / clamp(view.zoom || 1, 0.45, 3.0));
      const farPlane = Math.max(8.0, camDist * 2.5);
      const yawRad = (view.yaw * Math.PI) / 180;
      const pitchRad = (view.pitch * Math.PI) / 180;

      // 1) Draw solid chassis, MS tubes, SMPS, and RX cards
      const verts = [];
      for (const b of boxes) {
        const hx = b.sx * 0.5, hy = b.sy * 0.5, hz = b.sz * 0.5;
        const p = [
          [b.cx - hx, b.cy + hy, b.cz + hz],
          [b.cx + hx, b.cy + hy, b.cz + hz],
          [b.cx + hx, b.cy - hy, b.cz + hz],
          [b.cx - hx, b.cy - hy, b.cz + hz],
          [b.cx - hx, b.cy + hy, b.cz - hz],
          [b.cx + hx, b.cy + hy, b.cz - hz],
          [b.cx + hx, b.cy - hy, b.cz - hz],
          [b.cx - hx, b.cy - hy, b.cz - hz],
        ];
        pushQuad(verts, p[0], p[1], p[2], p[3], b.f, [0, 0, 1]);
        pushQuad(verts, p[5], p[4], p[7], p[6], b.tag === 'rx' && blinkOn ? [34, 197, 94] : b.b, [0, 0, -1]);
        pushQuad(verts, p[4], p[0], p[3], p[7], b.s, [-1, 0, 0]);
        pushQuad(verts, p[1], p[5], p[6], p[2], b.s, [1, 0, 0]);
        pushQuad(verts, p[4], p[5], p[1], p[0], b.t || b.s, [0, 1, 0]);
        pushQuad(verts, p[3], p[2], p[6], p[7], b.t || b.s, [0, -1, 0]);
      }

      const solidData = new Float32Array(verts);
      gl.useProgram(solidProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, solidVbo);
      gl.bufferData(gl.ARRAY_BUFFER, solidData, gl.DYNAMIC_DRAW);
      const stride = 9 * 4;
      gl.enableVertexAttribArray(sLoc.pos);
      gl.vertexAttribPointer(sLoc.pos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(sLoc.col);
      gl.vertexAttribPointer(sLoc.col, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(sLoc.norm);
      gl.vertexAttribPointer(sLoc.norm, 3, gl.FLOAT, false, stride, 6 * 4);
      gl.uniform1f(sLoc.yaw, yawRad);
      gl.uniform1f(sLoc.pitch, pitchRad);
      gl.uniform1f(sLoc.camDist, camDist);
      gl.uniform1f(sLoc.far, farPlane);
      gl.uniform1f(sLoc.aspect, viewAspect);
      gl.drawArrays(gl.TRIANGLES, 0, solidData.length / 9);

      // 2) Draw exact modCols × modRows LED display face in 1 GPU quad draw call
      if (screenQuad) {
        const hw = screenQuad.w * 0.5, hh = screenQuad.h * 0.5, z = screenQuad.cz;
        const scData = new Float32Array([
          screenQuad.cx - hw, screenQuad.cy + hh, z, 0, 0,
          screenQuad.cx + hw, screenQuad.cy + hh, z, 1, 0,
          screenQuad.cx + hw, screenQuad.cy - hh, z, 1, 1,
          screenQuad.cx - hw, screenQuad.cy + hh, z, 0, 0,
          screenQuad.cx + hw, screenQuad.cy - hh, z, 1, 1,
          screenQuad.cx - hw, screenQuad.cy - hh, z, 0, 1,
        ]);

        // Estimate on-screen cell pixel size so seams stay razor-sharp (never vanish or blob)
        const pxPerUnit = (h * 0.5 * FOV_SCALE) / Math.max(0.5, camDist);
        const cellWpx = Math.max(1.5, (screenQuad.w * pxPerUnit) / screenQuad.tileCols);
        const cellHpx = Math.max(1.5, (screenQuad.h * pxPerUnit) / screenQuad.tileRows);
        const seamTileX = clamp(1.1 / cellWpx, 0.032, 0.16);
        const seamTileY = clamp(1.1 / cellHpx, 0.042, 0.20);

        const cabWpx = Math.max(2.0, (screenQuad.w * pxPerUnit) / screenQuad.cabCols);
        const cabHpx = Math.max(2.0, (screenQuad.h * pxPerUnit) / screenQuad.cabRows);
        const seamCabX = clamp(1.8 / cabWpx, 0.012, 0.09);
        const seamCabY = clamp(1.8 / cabHpx, 0.012, 0.09);

        gl.useProgram(screenProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, screenVbo);
        gl.bufferData(gl.ARRAY_BUFFER, scData, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(scLoc.pos);
        gl.vertexAttribPointer(scLoc.pos, 3, gl.FLOAT, false, 5 * 4, 0);
        gl.enableVertexAttribArray(scLoc.uv);
        gl.vertexAttribPointer(scLoc.uv, 2, gl.FLOAT, false, 5 * 4, 3 * 4);
        gl.uniform1f(scLoc.yaw, yawRad);
        gl.uniform1f(scLoc.pitch, pitchRad);
        gl.uniform1f(scLoc.camDist, camDist);
        gl.uniform1f(scLoc.far, farPlane);
        gl.uniform1f(scLoc.aspect, viewAspect);
        gl.uniform1i(scLoc.pattern, PATTERN_IDS[view.pattern] ?? 0);
        gl.uniform1f(scLoc.phase, phase);
        gl.uniform1f(scLoc.showGrid, view.showGrid ? 1.0 : 0.0);
        gl.uniform1f(scLoc.isMag, screenQuad.isMagnetic ? 1.0 : 0.0);
        gl.uniform2f(scLoc.tileCount, screenQuad.tileCols, screenQuad.tileRows);
        gl.uniform2f(scLoc.cabCount, screenQuad.cabCols, screenQuad.cabRows);
        gl.uniform2f(scLoc.seamTile, seamTileX, seamTileY);
        gl.uniform2f(scLoc.seamCab, seamCabX, seamCabY);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
    },
  };
}

export function mount3DViewport(canvas, getReport, getView, onBadge, onAngles) {
  let glRenderer = null;
  const useCanvasFallback = Boolean(getView().forceFallback);

  if (!useCanvasFallback) {
    try {
      glRenderer = createWebGLRenderer(canvas);
    } catch {
      glRenderer = null;
    }
  }
  const activeEngine = glRenderer && !useCanvasFallback ? 'webgl' : 'canvas2d';
  if (onBadge) onBadge(activeEngine === 'webgl' ? 'WebGL GPU Grid' : 'Canvas 3D Fallback');

  const ctx2d = activeEngine === 'canvas2d' ? canvas.getContext('2d') : null;
  let rafId = 0;
  let disposed = false;
  let lastTs = performance.now();
  let phase = 0;
  let lastAngleEmit = 0;

  function frame(ts) {
    if (disposed) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    phase += dt * 1.4;
    const blinkOn = (ts % 950) < 430;
    const view = getView();
    if (view.autoRotate) {
      view.yaw = (view.yaw + dt * 28) % 360;
    }
    if (onAngles && ts - lastAngleEmit > 120) {
      lastAngleEmit = ts;
      onAngles(view.yaw, view.pitch);
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(100, Math.round(rect.width * dpr));
    const h = Math.max(100, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const report = getReport();
    if (activeEngine === 'webgl' && glRenderer) {
      glRenderer.render(w, h, report, view, phase, blinkOn);
    } else if (ctx2d) {
      renderCanvas2D(ctx2d, w, h, report, view, phase, blinkOn);
    }

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);
  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
  };
}

export function renderSnapshotDataUrl(report, view, width = 640, height = 380) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  renderCanvas2D(ctx, width, height, report, {
    subject: view.subject || 'FULL_WALL',
    pattern: view.pattern || 'SHOWREEL',
    yaw: view.yaw ?? -32,
    pitch: view.pitch ?? 16,
    zoom: view.zoom ?? 1.0,
    showGrid: view.showGrid !== false,
    exploded: Boolean(view.exploded),
  }, 0.35, true);
  return c.toDataURL('image/png');
}
