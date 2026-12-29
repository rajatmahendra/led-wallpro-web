// LED WallPro — Unified Module → Cabinet → Segment-Based 3D & Curve Builder UI
// Renders Step 1 (Module Selector), Step 2 (Cabinet Selection), Step 3 (Ordered Segment Drawer +
// 2D Top-Down Path Sketcher + Synced Interactive 3D Path Preview + Curve Studio), and
// Module-Snapped Custom Cabinet Auto-Spec card. Zero external dependencies.

import { esc, f0, f1, f2 } from './engine.js';
import {
  buildAutoCustomCabinetDraft,
  CURVE_STUDIO_CABINETS,
  MODULE_PITCH_OPTIONS,
  MODULE_SIZE_PRESETS,
  normalizeUnifiedBuilderState,
  snapAndAlignSegments,
  solveWallSegments,
} from './wall-builder-engine.js';

let activePath3DCtrl = null;

export function destroyWallBuilderCanvases() {
  if (activePath3DCtrl) {
    activePath3DCtrl.destroy();
    activePath3DCtrl = null;
  }
}

function statusBadgeHtml(status) {
  if (status === 'ALIGNED') return '<span class="wb-badge ok">● Aligned</span>';
  if (status === 'FILLER_NEEDED') return '<span class="wb-badge warn">▲ Custom / Filler Needed</span>';
  return '<span class="wb-badge err">■ Overlap / Over-Bend</span>';
}

function setupCanvasDpr(canvas, minH = 220) {
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(240, Math.round(rect.width || canvas.parentElement?.clientWidth || 340));
  const cssH = Math.max(minH, Math.round(rect.height || minH));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: cssW, h: cssH };
}

/**
 * 2D Top-Down CAD Path Sketcher synced directly with solveWallSegments().
 */
