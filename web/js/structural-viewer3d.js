// LED WallPro — Zero-Dependency Interactive 3D CAD / Blueprint Structural Viewer
// Renders dynamic Pole/Unipole, Wall Mounted, and Hanging/Truss Rigging geometry
// with OrbitControls, dimension callouts, legend badge, PNG export, and PDF snapshots.

const FONT_SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const VIEW_PRESETS = Object.freeze({
  ISO: { yaw: -34, pitch: 17, zoom: 1.0, label: 'ISOMETRIC 3D' },
  FRONT: { yaw: 0, pitch: 0, zoom: 1.02, label: 'FRONT VIEW' },
  SIDE: { yaw: -88, pitch: 3, zoom: 1.04, label: 'SIDE VIEW' },
});

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function f1(v) {
  return (Number.isFinite(v) ? v : 0).toFixed(1);
}

function f2(v) {
  return (Number.isFinite(v) ? v : 0).toFixed(2);
}

export function parsePitDimsFt(pitStr) {
  const nums = String(pitStr || '').match(/[\d.]+/g);
  if (nums && nums.length >= 3) {
    return [
      clamp(Number(nums[0]) || 6, 3, 20),
      clamp(Number(nums[1]) || 6, 3, 20),
      clamp(Number(nums[2]) || 7, 3, 18),
    ];
  }
  return [6, 6, 7];
}

export function parsePoleDiaFt(diaStr) {
  const m = String(diaStr || '').match(/(\d+(?:\.\d+)?)\s*mm/i);
  if (m) return clamp((Number(m[1]) / 304.8), 0.55, 3.0);
  const inchM = String(diaStr || '').match(/(\d+(?:\.\d+)?)\s*"/);
  if (inchM) return clamp((Number(inchM[1]) / 12), 0.55, 3.0);
  return 1.05;
}

function rotatePoint(p, yawDeg, pitchDeg) {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = p[0] * cy + p[2] * sy;
  const z1 = -p[0] * sy + p[2] * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = p[1] * cp - z1 * sp;
  const z2 = p[1] * sp + z1 * cp;
  return [x1, y2, z2];
}

function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

const LIGHT = norm3([0.42, 0.58, 0.70]);

function createCamera(bounds, viewW, viewH, viewState) {
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cy = (bounds.minY + bounds.maxY) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;
  const hx = Math.max(0.5, (bounds.maxX - bounds.minX) * 0.5);
  const hy = Math.max(0.5, (bounds.maxY - bounds.minY) * 0.5);
  const hz = Math.max(0.5, (bounds.maxZ - bounds.minZ) * 0.5);

  const fovScale = 1.65;
  const aspect = Math.max(0.5, viewW / Math.max(1, viewH));
  const padding = viewState.padding || 1.30;
  let camDist = 12;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const r = rotatePoint([sx * hx, sy * hy, sz * hz], viewState.yaw, viewState.pitch);
        const needY = Math.abs(r[1]) * padding * fovScale + r[2];
        const needX = (Math.abs(r[0]) * padding * fovScale) / aspect + r[2];
        if (needY > camDist) camDist = needY;
        if (needX > camDist) camDist = needX;
      }
    }
  }
  camDist = Math.max(4, camDist / clamp(viewState.zoom || 1, 0.5, 3.0));
  const focal = (Math.min(viewW, viewH) * 0.5) * fovScale;
  const shiftY = viewState.shiftY || -8;

  return {
    cx,
    cy,
    cz,
    camDist,
    focal,
    yaw: viewState.yaw,
    pitch: viewState.pitch,
    project(pt) {
      const shifted = [pt[0] - cx, pt[1] - cy, pt[2] - cz];
      const r = rotatePoint(shifted, viewState.yaw, viewState.pitch);
      const z = camDist - r[2];
      const safeZ = Math.max(0.5, z);
      const s = focal / safeZ;
      return {
        x: viewW * 0.5 + r[0] * s,
        y: viewH * 0.5 + shiftY - r[1] * s,
        z: r[2],
        depth: safeZ,
        s,
      };
    },
    projectNorm(dir) {
      return rotatePoint(dir, viewState.yaw, viewState.pitch);
    },
  };
}

function makeBoxFaces(x0, y0, z0, x1, y1, z1, opts = {}) {
  const v = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], // back (z0)
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], // front (z1)
  ];
  const quads = [
    { idx: [4, 5, 6, 7], n: [0, 0, 1], face: 'front' },
    { idx: [1, 0, 3, 2], n: [0, 0, -1], face: 'back' },
    { idx: [5, 1, 2, 6], n: [1, 0, 0], face: 'right' },
    { idx: [0, 4, 7, 3], n: [-1, 0, 0], face: 'left' },
    { idx: [7, 6, 2, 3], n: [0, 1, 0], face: 'top' },
    { idx: [0, 1, 5, 4], n: [0, -1, 0], face: 'bottom' },
  ];
  return quads.map((q) => ({
    pts: q.idx.map((i) => v[i]),
    n: q.n,
    face: q.face,
    fill: opts.fill || 'rgba(30, 58, 95, 0.9)',
    stroke: opts.stroke || 'rgba(56, 189, 248, 0.55)',
    lineWidth: opts.lineWidth ?? 0.9,
    alpha: opts.alpha ?? 1,
    dashed: Boolean(opts.dashed),
    hatch: Boolean(opts.hatch),
    bias: opts.bias ?? 0,
    noShade: Boolean(opts.noShade),
  }));
}

