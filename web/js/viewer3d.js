// LED WallPro — Zero-Dependency WebGL 3D Engine with Automatic Canvas 2D Fallback
// Works 100% offline on GitHub Pages without external Three.js / CDN scripts.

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

export function buildSceneGeometry(report, view) {
  const isOutdoor = report.env === 'OUTDOOR';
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
  const cabCols = clamp(report.cabinet?.cabCols || 4, 1, 8);
  const cabRows = clamp(report.cabinet?.cabRows || 3, 1, 6);
  const modsPerCabW = clamp(Math.round((report.cabinet?.spec?.w || 960) / Math.max(1, report.modW || 320)), 1, 6);
  const modsPerCabH = clamp(Math.round((report.cabinet?.spec?.h || 960) / Math.max(1, report.modH || 160)), 1, 6);

  if (view.subject === 'FULL_WALL') {
    const aspect = clamp((report.exactWm || 3.84) / Math.max(0.2, report.exactHm || 2.88), 0.45, 3.0);
    const wallW = aspect >= 1 ? 2.55 : 2.0 * aspect;
    const wallH = wallW / aspect;
    const isMag = Boolean(report.isMagneticFrame);
    const wallD = isMag
      ? 0.055
      : clamp(((report.cabinet?.spec?.d || 100) / 1000) * 2.2, 0.14, 0.34);

    // Structural rear rails & stanchions
    const strutZ = isMag
      ? (-wallD * 0.5 - 0.065 - exp * 0.45)
      : (-wallD * 0.5 - 0.14 - exp * 0.55);
    const railCount = isMag ? clamp(report.modRows || cabRows, 2, 8) : Math.min(3, cabRows);
    for (let r = 0; r <= railCount; r++) {
      const t = railCount === 0 ? 0.5 : r / railCount;
      const ry = -wallH * 0.44 + t * (wallH * 0.88);
      boxes.push({ cx: 0, cy: ry, cz: strutZ, sx: wallW * 1.03, sy: isMag ? 0.04 : 0.055, sz: isMag ? 0.04 : 0.055, f: structCol, b: structCol, s: frameSide, tag: '' });
    }
    const vCount = Math.max(2, Math.min(isMag ? 5 : 4, cabCols));
    for (let c = 0; c < vCount; c++) {
      const t = c / (vCount - 1);
      const cx = -wallW * 0.46 + t * (wallW * 0.92);
      boxes.push({ cx, cy: 0, cz: strutZ - 0.04, sx: isMag ? 0.042 : 0.055, sy: wallH * 1.06, sz: isMag ? 0.045 : 0.06, f: structCol, b: structCol, s: frameSide, tag: '' });
    }

    const cw = wallW / cabCols;
    const ch = wallH / cabRows;
    for (let r = 0; r < cabRows; r++) {
      for (let c = 0; c < cabCols; c++) {
        const cx = -wallW * 0.5 + (c + 0.5) * cw;
        const cy = wallH * 0.5 - (r + 0.5) * ch;
        if (!isMag) {
          boxes.push({
            cx, cy, cz: 0,
            sx: cw - 0.014, sy: ch - 0.014, sz: wallD,
            f: darkFace, b: frameMetal, s: frameSide, t: frameTrim,
            stroke: cyan, tag: 'cab_body',
          });
        } else {
          // Thin ferromagnetic module backing plate with magnetic corner standoffs
          boxes.push({
            cx, cy, cz: 0,
            sx: cw - 0.01, sy: ch - 0.01, sz: wallD,
            f: darkFace, b: frameSide, s: frameMetal, t: frameTrim,
            tag: 'cab_body',
          });
        }
        // Rear SMPS + RX card
        boxes.push({
          cx: cx - cw * 0.16, cy: cy + ch * 0.05, cz: -wallD * 0.5 - 0.024 - exp * 0.28,
          sx: cw * (isMag ? 0.30 : 0.36), sy: ch * (isMag ? 0.38 : 0.46), sz: 0.03,
          f: smpsSilver, b: smpsSilver, s: smpsDark, tag: 'smps',
        });
        boxes.push({
          cx: cx + cw * 0.20, cy: cy - ch * 0.05, cz: -wallD * 0.5 - 0.024 - exp * 0.28,
          sx: cw * (isMag ? 0.24 : 0.28), sy: ch * (isMag ? 0.28 : 0.34), sz: 0.028,
          f: rxGreen, b: rxGreen, s: hexToRgb('#064E3B'), tag: 'rx',
        });
      }
    }

    // Front illuminated display plane cleanly offset forward (+Z is camera side in WebGL right-handed coords)
    boxes.push({
      cx: 0, cy: 0, cz: wallD * 0.5 + 0.022 + exp * 0.52,
      sx: wallW - 0.018, sy: wallH - 0.018, sz: 0.016,
      f: darkFace, b: frameSide, s: frameSide, tag: 'screen',
      gridCabCols: isMag ? clamp(report.modCols || cabCols, 1, 16) : cabCols,
      gridCabRows: isMag ? clamp(report.modRows || cabRows, 1, 12) : cabRows,
      gridTileCols: isMag ? clamp(report.modCols || cabCols, 1, 24) : clamp(cabCols * modsPerCabW, 1, 24),
      gridTileRows: isMag ? clamp(report.modRows || cabRows, 1, 24) : clamp(cabRows * modsPerCabH, 1, 24),
    });
  } else if (view.subject === 'CABINET') {
    const aspect = clamp((report.cabinet?.spec?.w || 960) / Math.max(100, report.cabinet?.spec?.h || 960), 0.48, 1.85);
    const cabW = aspect >= 1 ? 1.95 : 1.95 * aspect;
    const cabH = cabW / aspect;
    const cabD = clamp((report.cabinet?.spec?.d || 110) / 260, 0.28, 0.62);

    boxes.push({ cx: 0, cy: 0, cz: 0, sx: cabW, sy: cabH, sz: cabD, f: darkFace, b: frameMetal, s: frameSide, t: frameTrim, tag: 'cab_body' });

    // Side amber quick-lock latches & top rigging pins
    [-cabH * 0.28, cabH * 0.28].forEach((ly) => {
      boxes.push({ cx: -cabW * 0.5 - 0.032, cy: ly, cz: 0, sx: 0.064, sy: 0.16, sz: cabD * 0.38, f: amber, b: amber, s: amber, tag: '' });
      boxes.push({ cx: cabW * 0.5 + 0.032, cy: ly, cz: 0, sx: 0.064, sy: 0.16, sz: cabD * 0.38, f: amber, b: amber, s: amber, tag: '' });
    });
    boxes.push({ cx: -cabW * 0.28, cy: cabH * 0.5 + 0.035, cz: 0, sx: 0.16, sy: 0.07, sz: 0.09, f: structCol, b: structCol, s: frameSide, tag: '' });
    boxes.push({ cx: cabW * 0.28, cy: cabH * 0.5 + 0.035, cz: 0, sx: 0.16, sy: 0.07, sz: 0.09, f: structCol, b: structCol, s: frameSide, tag: '' });

    // Front module array plane
    boxes.push({
      cx: 0, cy: 0, cz: cabD * 0.5 + 0.028 + exp * 0.55,
      sx: cabW * 0.96, sy: cabH * 0.96, sz: 0.03,
      f: darkFace, b: pcbGreen, s: frameSide, tag: 'screen',
      gridCabCols: 1, gridCabRows: 1,
      gridTileCols: modsPerCabW, gridTileRows: modsPerCabH,
    });

    // Rear electronics (exploded backward)
    const ez = -cabD * 0.5 - 0.05 - exp * 0.55;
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
  } else {
    // MODULE view
    const aspect = clamp((report.modW || 320) / Math.max(40, report.modH || 160), 0.85, 2.2);
    const modW = 2.2;
    const modH = modW / aspect;
    const modD = isOutdoor ? 0.16 : 0.11;

    boxes.push({ cx: 0, cy: 0, cz: 0, sx: modW, sy: modH, sz: 0.055, f: darkFace, b: pcbGreen, s: hexToRgb('#14532D'), tag: '' });
    boxes.push({
      cx: 0, cy: 0, cz: modD * 0.48 + exp * 0.45,
      sx: modW * 1.01, sy: modH * 1.01, sz: isOutdoor ? 0.068 : 0.036,
      f: darkFace, b: frameSide, s: darkFace, tag: 'screen',
      gridCabCols: 1, gridCabRows: 1, gridTileCols: 4, gridTileRows: 2,
    });
    // HUB75E headers & red 5V power header
    boxes.push({ cx: -modW * 0.28, cy: 0, cz: -0.062 - exp * 0.26, sx: 0.14, sy: 0.36, sz: 0.08, f: frameSide, b: amber, s: darkFace, tag: 'hub75' });
    boxes.push({ cx: modW * 0.28, cy: 0, cz: -0.062 - exp * 0.26, sx: 0.14, sy: 0.36, sz: 0.08, f: frameSide, b: amber, s: darkFace, tag: 'hub75' });
    boxes.push({ cx: 0, cy: modH * 0.27, cz: -0.062 - exp * 0.26, sx: 0.26, sy: 0.12, sz: 0.075, f: red, b: red, s: hexToRgb('#991B1B'), tag: '' });
    // Corner magnet posts
    [[-0.42, -0.36], [0.42, -0.36], [-0.42, 0.36], [0.42, 0.36]].forEach(([px, py]) => {
      boxes.push({ cx: px * modW, cy: py * modH, cz: -0.07 - exp * 0.42, sx: 0.09, sy: 0.09, sz: 0.095, f: smpsSilver, b: smpsSilver, s: smpsDark, tag: '' });
    });
  }

  return boxes;
}

