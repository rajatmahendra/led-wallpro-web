// LED WallPro — Unified Cabinet Matrix, Custom Order Builder, Curve Planner & Immersive Room Studio UI
// Zero-bundler ES module integrating cleanly with existing Calc / Quote / PDF / Auth / PWA architecture.

import { esc, f0, f1, f2 } from './engine.js';
import { getLockedWatermarkPageDataUrl, LOCKED_CMS_WATERMARK } from './pdf-export.js';
import {
  buildEffectiveCabinetSpec,
  buildStudioExportJson,
  calculateImmersiveRoom,
  DEFAULT_FLOOR_CABINET,
  findCabinetById,
  formatDimAll,
  ftToMm,
  getAllCabinets,
  mmToFt,
  mmToM,
  mToMm,
  normalizeCustomCabinet,
  planCurvedScreen,
  ROOM_MODES,
  solveCabinetMatrix,
} from './studio-catalog.js';
import {
  drawCurveTopDown,
  mountImmersiveRoomCanvas,
  mountMatrixViewport,
} from './studio-canvas.js';
import {
  DEFAULT_UNIFIED_BUILDER_STATE,
  normalizeUnifiedBuilderState,
  solveWallSegments,
} from './wall-builder-engine.js';
import {
  bindUnifiedWallBuilderEvents,
  buildUnifiedWallBuilderHtml,
  destroyWallBuilderCanvases,
} from './wall-builder-ui.js';

export const DEFAULT_STUDIO_STATE = {
  subTab: 'catalog', // 'catalog' | 'matrix' | 'curve' | 'room'
  searchQuery: '',
  categoryFilter: 'ALL', // 'ALL' | 'FIXED' | 'RENTAL' | 'CUSTOM'
  primaryCabId: 'fx_960x960',
  secondaryCabId: 'fx_960x1280',
  primaryRotate: false,
  secondaryRotate: true,
  primaryCustomWMm: null,
  primaryCustomHMm: null,
  secondaryCustomWMm: null,
  secondaryCustomHMm: null,
  pitchMm: 2.5,
  fitMode: 'MIXED', // 'SINGLE' | 'MIXED'
  solverPriority: 'EXACT_ONLY', // 'EXACT_ONLY' | 'NEAREST'
  rounding: 'EXACT', // 'EXACT' | 'UP' | 'DOWN'
  qtyMode: 'AUTO', // 'AUTO' | 'COLUMNS' | 'TOTAL'
  primaryQty: '',
  secondaryQty: '',
  mixedAxis: 'AUTO', // 'AUTO' | 'HORIZONTAL' | 'VERTICAL'
  manualCells: null,
  targetUnit: 'ft', // 'ft' | 'm' | 'mm'
  targetW: 10.5,
  targetH: 6.3,
  sparePct: 5,
  controllerBrand: 'NOVASTAR',
  bitDepth: 8,
  matrixOpts: {
    showLabels: true,
    showDataRuns: true,
    showPowerRuns: false,
    showSeams: true,
    editMode: false,
  },
  curve: {
    inputMode: 'ARC',
    targetSpanM: 8.0,
    curveSpecMode: 'ANGLE',
    curveValue: 45,
    direction: 'CONCAVE',
    viewingDistM: 6.0,
    env: 'OUTDOOR',
    cabinetId: 'rn_500x1000',
  },
  room: {
    mode: 'CAVE_3WALL',
    lengthM: 6.0,
    widthM: 8.0,
    heightM: 4.0,
    wallPitchMm: 1.86,
    ceilingPitchMm: 2.5,
    floorPitchMm: 3.91,
    wallCabId: 'rn_500x500',
    redundancy: true,
    controllerBrand: 'NOVASTAR',
    camYaw: -32,
    camPitch: 24,
    camZoom: 1.0,
    bomChecked: {},
    lastSavedConfigId: null,
    lastSavedVersion: 0,
  },
  customCabinets: [],
  editingCustomId: null,
  unifiedBuilder: structuredClone(DEFAULT_UNIFIED_BUILDER_STATE),
};

let activeMatrixCtrl = null;
let modalMatrixCtrl = null;
let activeRoomCtrl = null;
let selectedInspectCell = null;

export function destroyStudioCanvases() {
  if (activeMatrixCtrl) { activeMatrixCtrl.destroy(); activeMatrixCtrl = null; }
  if (activeRoomCtrl) { activeRoomCtrl.destroy(); activeRoomCtrl = null; }
  destroyWallBuilderCanvases();
}

function getTargetDimsMm(studio) {
  const w = Math.max(0.5, Number(studio.targetW) || 12);
  const h = Math.max(0.5, Number(studio.targetH) || 8);
  if (studio.targetUnit === 'mm') return { wMm: Math.max(250, w), hMm: Math.max(250, h) };
  if (studio.targetUnit === 'm') return { wMm: mToMm(w), hMm: mToMm(h) };
  return { wMm: ftToMm(w), hMm: ftToMm(h) };
}

export function computeStudioSnapshot(studio) {
  const allCabs = getAllCabinets(studio.customCabinets);
  const primaryBase = findCabinetById(studio.primaryCabId, studio.customCabinets);
  const secondaryBase = findCabinetById(studio.secondaryCabId, studio.customCabinets);
  const primary = buildEffectiveCabinetSpec(primaryBase, {
    customWMm: studio.primaryCustomWMm,
    customHMm: studio.primaryCustomHMm,
    rotated: Boolean(studio.primaryRotate),
  });
  const secondary = buildEffectiveCabinetSpec(secondaryBase, {
    customWMm: studio.secondaryCustomWMm,
    customHMm: studio.secondaryCustomHMm,
    rotated: Boolean(studio.secondaryRotate),
  });
  const { wMm, hMm } = getTargetDimsMm(studio);
  const matrix = solveCabinetMatrix({
    targetWMm: wMm,
    targetHMm: hMm,
    primaryCabinet: primary,
    secondaryCabinet: secondary,
    fitMode: studio.fitMode,
    rounding: studio.rounding,
    solverPriority: studio.solverPriority || 'EXACT_ONLY',
    qtyMode: studio.qtyMode || 'AUTO',
    primaryQty: studio.primaryQty,
    secondaryQty: studio.secondaryQty,
    mixedAxis: studio.mixedAxis || 'AUTO',
    catalog: allCabs,
    pitchMm: studio.pitchMm,
    sparePct: studio.sparePct,
    controllerBrand: studio.controllerBrand,
    bitDepth: studio.bitDepth,
    manualCells: studio.manualCells || null,
  });
  const curveCab = findCabinetById(studio.curve.cabinetId, studio.customCabinets);
  const curve = planCurvedScreen({
    ...studio.curve,
    cabinet: curveCab,
    customCabinets: studio.customCabinets,
  });
  const roomWallCab = findCabinetById(studio.room.wallCabId, studio.customCabinets);
  const room = calculateImmersiveRoom({
    ...studio.room,
    wallCabinet: roomWallCab,
    floorCabinet: DEFAULT_FLOOR_CABINET,
    customCabinets: studio.customCabinets,
  });
  const unifiedSolved = solveWallSegments(normalizeUnifiedBuilderState(studio.unifiedBuilder));
  return { matrix, curve, room, primary, secondary, unifiedSolved };
}

function buildInspectPanelHtml(cell, allowActions = true) {
  if (!cell) {
    return `<div class="studio-inspect-empty">Tap any cabinet to inspect exact dimensions, weight, wattage, data port &amp; AC branch. Turn on <strong>Drag/Edit</strong> to move, swap, rotate, or delete cabinets with magnetic snapping.</div>`;
  }
  const dims = formatDimAll(cell.wMm, cell.hMm);
  return `
    <div class="studio-inspect-grid">
      <div><small>Cabinet Slot</small><strong class="mono">${esc(cell.id)} (${cell.isSecondary ? 'Secondary Fill' : 'Primary'})</strong></div>
      <div><small>SKU / Model</small><strong>${esc(cell.sku)}</strong></div>
      <div><small>Dimensions</small><strong class="mono">${esc(dims.mm)} (${esc(dims.ft)})</strong></div>
      <div><small>Resolution</small><strong class="mono">${cell.resW} × ${cell.resH} px</strong></div>
      <div><small>Weight</small><strong class="mono">${cell.weightKg} kg</strong></div>
      <div><small>Power (Max / Avg)</small><strong class="mono">${cell.maxWatts} W / ${cell.avgWatts} W</strong></div>
      <div><small>Service / IP</small><strong>${esc(cell.serviceAccess)} • ${esc(cell.ipRating)}</strong></div>
      <div><small>Data / Power Run</small><strong class="mono">Port P${cell.portIdx + 1} • Branch AC${cell.powerGroupIdx + 1}</strong></div>
      ${cell.maxCurveLockDeg > 0 ? `<div><small>Curve Lock</small><strong class="mono">±${cell.maxCurveLockDeg}° max</strong></div>` : ''}
      ${cell.unitRateInr > 0 ? `<div><small>Custom Unit Rate</small><strong class="mono">₹${f0(cell.unitRateInr)}</strong></div>` : ''}
    </div>
    ${allowActions ? `
      <div class="studio-cell-actions">
        <button type="button" class="chip" data-cell-rotate="${esc(cell.id)}">↻ Rotate 90°</button>
        <button type="button" class="chip danger" data-cell-delete="${esc(cell.id)}">🗑 Delete Cabinet</button>
      </div>
    ` : ''}
  `;
}