function makeCylinderFaces(cx, cz, y0, y1, radius, segs = 12, opts = {}) {
  const faces = [];
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const x0 = cx + Math.cos(a0) * radius;
    const z0 = cz + Math.sin(a0) * radius;
    const x1 = cx + Math.cos(a1) * radius;
    const z1 = cz + Math.sin(a1) * radius;
    faces.push({
      pts: [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]],
      n: [Math.cos(am), 0, Math.sin(am)],
      fill: opts.fill || '#475569',
      stroke: opts.stroke || 'rgba(148, 163, 184, 0.35)',
      lineWidth: opts.lineWidth ?? 0.55,
      alpha: opts.alpha ?? 1,
      bias: opts.bias ?? 0,
    });
  }
  return faces;
}

function shadeRgba(colorStr, factor, alphaOverride) {
  if (colorStr.startsWith('#')) {
    const n = parseInt(colorStr.slice(1), 16);
    const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
    const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
    const b = clamp(Math.round((n & 255) * factor), 0, 255);
    const a = alphaOverride ?? 1;
    return `rgba(${r},${g},${b},${a})`;
  }
  return colorStr;
}

function drawBlueprintBackground(ctx, w, h) {
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  grad.addColorStop(0, '#0C1C34');
  grad.addColorStop(0.55, '#071224');
  grad.addColorStop(1, '#040914');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Minor CAD blueprint grid
  const minor = 18;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let x = 0; x <= w; x += minor) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = 0; y <= h; y += minor) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  // Major CAD grid
  const major = 90;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let x = 0; x <= w; x += major) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = 0; y <= h; y += major) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  // Outer blueprint frame corners
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, w - 17, h - 17);
}

function drawDimLine(ctx, p1, p2, label, color = '#38BDF8', offsetPx = 0) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 16) return;
  const nx = -dy / len;
  const ny = dx / len;
  const ax = p1.x + nx * offsetPx;
  const ay = p1.y + ny * offsetPx;
  const bx = p2.x + nx * offsetPx;
  const by = p2.y + ny * offsetPx;

  ctx.save();
  // Witness lines
  if (Math.abs(offsetPx) > 2) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(ax, ay);
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Main dimension line
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Ticks / arrowheads
  const ux = dx / len;
  const uy = dy / len;
  const tick = 5;
  ctx.fillStyle = color;
  const drawHead = (px, py, dir) => {
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + ux * dir * tick + nx * 2.8, py + uy * dir * tick + ny * 2.8);
    ctx.lineTo(px + ux * dir * tick - nx * 2.8, py + uy * dir * tick - ny * 2.8);
    ctx.closePath();
    ctx.fill();
  };
  drawHead(ax, ay, 1);
  drawHead(bx, by, -1);

  // Label pill
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  ctx.font = `700 10px ${FONT_MONO}`;
  const tw = ctx.measureText(label).width;
  const pw = tw + 10;
  const ph = 16;
  ctx.fillStyle = 'rgba(4, 10, 22, 0.92)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(mx - pw * 0.5, my - ph * 0.5, pw, ph, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, mx, my + 0.5);
  ctx.restore();
}

function drawCallout(ctx, anchorPt, dx, dy, text, color = '#FBBF24') {
  const tx = anchorPt.x + dx;
  const ty = anchorPt.y + dy;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(anchorPt.x, anchorPt.y, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(anchorPt.x, anchorPt.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  ctx.font = `700 9.5px ${FONT_MONO}`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 10;
  const ph = 15;
  const alignRight = dx < 0;
  const bx = alignRight ? tx - pw : tx;
  ctx.fillStyle = 'rgba(4, 10, 22, 0.92)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.roundRect(bx, ty - ph * 0.5, pw, ph, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + pw * 0.5, ty + 0.4);
  ctx.restore();
}

function drawLine3D(ctx, cam, a, b, color, width = 1, dash = []) {
  const pa = cam.project(a);
  const pb = cam.project(b);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash.length) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(pa.x, pa.y);
  ctx.lineTo(pb.x, pb.y);
  ctx.stroke();
  ctx.restore();
}

function drawScreenGridOnFrontFace(ctx, cam, x0, y0, zFront, wFt, hFt, cols, rows, isMagnetic) {
  const safeCols = clamp(Math.round(cols || 4), 1, 24);
  const safeRows = clamp(Math.round(rows || 3), 1, 16);
  const lineCol = isMagnetic ? 'rgba(52, 211, 153, 0.42)' : 'rgba(56, 189, 248, 0.50)';

  // Subtle glowing display face sheen
  const c0 = cam.project([x0, y0, zFront]);
  const c1 = cam.project([x0 + wFt, y0, zFront]);
  const c2 = cam.project([x0 + wFt, y0 + hFt, zFront]);
  const c3 = cam.project([x0, y0 + hFt, zFront]);
  const grad = ctx.createLinearGradient(c0.x, c3.y, c1.x, c1.y);
  grad.addColorStop(0, 'rgba(14, 165, 233, 0.30)');
  grad.addColorStop(0.5, 'rgba(6, 182, 212, 0.16)');
  grad.addColorStop(1, 'rgba(59, 130, 246, 0.32)');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c0.x, c0.y);
  ctx.lineTo(c1.x, c1.y);
  ctx.lineTo(c2.x, c2.y);
  ctx.lineTo(c3.x, c3.y);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  for (let c = 1; c < safeCols; c += 1) {
    const gx = x0 + (wFt * c) / safeCols;
    drawLine3D(ctx, cam, [gx, y0, zFront], [gx, y0 + hFt, zFront], lineCol, 0.7);
  }
  for (let r = 1; r < safeRows; r += 1) {
    const gy = y0 + (hFt * r) / safeRows;
    drawLine3D(ctx, cam, [x0, gy, zFront], [x0 + wFt, gy, zFront], lineCol, 0.7);
  }
}