function sampleScreenColor(pattern, u, v, phase) {
  if (pattern === 'POWER_OFF') return [18, 25, 36];
  if (pattern === 'PURE_WHITE') return [236, 242, 249];
  if (pattern === 'COLOR_BARS') {
    const bars = ['#E2E8F0', '#FACC15', '#06B6D4', '#22C55E', '#D946EF', '#EF4444', '#2563EB'];
    return hexToRgb(bars[clamp(Math.floor(u * 7), 0, 6)]);
  }
  if (pattern === 'CYAN_GRID') {
    const major = (u * 8) % 1 < 0.09 || (v * 6) % 1 < 0.11;
    const ctr = Math.abs(u - 0.5) < 0.02 || Math.abs(v - 0.5) < 0.025;
    if (ctr) return [255, 176, 32];
    if (major) return [0, 209, 255];
    return [11, 28, 43];
  }
  // SHOWREEL studio wave
  const wave = Math.sin(u * 5.2 + phase * 1.1) * 0.5 + 0.5;
  const vert = Math.cos(v * 4.0 - phase * 0.7) * 0.5 + 0.5;
  return [
    Math.round(12 + wave * 68 + (1 - v) * 34),
    Math.round(70 + vert * 138),
    Math.round(148 + (1 - wave) * 102),
  ];
}