function buildCatalogViewHtml(studio, planMode = 'admin') {
  const all = getAllCabinets(studio.customCabinets);
  const q = String(studio.searchQuery || '').trim().toLowerCase();
  const filtered = all.filter((cab) => {
    if (studio.categoryFilter === 'FIXED' && cab.category !== 'FIXED') return false;
    if (studio.categoryFilter === 'RENTAL' && cab.category !== 'RENTAL') return false;
    if (studio.categoryFilter === 'CUSTOM' && !cab.isCustom) return false;
    if (!q) return true;
    const hay = `${cab.name} ${cab.sku} ${cab.category} ${cab.wMm}x${cab.hMm} ${cab.notes} ${(cab.tags || []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  const editing = studio.editingCustomId
    ? studio.customCabinets.find((c) => c.id === studio.editingCustomId) || null
    : null;

  return `
    <div class="card accent-cyan">
      <div class="card-header">
        <div>
          <h2 class="card-title">Fixed &amp; Rental Cabinet Catalog (${all.length})</h2>
          <p class="card-sub">Search, filter &amp; assign Primary or Secondary fill cabinets (mm / ft / m, weight, watts, curve tolerance)</p>
        </div>
        <span class="badge">${filtered.length} SHOWN</span>
      </div>

      <div class="studio-search-row">
        <input id="studio-cab-search" type="text" placeholder="Search size (e.g. 500x1000, 1920, COB, rental, curve)…" value="${esc(studio.searchQuery)}" />
        <div class="chip-row">
          ${[['ALL', 'All'], ['FIXED', 'Fixed (12)'], ['RENTAL', 'Rental (4)'], ['CUSTOM', `Custom (${studio.customCabinets.length})`]].map(([k, lbl]) => `
            <button type="button" class="chip ${studio.categoryFilter === k ? 'active' : ''}" data-st-cat="${k}">${lbl}</button>
          `).join('')}
        </div>
      </div>

      <div class="studio-catalog-grid">
        ${filtered.length === 0 ? `<div class="alert info">No cabinets match "${esc(studio.searchQuery)}". Try clearing search or create a custom SKU below.</div>` : ''}
        ${filtered.map((cab) => {
          const d = formatDimAll(cab.wMm, cab.hMm);
          const isPri = cab.id === studio.primaryCabId;
          const isSec = cab.id === studio.secondaryCabId;
          const curveText = cab.maxCurveLockDeg > 0
            ? `${cab.concaveMinDeg}° to +${cab.convexMaxDeg}°`
            : 'Flat (0°)';
          return `
            <div class="studio-cab-card ${isPri ? 'is-primary' : ''} ${isSec ? 'is-secondary' : ''}">
              <div class="studio-cab-top">
                <div>
                  <span class="badge ${cab.isCustom ? 'amber' : cab.category === 'RENTAL' ? 'green' : ''}">${esc(cab.isCustom ? 'CUSTOM' : cab.category)}</span>
                  <span class="studio-cab-sku mono">${esc(cab.sku)}</span>
                </div>
                <span class="badge ${cab.maxCurveLockDeg > 0 ? 'green' : ''}">${esc(curveText)}</span>
              </div>
              <div class="studio-cab-title">${esc(cab.name)}</div>
              <div class="studio-cab-dims mono">${esc(d.mm)} • ${esc(d.ft)} • ${esc(d.m)}</div>
              <div class="studio-cab-specs">
                <span><strong>${cab.weightKg} kg</strong> wt</span>
                <span><strong>${cab.maxWatts}/${cab.avgWatts}W</strong> max/avg</span>
                <span><strong>${esc(cab.serviceAccess)}</strong> svc</span>
                <span>Pitches: <strong>${(cab.pitchOptions || [cab.defaultPitch]).slice(0, 4).map((p) => `P${p}`).join(', ')}</strong></span>
              </div>
              <div class="studio-cab-note">${esc(cab.notes || '')}${cab.unitRateInr > 0 ? ` • <strong>₹${f0(cab.unitRateInr)}/cab</strong>` : ''}</div>
              <div class="studio-cab-actions">
                <button type="button" class="chip ${isPri ? 'active' : ''}" data-set-pri="${esc(cab.id)}">${isPri ? '✓ Primary' : 'Set Primary'}</button>
                ${planMode === 'admin' ? `<button type="button" class="chip ${isSec ? 'active' : ''}" data-set-sec="${esc(cab.id)}">${isSec ? '✓ Fill Cab' : '+ Fill Cab'}</button>` : ''}
                <button type="button" class="chip" data-send-curve="${esc(cab.id)}">Curve</button>
                ${cab.isCustom ? `
                  <button type="button" class="chip" data-edit-cust="${esc(cab.id)}">Edit</button>
                  <button type="button" class="chip danger-chip" data-del-cust="${esc(cab.id)}">Delete</button>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="card accent-amber">
      <div class="card-header">
        <div>
          <h2 class="card-title">${editing ? 'Edit Custom Order Cabinet' : 'Custom Order Cabinet Builder'}</h2>
          <p class="card-sub">Create client custom-manufactured cabinets saved offline on your device for Matrix, Curve &amp; BOQ quotes</p>
        </div>
        <span class="badge amber">${editing ? 'EDITING' : 'CLIENT OEM'}</span>
      </div>
      <form id="studio-custom-form" class="saas-form">
        <div class="field-grid">
          <div class="field">
            <label for="sc-name">Cabinet Name</label>
            <input id="sc-name" type="text" required value="${esc(editing?.name || '')}" placeholder="e.g. Custom Die-Cast 800×400" />
          </div>
          <div class="field">
            <label for="sc-sku">SKU / Order Code</label>
            <input id="sc-sku" class="mono" type="text" value="${esc(editing?.sku || '')}" placeholder="e.g. OEM-800x400-P25" />
          </div>
        </div>
        <div class="field-grid cols-3">
          <div class="field">
            <label for="sc-cat">Category</label>
            <select id="sc-cat">
              ${['FIXED', 'RENTAL', 'FLOOR', 'CUSTOM'].map((c) => `<option value="${c}" ${(editing?.category || 'CUSTOM') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="sc-w">Width (mm)</label>
            <input id="sc-w" type="number" step="0.5" min="100" max="3000" value="${editing?.wMm ?? 800}" required />
          </div>
          <div class="field">
            <label for="sc-h">Height (mm)</label>
            <input id="sc-h" type="number" step="0.5" min="100" max="3000" value="${editing?.hMm ?? 400}" required />
          </div>
          <div class="field">
            <label for="sc-d">Depth (mm)</label>
            <input id="sc-d" type="number" min="20" max="400" value="${editing?.dMm ?? 75}" />
          </div>
          <div class="field">
            <label for="sc-pitch">Pixel Pitch (mm)</label>
            <input id="sc-pitch" type="number" step="0.01" min="0.7" max="20" value="${editing?.defaultPitch ?? 2.5}" />
          </div>
          <div class="field">
            <label for="sc-kg">Weight (kg)</label>
            <input id="sc-kg" type="number" step="0.1" min="0.5" max="250" value="${editing?.weightKg ?? 11.2}" />
          </div>
          <div class="field">
            <label for="sc-maxw">Max Watts (W)</label>
            <input id="sc-maxw" type="number" min="10" max="5000" value="${editing?.maxWatts ?? 210}" />
          </div>
          <div class="field">
            <label for="sc-avgw">Avg Watts (W)</label>
            <input id="sc-avgw" type="number" min="5" max="5000" value="${editing?.avgWatts ?? 75}" />
          </div>
          <div class="field">
            <label for="sc-svc">Maintenance</label>
            <select id="sc-svc">
              ${['Front', 'Rear', 'Front/Rear'].map((s) => `<option value="${s}" ${(editing?.serviceAccess || 'Front/Rear') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="sc-curve">Max Curve Lock (°)</label>
            <input id="sc-curve" type="number" step="0.5" min="0" max="25" value="${editing?.maxCurveLockDeg ?? 0}" />
          </div>
          <div class="field">
            <label for="sc-rate">Custom Unit Rate (₹)</label>
            <input id="sc-rate" type="number" min="0" step="100" value="${editing?.unitRateInr ?? 0}" />
          </div>
          <div class="field">
            <label for="sc-env">Environment</label>
            <select id="sc-env">
              <option value="INDOOR" ${(editing?.env || 'INDOOR') === 'INDOOR' ? 'selected' : ''}>Indoor</option>
              <option value="OUTDOOR" ${(editing?.env || '') === 'OUTDOOR' ? 'selected' : ''}>Outdoor (IP65)</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="sc-moq">MOQ / Lead-Time / Manufacturing Note</label>
          <input id="sc-moq" type="text" value="${esc(editing?.moqNote || editing?.notes || '')}" placeholder="e.g. MOQ 20 cabs • 18–21 days factory lead time • Custom CNC lock" />
        </div>
        <div class="btn-row">
          <button type="submit" class="btn primary">${editing ? '💾 Update Custom Cabinet' : '+ Save Custom Cabinet'}</button>
          ${editing ? `<button type="button" id="sc-cancel-edit" class="btn">Cancel Edit</button>` : ''}
        </div>
      </form>
    </div>
  `;
}

function buildMatchStatusBadge(matrix) {
  if (matrix.isExactMatch) {
    return `<span class="badge green studio-match-badge">✓ EXACT MATCH (0 mm gap)</span>`;
  }
  const dw = Math.round(matrix.deltaWMm);
  const dh = Math.round(matrix.deltaHMm);
  const fmtSigned = (v) => (v > 0 ? `+${v}` : `${v}`);
  const dwFt = (dw / 304.8).toFixed(2);
  const dhFt = (dh / 304.8).toFixed(2);
  return `<span class="badge amber studio-match-badge">Gap: ${fmtSigned(dw)} mm (${dw >= 0 ? `+${dwFt}` : dwFt} ft) W • ${fmtSigned(dh)} mm (${dh >= 0 ? `+${dhFt}` : dhFt} ft) H</span>`;
}

function buildMatrixViewHtml(studio, matrix) {
  const all = getAllCabinets(studio.customCabinets);
  const cabOptions = (selectedId) => all.map((c) => `
    <option value="${esc(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${esc(c.sku)} — ${c.wMm}×${c.hMm}mm (${c.isCustom ? 'Custom' : c.category})</option>
  `).join('');

  const pBase = findCabinetById(studio.primaryCabId, studio.customCabinets);
  const sBase = findCabinetById(studio.secondaryCabId, studio.customCabinets);
  const pEff = buildEffectiveCabinetSpec(pBase, {
    customWMm: studio.primaryCustomWMm,
    customHMm: studio.primaryCustomHMm,
    rotated: Boolean(studio.primaryRotate),
  });
  const sEff = buildEffectiveCabinetSpec(sBase, {
    customWMm: studio.secondaryCustomWMm,
    customHMm: studio.secondaryCustomHMm,
    rotated: Boolean(studio.secondaryRotate),
  });
  const solverPriority = studio.solverPriority || 'EXACT_ONLY';
  const qtyMode = studio.qtyMode || 'AUTO';
  const exactOpts = matrix.exactOptions || [];
  const pCountInLayout = matrix.cells.filter((c) => !c.isSecondary).length;
  const sCountInLayout = matrix.cells.filter((c) => c.isSecondary).length;
  const pBaseRows = Math.max(1, Math.round(matrix.targetHMm / Math.max(100, pEff.hMm)));
  const qtyLabel = qtyMode === 'COLUMNS' ? 'Columns' : (qtyMode === 'TOTAL' ? 'Total Qty (pcs)' : 'Auto Qty');

  return `
    <div class="card accent-cyan">
      <div class="card-header">
        <div>
          <h2 class="card-title">Matrix Solver &amp; Auto-Fit Controls</h2>
          <p class="card-sub">Exact-Match Mixed Solver, inline W×H mm override, 90° rotation &amp; explicit cabinet quantities</p>
        </div>
        ${buildMatchStatusBadge(matrix)}
      </div>

      <div class="field-grid cols-3">
        <div class="field">
          <label for="sm-unit">Target Unit</label>
          <select id="sm-unit">
            <option value="ft" ${studio.targetUnit === 'ft' ? 'selected' : ''}>Feet (ft)</option>
            <option value="m" ${studio.targetUnit === 'm' ? 'selected' : ''}>Meters (m)</option>
            <option value="mm" ${studio.targetUnit === 'mm' ? 'selected' : ''}>Millimeters (mm)</option>
          </select>
        </div>
        <div class="field">
          <label for="sm-w">Target Width (${studio.targetUnit})</label>
          <input id="sm-w" type="number" step="0.1" min="0.5" value="${studio.targetW}" />
        </div>
        <div class="field">
          <label for="sm-h">Target Height (${studio.targetUnit})</label>
          <input id="sm-h" type="number" step="0.1" min="0.5" value="${studio.targetH}" />
        </div>
      </div>

      <div class="studio-priority-row">
        <div class="studio-priority-group">
          <span class="studio-mini-lbl">Solver Priority</span>
          <div class="segmented" role="tablist" aria-label="Solver Priority">
            <button type="button" data-sm-prio="EXACT_ONLY" class="${solverPriority === 'EXACT_ONLY' ? 'active' : ''}">Exact Target Only</button>
            <button type="button" data-sm-prio="NEAREST" class="${solverPriority === 'NEAREST' ? 'active' : ''}">Nearest Fit</button>
          </div>
        </div>
        <div class="studio-priority-group">
          <span class="studio-mini-lbl">Qty Override</span>
          <div class="segmented" role="tablist" aria-label="Quantity Input Mode">
            <button type="button" data-sm-qtymode="AUTO" class="${qtyMode === 'AUTO' ? 'active' : ''}">Auto</button>
            <button type="button" data-sm-qtymode="COLUMNS" class="${qtyMode === 'COLUMNS' ? 'active' : ''}">Cols</button>
            <button type="button" data-sm-qtymode="TOTAL" class="${qtyMode === 'TOTAL' ? 'active' : ''}">Total</button>
          </div>
        </div>
      </div>

      <div class="studio-cab-order-grid">
        <div class="studio-order-box primary">
          <div class="studio-order-head">
            <strong>1. Primary Cabinet <small>(Left / Top First)</small></strong>
            <button type="button" id="btn-swap-pri" class="chip" title="Swap Width and Height (Rotate 90°)">⇄ Swap W×H (90°)</button>
          </div>
          <div class="field">
            <select id="sm-pri" aria-label="Primary Cabinet">${cabOptions(studio.primaryCabId)}</select>
          </div>
          <div class="field-grid cols-3">
            <div class="field">
              <label for="sm-pri-w">Width (mm)</label>
              <input id="sm-pri-w" type="number" min="150" max="3000" step="10" value="${pEff.wMm}" />
            </div>
            <div class="field">
              <label for="sm-pri-h">Height (mm)</label>
              <input id="sm-pri-h" type="number" min="150" max="3000" step="10" value="${pEff.hMm}" />
            </div>
            <div class="field">
              <label for="sm-pri-qty">Primary ${qtyLabel}</label>
              <input id="sm-pri-qty" type="number" min="0" max="200" step="1" value="${esc(studio.primaryQty ?? '')}" placeholder="${qtyMode === 'COLUMNS' ? String(Math.round(pCountInLayout / pBaseRows) || 2) : String(pCountInLayout)}" />
            </div>
          </div>
          <div class="studio-order-hint mono">Active: ${pEff.wMm}×${pEff.hMm} mm • ${pCountInLayout} pcs placed left${studio.primaryRotate ? ' • Rotated 90°' : ''}</div>
        </div>

        <div class="studio-order-box secondary">
          <div class="studio-order-head">
            <strong>2. Secondary Fill <small>(Right / Remaining Edge)</small></strong>
            <button type="button" id="btn-swap-sec" class="chip" title="Swap Width and Height (Rotate 90°)">⇄ Swap W×H (90°)</button>
          </div>
          <div class="field">
            <select id="sm-sec" aria-label="Secondary Fill Cabinet">${cabOptions(studio.secondaryCabId)}</select>
          </div>
          <div class="field-grid cols-3">
            <div class="field">
              <label for="sm-sec-w">Width (mm)</label>
              <input id="sm-sec-w" type="number" min="150" max="3000" step="10" value="${sEff.wMm}" />
            </div>
            <div class="field">
              <label for="sm-sec-h">Height (mm)</label>
              <input id="sm-sec-h" type="number" min="150" max="3000" step="10" value="${sEff.hMm}" />
            </div>
            <div class="field">
              <label for="sm-sec-qty">Secondary ${qtyLabel}</label>
              <input id="sm-sec-qty" type="number" min="0" max="200" step="1" value="${esc(studio.secondaryQty ?? '')}" placeholder="${qtyMode === 'COLUMNS' ? String(sCountInLayout > 0 ? 1 : 0) : String(sCountInLayout)}" />
            </div>
          </div>
          <div class="studio-order-hint mono">Active: ${sEff.wMm}×${sEff.hMm} mm • ${sCountInLayout} pcs placed right${studio.secondaryRotate ? ' • Rotated 90°' : ''}</div>
        </div>
      </div>

      ${exactOpts.length > 0 ? `
        <div class="studio-exact-panel">
          <div class="studio-exact-head">
            <strong>🎯 Exact-Match Combinatorial Options (${matrix.targetWMm}×${matrix.targetHMm} mm)</strong>
            <span class="card-sub">Tap any option to apply immediately</span>
          </div>
          <div class="studio-exact-chips">
            ${exactOpts.map((opt) => {
              const isCurrent = matrix.isExactMatch
                && matrix.totalWMm === opt.totalWMm
                && matrix.totalHMm === opt.totalHMm
                && matrix.totalCabinets === opt.totalCabinets;
              return `<button type="button" class="studio-exact-chip ${isCurrent ? 'active' : ''}" data-exact-opt="${esc(opt.id)}">${esc(opt.displayLabel)}</button>`;
            }).join('')}
          </div>
        </div>
      ` : (solverPriority === 'EXACT_ONLY' ? `
        <div class="alert">No exact single or 2-cabinet mix hits <strong>${matrix.targetWMm}×${matrix.targetHMm} mm</strong> within ±2 mm across the catalog. Switch to <strong>Nearest Fit</strong> or enter custom W×H mm above.</div>
      ` : '')}

      <div class="field-grid cols-3">
        <div class="field">
          <label for="sm-fit">Fit Mode</label>
          <select id="sm-fit">
            <option value="SINGLE" ${studio.fitMode === 'SINGLE' ? 'selected' : ''}>Single Cabinet</option>
            <option value="MIXED" ${studio.fitMode === 'MIXED' ? 'selected' : ''}>Mixed Auto-Fit</option>
          </select>
        </div>
        <div class="field">
          <label for="sm-round">Rounding</label>
          <select id="sm-round">
            <option value="EXACT" ${studio.rounding === 'EXACT' ? 'selected' : ''}>Exact / Nearest</option>
            <option value="UP" ${studio.rounding === 'UP' ? 'selected' : ''}>Nearest Up (≥ target)</option>
            <option value="DOWN" ${studio.rounding === 'DOWN' ? 'selected' : ''}>Nearest Down (≤ target)</option>
          </select>
        </div>
        <div class="field">
          <label for="sm-pitch">Pixel Pitch (mm)</label>
          <input id="sm-pitch" type="number" step="0.01" min="0.7" max="20" value="${studio.pitchMm}" />
        </div>
      </div>

      <div class="preset-strip">
        <span style="font-size:11.5px;color:var(--text-muted);font-weight:700;">Spares:</span>
        ${[0, 5, 8, 10].map((pct) => `<button type="button" class="chip ${studio.sparePct === pct ? 'active' : ''}" data-sm-spare="${pct}">${pct === 0 ? 'Off' : `${pct}%`}</button>`).join('')}
        <button type="button" class="chip ${studio.controllerBrand === 'NOVASTAR' ? 'active' : ''}" data-sm-brand="NOVASTAR">NovaStar</button>
        <button type="button" class="chip ${studio.controllerBrand === 'HUIDU' ? 'active' : ''}" data-sm-brand="HUIDU">Huidu</button>
      </div>
    </div>

    <div class="metric-grid">
      <div class="metric-box">
        <div class="metric-label">Exact Size</div>
        <div class="metric-value">${f2(matrix.totalWFt)}×${f2(matrix.totalHFt)} ft</div>
        <div class="metric-note">${matrix.totalWMm}×${matrix.totalHMm} mm • ${esc(matrix.aspectRatio)}</div>
      </div>
      <div class="metric-box">
        <div class="metric-label">Resolution</div>
        <div class="metric-value">${matrix.totalResW}×${matrix.totalResH}</div>
        <div class="metric-note">${matrix.megapixels} MP • ${matrix.totalCabinets} cabs</div>
      </div>
      <div class="metric-box">
        <div class="metric-label">Power / Weight</div>
        <div class="metric-value">${f2(matrix.totalMaxKw)} kW</div>
        <div class="metric-note">Avg ${f2(matrix.totalAvgKw)} kW • ${f0(matrix.totalWeightKg)} kg</div>
      </div>
      <div class="metric-box">
        <div class="metric-label">Controller / Ports</div>
        <div class="metric-value">${esc(matrix.controllerRec.controller.model)}</div>
        <div class="metric-note">${matrix.dataPortsUsed} ports • ${matrix.powerGroupsUsed} AC runs</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Interactive Cabinet Matrix Preview</h2>
          <p class="card-sub">${studio.matrixOpts.editMode ? 'Drag/Edit ON: drag any cabinet to snap to edges or drop on another to swap' : 'Pan/Zoom mode • Toggle Drag/Edit to move, swap, rotate or delete cabinets'}</p>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          ${matrix.isManualLayout ? `<button type="button" id="btn-reset-manual-mx" class="chip">↺ Reset Layout</button>` : ''}
          <button type="button" id="btn-open-fs-matrix" class="chip active">⛶ Full Screen</button>
        </div>
      </div>
      <div class="studio-matrix-toolbar">
        <button type="button" class="chip ${studio.matrixOpts.editMode ? 'active' : ''}" data-mx-opt="editMode">✋ Drag/Edit</button>
        <button type="button" class="chip ${studio.matrixOpts.showLabels ? 'active' : ''}" data-mx-opt="showLabels">Labels</button>
        <button type="button" class="chip ${studio.matrixOpts.showSeams ? 'active' : ''}" data-mx-opt="showSeams">Seams</button>
        <button type="button" class="chip ${studio.matrixOpts.showDataRuns ? 'active' : ''}" data-mx-opt="showDataRuns">Data Runs</button>
        <button type="button" class="chip ${studio.matrixOpts.showPowerRuns ? 'active' : ''}" data-mx-opt="showPowerRuns">AC Runs</button>
        <button type="button" class="chip" id="mx-zoom-out">−</button>
        <button type="button" class="chip" id="mx-zoom-in">+</button>
        <button type="button" class="chip" id="mx-fit">Fit</button>
      </div>
      <div class="studio-canvas-shell">
        <canvas id="studio-matrix-canvas" class="studio-matrix-canvas" aria-label="Interactive cabinet matrix canvas"></canvas>
      </div>
      <div id="studio-inspect-box" class="studio-inspect-box">${buildInspectPanelHtml(selectedInspectCell, true)}</div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Cabinet Breakdown (Grouped by Exact W×H mm) &amp; Spares</h2>
        <span class="badge green">${matrix.sparePct}% Spares: +${matrix.spareModules} mod / +${matrix.spareCabinets} cab</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Cabinet Size (mm)</th>
              <th>SKU / Type</th>
              <th>Qty</th>
              <th>Total Weight</th>
              <th>Max / Avg kW</th>
            </tr>
          </thead>
          <tbody>
            ${matrix.breakdown.map((b) => `
              <tr>
                <td class="mono"><strong>${b.wMm}×${b.hMm}</strong></td>
                <td>${esc(b.cabinet.sku)} <span class="badge">${esc(b.cabinet.isCustom ? 'CUSTOM' : b.cabinet.category)}</span></td>
                <td class="mono"><strong>${b.qty}×</strong></td>
                <td class="mono">${b.totalWeightKg} kg</td>
                <td class="mono">${(b.totalMaxW / 1000).toFixed(2)} / ${(b.totalAvgW / 1000).toFixed(2)} kW</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${matrix.totalCustomRateInr > 0 ? `<div class="alert info">Custom cabinet pricing sum: <strong>₹${f0(matrix.totalCustomRateInr)}</strong> ex-GST across ${matrix.totalCabinets} cabinets (auto-applied to Quote / BOQ).</div>` : ''}
    </div>
  `;
}

function buildCurveViewHtml(studio, curve) {
  const all = getAllCabinets(studio.customCabinets);
  const statusCls = curve.status === 'OK' ? 'green' : (curve.status === 'WARNING' ? 'amber' : 'red');
  const rec = curve.recommendation;

  return `
    <div class="card accent-cyan">
      <div class="card-header">
        <div>
          <h2 class="card-title">Curved LED Screen Planner</h2>
          <p class="card-sub">Calculates required angle per cabinet joint &amp; checks lock tolerance against concave/convex limits</p>
        </div>
        <span class="badge ${statusCls}">${esc(curve.status.replace('_', ' '))}</span>
      </div>

      <div class="field-grid cols-3">
        <div class="field">
          <label for="cv-span-mode">Span Input</label>
          <select id="cv-span-mode">
            <option value="ARC" ${studio.curve.inputMode === 'ARC' ? 'selected' : ''}>Arc Length (m)</option>
            <option value="CHORD" ${studio.curve.inputMode === 'CHORD' ? 'selected' : ''}>Chord Width (m)</option>
          </select>
        </div>
        <div class="field">
          <label for="cv-span">${studio.curve.inputMode === 'CHORD' ? 'Chord Width (m)' : 'Arc Length (m)'}</label>
          <input id="cv-span" type="number" step="0.2" min="1" max="60" value="${studio.curve.targetSpanM}" />
        </div>
        <div class="field">
          <label for="cv-dir">Curve Direction</label>
          <select id="cv-dir">
            <option value="CONCAVE" ${studio.curve.direction === 'CONCAVE' ? 'selected' : ''}>Concave (Wrap In)</option>
            <option value="CONVEX" ${studio.curve.direction === 'CONVEX' ? 'selected' : ''}>Convex (Wrap Out)</option>
          </select>
        </div>
        <div class="field">
          <label for="cv-spec-mode">Curve Spec</label>
          <select id="cv-spec-mode">
            <option value="ANGLE" ${studio.curve.curveSpecMode === 'ANGLE' ? 'selected' : ''}>Total Angle (°)</option>
            <option value="RADIUS" ${studio.curve.curveSpecMode === 'RADIUS' ? 'selected' : ''}>Radius (m)</option>
          </select>
        </div>
        <div class="field">
          <label for="cv-val">${studio.curve.curveSpecMode === 'RADIUS' ? 'Radius (m)' : 'Total Angle (°)'}</label>
          <input id="cv-val" type="number" step="0.5" min="1" max="270" value="${studio.curve.curveValue}" />
        </div>
        <div class="field">
          <label for="cv-view">Viewing Dist. (m)</label>
          <input id="cv-view" type="number" step="0.5" min="1" max="50" value="${studio.curve.viewingDistM}" />
        </div>
      </div>

      <div class="field-grid">
        <div class="field">
          <label for="cv-env">Environment</label>
          <select id="cv-env">
            <option value="INDOOR" ${studio.curve.env === 'INDOOR' ? 'selected' : ''}>Indoor</option>
            <option value="OUTDOOR" ${studio.curve.env === 'OUTDOOR' ? 'selected' : ''}>Outdoor (IP65)</option>
          </select>
        </div>
        <div class="field">
          <label for="cv-cab">Selected Cabinet</label>
          <select id="cv-cab">
            ${all.map((c) => `<option value="${esc(c.id)}" ${c.id === studio.curve.cabinetId ? 'selected' : ''}>${esc(c.sku)} • ${c.wMm}×${c.hMm}mm (max ±${c.maxCurveLockDeg}°)</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="alert ${curve.status === 'OK' ? 'info' : (curve.status === 'WARNING' ? '' : 'danger')}">
        ${esc(curve.statusMessage)}
      </div>

      <div class="studio-canvas-shell">
        <canvas id="studio-curve-canvas" class="studio-curve-canvas" aria-label="Top-down curved LED screen CAD diagram"></canvas>
      </div>

      <div class="metric-grid">
        <div class="metric-box"><div class="metric-label">Angle / Joint</div><div class="metric-value">${curve.requiredAnglePerJoint.toFixed(2)}°</div><div class="metric-note">${curve.jointCount} joints • max ${curve.directionalLimit}°</div></div>
        <div class="metric-box"><div class="metric-label">Radius / Depth</div><div class="metric-value">${curve.radiusM.toFixed(2)} m</div><div class="metric-note">Sagitta ${curve.sagittaM.toFixed(2)} m</div></div>
        <div class="metric-box"><div class="metric-label">Arc / Chord</div><div class="metric-value">${curve.arcLengthM.toFixed(2)} m</div><div class="metric-note">Chord ${curve.chordWidthM.toFixed(2)} m</div></div>
        <div class="metric-box"><div class="metric-label">Columns Needed</div><div class="metric-value">${curve.cols} cols</div><div class="metric-note">Actual ${curve.actualArcM.toFixed(2)} m arc</div></div>
      </div>
    </div>

    <div class="card accent-green">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recommended Design</h2>
          <p class="card-sub">Auto-selected optimal curve-lock cabinet, pitch &amp; structural truss guidance</p>
        </div>
        <button type="button" id="btn-apply-rec-curve" class="chip active">Use Recommended</button>
      </div>
      <div class="spec-list">
        <div class="spec-row"><span class="spec-k">Best Cabinet Size</span><span class="spec-v">${esc(rec.cabinet.name)}</span></div>
        <div class="spec-row"><span class="spec-k">Recommended Lock Angle</span><span class="spec-v mono">${rec.jointAngleDeg.toFixed(2)}° / joint (limit ±${rec.maxLockDeg}°)</span></div>
        <div class="spec-row"><span class="spec-k">Suggested Pixel Pitch</span><span class="spec-v mono">${esc(rec.recommendedPitch)} (for ${curve.viewingDistM.toFixed(1)} m view)</span></div>
        <div class="spec-row"><span class="spec-k">Columns Along Curve</span><span class="spec-v mono">${rec.cols} cabinets wide</span></div>
        <div class="spec-row"><span class="spec-k">Framing / Truss Guidance</span><span class="spec-v">${esc(rec.framingGuidance)}</span></div>
      </div>
    </div>
  `;
}

function buildRoomViewHtml(studio, room) {
  const all = getAllCabinets(studio.customCabinets);
  const doneCount = room.bomChecklist.filter((b) => studio.room.bomChecked?.[b.id]).length;

  return `
    <div class="card accent-cyan">
      <div class="card-header">
        <div>
          <h2 class="card-title">Immersive LED Room Configurator</h2>
          <p class="card-sub">3-Wall Cave, 4-Wall Box, Wall+Floor &amp; Wall+Ceiling+Floor with interactive 3D preview</p>
        </div>
        <span class="badge">${esc(room.modeLabel)}</span>
      </div>

      <div class="chip-row">
        ${Object.values(ROOM_MODES).map((m) => `
          <button type="button" class="chip ${studio.room.mode === m.key ? 'active' : ''}" data-rm-mode="${m.key}">${esc(m.label)}</button>
        `).join('')}
      </div>

      <div class="field-grid cols-3">
        <div class="field"><label for="rm-w">Room Width X (m)</label><input id="rm-w" type="number" step="0.5" min="2" max="30" value="${studio.room.widthM}" /></div>
        <div class="field"><label for="rm-l">Room Length Z (m)</label><input id="rm-l" type="number" step="0.5" min="2" max="30" value="${studio.room.lengthM}" /></div>
        <div class="field"><label for="rm-h">Wall Height Y (m)</label><input id="rm-h" type="number" step="0.2" min="2" max="15" value="${studio.room.heightM}" /></div>
        <div class="field"><label for="rm-wp">Wall Pitch (mm)</label><input id="rm-wp" type="number" step="0.01" min="0.9" max="10" value="${studio.room.wallPitchMm}" /></div>
        <div class="field"><label for="rm-cp">Ceiling Pitch (mm)</label><input id="rm-cp" type="number" step="0.01" min="0.9" max="10" value="${studio.room.ceilingPitchMm}" /></div>
        <div class="field"><label for="rm-fp">Floor Pitch (mm)</label><input id="rm-fp" type="number" step="0.01" min="1.9" max="10" value="${studio.room.floorPitchMm}" /></div>
      </div>

      <div class="field-grid">
        <div class="field">
          <label for="rm-wcab">Wall / Ceiling Cabinet</label>
          <select id="rm-wcab">
            ${all.map((c) => `<option value="${esc(c.id)}" ${c.id === studio.room.wallCabId ? 'selected' : ''}>${esc(c.sku)} • ${c.wMm}×${c.hMm}mm</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="rm-ctrl">Controller Ecosystem</label>
          <select id="rm-ctrl">
            <option value="NOVASTAR" ${studio.room.controllerBrand === 'NOVASTAR' ? 'selected' : ''}>NovaStar + NovaLCT / SmartLCT</option>
            <option value="HUIDU" ${studio.room.controllerBrand === 'HUIDU' ? 'selected' : ''}>Huidu + HDPlayer / HDSet</option>
          </select>
        </div>
      </div>

      <div class="switch-row">
        <div>
          <strong>1+1 Hot-Backup Redundancy</strong>
          <span>Doubles controllers, fiber trunks &amp; Ethernet return loops</span>
        </div>
        <label class="toggle">
          <input id="rm-redundancy" type="checkbox" ${studio.room.redundancy ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="studio-canvas-shell">
        <canvas id="studio-room-canvas" class="studio-room-canvas" aria-label="Interactive 3D immersive LED room preview"></canvas>
      </div>
      <div class="preset-strip">
        <button type="button" class="chip" data-rm-cam="-32,24,1">Iso View</button>
        <button type="button" class="chip" data-rm-cam="0,4,1.35">Inside Eye</button>
        <button type="button" class="chip" data-rm-cam="-45,58,0.95">Top Cutaway</button>
        <button type="button" class="chip" data-rm-cam="142,20,1.05">Rear Corner</button>
      </div>
    </div>

    <div class="metric-grid">
      <div class="metric-box"><div class="metric-label">Total Cabinets</div><div class="metric-value">${room.totalCabinets}</div><div class="metric-note">${room.surfaces.length} LED surfaces</div></div>
      <div class="metric-box"><div class="metric-label">Total Canvas</div><div class="metric-value">${room.megapixels} MP</div><div class="metric-note">${room.totalAreaSqM} m² • ${room.totalPorts} ports</div></div>
      <div class="metric-box"><div class="metric-label">Peak / Avg Power</div><div class="metric-value">${room.totalMaxKw} kW</div><div class="metric-note">Avg ${room.totalAvgKw} kW</div></div>
      <div class="metric-box"><div class="metric-label">Est. Weight</div><div class="metric-value">${f0(room.totalWeightKg)} kg</div><div class="metric-note">${room.redundancy ? '1+1 Redundant' : 'Single Path'}</div></div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Per-Surface Cabinet Breakdown</h2>
        <span class="badge">${room.surfaces.length} SURFACES</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Surface</th>
              <th>Pitch</th>
              <th>Grid</th>
              <th>Qty</th>
              <th>Resolution</th>
              <th>kW / kg</th>
            </tr>
          </thead>
          <tbody>
            ${room.surfaces.map((s) => `
              <tr>
                <td><strong>${esc(s.label)}</strong><br/><small style="color:var(--text-muted);">${esc(s.cabinetSku)}</small></td>
                <td class="mono">P${s.pitchMm}</td>
                <td class="mono">${s.cols}×${s.rows}</td>
                <td class="mono"><strong>${s.qty}</strong></td>
                <td class="mono">${s.resW}×${s.resH}</td>
                <td class="mono">${s.maxKw} kW / ${f0(s.weightKg)} kg</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card accent-green">
      <div class="card-header">
        <div>
          <h2 class="card-title">Software &amp; Hardware BOM Checklist</h2>
          <p class="card-sub">${doneCount} / ${room.bomChecklist.length} items verified for immersive room delivery</p>
        </div>
        <span class="badge green">${room.hasFloor ? 'INTERACTIVE FLOOR' : 'ROOM BOM'}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${room.bomChecklist.map((b) => {
          const checked = Boolean(studio.room.bomChecked?.[b.id]);
          return `
            <label class="check-item ${checked ? 'done' : ''}">
              <input type="checkbox" data-rm-bom="${esc(b.id)}" ${checked ? 'checked' : ''} />
              <div>
                <div class="check-title"><span class="badge" style="margin-right:6px;">${esc(b.group)}</span>${esc(b.item)}</div>
                <div class="check-action">${esc(b.note)}</div>
              </div>
            </label>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

export function openStudioMatrixModal(studio, planMode = 'admin') {
  if (planMode !== 'admin') return;
  const modal = document.getElementById('studio-matrix-modal');
  if (!modal) return;
  const { matrix } = computeStudioSnapshot(studio);
  const sub = document.getElementById('studio-fs-sub');
  if (sub) {
    sub.textContent = `${f2(matrix.totalWFt)}×${f2(matrix.totalHFt)} ft • ${matrix.totalResW}×${matrix.totalResH} px • ${matrix.totalCabinets} cabinets (${matrix.breakdown.length} size${matrix.breakdown.length > 1 ? 's' : ''})`;
  }
  modal.classList.remove('hidden');

  const canvas = document.getElementById('studio-fs-canvas');
  const inspectEl = document.getElementById('studio-fs-inspect');
  if (!canvas) return;
  if (modalMatrixCtrl) { modalMatrixCtrl.destroy(); modalMatrixCtrl = null; }
  if (inspectEl) inspectEl.innerHTML = buildInspectPanelHtml(selectedInspectCell, false);

  setTimeout(() => {
    modalMatrixCtrl = mountMatrixViewport(canvas, matrix, studio.matrixOpts, (cell) => {
      selectedInspectCell = cell;
      if (inspectEl) inspectEl.innerHTML = buildInspectPanelHtml(cell, false);
    });
  }, 20);

  const zi = document.getElementById('fs-mx-zoom-in');
  const zo = document.getElementById('fs-mx-zoom-out');
  const zf = document.getElementById('fs-mx-fit');
  if (zi) zi.onclick = () => modalMatrixCtrl?.zoomIn();
  if (zo) zo.onclick = () => modalMatrixCtrl?.zoomOut();
  if (zf) zf.onclick = () => modalMatrixCtrl?.fit();
}

export function closeStudioMatrixModal() {
  if (modalMatrixCtrl) { modalMatrixCtrl.destroy(); modalMatrixCtrl = null; }
  document.getElementById('studio-matrix-modal')?.classList.add('hidden');
}

export function buildStudioPrintHtml(studio, snap, effBrand, planMode = 'admin') {
  const { matrix, curve, room } = snap;
  const includeMatrix = planMode === 'admin';
  const wmUrl = getLockedWatermarkPageDataUrl();
  const wmImg = wmUrl ? `<img class="pq-watermark-overlay" src="${wmUrl}" alt="" aria-hidden="true" />` : '';
  const lockedFoot = `<div style="font-size:7.6px;color:#475569;margin-top:3px;">Generated via ${esc(LOCKED_CMS_WATERMARK.companyTitle)} • ${esc(LOCKED_CMS_WATERMARK.gstin)} • ${esc(LOCKED_CMS_WATERMARK.website)}</div>`;
  const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const gstLine = effBrand.gstin ? ` • GSTIN: ${esc(effBrand.gstin)}` : '';
  const curveIdx = includeMatrix ? 2 : 1;
  const roomIdx = includeMatrix ? 3 : 2;

  return `
    <div class="pq-page">
      <div class="pq-header">
        <div class="pq-brand">
          <img src="${esc(effBrand.logoSrc || './icons/cms-logo.png')}" alt="Logo" />
          <div>
            <h1>${esc(effBrand.displayName || LOCKED_CMS_WATERMARK.companyTitle)}</h1>
            <p>${includeMatrix ? 'Cabinet Matrix, Curve Planner &amp; Immersive Room Studio Summary' : 'Catalog, Curve Planner &amp; Immersive Room Studio Summary'}</p>
            <p>${esc(effBrand.phone || '')} • ${esc(effBrand.website || '')}${gstLine}</p>
          </div>
        </div>
        <div style="text-align:right;">
          <span class="pq-badge">STUDIO SPEC SHEET</span>
          <p style="margin:6px 0 0;font-size:10px;color:#CBD5E1;">Date: ${esc(dateStr)}</p>
        </div>
      </div>

      ${includeMatrix ? `
      <div class="pq-box" style="margin:10px 0;">
        <h3>1. Cabinet Matrix Breakdown (${esc(matrix.fitMode)} • ${esc(matrix.rounding)})</h3>
        <div class="pq-rows">
          <div class="pq-row"><span>Total Size / Aspect</span><strong>${f2(matrix.totalWFt)}×${f2(matrix.totalHFt)} ft (${f2(matrix.totalWM)}×${f2(matrix.totalHM)} m) • ${esc(matrix.aspectRatio)}</strong></div>
          <div class="pq-row"><span>Resolution / Pixels</span><strong>${matrix.totalResW}×${matrix.totalResH} px (${matrix.megapixels} MP) • P${matrix.pitchMm}</strong></div>
          <div class="pq-row"><span>Weight / Power</span><strong>${f0(matrix.totalWeightKg)} kg • ${f2(matrix.totalMaxKw)} kW max / ${f2(matrix.totalAvgKw)} kW avg</strong></div>
          <div class="pq-row"><span>Controller / Ports</span><strong>${matrix.controllerRec.qty}× ${esc(matrix.controllerRec.controller.brand)} ${esc(matrix.controllerRec.controller.model)} (${matrix.dataPortsUsed} ports, ${matrix.powerGroupsUsed} AC branches)</strong></div>
          <div class="pq-row"><span>Spares (${matrix.sparePct}%)</span><strong>+${matrix.spareCabinets} cabinets / +${matrix.spareModules} est. modules</strong></div>
          ${matrix.breakdown.map((b) => `<div class="pq-row"><span>${esc(b.cabinet.sku)} (${b.wMm}×${b.hMm} mm)</span><strong>${b.qty}× • ${b.totalWeightKg} kg • ${(b.totalMaxW / 1000).toFixed(2)} kW</strong></div>`).join('')}
        </div>
      </div>
      ` : ''}

      <div class="pq-box" style="margin:${includeMatrix ? '0 0 10px' : '10px 0'};">
        <h3>${curveIdx}. Curved Screen Planner (${esc(curve.direction)} • ${esc(curve.env)})</h3>
        <div class="pq-rows">
          <div class="pq-row"><span>Selected Cabinet</span><strong>${esc(curve.cabinet.sku)} (${curve.cabinet.wMm}×${curve.cabinet.hMm} mm)</strong></div>
          <div class="pq-row"><span>Geometry</span><strong>Arc ${curve.arcLengthM} m • Chord ${curve.chordWidthM} m • R=${curve.radiusM} m • Depth ${curve.sagittaM} m</strong></div>
          <div class="pq-row"><span>Joint Lock Check</span><strong>${curve.requiredAnglePerJoint}° / joint (limit ±${curve.directionalLimit}°) — ${esc(curve.status)}</strong></div>
          <div class="pq-row"><span>Recommended Design</span><strong>${esc(curve.recommendation.cabinet.name)} @ ${curve.recommendation.jointAngleDeg}° (${esc(curve.recommendation.recommendedPitch)})</strong></div>
        </div>
      </div>

      <div class="pq-box" style="margin-bottom:10px;">
        <h3>${roomIdx}. Immersive LED Room (${esc(room.modeLabel)} — ${room.widthM}×${room.lengthM}×${room.heightM} m)</h3>
        <div class="pq-rows">
          <div class="pq-row"><span>Room Totals</span><strong>${room.totalCabinets} cabs • ${room.totalAreaSqM} m² • ${room.totalPixels.toLocaleString('en-IN')} px (${room.megapixels} MP) • ${room.totalMaxKw} kW • ${f0(room.totalWeightKg)} kg</strong></div>
          <div class="pq-row"><span>Control Ecosystem &amp; Redundancy</span><strong>${esc(room.controllerBrand)} • ${room.redundancy ? '1+1 Hot-Backup ENABLED' : 'Single Path'} • ${room.totalPorts} ports</strong></div>
          ${room.surfaces.map((s) => `<div class="pq-row"><span>${esc(s.label)} (P${s.pitchMm} • ${esc(s.cabinetSku)})</span><strong>${s.cols}×${s.rows} = ${s.qty}× • ${s.resW}×${s.resH} px (${s.megapixels} MP)</strong></div>`).join('')}
          ${room.bomChecklist.map((b) => `<div class="pq-row"><span>${esc(b.group)}</span><strong>${esc(b.item)}</strong></div>`).join('')}
        </div>
      </div>

      ${snap.unifiedSolved ? (() => {
        const u = snap.unifiedSolved;
        return `
          <div class="pq-box" style="margin-bottom:10px;">
            <h3>${roomIdx + 1}. Module → Cabinet → Segment Wall Builder (${esc(u.moduleSpec.moduleType)} P${u.moduleSpec.pitchMm} • ${u.moduleSpec.wMm}×${u.moduleSpec.hMm} mm)</h3>
            <div class="pq-rows">
              <div class="pq-row"><span>Path / Height / Status</span><strong>${f2(u.totals.pathLengthM)} m × ${f2(u.wallHeightMm / 1000)} m • ${esc(u.overallStatus.replace('_', ' '))}</strong></div>
              <div class="pq-row"><span>Totals / Control</span><strong>${u.totals.cabinets} cabs • ${u.totals.modules} mods • ${u.totals.megapixels} MP • ${u.totals.receivingCards} Rx • ${u.totals.dataPorts} ports • ${f2(u.totals.maxKw)} kW</strong></div>
              ${u.segments.map((sr) => `<div class="pq-row"><span>S${sr.index + 1} ${esc(sr.seg.label)} (${esc(sr.seg.type)})</span><strong>${esc(sr.note)}</strong></div>`).join('')}
              ${u.fillers.map((fl) => `<div class="pq-row"><span>Filler S${fl.segmentIndex}</span><strong>${fl.widthMm}×${fl.heightMm} mm (${fl.suggestedCols}×${fl.suggestedRows} mod)</strong></div>`).join('')}
            </div>
          </div>
        `;
      })() : ''}

      <div class="pq-footer">
        <div>
          <div>Indicative engineering spec; confirm structural drawings, rigging loads &amp; site power on-site.</div>
          ${lockedFoot}
        </div>
      </div>
      ${wmImg}
    </div>
  `;
}

export function renderStudioTab({
  container,
  studio,
  onSave,
  onApplyToQuote,
  getEffectiveBrand,
  triggerDownload,
  showToast,
  planMode = 'admin',
  onUpgradePrompt = null,
}) {
  if (!container) return;
  destroyStudioCanvases();

  const mode = planMode === 'free' || planMode === 'pro' ? planMode : 'admin';
  const matrixUnlocked = mode === 'admin';
  const validSubTabs = matrixUnlocked ? ['catalog', 'matrix', 'curve', 'room'] : ['catalog', 'curve', 'room'];
  if (!validSubTabs.includes(studio.subTab)) {
    studio.subTab = 'catalog';
    onSave?.();
  }

  const snap = computeStudioSnapshot(studio);
  const { matrix, curve, room } = snap;
  const studioTitle = matrixUnlocked ? 'Cabinet Matrix, Curve &amp; Room Studio' : 'Studio: Catalog, Curve &amp; Room 3D';
  const studioSub = matrixUnlocked
    ? 'Catalog • Custom Order Builder • Mixed Auto-Fit • Curve Planner • Immersive 3D Room'
    : 'Catalog • Custom Order Builder • Curve Planner • Immersive 3D Room';
  const studioBadge = mode === 'admin' ? 'ENTERPRISE' : mode === 'pro' ? 'PRO' : 'FREE';
  const studioBadgeClass = mode === 'admin' ? 'amber' : mode === 'pro' ? 'green' : '';

  const matrixTabBtn = mode === 'admin'
    ? `<button type="button" class="${studio.subTab === 'matrix' ? 'active' : ''}" data-st-tab="matrix">Matrix</button>`
    : mode === 'free'
      ? `<button type="button" class="is-locked" data-st-tab-locked="matrix" aria-label="Matrix Builder (Locked — Upgrade)">🔒 Matrix</button>`
      : '';

  studio.unifiedBuilder = normalizeUnifiedBuilderState(studio.unifiedBuilder);
  const debugAll = Boolean(studio.unifiedBuilder.debugShowAllControls);
  const showUnified = debugAll || studio.subTab === 'catalog' || studio.subTab === 'curve';

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${studioTitle}</h2>
          <p class="card-sub">${studioSub}</p>
        </div>
        <span class="badge ${debugAll ? 'amber' : studioBadgeClass}">${debugAll ? 'DEBUG ALL' : studioBadge}</span>
      </div>
      <div class="segmented studio-subtabs" role="tablist">
        <button type="button" class="${studio.subTab === 'catalog' ? 'active' : ''}" data-st-tab="catalog">Catalog</button>
        ${matrixTabBtn}
        <button type="button" class="${studio.subTab === 'curve' ? 'active' : ''}" data-st-tab="curve">Curve</button>
        <button type="button" class="${studio.subTab === 'room' ? 'active' : ''}" data-st-tab="room">Room 3D</button>
      </div>
      <div class="btn-row">
        <button type="button" id="st-apply-quote" class="btn primary">⇄ Apply to Quote / BOQ</button>
        <button type="button" id="st-export-json" class="btn">{} Export JSON</button>
        <button type="button" id="st-print-summary" class="btn">🖨️ Print Summary</button>
      </div>
    </div>

    ${showUnified ? buildUnifiedWallBuilderHtml(studio, { planMode: mode }) : ''}
    ${debugAll || studio.subTab === 'catalog' ? buildCatalogViewHtml(studio, mode) : ''}
    ${matrixUnlocked && (debugAll || studio.subTab === 'matrix') ? buildMatrixViewHtml(studio, matrix) : ''}
    ${debugAll || studio.subTab === 'curve' ? buildCurveViewHtml(studio, curve) : ''}
    ${debugAll || studio.subTab === 'room' ? buildRoomViewHtml(studio, room) : ''}
  `;

  const rerender = () => renderStudioTab({
    container,
    studio,
    onSave,
    onApplyToQuote,
    getEffectiveBrand,
    triggerDownload,
    showToast,
    planMode: mode,
    onUpgradePrompt,
  });

  // Sub-tab switcher
  container.querySelectorAll('[data-st-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.stTab;
      if (!validSubTabs.includes(next)) return;
      studio.subTab = next;
      onSave?.();
      rerender();
    });
  });

  container.querySelectorAll('[data-st-tab-locked]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onUpgradePrompt?.('Mixed Cabinet Matrix Builder');
    });
  });

  // Unified Module → Cabinet → Segment Wall Builder events
  if (showUnified) {
    bindUnifiedWallBuilderEvents({
      container,
      studio,
      onSave,
      rerender,
      showToast,
      onUpgradePrompt,
      onJumpToMatrix: () => {
        if (!matrixUnlocked) {
          onUpgradePrompt?.('Mixed Cabinet Matrix Builder');
          return;
        }
        studio.subTab = 'matrix';
        onSave?.();
        rerender();
      },
      onSaveCustomCabinet: (draft) => {
        const cab = normalizeCustomCabinet({
          name: draft.name,
          sku: draft.sku,
          category: draft.maxCurveLockDeg > 0 ? 'RENTAL' : 'FIXED',
          wMm: draft.wMm,
          hMm: draft.hMm,
          dMm: draft.dMm,
          defaultPitch: draft.pitchMm,
          weightKg: draft.weightKg,
          maxWatts: draft.maxWatts,
          avgWatts: draft.avgWatts,
          serviceAccess: draft.serviceAccess,
          maxCurveLockDeg: draft.maxCurveLockDeg,
          env: draft.env || 'INDOOR',
          moqNote: `${draft.cols}×${draft.rows} mod • ${draft.material} • ${draft.jointBendType} • ${draft.receivingCards} Rx / ${draft.portsNeeded} ports`,
        });
        studio.customCabinets = studio.customCabinets || [];
        const idx = studio.customCabinets.findIndex((c) => c.sku === cab.sku);
        if (idx >= 0) studio.customCabinets[idx] = { ...cab, id: studio.customCabinets[idx].id };
        else studio.customCabinets.unshift(cab);
        studio.primaryCabId = cab.id;
        studio.pitchMm = cab.defaultPitch;
        onSave?.();
        showToast?.(`Saved custom cabinet ${cab.sku} (${cab.wMm}×${cab.hMm} mm) to Catalog & BOM!`);
      },
    });
  }

  // Global Studio Export / Integration Bar
  container.querySelector('#st-apply-quote')?.addEventListener('click', () => {
    onApplyToQuote({
      source: studio.subTab,
      matrix,
      curve,
      room,
      unifiedSolved: snap.unifiedSolved,
    });
  });

  container.querySelector('#st-export-json')?.addEventListener('click', () => {
    const jsonObj = buildStudioExportJson({
      studioState: studio,
      matrixResult: matrixUnlocked ? matrix : null,
      curveResult: curve,
      roomResult: room,
      customCabinets: studio.customCabinets,
      brandMeta: getEffectiveBrand(),
      unifiedResult: snap.unifiedSolved,
    });
    const fname = `LED_WallPro_Studio_${new Date().toISOString().slice(0, 10)}.json`;
    triggerDownload(JSON.stringify(jsonObj, null, 2), fname, 'application/json;charset=utf-8');
    showToast(`Exported ${fname}`);
  });

  container.querySelector('#st-print-summary')?.addEventListener('click', () => {
    const sheet = document.getElementById('print-quote-sheet');
    if (!sheet) return;
    sheet.innerHTML = buildStudioPrintHtml(studio, snap, getEffectiveBrand(), mode);
    showToast('Opening watermarked Studio print summary…');
    setTimeout(() => window.print(), 80);
  });

  // ── CATALOG EVENTS ────────────────────────────────────────────────────────
  const searchEl = container.querySelector('#studio-cab-search');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      studio.searchQuery = e.target.value;
      onSave();
      const pos = e.target.selectionStart || 0;
      rerender();
      const next = container.querySelector('#studio-cab-search');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }
  container.querySelectorAll('[data-st-cat]').forEach((b) => {
    b.addEventListener('click', () => {
      studio.categoryFilter = b.dataset.stCat;
      onSave();
      rerender();
    });
  });
  container.querySelectorAll('[data-set-pri]').forEach((b) => {
    b.addEventListener('click', () => {
      const cab = findCabinetById(b.dataset.setPri, studio.customCabinets);
      studio.primaryCabId = cab.id;
      studio.pitchMm = cab.defaultPitch;
      if (cab.pairIds?.[0]) studio.secondaryCabId = cab.pairIds[0];
      onSave();
      showToast(`Primary: ${cab.sku}`);
      rerender();
    });
  });
  container.querySelectorAll('[data-set-sec]').forEach((b) => {
    b.addEventListener('click', () => {
      const cab = findCabinetById(b.dataset.setSec, studio.customCabinets);
      studio.secondaryCabId = cab.id;
      studio.fitMode = 'MIXED';
      onSave();
      showToast(`Secondary fill: ${cab.sku} (Mixed Auto-Fit ON)`);
      rerender();
    });
  });
  container.querySelectorAll('[data-send-curve]').forEach((b) => {
    b.addEventListener('click', () => {
      studio.curve.cabinetId = b.dataset.sendCurve;
      studio.subTab = 'curve';
      onSave();
      rerender();
    });
  });
  container.querySelectorAll('[data-edit-cust]').forEach((b) => {
    b.addEventListener('click', () => {
      studio.editingCustomId = b.dataset.editCust;
      rerender();
      container.querySelector('#studio-custom-form')?.scrollIntoView({ behavior: 'smooth' });
    });
  });
  container.querySelectorAll('[data-del-cust]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.delCust;
      studio.customCabinets = studio.customCabinets.filter((c) => c.id !== id);
      if (studio.primaryCabId === id) studio.primaryCabId = 'fx_960x960';
      if (studio.secondaryCabId === id) studio.secondaryCabId = 'fx_1920x960';
      if (studio.editingCustomId === id) studio.editingCustomId = null;
      onSave();
      showToast('Custom cabinet removed');
      rerender();
    });
  });
  container.querySelector('#sc-cancel-edit')?.addEventListener('click', () => {
    studio.editingCustomId = null;
    rerender();
  });
  container.querySelector('#studio-custom-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const cab = normalizeCustomCabinet({
      id: studio.editingCustomId || undefined,
      name: container.querySelector('#sc-name')?.value,
      sku: container.querySelector('#sc-sku')?.value,
      category: container.querySelector('#sc-cat')?.value,
      wMm: container.querySelector('#sc-w')?.value,
      hMm: container.querySelector('#sc-h')?.value,
      dMm: container.querySelector('#sc-d')?.value,
      defaultPitch: container.querySelector('#sc-pitch')?.value,
      weightKg: container.querySelector('#sc-kg')?.value,
      maxWatts: container.querySelector('#sc-maxw')?.value,
      avgWatts: container.querySelector('#sc-avgw')?.value,
      serviceAccess: container.querySelector('#sc-svc')?.value,
      maxCurveLockDeg: container.querySelector('#sc-curve')?.value,
      unitRateInr: container.querySelector('#sc-rate')?.value,
      env: container.querySelector('#sc-env')?.value,
      moqNote: container.querySelector('#sc-moq')?.value,
    });
    const idx = studio.customCabinets.findIndex((c) => c.id === cab.id);
    if (idx >= 0) studio.customCabinets[idx] = cab;
    else studio.customCabinets.unshift(cab);
    studio.primaryCabId = cab.id;
    studio.pitchMm = cab.defaultPitch;
    studio.editingCustomId = null;
    onSave();
    showToast(`Saved custom cabinet ${cab.sku}`);
    rerender();
  });

  // ── MATRIX EVENTS ─────────────────────────────────────────────────────────
  if (matrixUnlocked && studio.subTab === 'matrix') {
    const clearManual = () => { studio.manualCells = null; selectedInspectCell = null; };
    const bindChange = (sel, fn) => container.querySelector(sel)?.addEventListener('change', (e) => {
      fn(e);
      onSave();
      rerender();
    });

    bindChange('#sm-unit', (e) => {
      clearManual();
      const next = e.target.value;
      const { wMm, hMm } = getTargetDimsMm(studio);
      studio.targetUnit = next;
      if (next === 'mm') { studio.targetW = Math.round(wMm); studio.targetH = Math.round(hMm); }
      else if (next === 'm') { studio.targetW = Number(mmToM(wMm).toFixed(2)); studio.targetH = Number(mmToM(hMm).toFixed(2)); }
      else { studio.targetW = Number(mmToFt(wMm).toFixed(1)); studio.targetH = Number(mmToFt(hMm).toFixed(1)); }
    });
    bindChange('#sm-w', (e) => { clearManual(); studio.targetW = Math.max(0.5, Number(e.target.value) || 1); studio.primaryQty = ''; studio.secondaryQty = ''; studio.qtyMode = 'AUTO'; });
    bindChange('#sm-h', (e) => { clearManual(); studio.targetH = Math.max(0.5, Number(e.target.value) || 1); studio.primaryQty = ''; studio.secondaryQty = ''; studio.qtyMode = 'AUTO'; });

    bindChange('#sm-pri', (e) => {
      clearManual();
      studio.primaryCabId = e.target.value;
      studio.primaryCustomWMm = null;
      studio.primaryCustomHMm = null;
      studio.primaryRotate = false;
      const c = findCabinetById(studio.primaryCabId, studio.customCabinets);
      studio.pitchMm = c.defaultPitch;
    });
    bindChange('#sm-sec', (e) => {
      clearManual();
      studio.secondaryCabId = e.target.value;
      studio.secondaryCustomWMm = null;
      studio.secondaryCustomHMm = null;
      studio.secondaryRotate = false;
      studio.fitMode = 'MIXED';
    });

    // Inline custom W×H mm inputs (preserve rotation flag by storing unrotated custom size)
    bindChange('#sm-pri-w', (e) => {
      clearManual();
      const val = Math.max(150, Math.round(Number(e.target.value) || 960));
      const pBase = findCabinetById(studio.primaryCabId, studio.customCabinets);
      if (studio.primaryRotate) {
        studio.primaryCustomHMm = val;
        if (studio.primaryCustomWMm == null) studio.primaryCustomWMm = pBase.wMm;
      } else {
        studio.primaryCustomWMm = val;
      }
    });
    bindChange('#sm-pri-h', (e) => {
      clearManual();
      const val = Math.max(150, Math.round(Number(e.target.value) || 960));
      const pBase = findCabinetById(studio.primaryCabId, studio.customCabinets);
      if (studio.primaryRotate) {
        studio.primaryCustomWMm = val;
        if (studio.primaryCustomHMm == null) studio.primaryCustomHMm = pBase.hMm;
      } else {
        studio.primaryCustomHMm = val;
      }
    });
    bindChange('#sm-sec-w', (e) => {
      clearManual();
      const val = Math.max(150, Math.round(Number(e.target.value) || 960));
      const sBase = findCabinetById(studio.secondaryCabId, studio.customCabinets);
      if (studio.secondaryRotate) {
        studio.secondaryCustomHMm = val;
        if (studio.secondaryCustomWMm == null) studio.secondaryCustomWMm = sBase.wMm;
      } else {
        studio.secondaryCustomWMm = val;
      }
      studio.fitMode = 'MIXED';
    });
    bindChange('#sm-sec-h', (e) => {
      clearManual();
      const val = Math.max(150, Math.round(Number(e.target.value) || 960));
      const sBase = findCabinetById(studio.secondaryCabId, studio.customCabinets);
      if (studio.secondaryRotate) {
        studio.secondaryCustomWMm = val;
        if (studio.secondaryCustomHMm == null) studio.secondaryCustomHMm = sBase.hMm;
      } else {
        studio.secondaryCustomHMm = val;
      }
      studio.fitMode = 'MIXED';
    });

    // Explicit Primary & Secondary Qty overrides
    bindChange('#sm-pri-qty', (e) => {
      clearManual();
      const raw = e.target.value.trim();
      studio.primaryQty = raw === '' ? '' : Math.max(0, Math.floor(Number(raw) || 0));
      if (studio.qtyMode === 'AUTO' && raw !== '') studio.qtyMode = 'COLUMNS';
    });
    bindChange('#sm-sec-qty', (e) => {
      clearManual();
      const raw = e.target.value.trim();
      studio.secondaryQty = raw === '' ? '' : Math.max(0, Math.floor(Number(raw) || 0));
      if (studio.qtyMode === 'AUTO' && raw !== '') studio.qtyMode = 'COLUMNS';
      if (Number(studio.secondaryQty) > 0) studio.fitMode = 'MIXED';
    });

    // Quick Swap W×H (Rotate 90°) buttons
    container.querySelector('#btn-swap-pri')?.addEventListener('click', () => {
      clearManual();
      studio.primaryRotate = !studio.primaryRotate;
      onSave();
      showToast('Swapped Primary W×H (90°)');
      rerender();
    });
    container.querySelector('#btn-swap-sec')?.addEventListener('click', () => {
      clearManual();
      studio.secondaryRotate = !studio.secondaryRotate;
      onSave();
      showToast('Swapped Secondary W×H (90°)');
      rerender();
    });

    // Solver Priority toggle
    container.querySelectorAll('[data-sm-prio]').forEach((b) => {
      b.addEventListener('click', () => {
        clearManual();
        studio.solverPriority = b.dataset.smPrio;
        if (studio.solverPriority === 'EXACT_ONLY') {
          studio.qtyMode = 'AUTO';
          studio.primaryQty = '';
          studio.secondaryQty = '';
        }
        onSave();
        rerender();
      });
    });

    // Qty Mode switcher (Auto / Cols / Total)
    container.querySelectorAll('[data-sm-qtymode]').forEach((b) => {
      b.addEventListener('click', () => {
        clearManual();
        studio.qtyMode = b.dataset.smQtymode;
        if (studio.qtyMode === 'AUTO') {
          studio.primaryQty = '';
          studio.secondaryQty = '';
        }
        onSave();
        rerender();
      });
    });

    // Clickable Exact-Match Mixed Solver option chips
    container.querySelectorAll('[data-exact-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        const opt = (matrix.exactOptions || []).find((o) => o.id === b.dataset.exactOpt);
        if (!opt) return;
        clearManual();
        studio.solverPriority = 'EXACT_ONLY';
        studio.qtyMode = 'AUTO';
        studio.primaryQty = '';
        studio.secondaryQty = '';
        studio.mixedAxis = opt.orientation;
        studio.primaryCabId = opt.primaryCabId;
        studio.primaryRotate = Boolean(opt.primaryRotated);
        studio.primaryCustomWMm = opt.primaryRotated ? opt.primaryHMm : opt.primaryWMm;
        studio.primaryCustomHMm = opt.primaryRotated ? opt.primaryWMm : opt.primaryHMm;
        if (opt.secondaryCabId && opt.secondaryQty > 0) {
          studio.fitMode = 'MIXED';
          studio.secondaryCabId = opt.secondaryCabId;
          studio.secondaryRotate = Boolean(opt.secondaryRotated);
          studio.secondaryCustomWMm = opt.secondaryRotated ? opt.secondaryHMm : opt.secondaryWMm;
          studio.secondaryCustomHMm = opt.secondaryRotated ? opt.secondaryWMm : opt.secondaryHMm;
        } else {
          studio.fitMode = 'SINGLE';
        }
        onSave();
        showToast(`Applied ${opt.displayLabel}`);
        rerender();
      });
    });

    bindChange('#sm-fit', (e) => { clearManual(); studio.fitMode = e.target.value; });
    bindChange('#sm-round', (e) => { clearManual(); studio.rounding = e.target.value; });
    bindChange('#sm-pitch', (e) => { studio.pitchMm = Math.max(0.5, Number(e.target.value) || 2.5); });

    container.querySelectorAll('[data-sm-spare]').forEach((b) => {
      b.addEventListener('click', () => { studio.sparePct = Number(b.dataset.smSpare); onSave(); rerender(); });
    });
    container.querySelectorAll('[data-sm-brand]').forEach((b) => {
      b.addEventListener('click', () => { studio.controllerBrand = b.dataset.smBrand; onSave(); rerender(); });
    });
    container.querySelector('#btn-reset-manual-mx')?.addEventListener('click', () => {
      clearManual();
      onSave();
      showToast('Reset to solver layout');
      rerender();
    });

    const wireInspectActions = () => {
      const inspectBox = container.querySelector('#studio-inspect-box');
      if (!inspectBox) return;
      inspectBox.querySelector('[data-cell-rotate]')?.addEventListener('click', (e) => {
        const cid = e.currentTarget.dataset.cellRotate;
        const source = Array.isArray(studio.manualCells) && studio.manualCells.length ? studio.manualCells : matrix.cells;
        studio.manualCells = source.map((c) => (
          c.id === cid ? { ...c, wMm: c.hMm, hMm: c.wMm } : { ...c }
        ));
        onSave();
        showToast(`Rotated ${cid} 90°`);
        rerender();
      });
      inspectBox.querySelector('[data-cell-delete]')?.addEventListener('click', (e) => {
        const cid = e.currentTarget.dataset.cellDelete;
        const source = Array.isArray(studio.manualCells) && studio.manualCells.length ? studio.manualCells : matrix.cells;
        const next = source.filter((c) => c.id !== cid);
        if (next.length === 0) {
          showToast('Cannot delete the last cabinet');
          return;
        }
        studio.manualCells = next;
        selectedInspectCell = null;
        onSave();
        showToast(`Removed ${cid} — recalculated BOM`);
        rerender();
      });
    };
    wireInspectActions();

    const mxCanvas = container.querySelector('#studio-matrix-canvas');
    const inspectBox = container.querySelector('#studio-inspect-box');
    if (mxCanvas) {
      activeMatrixCtrl = mountMatrixViewport(
        mxCanvas,
        matrix,
        { ...studio.matrixOpts, selectedCellId: selectedInspectCell?.id || null },
        (cell) => {
          selectedInspectCell = cell;
          if (inspectBox) {
            inspectBox.innerHTML = buildInspectPanelHtml(cell, true);
            wireInspectActions();
          }
        },
        (nextCells, actionType) => {
          studio.manualCells = nextCells;
          onSave();
          showToast(actionType === 'swap' ? 'Cabinets swapped — recalculated BOM' : 'Cabinet snapped — recalculated BOM');
          rerender();
        },
      );
    }
    container.querySelectorAll('[data-mx-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        const key = b.dataset.mxOpt;
        studio.matrixOpts[key] = !studio.matrixOpts[key];
        b.classList.toggle('active', studio.matrixOpts[key]);
        onSave();
        if (key === 'editMode') rerender();
        else activeMatrixCtrl?.setOptions(studio.matrixOpts);
      });
    });
    container.querySelector('#mx-zoom-in')?.addEventListener('click', () => activeMatrixCtrl?.zoomIn());
    container.querySelector('#mx-zoom-out')?.addEventListener('click', () => activeMatrixCtrl?.zoomOut());
    container.querySelector('#mx-fit')?.addEventListener('click', () => activeMatrixCtrl?.fit());
    container.querySelector('#btn-open-fs-matrix')?.addEventListener('click', () => openStudioMatrixModal(studio, mode));
  }

  // ── CURVE EVENTS ──────────────────────────────────────────────────────────
  if (studio.subTab === 'curve') {
    const bindCv = (sel, fn) => container.querySelector(sel)?.addEventListener('change', (e) => { fn(e); onSave(); rerender(); });
    bindCv('#cv-span-mode', (e) => { studio.curve.inputMode = e.target.value; });
    bindCv('#cv-span', (e) => { studio.curve.targetSpanM = Math.max(1, Number(e.target.value) || 8); });
    bindCv('#cv-dir', (e) => { studio.curve.direction = e.target.value; });
    bindCv('#cv-spec-mode', (e) => {
      studio.curve.curveSpecMode = e.target.value;
      studio.curve.curveValue = e.target.value === 'RADIUS' ? Math.max(1.5, curve.radiusM) : Math.max(5, curve.totalAngleDeg);
    });
    bindCv('#cv-val', (e) => { studio.curve.curveValue = Math.max(0.5, Number(e.target.value) || 45); });
    bindCv('#cv-view', (e) => { studio.curve.viewingDistM = Math.max(1, Number(e.target.value) || 6); });
    bindCv('#cv-env', (e) => { studio.curve.env = e.target.value; });
    bindCv('#cv-cab', (e) => { studio.curve.cabinetId = e.target.value; });
    container.querySelector('#btn-apply-rec-curve')?.addEventListener('click', () => {
      studio.curve.cabinetId = curve.recommendation.cabinet.id;
      onSave();
      showToast(`Applied ${curve.recommendation.cabinet.sku}`);
      rerender();
    });
    const cvCanvas = container.querySelector('#studio-curve-canvas');
    if (cvCanvas) drawCurveTopDown(cvCanvas, curve);
  }

  // ── ROOM EVENTS ───────────────────────────────────────────────────────────
  if (studio.subTab === 'room') {
    container.querySelectorAll('[data-rm-mode]').forEach((b) => {
      b.addEventListener('click', () => { studio.room.mode = b.dataset.rmMode; onSave(); rerender(); });
    });
    const bindRm = (sel, fn) => container.querySelector(sel)?.addEventListener('change', (e) => { fn(e); onSave(); rerender(); });
    bindRm('#rm-w', (e) => { studio.room.widthM = Math.max(2, Number(e.target.value) || 8); });
    bindRm('#rm-l', (e) => { studio.room.lengthM = Math.max(2, Number(e.target.value) || 6); });
    bindRm('#rm-h', (e) => { studio.room.heightM = Math.max(2, Number(e.target.value) || 4); });
    bindRm('#rm-wp', (e) => { studio.room.wallPitchMm = Math.max(0.7, Number(e.target.value) || 1.86); });
    bindRm('#rm-cp', (e) => { studio.room.ceilingPitchMm = Math.max(0.7, Number(e.target.value) || 2.5); });
    bindRm('#rm-fp', (e) => { studio.room.floorPitchMm = Math.max(0.7, Number(e.target.value) || 3.91); });
    bindRm('#rm-wcab', (e) => { studio.room.wallCabId = e.target.value; });
    bindRm('#rm-ctrl', (e) => { studio.room.controllerBrand = e.target.value; });
    bindRm('#rm-redundancy', (e) => { studio.room.redundancy = e.target.checked; });

    container.querySelectorAll('[data-rm-bom]').forEach((cb) => {
      cb.addEventListener('change', () => {
        studio.room.bomChecked = studio.room.bomChecked || {};
        studio.room.bomChecked[cb.dataset.rmBom] = cb.checked;
        onSave();
        rerender();
      });
    });

    const rmCanvas = container.querySelector('#studio-room-canvas');
    if (rmCanvas) {
      activeRoomCtrl = mountImmersiveRoomCanvas(
        rmCanvas,
        room,
        { yaw: studio.room.camYaw, pitch: studio.room.camPitch, zoom: studio.room.camZoom },
        (cam) => {
          studio.room.camYaw = cam.yaw;
          studio.room.camPitch = cam.pitch;
          studio.room.camZoom = cam.zoom;
        },
      );
    }
    container.querySelectorAll('[data-rm-cam]').forEach((b) => {
      b.addEventListener('click', () => {
        const [yaw, pitch, zoom] = b.dataset.rmCam.split(',').map(Number);
        studio.room.camYaw = yaw;
        studio.room.camPitch = pitch;
        studio.room.camZoom = zoom;
        onSave();
        activeRoomCtrl?.setCamera({ yaw, pitch, zoom });
      });
    });
  }
}