export function drawSegmentPath2D(canvas, solved) {
  if (!canvas || !solved) return;
  const { ctx, w, h } = setupCanvasDpr(canvas, 230);

  // Dark blueprint background
  ctx.fillStyle = '#070C14';
  ctx.fillRect(0, 0, w, h);

  const b = solved.bounds;
  const pad = 42;
  const spanX = Math.max(1000, b.widthMm + 600);
  const spanY = Math.max(1000, b.depthMm + 600);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const cxWorld = (b.minX + b.maxX) / 2;
  const cyWorld = (b.minY + b.maxY) / 2;

  const toScreen = (pt) => ({
    x: w / 2 + (pt.x - cxWorld) * scale,
    y: h / 2 + (pt.y - cyWorld) * scale,
  });

  // Grid (500mm minor / 1000mm major)
  const stepMm = scale * 1000 >= 28 ? 1000 : 2000;
  const gxStart = Math.floor((cxWorld - w / (2 * scale)) / stepMm) * stepMm;
  const gxEnd = cxWorld + w / (2 * scale);
  const gyStart = Math.floor((cyWorld - h / (2 * scale)) / stepMm) * stepMm;
  const gyEnd = cyWorld + h / (2 * scale);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = gxStart; gx <= gxEnd; gx += stepMm) {
    const sx = w / 2 + (gx - cxWorld) * scale;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
  }
  for (let gy = gyStart; gy <= gyEnd; gy += stepMm) {
    const sy = h / 2 + (gy - cyWorld) * scale;
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
  }
  ctx.stroke();

  // Draw arc center guides for curved segments
  solved.segments.forEach((sr) => {
    if (sr.arcMeta) {
      const c = toScreen({ x: sr.arcMeta.cx, y: sr.arcMeta.cy });
      const s0 = toScreen(sr.startAnchor);
      ctx.save();
      ctx.strokeStyle = sr.status === 'OVERLAP_OVERBEND' ? 'rgba(248, 113, 113, 0.45)' : 'rgba(56, 189, 248, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(s0.x, s0.y);
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 9.5px ui-monospace, monospace';
      ctx.fillText(`R=${sr.seg.radiusMm}mm`, c.x + 5, c.y - 4);
      ctx.restore();
    }
  });

  // Draw cabinet & corner pieces with thickness representation
  solved.segments.forEach((sr) => {
    const segColor = sr.status === 'OVERLAP_OVERBEND'
      ? '#F87171'
      : sr.status === 'FILLER_NEEDED'
        ? '#FBBF24'
        : '#34D399';

    sr.pieces.forEach((pc) => {
      if (pc.kind === 'CABINET' || pc.kind === 'FILLER') {
        const p1 = toScreen(pc.p1);
        const p2 = toScreen(pc.p2);
        ctx.save();
        ctx.strokeStyle = pc.kind === 'FILLER'
          ? '#FBBF24'
          : (sr.status === 'OVERLAP_OVERBEND' ? '#F87171' : (pc.isFlexible ? '#38BDF8' : '#34D399'));
        ctx.lineWidth = Math.max(4, Math.min(10, (pc.dMm || 75) * scale));
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        // Seam tick mark at start of piece
        ctx.fillStyle = '#070C14';
        ctx.beginPath();
        ctx.arc(p1.x, p1.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pc.kind === 'CORNER_POST') {
        const a = toScreen(pc.p1);
        const m = toScreen(pc.p2);
        const e = toScreen(pc.p3);
        ctx.save();
        ctx.strokeStyle = pc.status === 'OVERLAP_OVERBEND' ? '#F87171' : '#94A3B8';
        ctx.lineWidth = 4;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(m.x, m.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.fillStyle = pc.status === 'OVERLAP_OVERBEND' ? '#F87171' : '#CBD5E1';
        ctx.fillRect(m.x - 4, m.y - 4, 8, 8);
        ctx.restore();
      } else if (pc.kind === 'CORNER_MITRE') {
        const a = toScreen(pc.p1);
        const e = toScreen(pc.p2);
        ctx.save();
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.restore();
      } else if (pc.kind === 'CORNER_FLEX' && Array.isArray(pc.pts)) {
        ctx.save();
        ctx.strokeStyle = pc.status === 'OVERLAP_OVERBEND' ? '#F87171' : '#38BDF8';
        ctx.lineWidth = 5;
        ctx.beginPath();
        pc.pts.forEach((pt, i) => {
          const s = toScreen(pt);
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.stroke();
        ctx.restore();
      }
    });

    // Anchor hinge dot + segment number label
    const midIdx = Math.floor(sr.polyline.length / 2);
    const midPt = toScreen(sr.polyline[midIdx] || sr.startAnchor);
    ctx.save();
    ctx.fillStyle = 'rgba(7,12,20,0.88)';
    ctx.strokeStyle = segColor;
    ctx.lineWidth = 1;
    const tag = `S${sr.index + 1}`;
    ctx.fillRect(midPt.x - 13, midPt.y - 22, 26, 15);
    ctx.strokeRect(midPt.x - 13, midPt.y - 22, 26, 15);
    ctx.fillStyle = segColor;
    ctx.font = '700 9.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, midPt.x, midPt.y - 14.5);
    ctx.restore();

    // Start anchor hinge pin
    const sa = toScreen(sr.startAnchor);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sa.x, sa.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Final end anchor
  if (solved.segments.length) {
    const last = toScreen(solved.segments[solved.segments.length - 1].endAnchor);
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(last.x, last.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scale & legend overlay
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillText(`TOP-DOWN CAD • Grid ${stepMm / 1000}m • Total ${f2(solved.totals.pathLengthM)}m`, 10, 16);
  ctx.fillStyle = '#34D399'; ctx.fillText('■ Cab', 10, h - 10);
  ctx.fillStyle = '#38BDF8'; ctx.fillText('■ Flex', 54, h - 10);
  ctx.fillStyle = '#FBBF24'; ctx.fillText('■ Filler', 102, h - 10);
  ctx.fillStyle = '#F87171'; ctx.fillText('■ Clash/Bend', 156, h - 10);
}

/**
 * Interactive Zero-Dependency 3D Path Preview synced with solveWallSegments().
 */
export function mountSegmentPath3D(canvas, solved, ub, onViewChange) {
  if (!canvas || !solved) return null;
  let yaw = Number(ub.camYaw) || -34;
  let pitch = Number(ub.camPitch) || 24;
  let zoom = Number(ub.camZoom) || 1.0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function render() {
    const { ctx, w, h } = setupCanvasDpr(canvas, 240);
    ctx.fillStyle = '#060B12';
    ctx.fillRect(0, 0, w, h);

    const b = solved.bounds;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minY + b.maxY) / 2;
    const wallH = solved.wallHeightMm;
    const cy = wallH / 2;
    const maxSpan = Math.max(2200, b.widthMm, b.depthMm, wallH * 1.4);
    const fovScale = (Math.min(w, h) * 0.72 * zoom) / maxSpan;

    const ry = (yaw * Math.PI) / 180;
    const rx = (pitch * Math.PI) / 180;
    const cosY = Math.cos(ry), sinY = Math.sin(ry);
    const cosX = Math.cos(rx), sinX = Math.sin(rx);

    const project = (px, py, pz) => {
      const x0 = px - cx;
      const y0 = py - cy;
      const z0 = pz - cz;
      const x1 = x0 * cosY - z0 * sinY;
      const z1 = x0 * sinY + z0 * cosY;
      const y2 = y0 * cosX - z1 * sinX;
      const z2 = y0 * sinX + z1 * cosX;
      const persp = 1 / (1 + z2 / (maxSpan * 3.1));
      return { x: w / 2 + x1 * fovScale * persp, y: h / 2 - y2 * fovScale * persp, depth: z2 };
    };

    // Floor grid
    const gHalf = Math.ceil(maxSpan / 1000) * 500 + 500;
    const gStep = 1000;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = -gHalf; gx <= gHalf; gx += gStep) {
      const a = project(cx + gx, 0, cz - gHalf);
      const bPt = project(cx + gx, 0, cz + gHalf);
      ctx.moveTo(a.x, a.y); ctx.lineTo(bPt.x, bPt.y);
    }
    for (let gz = -gHalf; gz <= gHalf; gz += gStep) {
      const a = project(cx - gHalf, 0, cz + gz);
      const bPt = project(cx + gHalf, 0, cz + gz);
      ctx.moveTo(a.x, a.y); ctx.lineTo(bPt.x, bPt.y);
    }
    ctx.stroke();

    // Collect 3D quad faces for painter's sort
    const faces = [];
    const pushQuad = (pts, fill, stroke, depthBias = 0) => {
      const pr = pts.map((p) => project(p[0], p[1], p[2]));
      const avgD = pr.reduce((acc, p) => acc + p.depth, 0) / pr.length + depthBias;
      faces.push({ pr, fill, stroke, depth: avgD });
    };

    solved.segments.forEach((sr) => {
      sr.pieces.forEach((pc) => {
        if (pc.kind === 'CABINET' || pc.kind === 'FILLER') {
          const isFill = pc.kind === 'FILLER';
          const isErr = sr.status === 'OVERLAP_OVERBEND';
          const fill = isErr
            ? 'rgba(248, 113, 113, 0.72)'
            : isFill
              ? 'rgba(251, 191, 36, 0.78)'
              : pc.isFlexible
                ? 'rgba(14, 165, 233, 0.78)'
                : 'rgba(16, 185, 129, 0.76)';
          const stroke = isErr ? '#FCA5A5' : isFill ? '#FDE68A' : pc.isFlexible ? '#7DD3FC' : '#6EE7B7';

          const nx = -Math.sin(pc.heading || 0);
          const nz = Math.cos(pc.heading || 0);
          const d = Math.max(40, pc.dMm || 75);
          // Front LED face
          pushQuad([
            [pc.p1.x, 0, pc.p1.y],
            [pc.p2.x, 0, pc.p2.y],
            [pc.p2.x, wallH, pc.p2.y],
            [pc.p1.x, wallH, pc.p1.y],
          ], fill, stroke);
          // Rear backing face
          pushQuad([
            [pc.p1.x - nx * d, 0, pc.p1.y - nz * d],
            [pc.p2.x - nx * d, 0, pc.p2.y - nz * d],
            [pc.p2.x - nx * d, wallH, pc.p2.y - nz * d],
            [pc.p1.x - nx * d, wallH, pc.p1.y - nz * d],
          ], 'rgba(30, 41, 59, 0.85)', 'rgba(100, 116, 139, 0.5)');
          // Top cap
          pushQuad([
            [pc.p1.x, wallH, pc.p1.y],
            [pc.p2.x, wallH, pc.p2.y],
            [pc.p2.x - nx * d, wallH, pc.p2.y - nz * d],
            [pc.p1.x - nx * d, wallH, pc.p1.y - nz * d],
          ], 'rgba(51, 65, 85, 0.85)', stroke);
        } else if (pc.kind === 'CORNER_POST') {
          const r = Math.max(25, pc.dMm * 0.45);
          const mx = pc.p2.x, mz = pc.p2.y;
          const col = pc.status === 'OVERLAP_OVERBEND' ? 'rgba(248,113,113,0.75)' : 'rgba(148,163,184,0.65)';
          const st = pc.status === 'OVERLAP_OVERBEND' ? '#FCA5A5' : '#CBD5E1';
          pushQuad([[mx - r, 0, mz - r], [mx + r, 0, mz - r], [mx + r, wallH, mz - r], [mx - r, wallH, mz - r]], col, st);
          pushQuad([[mx + r, 0, mz - r], [mx + r, 0, mz + r], [mx + r, wallH, mz + r], [mx + r, wallH, mz - r]], col, st);
        } else if (pc.kind === 'CORNER_MITRE') {
          pushQuad([
            [pc.p1.x, 0, pc.p1.y],
            [pc.p2.x, 0, pc.p2.y],
            [pc.p2.x, wallH, pc.p2.y],
            [pc.p1.x, wallH, pc.p1.y],
          ], 'rgba(251, 191, 36, 0.72)', '#FDE68A');
        } else if (pc.kind === 'CORNER_FLEX' && Array.isArray(pc.pts)) {
          const col = pc.status === 'OVERLAP_OVERBEND' ? 'rgba(248,113,113,0.76)' : 'rgba(14,165,233,0.78)';
          const st = pc.status === 'OVERLAP_OVERBEND' ? '#FCA5A5' : '#7DD3FC';
          for (let i = 0; i < pc.pts.length - 1; i++) {
            const a = pc.pts[i], bPt = pc.pts[i + 1];
            pushQuad([[a.x, 0, a.y], [bPt.x, 0, bPt.y], [bPt.x, wallH, bPt.y], [a.x, wallH, a.y]], col, st);
          }
        }
      });
    });

    faces.sort((a, bFace) => bFace.depth - a.depth);
    faces.forEach((f) => {
      ctx.beginPath();
      f.pr.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = f.fill;
      ctx.fill();
      ctx.strokeStyle = f.stroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText(`3D SEGMENT PREVIEW • H=${f2(wallH / 1000)}m • Drag to orbit`, 10, 16);
  }

  const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture?.(e.pointerId); };
  const onMove = (e) => {
    if (!dragging) return;
    yaw += (e.clientX - lastX) * 0.5;
    pitch = Math.min(85, Math.max(6, pitch + (e.clientY - lastY) * 0.4));
    lastX = e.clientX; lastY = e.clientY;
    onViewChange?.({ camYaw: Math.round(yaw), camPitch: Math.round(pitch), camZoom: zoom });
    render();
  };
  const onUp = () => { dragging = false; };
  const onWheel = (e) => {
    e.preventDefault();
    zoom = Math.min(2.6, Math.max(0.45, zoom + (e.deltaY < 0 ? 0.12 : -0.12)));
    onViewChange?.({ camYaw: Math.round(yaw), camPitch: Math.round(pitch), camZoom: Number(zoom.toFixed(2)) });
    render();
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  render();

  return {
    setPreset(mode) {
      if (mode === 'TOP') { yaw = 0; pitch = 82; zoom = 1.0; }
      else if (mode === 'FRONT') { yaw = 0; pitch = 10; zoom = 1.05; }
      else { yaw = -34; pitch = 24; zoom = 1.0; }
      onViewChange?.({ camYaw: yaw, camPitch: pitch, camZoom: zoom });
      render();
    },
    zoomBy(delta) {
      zoom = Math.min(2.6, Math.max(0.45, zoom + delta));
      onViewChange?.({ camYaw: yaw, camPitch: pitch, camZoom: Number(zoom.toFixed(2)) });
      render();
    },
    destroy() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}

/**
 * Builds complete HTML for Step 1 (Module Selection), Step 2 (Cabinet Selection),
 * Step 3 (Segment-Based Wall Drawer + 2D Sketcher + 3D Preview + Curve Studio),
 * and Custom Cabinet Auto-Spec Card.
 */
export function buildUnifiedWallBuilderHtml(studio, { planMode = 'admin' } = {}) {
  const ub = normalizeUnifiedBuilderState(studio.unifiedBuilder);
  studio.unifiedBuilder = ub;
  const solved = solveWallSegments(ub);
  const mod = solved.moduleSpec;
  const cands = solved.autoFitCandidates;
  const matrixUnlocked = planMode === 'admin';
  const draft = ub.customSpecDraft;

  const bendWarning = solved.warnings.length
    ? `<div class="alert danger" style="margin-top:8px;">${solved.warnings.map((w) => `<div>⚠ ${esc(w.message)}</div>`).join('')}</div>`
    : '';

  return `
    <div class="wb-stack" id="wb-root">
      <!-- Toolbar: Debug Show All Controls toggle -->
      <div class="card wb-top-strip">
        <div class="wb-strip-row">
          <div>
            <strong class="wb-strip-title">Unified Wall Builder: Module → Cabinet → Segments</strong>
            <div class="card-sub">Zero silent overlaps • Snap-chained flats, curves &amp; 90° corners • ${f2(solved.totals.pathLengthM)}m × ${f2(solved.wallHeightMm / 1000)}m</div>
          </div>
          <div class="wb-strip-actions">
            ${statusBadgeHtml(solved.overallStatus)}
            <label class="wb-debug-toggle" title="Keep every selector visible for narrow preview inspection">
              <input id="wb-debug-all" type="checkbox" ${ub.debugShowAllControls ? 'checked' : ''} />
              <span>Show All Controls (Debug)</span>
            </label>
          </div>
        </div>
      </div>

      <!-- STEP 1: MODULE SELECTION FIRST (Always Visible) -->
      <div class="card accent-cyan wb-step-card" id="wb-step-1">
        <div class="card-header">
          <div>
            <h3 class="card-title">Step 1 — Module Selection First</h3>
            <p class="card-sub">Select Rigid or Flexible (Soft) module, pitch &amp; dimensions before choosing cabinets</p>
          </div>
          <span class="badge ${mod.isFlexible ? 'cyan' : ''}">${esc(mod.badge)}</span>
        </div>

        <div class="segmented wb-seg-wrap" role="radiogroup" aria-label="Module Type">
          <button type="button" class="${!mod.isFlexible ? 'active' : ''}" data-wb-modtype="RIGID">Rigid Module</button>
          <button type="button" class="${mod.isFlexible ? 'active' : ''}" data-wb-modtype="FLEXIBLE">Flexible (Soft Module)</button>
        </div>

        <div class="field-grid cols-3 wb-mt">
          <div class="field">
            <label for="wb-pitch">Pixel Pitch</label>
            <select id="wb-pitch">
              ${MODULE_PITCH_OPTIONS.map((p) => `<option value="${p}" ${Math.abs(ub.pitchMm - p) < 0.01 ? 'selected' : ''}>P${p}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="wb-mod-preset">Module Size</label>
            <select id="wb-mod-preset">
              ${MODULE_SIZE_PRESETS.map((p) => `<option value="${p.id}" ${ub.moduleSizePreset === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="wb-wall-h">Wall Height (mm)</label>
            <input id="wb-wall-h" type="number" min="320" max="12000" step="80" value="${ub.wallHeightMm}" />
          </div>
        </div>

        ${ub.moduleSizePreset === 'CUSTOM' || ub.debugShowAllControls ? `
          <div class="field-grid wb-mt">
            <div class="field">
              <label for="wb-mod-w">Custom Module W (mm)</label>
              <input id="wb-mod-w" type="number" min="80" max="640" step="10" value="${ub.customModWMm}" />
            </div>
            <div class="field">
              <label for="wb-mod-h">Custom Module H (mm)</label>
              <input id="wb-mod-h" type="number" min="80" max="640" step="10" value="${ub.customModHMm}" />
            </div>
          </div>
        ` : ''}

        <div class="metric-grid wb-mt">
          <div class="metric-box"><div class="metric-label">Module Pixels</div><div class="metric-value">${mod.resW}×${mod.resH}</div><div class="metric-note">${f0(mod.pixelsPerMod)} px / mod</div></div>
          <div class="metric-box"><div class="metric-label">Total Modules</div><div class="metric-value">${solved.totals.modules}</div><div class="metric-note">${solved.modRows} rows high</div></div>
          <div class="metric-box"><div class="metric-label">Weight / Module</div><div class="metric-value">${mod.weightKg} kg</div><div class="metric-note">${mod.maxWatts}W max / ${mod.avgWatts}W avg</div></div>
          ${mod.isFlexible
            ? `<div class="metric-box"><div class="metric-label">Min Bend Radius</div><div class="metric-value">${mod.minBendRadiusMm} mm</div><div class="metric-note">Magnetic / Front Service</div></div>`
            : `<div class="metric-box"><div class="metric-label">Thickness / Svc</div><div class="metric-value">${mod.thicknessMm} mm</div><div class="metric-note">${esc(mod.serviceAccess)}</div></div>`}
        </div>
        ${mod.isFlexible && solved.warnings.length ? `<div class="alert danger wb-mt">⚠ Curve-radius safety warning triggered — adjust segment radius ≥ ${mod.minBendRadiusMm} mm below.</div>` : ''}
      </div>

      <!-- STEP 2: CABINET SELECTION & MATRIX BUILDER -->
      <div class="card accent-green wb-step-card" id="wb-step-2">
        <div class="card-header">
          <div>
            <h3 class="card-title">Step 2 — Cabinet Selection &amp; Matrix Mode</h3>
            <p class="card-sub">Both Rigid &amp; Flexible options stay visible • Snaps cleanly from Step 1 module</p>
          </div>
          <button type="button" id="wb-open-custom-spec" class="chip active">+ Create Custom Cabinet</button>
        </div>

        <div class="segmented wb-seg-wrap" role="radiogroup" aria-label="Cabinet Build Mode">
          <button type="button" class="${ub.cabinetMode === 'AUTO_FIT' ? 'active' : ''}" data-wb-cabmode="AUTO_FIT">Auto-Fit from Modules</button>
          <button type="button" class="${ub.cabinetMode === 'FLEX_FRAME' ? 'active' : ''}" data-wb-cabmode="FLEX_FRAME">Flexible / Curved Frame</button>
          ${matrixUnlocked
            ? `<button type="button" class="${ub.cabinetMode === 'MIXED_MATRIX' ? 'active' : ''}" data-wb-cabmode="MIXED_MATRIX">Custom / Mixed Matrix</button>`
            : planMode === 'free'
              ? `<button type="button" class="is-locked" data-wb-locked-matrix="1">🔒 Mixed Matrix</button>`
              : ''}
        </div>

        <div class="wb-autofit-grid wb-mt">
          ${cands.map((c) => {
            const active = ub.cabinetMode === 'AUTO_FIT' && ub.autoFitTarget === c.id;
            return `
              <button type="button" class="wb-cab-tile ${active ? 'active' : ''}" data-wb-autofit="${c.id}">
                <div class="wb-tile-top">
                  <strong>${c.wMm}×${c.hMm} mm</strong>
                  <span class="badge ${c.isExact ? 'green' : 'amber'}">${c.isExact ? 'EXACT' : 'SNAPPED'}</span>
                </div>
                <small>${c.cols}×${c.rows} modules (${c.modCount} pcs) • ${c.weightKg} kg • ${c.maxWatts}W</small>
              </button>
            `;
          }).join('')}
        </div>

        ${ub.cabinetMode === 'MIXED_MATRIX' && matrixUnlocked ? `
          <div class="alert info wb-mt" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span>Use the touch-drag <strong>Matrix</strong> tab to swap, rotate, and snap mixed cabinet sizes freely.</span>
            <button type="button" class="chip active" id="wb-jump-matrix">Open Touch-Drag Matrix →</button>
          </div>
        ` : ''}
      </div>

      <!-- STEP 3: SEGMENT-BASED WALL DRAWER, SNAP & 3D CURVE STUDIO -->
      <div class="card accent-cyan wb-step-card" id="wb-step-3">
        <div class="card-header">
          <div>
            <h3 class="card-title">Step 3 — Segment Wall Drawer, Snap &amp; 3D Curve Studio</h3>
            <p class="card-sub">Every segment anchors to the previous segment's end hinge — edit length, radius, angle &amp; direction only</p>
          </div>
          <div class="wb-btn-wrap">
            <button type="button" id="wb-snap-align" class="chip active">⚡ Snap &amp; Align Segments</button>
            <button type="button" id="wb-add-flat" class="chip">+ Flat</button>
            <button type="button" id="wb-add-curve" class="chip">+ Curve</button>
            <button type="button" id="wb-add-corner" class="chip">+ 90° Corner</button>
          </div>
        </div>

        <!-- Curve Studio Cabinet Selector -->
        <div class="field-grid cols-3">
          <div class="field">
            <label for="wb-curve-cab">Curve Studio Cabinet</label>
            <select id="wb-curve-cab">
              ${CURVE_STUDIO_CABINETS.map((c) => `<option value="${esc(c.id)}" ${ub.curveCabinetId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          ${ub.curveCabinetId === 'custom_curve' || ub.debugShowAllControls ? `
            <div class="field"><label for="wb-cc-w">Curve Custom W (mm)</label><input id="wb-cc-w" type="number" min="120" max="2000" step="10" value="${ub.curveCustomWMm}" /></div>
            <div class="field"><label for="wb-cc-h">Curve Custom H (mm)</label><input id="wb-cc-h" type="number" min="120" max="2000" step="10" value="${ub.curveCustomHMm}" /></div>
            <div class="field"><label for="wb-cc-lock">Custom Lock (±°)</label><input id="wb-cc-lock" type="number" min="1" max="45" step="1" value="${ub.curveCustomLockDeg}" /></div>
          ` : `
            <div class="field"><label>Active Flat Cab</label><div class="wb-readonly-pill mono">${solved.flatCabinet.wMm}×${solved.flatCabinet.hMm} mm (d=${solved.flatCabinet.dMm})</div></div>
            <div class="field"><label>Curve Limit</label><div class="wb-readonly-pill mono">${solved.curveCabinet.isFlexible ? `Min R=${mod.minBendRadiusMm || 260}mm` : `±${solved.curveCabinet.maxLockDeg}° / joint`}</div></div>
          `}
        </div>

        ${bendWarning}

        <!-- Dual Synced Views: 2D Top-Down Path Sketcher + 3D Interactive Preview -->
        <div class="wb-dual-canvas wb-mt">
          <div class="wb-canvas-box">
            <div class="wb-canvas-head"><span>2D Top-Down Path Sketcher</span><span class="mono">${solved.segments.length} segs</span></div>
            <canvas id="wb-canvas-2d" class="wb-canvas" aria-label="2D top-down LED wall segment sketcher"></canvas>
          </div>
          <div class="wb-canvas-box">
            <div class="wb-canvas-head">
              <span>Synced 3D Preview</span>
              <span class="wb-cam-btns">
                <button type="button" class="chip" data-wb-cam="ISO">Iso</button>
                <button type="button" class="chip" data-wb-cam="TOP">Top</button>
                <button type="button" class="chip" data-wb-cam="FRONT">Front</button>
                <button type="button" class="chip" data-wb-cam="ZIN">+</button>
                <button type="button" class="chip" data-wb-cam="ZOUT">−</button>
              </span>
            </div>
            <canvas id="wb-canvas-3d" class="wb-canvas" aria-label="Interactive 3D LED wall segment preview"></canvas>
          </div>
        </div>

        <!-- Ordered Segments List -->
        <div class="wb-seg-list wb-mt">
          ${solved.segments.map((sr, i) => {
            const seg = sr.seg;
            return `
              <div class="wb-seg-item status-${sr.status.toLowerCase()}" data-wb-seg-idx="${i}">
                <div class="wb-seg-head">
                  <div class="wb-seg-title-row">
                    <span class="mono wb-seg-num">S${i + 1}</span>
                    <input type="text" class="wb-seg-label-inp" data-seg-field="label" data-seg-idx="${i}" value="${esc(seg.label)}" aria-label="Segment ${i + 1} label" />
                    ${statusBadgeHtml(sr.status)}
                  </div>
                  <div class="wb-seg-actions">
                    <button type="button" class="chip" data-seg-move="${i}:-1" ${i === 0 ? 'disabled' : ''} aria-label="Move segment up">↑</button>
                    <button type="button" class="chip" data-seg-move="${i}:1" ${i === solved.segments.length - 1 ? 'disabled' : ''} aria-label="Move segment down">↓</button>
                    <button type="button" class="chip" data-seg-dup="${i}" aria-label="Duplicate segment">⧉</button>
                    <button type="button" class="chip danger-chip" data-seg-del="${i}" ${solved.segments.length <= 1 ? 'disabled' : ''} aria-label="Delete segment">✕</button>
                  </div>
                </div>

                <div class="wb-seg-anchor mono">
                  ${i === 0
                    ? 'Start Origin (0, 0 mm) • 0°'
                    : `Snapped to S${i} end hinge (${sr.startAnchor.x}, ${sr.startAnchor.y} mm) • ${sr.startAnchor.headingDeg}°`}
                </div>

                <div class="field-grid cols-3 wb-mt-sm">
                  <div class="field">
                    <label>Type</label>
                    <select data-seg-field="type" data-seg-idx="${i}">
                      <option value="FLAT" ${seg.type === 'FLAT' ? 'selected' : ''}>Flat (MS / Die-Cast)</option>
                      <option value="CURVE" ${seg.type === 'CURVE' ? 'selected' : ''}>Smooth Curve</option>
                      <option value="CORNER_90" ${seg.type === 'CORNER_90' ? 'selected' : ''}>90° Corner</option>
                    </select>
                  </div>
                  ${seg.type === 'FLAT' ? `
                    <div class="field"><label>Length (mm)</label><input type="number" min="160" max="40000" step="80" data-seg-field="lengthMm" data-seg-idx="${i}" value="${seg.lengthMm}" /></div>
                    <div class="field"><label>Result</label><div class="wb-readonly-pill mono">${sr.cabinetCount} cabs${sr.remainderMm > 2 ? ` + ${sr.remainderMm}mm` : ''}</div></div>
                  ` : seg.type === 'CURVE' ? `
                    <div class="field"><label>Radius (mm)</label><input type="number" min="120" max="25000" step="50" data-seg-field="radiusMm" data-seg-idx="${i}" value="${seg.radiusMm}" /></div>
                    <div class="field"><label>Arc Angle (°)</label><input type="number" min="5" max="270" step="5" data-seg-field="arcAngleDeg" data-seg-idx="${i}" value="${seg.arcAngleDeg}" /></div>
                    <div class="field">
                      <label>Direction</label>
                      <select data-seg-field="direction" data-seg-idx="${i}">
                        <option value="CONCAVE" ${seg.direction === 'CONCAVE' ? 'selected' : ''}>Concave (In)</option>
                        <option value="CONVEX" ${seg.direction === 'CONVEX' ? 'selected' : ''}>Convex (Out)</option>
                      </select>
                    </div>
                  ` : `
                    <div class="field">
                      <label>Corner Strategy</label>
                      <select data-seg-field="cornerMode" data-seg-idx="${i}">
                        <option value="POST_OFFSET" ${seg.cornerMode === 'POST_OFFSET' ? 'selected' : ''}>Corner Post Offset (mm)</option>
                        <option value="MITRE_45" ${seg.cornerMode === 'MITRE_45' ? 'selected' : ''}>45° Mitre Bevel</option>
                        <option value="FLEX_WRAP" ${seg.cornerMode === 'FLEX_WRAP' ? 'selected' : ''}>Flexible Wrap</option>
                      </select>
                    </div>
                    <div class="field">
                      <label>Turn</label>
                      <select data-seg-field="turnDir" data-seg-idx="${i}">
                        <option value="RIGHT" ${seg.turnDir === 'RIGHT' ? 'selected' : ''}>Right (+90°)</option>
                        <option value="LEFT" ${seg.turnDir === 'LEFT' ? 'selected' : ''}>Left (−90°)</option>
                      </select>
                    </div>
                    ${seg.cornerMode === 'POST_OFFSET'
                      ? `<div class="field"><label>Post Offset (mm)</label><input type="number" min="0" max="1000" step="10" data-seg-field="postOffsetMm" data-seg-idx="${i}" value="${seg.postOffsetMm}" /></div>`
                      : seg.cornerMode === 'FLEX_WRAP'
                        ? `<div class="field"><label>Wrap Radius (mm)</label><input type="number" min="80" max="3000" step="10" data-seg-field="wrapRadiusMm" data-seg-idx="${i}" value="${seg.wrapRadiusMm}" /></div>`
                        : `<div class="field"><label>Bevel Allowance</label><div class="wb-readonly-pill mono">${sr.cornerAllowanceMm} mm</div></div>`}
                  `}
                </div>

                <div class="wb-seg-note">
                  <span>${esc(sr.note)}</span>
                  ${sr.remainderMm > 2 ? `<button type="button" class="chip active" data-wb-fill-seg="${i}">Create ${sr.remainderMm}mm Filler Cab</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Totals Strip -->
        <div class="metric-grid wb-mt">
          <div class="metric-box"><div class="metric-label">Total Wall Path</div><div class="metric-value">${f2(solved.totals.pathLengthM)} m</div><div class="metric-note">${f2(solved.totals.pathLengthFt)} ft • ${f2(solved.totals.areaSqM)} m²</div></div>
          <div class="metric-box"><div class="metric-label">Resolution</div><div class="metric-value">${solved.totals.megapixels} MP</div><div class="metric-note">${f0(solved.totals.pixels)} px • ${solved.totals.dataPorts} ports</div></div>
          <div class="metric-box"><div class="metric-label">Power / Weight</div><div class="metric-value">${f2(solved.totals.maxKw)} kW</div><div class="metric-note">Avg ${f2(solved.totals.avgKw)} kW • ${f0(solved.totals.weightKg)} kg</div></div>
          <div class="metric-box"><div class="metric-label">Fillers / Rx Cards</div><div class="metric-value">${solved.totals.fillersCount} / ${solved.totals.receivingCards}</div><div class="metric-note">${solved.totals.cabinets} cabs • ${solved.totals.modules} mods</div></div>
        </div>
      </div>

      <!-- STEP 4: CUSTOM CABINET AUTO-SPEC CARD (Auto-opens on filler or click) -->
      ${ub.customSpecOpen || draft || ub.debugShowAllControls || solved.fillers.length > 0 ? (() => {
        const d = draft || buildAutoCustomCabinetDraft({
          ub,
          targetWidthMm: solved.fillers[0]?.widthMm || mod.wMm * 2,
          targetHeightMm: solved.wallHeightMm,
          reason: solved.fillers[0]?.note || 'Custom module-snapped cabinet',
        });
        return `
          <div class="card accent-amber wb-step-card" id="wb-custom-spec-card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Custom Cabinet Auto-Spec (Snapped to Step 1 Module)</h3>
                <p class="card-sub">${esc(d.reason || 'Auto-filled from active module multiples')} — saves directly to JSONB state, BOM &amp; PDF</p>
              </div>
              <span class="badge amber">${d.cols}×${d.rows} MOD</span>
            </div>
            <div class="field-grid cols-3">
              <div class="field"><label for="wb-cs-name">Name</label><input id="wb-cs-name" type="text" value="${esc(d.name)}" /></div>
              <div class="field"><label for="wb-cs-sku">SKU</label><input id="wb-cs-sku" type="text" value="${esc(d.sku)}" /></div>
              <div class="field"><label for="wb-cs-cols">Module Cols (×${mod.wMm}mm)</label><input id="wb-cs-cols" type="number" min="1" max="16" value="${d.cols}" /></div>
              <div class="field"><label for="wb-cs-rows">Module Rows (×${mod.hMm}mm)</label><input id="wb-cs-rows" type="number" min="1" max="16" value="${d.rows}" /></div>
              <div class="field"><label for="wb-cs-mat">Material / Frame</label><input id="wb-cs-mat" type="text" value="${esc(d.material)}" /></div>
              <div class="field"><label for="wb-cs-svc">Service Side</label><input id="wb-cs-svc" type="text" value="${esc(d.serviceAccess)}" /></div>
              <div class="field"><label for="wb-cs-joint">Joint / Bend Type</label><input id="wb-cs-joint" type="text" value="${esc(d.jointBendType)}" /></div>
              <div class="field"><label>Snapped Size (mm)</label><div class="wb-readonly-pill mono">${d.wMm}×${d.hMm}×${d.dMm} mm</div></div>
              <div class="field"><label>Weight / Power</label><div class="wb-readonly-pill mono">${d.weightKg} kg • ${d.maxWatts}W max</div></div>
            </div>
            <div class="metric-grid wb-mt">
              <div class="metric-box"><div class="metric-label">Pixels</div><div class="metric-value">${d.resW}×${d.resH}</div><div class="metric-note">${f0(d.pixels)} px</div></div>
              <div class="metric-box"><div class="metric-label">Receiving Cards</div><div class="metric-value">${d.receivingCards}</div><div class="metric-note">Auto load check</div></div>
              <div class="metric-box"><div class="metric-label">Data Ports</div><div class="metric-value">${d.portsNeeded}</div><div class="metric-note">~650k px/port</div></div>
              <div class="metric-box"><div class="metric-label">Modules Used</div><div class="metric-value">${d.modCount}</div><div class="metric-note">P${d.pitchMm}</div></div>
            </div>
            <div class="btn-row wb-mt">
              <button type="button" id="wb-save-custom-cab" class="btn primary">✓ Save Custom Cabinet to Catalog &amp; BOM</button>
              <button type="button" id="wb-close-custom-spec" class="btn">Close</button>
            </div>
          </div>
        `;
      })() : ''}
    </div>
  `;
}

/**
 * Binds all interactive events & mounts synced 2D/3D canvases for the Unified Wall Builder.
 */
export function bindUnifiedWallBuilderEvents({
  container,
  studio,
  onSave,
  rerender,
  onSaveCustomCabinet,
  onJumpToMatrix,
  onUpgradePrompt,
  showToast,
}) {
  if (!container) return;
  const ub = normalizeUnifiedBuilderState(studio.unifiedBuilder);
  studio.unifiedBuilder = ub;
  const solved = solveWallSegments(ub);
  const mod = solved.moduleSpec;

  const commit = (shouldRerender = true) => {
    studio.unifiedBuilder = ub;
    onSave?.();
    if (shouldRerender) rerender?.();
  };

  // Debug Show All Controls toggle
  container.querySelector('#wb-debug-all')?.addEventListener('change', (e) => {
    ub.debugShowAllControls = Boolean(e.target.checked);
    commit(true);
    showToast?.(ub.debugShowAllControls ? 'Debug: Showing all builder controls' : 'Debug view off');
  });

  // Step 1 Module controls
  container.querySelectorAll('[data-wb-modtype]').forEach((b) => {
    b.addEventListener('click', () => {
      ub.moduleType = b.dataset.wbModtype === 'FLEXIBLE' ? 'FLEXIBLE' : 'RIGID';
      if (ub.moduleType === 'FLEXIBLE') {
        ub.cabinetMode = 'FLEX_FRAME';
        ub.curveCabinetId = 'flex_mag_frame';
      } else if (ub.curveCabinetId === 'flex_mag_frame') {
        ub.curveCabinetId = 'art_500x1000_10';
        ub.cabinetMode = 'AUTO_FIT';
      }
      commit(true);
    });
  });

  container.querySelector('#wb-pitch')?.addEventListener('change', (e) => {
    ub.pitchMm = Number(e.target.value) || 2.5;
    studio.pitchMm = ub.pitchMm;
    commit(true);
  });
  container.querySelector('#wb-mod-preset')?.addEventListener('change', (e) => {
    ub.moduleSizePreset = e.target.value;
    commit(true);
  });
  container.querySelector('#wb-wall-h')?.addEventListener('change', (e) => {
    ub.wallHeightMm = Math.max(320, Math.min(12000, Number(e.target.value) || 1920));
    commit(true);
  });
  container.querySelector('#wb-mod-w')?.addEventListener('change', (e) => {
    ub.customModWMm = Math.max(80, Math.min(640, Number(e.target.value) || 320));
    commit(true);
  });
  container.querySelector('#wb-mod-h')?.addEventListener('change', (e) => {
    ub.customModHMm = Math.max(80, Math.min(640, Number(e.target.value) || 160));
    commit(true);
  });

  // Step 2 Cabinet controls
  container.querySelectorAll('[data-wb-cabmode]').forEach((b) => {
    b.addEventListener('click', () => {
      ub.cabinetMode = b.dataset.wbCabmode;
      if (ub.cabinetMode === 'FLEX_FRAME') {
        ub.moduleType = 'FLEXIBLE';
        ub.curveCabinetId = 'flex_mag_frame';
      }
      commit(true);
    });
  });
  container.querySelectorAll('[data-wb-locked-matrix]').forEach((b) => {
    b.addEventListener('click', () => onUpgradePrompt?.('Mixed Cabinet Matrix Builder'));
  });
  container.querySelectorAll('[data-wb-autofit]').forEach((b) => {
    b.addEventListener('click', () => {
      ub.cabinetMode = 'AUTO_FIT';
      ub.autoFitTarget = b.dataset.wbAutofit;
      commit(true);
    });
  });
  container.querySelector('#wb-jump-matrix')?.addEventListener('click', () => onJumpToMatrix?.());

  // Step 3 Curve Studio cabinet selector
  container.querySelector('#wb-curve-cab')?.addEventListener('change', (e) => {
    ub.curveCabinetId = e.target.value;
    commit(true);
  });
  container.querySelector('#wb-cc-w')?.addEventListener('change', (e) => {
    ub.curveCustomWMm = Math.max(120, Math.min(2000, Number(e.target.value) || 500));
    commit(true);
  });
  container.querySelector('#wb-cc-h')?.addEventListener('change', (e) => {
    ub.curveCustomHMm = Math.max(120, Math.min(2000, Number(e.target.value) || 1000));
    commit(true);
  });
  container.querySelector('#wb-cc-lock')?.addEventListener('change', (e) => {
    ub.curveCustomLockDeg = Math.max(1, Math.min(45, Number(e.target.value) || 10));
    commit(true);
  });

  // Add / Snap / Align segments
  const addSeg = (type) => {
    const idx = ub.segments.length + 1;
    ub.segments.push({
      id: `seg_${Date.now()}_${idx}`,
      label: type === 'FLAT' ? `Flat Wing ${idx}` : type === 'CURVE' ? `Curve ${idx}` : `Corner ${idx}`,
      type,
      lengthMm: 1920,
      radiusMm: Math.max(mod.minBendRadiusMm || 2000, 1800),
      arcAngleDeg: 45,
      direction: 'CONCAVE',
      turnDir: 'RIGHT',
      cornerMode: 'POST_OFFSET',
      postOffsetMm: 120,
      wrapRadiusMm: Math.max(mod.minBendRadiusMm || 260, 260),
    });
    commit(true);
  };
  container.querySelector('#wb-add-flat')?.addEventListener('click', () => addSeg('FLAT'));
  container.querySelector('#wb-add-curve')?.addEventListener('click', () => addSeg('CURVE'));
  container.querySelector('#wb-add-corner')?.addEventListener('click', () => addSeg('CORNER_90'));
  container.querySelector('#wb-snap-align')?.addEventListener('click', () => {
    const res = snapAndAlignSegments(ub);
    studio.unifiedBuilder = res.state;
    onSave?.();
    rerender?.();
    showToast?.(res.snappedCount > 0 ? `Snapped & aligned ${res.snappedCount} segment constraint(s)!` : 'All segments already hinge-aligned.');
  });

  // Reorder / Duplicate / Delete segments
  container.querySelectorAll('[data-seg-move]').forEach((b) => {
    b.addEventListener('click', () => {
      const [idxStr, dirStr] = b.dataset.segMove.split(':');
      const idx = Number(idxStr), to = idx + Number(dirStr);
      if (to < 0 || to >= ub.segments.length) return;
      const tmp = ub.segments[idx];
      ub.segments[idx] = ub.segments[to];
      ub.segments[to] = tmp;
      commit(true);
    });
  });
  container.querySelectorAll('[data-seg-dup]').forEach((b) => {
    b.addEventListener('click', () => {
      const idx = Number(b.dataset.segDup);
      const src = ub.segments[idx];
      if (!src) return;
      ub.segments.splice(idx + 1, 0, { ...src, id: `seg_${Date.now()}`, label: `${src.label} Copy` });
      commit(true);
    });
  });
  container.querySelectorAll('[data-seg-del]').forEach((b) => {
    b.addEventListener('click', () => {
      if (ub.segments.length <= 1) return;
      ub.segments.splice(Number(b.dataset.segDel), 1);
      commit(true);
    });
  });

  // Segment inline field editors
  container.querySelectorAll('[data-seg-field]').forEach((el) => {
    el.addEventListener('change', (e) => {
      const idx = Number(el.dataset.segIdx);
      const field = el.dataset.segField;
      const seg = ub.segments[idx];
      if (!seg) return;
      const numFields = ['lengthMm', 'radiusMm', 'arcAngleDeg', 'postOffsetMm', 'wrapRadiusMm'];
      seg[field] = numFields.includes(field) ? Number(e.target.value) || 0 : e.target.value;
      commit(true);
    });
  });

  // Open Custom Cabinet Auto-Spec Card (manual or from segment remainder)
  container.querySelector('#wb-open-custom-spec')?.addEventListener('click', () => {
    ub.customSpecOpen = true;
    ub.customSpecDraft = buildAutoCustomCabinetDraft({
      ub,
      targetWidthMm: solved.fillers[0]?.widthMm || mod.wMm * 2,
      targetHeightMm: solved.wallHeightMm,
      reason: solved.fillers[0]?.note || 'Custom cabinet created from Step 1 module',
    });
    commit(true);
    container.querySelector('#wb-custom-spec-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  container.querySelectorAll('[data-wb-fill-seg]').forEach((b) => {
    b.addEventListener('click', () => {
      const sr = solved.segments[Number(b.dataset.wbFillSeg)];
      if (!sr) return;
      ub.customSpecOpen = true;
      ub.customSpecDraft = buildAutoCustomCabinetDraft({
        ub,
        targetWidthMm: sr.remainderMm,
        targetHeightMm: solved.wallHeightMm,
        reason: `Filler for Segment ${sr.index + 1} "${sr.seg.label}" (${sr.remainderMm} mm remainder)`,
        segmentIndex: sr.index,
        jointBendType: sr.seg.type === 'CURVE' ? 'Curved Remainder Filler' : 'Straight Edge Filler',
      });
      commit(true);
      container.querySelector('#wb-custom-spec-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  // Custom Cabinet Auto-Spec live editing & Save
  const updateDraft = (fn) => {
    const cur = ub.customSpecDraft || buildAutoCustomCabinetDraft({ ub, targetWidthMm: mod.wMm * 2, targetHeightMm: solved.wallHeightMm });
    fn(cur);
    const recomputed = buildAutoCustomCabinetDraft({
      ub,
      targetWidthMm: cur.cols * mod.wMm,
      targetHeightMm: cur.rows * mod.hMm,
      reason: cur.reason,
      segmentIndex: cur.segmentIndex,
      jointBendType: cur.jointBendType,
    });
    ub.customSpecDraft = { ...recomputed, name: cur.name, sku: cur.sku, material: cur.material, serviceAccess: cur.serviceAccess, jointBendType: cur.jointBendType };
    commit(true);
  };
  container.querySelector('#wb-cs-cols')?.addEventListener('change', (e) => updateDraft((d) => { d.cols = Math.max(1, Math.min(16, Number(e.target.value) || 1)); }));
  container.querySelector('#wb-cs-rows')?.addEventListener('change', (e) => updateDraft((d) => { d.rows = Math.max(1, Math.min(16, Number(e.target.value) || 1)); }));
  container.querySelector('#wb-cs-name')?.addEventListener('change', (e) => { if (ub.customSpecDraft) ub.customSpecDraft.name = e.target.value; commit(false); });
  container.querySelector('#wb-cs-sku')?.addEventListener('change', (e) => { if (ub.customSpecDraft) ub.customSpecDraft.sku = e.target.value; commit(false); });
  container.querySelector('#wb-cs-mat')?.addEventListener('change', (e) => { if (ub.customSpecDraft) ub.customSpecDraft.material = e.target.value; commit(false); });
  container.querySelector('#wb-cs-svc')?.addEventListener('change', (e) => { if (ub.customSpecDraft) ub.customSpecDraft.serviceAccess = e.target.value; commit(false); });
  container.querySelector('#wb-cs-joint')?.addEventListener('change', (e) => { if (ub.customSpecDraft) ub.customSpecDraft.jointBendType = e.target.value; commit(false); });

  container.querySelector('#wb-save-custom-cab')?.addEventListener('click', () => {
    const d = ub.customSpecDraft || buildAutoCustomCabinetDraft({ ub, targetWidthMm: solved.fillers[0]?.widthMm || mod.wMm * 2, targetHeightMm: solved.wallHeightMm });
    onSaveCustomCabinet?.({
      ...d,
      name: container.querySelector('#wb-cs-name')?.value || d.name,
      sku: container.querySelector('#wb-cs-sku')?.value || d.sku,
      material: container.querySelector('#wb-cs-mat')?.value || d.material,
      serviceAccess: container.querySelector('#wb-cs-svc')?.value || d.serviceAccess,
      jointBendType: container.querySelector('#wb-cs-joint')?.value || d.jointBendType,
    });
    ub.customSpecOpen = false;
    ub.customSpecDraft = null;
    commit(true);
  });
  container.querySelector('#wb-close-custom-spec')?.addEventListener('click', () => {
    ub.customSpecOpen = false;
    ub.customSpecDraft = null;
    commit(true);
  });

  // Mount synced 2D sketcher & 3D orbit path preview
  const c2d = container.querySelector('#wb-canvas-2d');
  if (c2d) drawSegmentPath2D(c2d, solved);

  const c3d = container.querySelector('#wb-canvas-3d');
  if (c3d) {
    activePath3DCtrl = mountSegmentPath3D(c3d, solved, ub, (view) => {
      Object.assign(ub, view);
      onSave?.();
    });
    container.querySelectorAll('[data-wb-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.wbCam;
        if (mode === 'ZIN') activePath3DCtrl?.zoomBy(0.2);
        else if (mode === 'ZOUT') activePath3DCtrl?.zoomBy(-0.2);
        else activePath3DCtrl?.setPreset(mode);
      });
    });
  }
}