// ── CANVAS 2D PERSPECTIVE FALLBACK ENGINE ──────────────────────────────────
function renderCanvas2D(ctx, w, h, report, view, phase, blinkOn) {
  // Background radial gradient
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, '#182235');
  grad.addColorStop(0.65, '#0A0E17');
  grad.addColorStop(1, '#05070B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Studio floor perspective grid
  const horizonY = h * 0.68;
  ctx.strokeStyle = 'rgba(0, 209, 255, 0.14)';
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

  const boxes = buildSceneGeometry(report, view);
  const scale = Math.min(w, h) * 0.26 * clamp(view.zoom || 1, 0.6, 2.2);
  const camDist = 5.4;
  const project = (p) => {
    const zp = Math.max(1.1, camDist - p[2]);
    const f = (scale * camDist) / zp;
    return [w * 0.5 + p[0] * f, h * 0.5 - p[1] * f];
  };

  const quads = [];
  for (const b of boxes) {
    const hx = b.sx * 0.5, hy = b.sy * 0.5, hz = b.sz * 0.5;
    const corners = [
      [b.cx - hx, b.cy + hy, b.cz + hz], // 0 FTL
      [b.cx + hx, b.cy + hy, b.cz + hz], // 1 FTR
      [b.cx + hx, b.cy - hy, b.cz + hz], // 2 FBR
      [b.cx - hx, b.cy - hy, b.cz + hz], // 3 FBL
      [b.cx - hx, b.cy + hy, b.cz - hz], // 4 BTL
      [b.cx + hx, b.cy + hy, b.cz - hz], // 5 BTR
      [b.cx + hx, b.cy - hy, b.cz - hz], // 6 BBR
      [b.cx - hx, b.cy - hy, b.cz - hz], // 7 BBL
    ];
    const rot = corners.map((c) => rotateVec(c, view.yaw, view.pitch));
    const prj = rot.map(project);

    const faces = [
      { idx: [0, 1, 2, 3], col: b.f, tag: b.tag },           // Front (+Z)
      { idx: [5, 4, 7, 6], col: b.b, tag: b.tag === 'cab_body' ? 'cab_back' : b.tag }, // Back (-Z)
      { idx: [4, 0, 3, 7], col: b.s, tag: '' },              // Left (-X)
      { idx: [1, 5, 6, 2], col: b.s, tag: '' },              // Right (+X)
      { idx: [4, 5, 1, 0], col: b.t || b.s, tag: '' },       // Top (+Y)
      { idx: [3, 2, 6, 7], col: b.t || b.s, tag: '' },       // Bottom (-Y)
    ];

    for (const fc of faces) {
      const p0 = rot[fc.idx[0]], p1 = rot[fc.idx[1]], p2 = rot[fc.idx[2]], p3 = rot[fc.idx[3]];
      const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      // CCW winding in Y-up, +Z-toward-camera yields outward normal via e2 x e1? Test front: e1=(2,0,0), e2=(2,-2,0) => e2 x e1 = (0,0,4) -> +Z!
      const n = norm3(cross3(e2, e1));
      if (n[2] < -0.05) continue;
      const depth = (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
      const shade = clamp(0.56 + Math.max(0, dot3(n, LIGHT_DIR)) * 0.44, 0.45, 1.05);
      quads.push({
        pts: fc.idx.map((i) => prj[i]),
        depth, col: fc.col, shade, tag: fc.tag, box: b,
      });
    }
  }

  quads.sort((a, b) => a.depth - b.depth); // farthest (-Z) to nearest (+Z)

  const bilerp = (pts, u, v) => [
    pts[0][0] + (pts[1][0] - pts[0][0]) * u + ((pts[3][0] + (pts[2][0] - pts[3][0]) * u) - (pts[0][0] + (pts[1][0] - pts[0][0]) * u)) * v,
    pts[0][1] + (pts[1][1] - pts[0][1]) * u + ((pts[3][1] + (pts[2][1] - pts[3][1]) * u) - (pts[0][1] + (pts[1][1] - pts[0][1]) * u)) * v,
  ];

  for (const q of quads) {
    ctx.beginPath();
    ctx.moveTo(q.pts[0][0], q.pts[0][1]);
    ctx.lineTo(q.pts[1][0], q.pts[1][1]);
    ctx.lineTo(q.pts[2][0], q.pts[2][1]);
    ctx.lineTo(q.pts[3][0], q.pts[3][1]);
    ctx.closePath();
    ctx.fillStyle = rgbCss(q.col, q.shade);
    ctx.fill();

    // Illuminated LED pixel matrix & crisp cabinet/tile grid overlay
    if (q.tag === 'screen') {
      const cols = view.subject === 'FULL_WALL' ? 20 : view.subject === 'CABINET' ? 16 : 14;
      const rows = view.subject === 'FULL_WALL' ? 12 : view.subject === 'CABINET' ? 12 : 8;
      const gap = view.pattern === 'POWER_OFF' ? 0.14 : 0.08;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const u0 = (c + gap) / cols, u1 = (c + 1 - gap) / cols;
          const v0 = (r + gap) / rows, v1 = (r + 1 - gap) / rows;
          const col = sampleScreenColor(view.pattern, (u0 + u1) * 0.5, (v0 + v1) * 0.5, phase);
          const a = bilerp(q.pts, u0, v0), b = bilerp(q.pts, u1, v0);
          const d = bilerp(q.pts, u1, v1), e = bilerp(q.pts, u0, v1);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
          ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]);
          ctx.closePath();
          ctx.fillStyle = rgbCss(col, 0.78 + q.shade * 0.24);
          ctx.fill();
        }
      }

      if (view.showGrid) {
        const tCols = q.box.gridTileCols || 1;
        const tRows = q.box.gridTileRows || 1;
        ctx.strokeStyle = view.pattern === 'PURE_WHITE' ? 'rgba(15,23,42,0.32)' : 'rgba(125,211,252,0.42)';
        ctx.lineWidth = 1;
        for (let c = 1; c < tCols; c++) {
          const p0 = bilerp(q.pts, c / tCols, 0), p1 = bilerp(q.pts, c / tCols, 1);
          ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
        }
        for (let r = 1; r < tRows; r++) {
          const p0 = bilerp(q.pts, 0, r / tRows), p1 = bilerp(q.pts, 1, r / tRows);
          ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
        }
        const cCols = q.box.gridCabCols || 1;
        const cRows = q.box.gridCabRows || 1;
        if (cCols > 1 || cRows > 1) {
          for (let c = 1; c < cCols; c++) {
            const p0 = bilerp(q.pts, c / cCols, 0), p1 = bilerp(q.pts, c / cCols, 1);
            ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
            ctx.strokeStyle = 'rgba(0,209,255,0.82)'; ctx.lineWidth = 1.25;
            ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
          }
          for (let r = 1; r < cRows; r++) {
            const p0 = bilerp(q.pts, 0, r / cRows), p1 = bilerp(q.pts, 1, r / cRows);
            ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
            ctx.strokeStyle = 'rgba(0,209,255,0.82)'; ctx.lineWidth = 1.25;
            ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
          }
        }
      }
    } else if (q.tag === 'rx') {
      const led = bilerp(q.pts, 0.78, 0.22);
      ctx.beginPath(); ctx.arc(led[0], led[1], 3.5, 0, Math.PI * 2);
      ctx.fillStyle = blinkOn ? '#22C55E' : '#064E3B';
      ctx.fill();
    } else if (q.tag === 'smps') {
      ctx.strokeStyle = 'rgba(30,41,59,0.7)'; ctx.lineWidth = 1.1;
      for (let i = 1; i <= 4; i++) {
        const p0 = bilerp(q.pts, 0.16, i * 0.18), p1 = bilerp(q.pts, 0.84, i * 0.18);
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
    }

    ctx.strokeStyle = q.tag === 'screen' ? 'rgba(0,209,255,0.82)' : 'rgba(71,85,105,0.75)';
    ctx.lineWidth = q.tag === 'screen' ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(q.pts[0][0], q.pts[0][1]);
    ctx.lineTo(q.pts[1][0], q.pts[1][1]);
    ctx.lineTo(q.pts[2][0], q.pts[2][1]);
    ctx.lineTo(q.pts[3][0], q.pts[3][1]);
    ctx.closePath();
    ctx.stroke();
  }
}