export function renderStructuralScene(canvas, report, viewState = {}, exportMeta = null) {
  if (!canvas || !report) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = viewState.dpr || 1;
  const w = viewState.width || (canvas.width / dpr) || 640;
  const h = viewState.height || (canvas.height / dpr) || 380;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  drawBlueprintBackground(ctx, w, h);

  const sl = report.structuralLoad || {};
  const civil = sl.civilRequirement || {};
  const category = sl.category || 'WALL_MOUNT';
  const wFt = clamp(Number(report.exactWft) || 12, 2, 80);
  const hFt = clamp(Number(report.exactHft) || 8, 2, 45);
  const hw = wFt * 0.5;
  const clearanceFt = clamp(Number(viewState.groundClearanceFt) || (category === 'UNIPOLE' ? 12 : 0), 4, 40);
  const cabDepth = category === 'TRUSS_HANGING' ? 0.35 : 0.45;
  const cols = report.isMagneticFrame ? report.modCols : (report.cabinet?.cabCols || 4);
  const rows = report.isMagneticFrame ? report.modRows : (report.cabinet?.cabRows || 3);

  const faces = [];
  const lines = [];
  const anchors = [];
  let bounds;
  let drawAnnotations = null;
  let screenFrontZ = cabDepth;
  let screenY0 = 0;

  if (category === 'UNIPOLE') {
    const [pitL, pitW, pitD] = parsePitDimsFt(civil.pitSizeFt);
    const poleDiaFt = parsePoleDiaFt(civil.poleDia);
    const poleR = Math.max(0.32, poleDiaFt * 0.5);
    const visualPitD = Math.min(pitD, Math.max(4.5, hFt * 0.72));
    const groundY = 0;
    screenY0 = clearanceFt;
    const poleTopY = clearanceFt + hFt * 0.78;
    const frameBackZ = -0.95;
    screenFrontZ = 0;

    bounds = {
      minX: -Math.max(hw + 1.5, pitL * 0.75),
      maxX: Math.max(hw + 1.5, pitL * 0.75),
      minY: -visualPitD - 1.2,
      maxY: clearanceFt + hFt + 1.8,
      minZ: -Math.max(pitW * 0.7, 3.2),
      maxZ: Math.max(pitW * 0.7, 2.2),
    };

    // Ground plane slab grid lines
    const gpX = Math.max(hw + 3, pitL * 0.95);
    const gpZ = Math.max(pitW * 0.85, 4.2);
    for (let x = -Math.floor(gpX); x <= Math.floor(gpX); x += 2) {
      lines.push({ a: [x, groundY, -gpZ], b: [x, groundY, gpZ], col: 'rgba(148, 163, 184, 0.22)', w: 0.6 });
    }
    for (let z = -Math.floor(gpZ); z <= Math.floor(gpZ); z += 2) {
      lines.push({ a: [-gpX, groundY, z], b: [gpX, groundY, z], col: 'rgba(148, 163, 184, 0.22)', w: 0.6 });
    }
    lines.push({ a: [-gpX, groundY, 0], b: [gpX, groundY, 0], col: 'rgba(16, 185, 129, 0.65)', w: 1.4 });

    // Underground semi-transparent RCC concrete footing block
    faces.push(...makeBoxFaces(-pitL * 0.5, -visualPitD, -pitW * 0.5 - 0.65, pitL * 0.5, groundY, pitW * 0.5 - 0.65, {
      fill: '#64748B',
      stroke: '#38BDF8',
      lineWidth: 1.0,
      alpha: 0.26,
      dashed: true,
      noShade: true,
      bias: -0.5,
    }));

    // Subtle internal rebar cage lines inside footing
    for (const rx of [-pitL * 0.34, 0, pitL * 0.34]) {
      lines.push({
        a: [rx, -visualPitD + 0.3, -0.65 - pitW * 0.3],
        b: [rx, groundY - 0.15, -0.65 - pitW * 0.3],
        col: 'rgba(251, 191, 36, 0.35)',
        w: 0.7,
        dash: [2, 2],
      });
    }

    // Steel Base Plate + Anchor J-Bolts
    const bpHalf = Math.max(poleR * 1.9, 1.0);
    faces.push(...makeBoxFaces(-bpHalf, groundY, -0.65 - bpHalf, bpHalf, groundY + 0.28, -0.65 + bpHalf, {
      fill: '#334155',
      stroke: '#94A3B8',
      lineWidth: 0.9,
      bias: 0.2,
    }));
    const boltOff = bpHalf * 0.72;
    for (const bx of [-boltOff, boltOff]) {
      for (const bz of [-boltOff, boltOff]) {
        anchors.push([bx, groundY + 0.30, -0.65 + bz, '#FBBF24']);
      }
    }

    // Vertical MS Pipe / Pole (scaled cylinder)
    faces.push(...makeCylinderFaces(0, -0.65, groundY + 0.28, poleTopY, poleR, 14, {
      fill: '#64748B',
      stroke: 'rgba(203, 213, 225, 0.32)',
      lineWidth: 0.6,
    }));

    // Triangular gusset braces at pole base
    lines.push({ a: [-bpHalf * 0.85, groundY + 0.28, -0.65], b: [-poleR, groundY + 1.5, -0.65], col: '#94A3B8', w: 1.8 });
    lines.push({ a: [bpHalf * 0.85, groundY + 0.28, -0.65], b: [poleR, groundY + 1.5, -0.65], col: '#94A3B8', w: 1.8 });

    // Rear MS support frame / collar arms
    const numVert = clamp(Math.ceil(wFt / 3.2) + 1, 2, 7);
    const numHoriz = clamp(Math.ceil(hFt / 3.0) + 1, 2, 5);
    for (let i = 0; i < numVert; i += 1) {
      const vx = -hw + (wFt * i) / (numVert - 1);
      lines.push({ a: [vx, screenY0, frameBackZ + 0.35], b: [vx, screenY0 + hFt, frameBackZ + 0.35], col: '#94A3B8', w: 2.0 });
    }
    for (let j = 0; j < numHoriz; j += 1) {
      const hy = screenY0 + (hFt * j) / (numHoriz - 1);
      lines.push({ a: [-hw, hy, frameBackZ + 0.35], b: [hw, hy, frameBackZ + 0.35], col: '#94A3B8', w: 2.0 });
      lines.push({ a: [0, hy, -0.65], b: [-hw * 0.48, hy, frameBackZ + 0.35], col: '#CBD5E1', w: 1.4 });
      lines.push({ a: [0, hy, -0.65], b: [hw * 0.48, hy, frameBackZ + 0.35], col: '#CBD5E1', w: 1.4 });
    }

    // LED Screen Cabinet Matrix
    faces.push(...makeBoxFaces(-hw, screenY0, -cabDepth, hw, screenY0 + hFt, screenFrontZ, {
      fill: '#0F172A',
      stroke: '#38BDF8',
      lineWidth: 1.25,
      bias: 0.6,
    }));

    drawAnnotations = (cam) => {
      // Width callout above screen
      drawDimLine(
        ctx,
        cam.project([-hw, screenY0 + hFt, screenFrontZ]),
        cam.project([hw, screenY0 + hFt, screenFrontZ]),
        `${f1(wFt)} ft W`,
        '#38BDF8',
        -22,
      );
      // Screen height callout right edge
      drawDimLine(
        ctx,
        cam.project([hw, screenY0, screenFrontZ]),
        cam.project([hw, screenY0 + hFt, screenFrontZ]),
        `${f1(hFt)} ft H`,
        '#38BDF8',
        26,
      );
      // Ground clearance callout
      drawDimLine(
        ctx,
        cam.project([poleR + 0.3, groundY, -0.65]),
        cam.project([poleR + 0.3, screenY0, -0.65]),
        `Clearance ${f1(clearanceFt)} ft`,
        '#10B981',
        34,
      );
      // Pole diameter callout
      drawCallout(
        ctx,
        cam.project([-poleR, groundY + clearanceFt * 0.46, -0.65]),
        -28,
        -12,
        `Pole: ${String(civil.poleDia || '12" NB').split(' ')[0]} × ${civil.poleThickness || '8 mm'}`,
        '#FBBF24',
      );
      // Foundation pit callout
      drawCallout(
        ctx,
        cam.project([-pitL * 0.5, -visualPitD * 0.55, -0.65 + pitW * 0.5]),
        -28,
        14,
        `RCC Pit: ${civil.pitSizeFt || '6 × 6 × 7 ft'}`,
        '#38BDF8',
      );
    };
  } else if (category === 'TRUSS_HANGING') {
    const hoistPts = Math.max(2, Number(civil.hoistPoints) || Math.ceil(wFt / 8));
    const trussW = wFt + 3.2;
    const trussY = hFt + 3.6;
    const trussSize = wFt > 20 ? 1.3 : 0.95;
    screenY0 = 0;
    screenFrontZ = cabDepth * 0.5;

    bounds = {
      minX: -trussW * 0.5 - 1,
      maxX: trussW * 0.5 + 1,
      minY: -1.4,
      maxY: trussY + trussSize + 1.8,
      minZ: -1.8,
      maxZ: 1.8,
    };

    // Subtle floor reference line
    lines.push({ a: [-trussW * 0.5, -1.2, 0], b: [trussW * 0.5, -1.2, 0], col: 'rgba(148, 163, 184, 0.28)', w: 0.9, dash: [4, 4] });

    // Overhead Box Truss Beam (4 chords + diagonal web lacing!)
    const tx0 = -trussW * 0.5;
    const tx1 = trussW * 0.5;
    const ty0 = trussY;
    const ty1 = trussY + trussSize;
    const tz0 = -trussSize * 0.5;
    const tz1 = trussSize * 0.5;
    const chordCol = '#CBD5E1';
    const webCol = 'rgba(148, 163, 184, 0.72)';

    lines.push({ a: [tx0, ty0, tz0], b: [tx1, ty0, tz0], col: chordCol, w: 2.2 });
    lines.push({ a: [tx0, ty0, tz1], b: [tx1, ty0, tz1], col: chordCol, w: 2.2 });
    lines.push({ a: [tx0, ty1, tz0], b: [tx1, ty1, tz0], col: chordCol, w: 2.2 });
    lines.push({ a: [tx0, ty1, tz1], b: [tx1, ty1, tz1], col: chordCol, w: 2.2 });

    const bays = clamp(Math.ceil(trussW / 1.8), 6, 22);
    for (let i = 0; i < bays; i += 1) {
      const bx0 = tx0 + (trussW * i) / bays;
      const bx1 = tx0 + (trussW * (i + 1)) / bays;
      const up = i % 2 === 0;
      lines.push({ a: [bx0, ty0, tz1], b: [bx0, ty1, tz1], col: webCol, w: 1.0 });
      lines.push({ a: [bx0, ty0, tz0], b: [bx0, ty1, tz0], col: webCol, w: 1.0 });
      lines.push({ a: [bx0, up ? ty0 : ty1, tz1], b: [bx1, up ? ty1 : ty0, tz1], col: webCol, w: 1.0 });
      lines.push({ a: [bx0, up ? ty0 : ty1, tz0], b: [bx1, up ? ty1 : ty0, tz0], col: webCol, w: 1.0 });
    }
    lines.push({ a: [tx1, ty0, tz1], b: [tx1, ty1, tz1], col: webCol, w: 1.0 });
    lines.push({ a: [tx1, ty0, tz0], b: [tx1, ty1, tz0], col: webCol, w: 1.0 });

    // Rigging Hanging Bar above screen
    lines.push({ a: [-hw, hFt + 0.16, 0], b: [hw, hFt + 0.16, 0], col: '#FBBF24', w: 2.6 });

    // Chain Hoists & Safety Wire Ropes at exact calculated hoist points
    const spanInset = Math.min(1.0, wFt * 0.12);
    for (let p = 0; p < hoistPts; p += 1) {
      const t = hoistPts === 1 ? 0.5 : p / (hoistPts - 1);
      const hx = (-hw + spanInset) + (wFt - spanInset * 2) * t;
      // Hoist motor box
      faces.push(...makeBoxFaces(hx - 0.36, trussY - 0.85, -0.32, hx + 0.36, trussY - 0.15, 0.32, {
        fill: '#334155',
        stroke: '#FBBF24',
        lineWidth: 1.0,
      }));
      // Load chain
      lines.push({ a: [hx, trussY - 0.85, 0], b: [hx, hFt + 0.18, 0], col: '#FBBF24', w: 1.8 });
      // Secondary safety steel wire rope
      lines.push({ a: [hx + 0.18, trussY, 0.15], b: [hx + 0.18, hFt + 0.18, 0.15], col: '#10B981', w: 1.0, dash: [3, 2] });
      anchors.push([hx, trussY, 0, '#FBBF24']);
    }

    // Suspended LED Screen Cabinets
    faces.push(...makeBoxFaces(-hw, 0, -cabDepth * 0.5, hw, hFt, screenFrontZ, {
      fill: '#0F172A',
      stroke: '#38BDF8',
      lineWidth: 1.25,
      bias: 0.5,
    }));

    drawAnnotations = (cam) => {
      drawDimLine(
        ctx,
        cam.project([-hw, 0, screenFrontZ]),
        cam.project([hw, 0, screenFrontZ]),
        `${f1(wFt)} ft W`,
        '#38BDF8',
        22,
      );
      drawDimLine(
        ctx,
        cam.project([hw, 0, screenFrontZ]),
        cam.project([hw, hFt, screenFrontZ]),
        `${f1(hFt)} ft H`,
        '#38BDF8',
        24,
      );
      drawCallout(
        ctx,
        cam.project([-hw + spanInset, trussY - 0.5, 0.32]),
        -22,
        -12,
        `${hoistPts}× Hoist (${civil.pointLoadKg || 350} kg/pt)`,
        '#FBBF24',
      );
      drawCallout(
        ctx,
        cam.project([hw * 0.5, trussY + trussSize, tz1]),
        18,
        -12,
        wFt > 20 ? '400×400 Box Truss' : '290×290 Box Truss',
        '#38BDF8',
      );
    };
  } else {
    // WALL_MOUNT / MAGNETIC_FRAME
    const wallW = wFt + 3.4;
    const wallH = hFt + 2.8;
    const wallBackZ = -1.25;
    const wallThick = 0.75; // Represents 9" brick / RCC wall
    const frameZ = -0.35;
    screenY0 = 0;
    screenFrontZ = cabDepth;

    bounds = {
      minX: -wallW * 0.5 - 0.6,
      maxX: wallW * 0.5 + 0.6,
      minY: -1.8,
      maxY: wallH - 0.6,
      minZ: wallBackZ - 0.6,
      maxZ: screenFrontZ + 1.0,
    };

    // Vertical wall backdrop (9" solid brick / RCC wall)
    faces.push(...makeBoxFaces(-wallW * 0.5, -1.4, wallBackZ, wallW * 0.5, wallH - 1.4, wallBackZ + wallThick, {
      fill: '#1E293B',
      stroke: 'rgba(148, 163, 184, 0.55)',
      lineWidth: 1.0,
      hatch: true,
      bias: -0.6,
    }));

    // Subtle masonry hatching lines on wall face
    const hatchZ = wallBackZ + wallThick + 0.01;
    for (let y = -0.6; y < wallH - 1.4; y += 1.2) {
      lines.push({ a: [-wallW * 0.5, y, hatchZ], b: [wallW * 0.5, y, hatchZ], col: 'rgba(148, 163, 184, 0.14)', w: 0.6 });
    }

    // Rear MS Square-Pipe Grid Frame mounted with standoff offset
    const numVert = clamp(Math.ceil(wFt / 3.0) + 1, 2, 8);
    const numHoriz = clamp(Math.ceil(hFt / 2.8) + 1, 2, 6);
    for (let i = 0; i < numVert; i += 1) {
      const vx = -hw + (wFt * i) / (numVert - 1);
      lines.push({ a: [vx, 0, frameZ], b: [vx, hFt, frameZ], col: '#94A3B8', w: 2.2 });
    }
    for (let j = 0; j < numHoriz; j += 1) {
      const hy = (hFt * j) / (numHoriz - 1);
      lines.push({ a: [-hw, hy, frameZ], b: [hw, hy, frameZ], col: '#94A3B8', w: 2.2 });
    }

    // Highlighted Anchor Fastener points (Hilti/Fischer M12 expansion bolts)
    const aCols = clamp(Math.round(Math.sqrt((sl.anchorFastenerQty || 12) * (wFt / hFt))), 2, 8);
    const aRows = clamp(Math.round((sl.anchorFastenerQty || 12) / aCols), 2, 6);
    for (let c = 0; c < aCols; c += 1) {
      for (let r = 0; r < aRows; r += 1) {
        const ax = -hw + 0.35 + ((wFt - 0.7) * c) / Math.max(1, aCols - 1);
        const ay = 0.35 + ((hFt - 0.7) * r) / Math.max(1, aRows - 1);
        lines.push({ a: [ax, ay, hatchZ], b: [ax, ay, frameZ], col: '#FBBF24', w: 1.5 });
        anchors.push([ax, ay, hatchZ + 0.04, '#FBBF24']);
      }
    }

    // LED Screen Cabinets mounted forward with realistic offset
    faces.push(...makeBoxFaces(-hw, 0, 0, hw, hFt, screenFrontZ, {
      fill: '#0F172A',
      stroke: '#38BDF8',
      lineWidth: 1.25,
      bias: 0.7,
    }));

    drawAnnotations = (cam) => {
      drawDimLine(
        ctx,
        cam.project([-hw, hFt, screenFrontZ]),
        cam.project([hw, hFt, screenFrontZ]),
        `${f1(wFt)} ft W`,
        '#38BDF8',
        -22,
      );
      drawDimLine(
        ctx,
        cam.project([hw, 0, screenFrontZ]),
        cam.project([hw, hFt, screenFrontZ]),
        `${f1(hFt)} ft H`,
        '#38BDF8',
        26,
      );
      drawCallout(
        ctx,
        cam.project([-hw + 0.35, hFt - 0.35, hatchZ + 0.04]),
        -22,
        12,
        `${sl.anchorFastenerQty || 12}× M12 Hilti/Fischer`,
        '#FBBF24',
      );
      drawCallout(
        ctx,
        cam.project([hw, 0.25, hatchZ]),
        16,
        16,
        '9" Brick / RCC Wall',
        '#94A3B8',
      );
    };
  }

  const cam = createCamera(bounds, w, h, {
    yaw: viewState.yaw ?? VIEW_PRESETS.ISO.yaw,
    pitch: viewState.pitch ?? VIEW_PRESETS.ISO.pitch,
    zoom: viewState.zoom ?? 1.0,
    padding: 1.32,
    shiftY: exportMeta ? -16 : -10,
  });

  // Render lines behind geometry first if underground/grid
  lines.forEach((ln) => {
    drawLine3D(ctx, cam, ln.a, ln.b, ln.col, ln.w, ln.dash || []);
  });

  // Painter-sort solid/translucent 3D faces
  const projectedFaces = faces.map((f) => {
    const pp = f.pts.map((p) => cam.project(p));
    const avgZ = pp.reduce((acc, p) => acc + p.z, 0) / pp.length;
    const rn = cam.projectNorm(f.n);
    return { ...f, pp, avgZ: avgZ + (f.bias || 0), rn };
  }).sort((a, b) => a.avgZ - b.avgZ);

  for (const f of projectedFaces) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(f.pp[0].x, f.pp[0].y);
    for (let i = 1; i < f.pp.length; i += 1) ctx.lineTo(f.pp[i].x, f.pp[i].y);
    ctx.closePath();

    const lit = f.noShade ? 1 : (0.58 + Math.max(0, dot3(f.rn, LIGHT)) * 0.52);
    ctx.fillStyle = shadeRgba(f.fill, lit, f.alpha);
    ctx.fill();

    if (f.dashed) ctx.setLineDash([4, 3]);
    ctx.strokeStyle = f.stroke;
    ctx.lineWidth = f.lineWidth;
    ctx.stroke();
    ctx.restore();
  }

  // Render LED screen front face module/cabinet grid cleanly on top
  drawScreenGridOnFrontFace(ctx, cam, -hw, screenY0, screenFrontZ + 0.01, wFt, hFt, cols, rows, report.isMagneticFrame);

  // Render Anchor Fastener / Bolt markers with crisp high-contrast glow rings
  for (const [ax, ay, az, col] of anchors) {
    const pa = cam.project([ax, ay, az]);
    ctx.save();
    ctx.beginPath();
    ctx.arc(pa.x, pa.y, 4.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pa.x, pa.y, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }

  // Draw CAD dimension lines & callout labels
  if (drawAnnotations) drawAnnotations(cam);

  // Top-left CAD view badge
  const modeTitle = category === 'UNIPOLE'
    ? 'POLE / UNIPOLE STRUCTURE'
    : category === 'TRUSS_HANGING'
      ? 'HANGING / TRUSS RIGGING'
      : 'WALL MOUNTED FRAME';
  const presetLabel = viewState.activePresetLabel || (Math.abs((viewState.yaw ?? -34)) < 3 ? 'FRONT VIEW' : Math.abs((viewState.yaw ?? -34) + 88) < 6 ? 'SIDE VIEW' : 'ISOMETRIC 3D');

  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 22, 0.86)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(14, 14, 212, 34, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.font = `800 9.2px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(modeTitle, 22, 20);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `600 8.5px ${FONT_MONO}`;
  ctx.fillText(`${presetLabel} • ${f2(wFt)}×${f2(hFt)} ft (${report.env})`, 22, 33);
  ctx.restore();

  // Sleek Legend Badge (bottom-left, baked directly into PNG & PDF exports!)
  const windText = report.windLoadKn > 0 ? `Wind: ${f1(report.windLoadKn)} kN (${report.windSpeedKmh} km/h)` : 'Indoor / Zero Wind';
  const legendY = exportMeta ? h - 78 : h - 46;
  ctx.save();
  const legW = Math.min(w - 28, 392);
  ctx.fillStyle = 'rgba(4, 10, 22, 0.90)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(14, legendY, legW, 32, 5);
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 8.7px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('SCREEN:', 22, legendY + 11);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(`${f1(sl.cabinetWeightKg)} kg`, 64, legendY + 11);

  ctx.fillStyle = '#94A3B8';
  ctx.fillText('FRAME:', 126, legendY + 11);
  ctx.fillStyle = '#38BDF8';
  ctx.fillText(`+${f1(sl.frameWeightKg)} kg`, 164, legendY + 11);

  ctx.fillStyle = '#94A3B8';
  ctx.fillText('DEAD LOAD:', 228, legendY + 11);
  ctx.fillStyle = '#FBBF24';
  ctx.fillText(`${f1(sl.totalDeadLoadKg)} kg`, 286, legendY + 11);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `600 8.2px ${FONT_MONO}`;
  ctx.fillText(`${windText} • ${sl.msPipeRunningM || 0} m MS Pipe • ${sl.anchorFastenerQty || 0}× M12 Anchors`, 22, legendY + 23);
  ctx.restore();

  // Optional Export Footer Title Block (for standalone PNG shares)
  if (exportMeta) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 15, 29, 0.96)';
    ctx.fillRect(0, h - 40, w, 40);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h - 40);
    ctx.lineTo(w, h - 40);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `700 10px ${FONT_SANS}`;
    ctx.fillText(`${exportMeta.brandName || 'Connect Media Solutions'} — Structural Drawing (${exportMeta.quoteRef || 'LED-WALLPRO'})`, 14, h - 34);
    ctx.fillStyle = '#FDE68A';
    ctx.font = `500 8px ${FONT_SANS}`;
    ctx.fillText(sl.disclaimer || 'Indicative structural estimate; verify on-site by a structural engineer.', 14, h - 18);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#38BDF8';
    ctx.font = `700 8.5px ${FONT_MONO}`;
    ctx.fillText('connectmediasolutions.in', w - 14, h - 28);
    ctx.restore();
  }

  ctx.restore();
}

export function renderStructuralSnapshotDataUrl(report, options = {}, widthPx = 960, heightPx = 560, exportMeta = null) {
  const off = document.createElement('canvas');
  off.width = widthPx;
  off.height = heightPx;
  const preset = VIEW_PRESETS[options.preset] || VIEW_PRESETS.ISO;
  renderStructuralScene(off, report, {
    width: widthPx,
    height: heightPx,
    dpr: 1,
    yaw: options.yaw ?? preset.yaw,
    pitch: options.pitch ?? preset.pitch,
    zoom: options.zoom ?? preset.zoom,
    groundClearanceFt: options.groundClearanceFt,
    activePresetLabel: preset.label,
  }, exportMeta);
  return off.toDataURL('image/png');
}

export function mountStructural3DViewer(canvas, initialReport, initialOptions = {}, onStateChange = null) {
  if (!canvas) return null;
  let report = initialReport;
  const viewState = {
    preset: initialOptions.preset || 'ISO',
    yaw: initialOptions.yaw ?? VIEW_PRESETS.ISO.yaw,
    pitch: initialOptions.pitch ?? VIEW_PRESETS.ISO.pitch,
    zoom: initialOptions.zoom ?? 1.0,
    groundClearanceFt: initialOptions.groundClearanceFt ?? 12,
    activePresetLabel: VIEW_PRESETS[initialOptions.preset || 'ISO']?.label || 'ISOMETRIC 3D',
  };

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rafId = null;
  let resizeObs = null;

  const paint = () => {
    rafId = null;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(260, Math.round(rect.width || canvas.clientWidth || 640));
    const cssH = Math.max(240, Math.round(rect.height || canvas.clientHeight || 360));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    renderStructuralScene(canvas, report, { ...viewState, width: cssW, height: cssH, dpr });
  };

  const schedulePaint = () => {
    if (rafId == null) rafId = window.requestAnimationFrame(paint);
  };

  const notify = () => {
    if (typeof onStateChange === 'function') onStateChange({ ...viewState });
  };

  const onPointerDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    viewState.yaw = clamp(viewState.yaw + dx * 0.55, -175, 175);
    viewState.pitch = clamp(viewState.pitch + dy * 0.45, -28, 72);
    viewState.preset = 'CUSTOM';
    viewState.activePresetLabel = 'ORBIT 3D';
    schedulePaint();
  };
  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
    notify();
  };
  const onWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    viewState.zoom = clamp(viewState.zoom * factor, 0.55, 2.6);
    schedulePaint();
    notify();
  };
  const onDblClick = () => {
    const p = VIEW_PRESETS.ISO;
    viewState.preset = 'ISO';
    viewState.yaw = p.yaw;
    viewState.pitch = p.pitch;
    viewState.zoom = p.zoom;
    viewState.activePresetLabel = p.label;
    schedulePaint();
    notify();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);

  if (typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(schedulePaint);
    resizeObs.observe(canvas);
  }
  schedulePaint();

  return {
    update(nextReport, nextOpts = {}) {
      report = nextReport;
      if (nextOpts.groundClearanceFt !== undefined) {
        viewState.groundClearanceFt = clamp(Number(nextOpts.groundClearanceFt) || 12, 4, 40);
      }
      schedulePaint();
    },
    setViewPreset(key) {
      const p = VIEW_PRESETS[key] || VIEW_PRESETS.ISO;
      viewState.preset = VIEW_PRESETS[key] ? key : 'ISO';
      viewState.yaw = p.yaw;
      viewState.pitch = p.pitch;
      viewState.zoom = p.zoom;
      viewState.activePresetLabel = p.label;
      schedulePaint();
      notify();
    },
    zoomIn() {
      viewState.zoom = clamp(viewState.zoom * 1.16, 0.55, 2.6);
      schedulePaint();
      notify();
    },
    zoomOut() {
      viewState.zoom = clamp(viewState.zoom * 0.86, 0.55, 2.6);
      schedulePaint();
      notify();
    },
    exportPngDataUrl(meta = {}) {
      return renderStructuralSnapshotDataUrl(report, viewState, 1280, 760, meta);
    },
    getState() {
      return { ...viewState };
    },
    destroy() {
      if (rafId != null) window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDblClick);
      resizeObs?.disconnect();
    },
  };
}