// ── REAL HARDWARE WEBGL Z-BUFFER RENDERER ──────────────────────────────────
function createWebGLRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
    || canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return null;

  const vsSrc = `
    attribute vec3 aPos;
    attribute vec3 aCol;
    attribute vec3 aNorm;
    uniform float uYaw;
    uniform float uPitch;
    uniform float uZoom;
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

      float camDist = 5.2 / uZoom;
      float zView = camDist - z2;
      float fov = 1.65;
      gl_Position = vec4((x1 * fov) / (uAspect * zView), (y2 * fov) / zView, -z2 / 8.0, 1.0);
      vCol = aCol;
      vNorm = normalize(vec3(nx1, ny2, nz2));
    }
  `;
  const fsSrc = `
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

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  }
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  const loc = {
    pos: gl.getAttribLocation(prog, 'aPos'),
    col: gl.getAttribLocation(prog, 'aCol'),
    norm: gl.getAttribLocation(prog, 'aNorm'),
    yaw: gl.getUniformLocation(prog, 'uYaw'),
    pitch: gl.getUniformLocation(prog, 'uPitch'),
    zoom: gl.getUniformLocation(prog, 'uZoom'),
    aspect: gl.getUniformLocation(prog, 'uAspect'),
  };
  const vbo = gl.createBuffer();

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

      const verts = [];
      const boxes = buildSceneGeometry(report, view);
      const bilerp3 = (p0, p1, p2, p3, u, v) => [
        p0[0] + (p1[0] - p0[0]) * u + ((p3[0] + (p2[0] - p3[0]) * u) - (p0[0] + (p1[0] - p0[0]) * u)) * v,
        p0[1] + (p1[1] - p0[1]) * u + ((p3[1] + (p2[1] - p3[1]) * u) - (p0[1] + (p1[1] - p0[1]) * u)) * v,
        p0[2] + (p1[2] - p0[2]) * u + ((p3[2] + (p2[2] - p3[2]) * u) - (p0[2] + (p1[2] - p0[2]) * u)) * v,
      ];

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

        if (b.tag === 'screen') {
          // Slightly raised front pixel matrix + cabinet/tile seam bars in Z-buffer
          const zOff = 0.008;
          const sp0 = [p[0][0], p[0][1], p[0][2] + zOff];
          const sp1 = [p[1][0], p[1][1], p[1][2] + zOff];
          const sp2 = [p[2][0], p[2][1], p[2][2] + zOff];
          const sp3 = [p[3][0], p[3][1], p[3][2] + zOff];
          const cols = view.subject === 'FULL_WALL' ? 20 : view.subject === 'CABINET' ? 16 : 14;
          const rows = view.subject === 'FULL_WALL' ? 12 : view.subject === 'CABINET' ? 12 : 8;
          const gap = view.pattern === 'POWER_OFF' ? 0.12 : 0.07;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const u0 = (c + gap) / cols, u1 = (c + 1 - gap) / cols;
              const v0 = (r + gap) / rows, v1 = (r + 1 - gap) / rows;
              const col = sampleScreenColor(view.pattern, (u0 + u1) * 0.5, (v0 + v1) * 0.5, phase);
              pushQuad(
                verts,
                bilerp3(sp0, sp1, sp2, sp3, u0, v0),
                bilerp3(sp0, sp1, sp2, sp3, u1, v0),
                bilerp3(sp0, sp1, sp2, sp3, u1, v1),
                bilerp3(sp0, sp1, sp2, sp3, u0, v1),
                col,
                [0, 0, 1],
              );
            }
          }

          if (view.showGrid) {
            const zGrid = zOff + 0.006;
            const gp0 = [p[0][0], p[0][1], p[0][2] + zGrid];
            const gp1 = [p[1][0], p[1][1], p[1][2] + zGrid];
            const gp2 = [p[2][0], p[2][1], p[2][2] + zGrid];
            const gp3 = [p[3][0], p[3][1], p[3][2] + zGrid];
            const tileCol = view.pattern === 'PURE_WHITE' ? [30, 41, 59] : [125, 211, 252];
            const tCols = b.gridTileCols || 1, tRows = b.gridTileRows || 1;
            const tw = 0.0045;
            for (let c = 1; c < tCols; c++) {
              const u = c / tCols;
              pushQuad(verts, bilerp3(gp0, gp1, gp2, gp3, u - tw, 0), bilerp3(gp0, gp1, gp2, gp3, u + tw, 0), bilerp3(gp0, gp1, gp2, gp3, u + tw, 1), bilerp3(gp0, gp1, gp2, gp3, u - tw, 1), tileCol, [0, 0, 1]);
            }
            for (let r = 1; r < tRows; r++) {
              const v = r / tRows;
              pushQuad(verts, bilerp3(gp0, gp1, gp2, gp3, 0, v - tw), bilerp3(gp0, gp1, gp2, gp3, 1, v - tw), bilerp3(gp0, gp1, gp2, gp3, 1, v + tw), bilerp3(gp0, gp1, gp2, gp3, 0, v + tw), tileCol, [0, 0, 1]);
            }
            const cCols = b.gridCabCols || 1, cRows = b.gridCabRows || 1;
            if (cCols > 1 || cRows > 1) {
              const sw = 0.017;
              const cw = 0.008;
              const shadowCol = [5, 8, 14];
              const cabCol = view.pattern === 'PURE_WHITE' ? [2, 132, 199] : [0, 209, 255];
              const zShadow = zGrid + 0.0025;
              const sp_0 = [p[0][0], p[0][1], p[0][2] + zShadow];
              const sp_1 = [p[1][0], p[1][1], p[1][2] + zShadow];
              const sp_2 = [p[2][0], p[2][1], p[2][2] + zShadow];
              const sp_3 = [p[3][0], p[3][1], p[3][2] + zShadow];
              const zCab = zGrid + 0.0055;
              const cp0 = [p[0][0], p[0][1], p[0][2] + zCab];
              const cp1 = [p[1][0], p[1][1], p[1][2] + zCab];
              const cp2 = [p[2][0], p[2][1], p[2][2] + zCab];
              const cp3 = [p[3][0], p[3][1], p[3][2] + zCab];
              for (let c = 1; c < cCols; c++) {
                const u = c / cCols;
                pushQuad(verts, bilerp3(sp_0, sp_1, sp_2, sp_3, u - sw, 0), bilerp3(sp_0, sp_1, sp_2, sp_3, u + sw, 0), bilerp3(sp_0, sp_1, sp_2, sp_3, u + sw, 1), bilerp3(sp_0, sp_1, sp_2, sp_3, u - sw, 1), shadowCol, [0, 0, 1]);
                pushQuad(verts, bilerp3(cp0, cp1, cp2, cp3, u - cw, 0), bilerp3(cp0, cp1, cp2, cp3, u + cw, 0), bilerp3(cp0, cp1, cp2, cp3, u + cw, 1), bilerp3(cp0, cp1, cp2, cp3, u - cw, 1), cabCol, [0, 0, 1]);
              }
              for (let r = 1; r < cRows; r++) {
                const v = r / cRows;
                pushQuad(verts, bilerp3(sp_0, sp_1, sp_2, sp_3, 0, v - sw), bilerp3(sp_0, sp_1, sp_2, sp_3, 1, v - sw), bilerp3(sp_0, sp_1, sp_2, sp_3, 1, v + sw), bilerp3(sp_0, sp_1, sp_2, sp_3, 0, v + sw), shadowCol, [0, 0, 1]);
                pushQuad(verts, bilerp3(cp0, cp1, cp2, cp3, 0, v - cw), bilerp3(cp0, cp1, cp2, cp3, 1, v - cw), bilerp3(cp0, cp1, cp2, cp3, 1, v + cw), bilerp3(cp0, cp1, cp2, cp3, 0, v + cw), cabCol, [0, 0, 1]);
              }
            }
          }
        }
      }

      const data = new Float32Array(verts);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);

      const stride = 9 * 4;
      gl.enableVertexAttribArray(loc.pos);
      gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(loc.col);
      gl.vertexAttribPointer(loc.col, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(loc.norm);
      gl.vertexAttribPointer(loc.norm, 3, gl.FLOAT, false, stride, 6 * 4);

      gl.uniform1f(loc.yaw, (view.yaw * Math.PI) / 180);
      gl.uniform1f(loc.pitch, (view.pitch * Math.PI) / 180);
      gl.uniform1f(loc.zoom, clamp(view.zoom || 1, 0.55, 2.2));
      gl.uniform1f(loc.aspect, Math.max(0.5, w / Math.max(1, h)));

      gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    },
  };
}

export function mount3DViewport(canvas, getReport, getView, onBadge, onAngles) {
  let glRenderer = null;
  let useCanvasFallback = Boolean(getView().forceFallback);

  if (!useCanvasFallback) {
    try {
      glRenderer = createWebGLRenderer(canvas);
    } catch {
      glRenderer = null;
    }
  }
  const activeEngine = glRenderer && !useCanvasFallback ? 'webgl' : 'canvas2d';
  if (onBadge) onBadge(activeEngine === 'webgl' ? 'WebGL Z-Buffer' : 'Canvas 3D Fallback');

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
