// LED WallPro — Zero-Dependency High-DPI Flattened PDF Exporter & Locked Watermark Engine
// Renders every quote page offscreen onto a high-DPI Canvas with an immutable
// Connect Media Solutions diagonal watermark composited directly into the raster image,
// then encodes JPEG streams into a standard PDF 1.4 binary (no selectable/editable text).

import { f0, f1, f2, formatMoney } from './engine.js';

export const LOCKED_CMS_WATERMARK = Object.freeze({
  company: 'CONNECT MEDIA SOLUTIONS',
  companyTitle: 'Connect Media Solutions',
  gstin: 'GSTIN: 09AOXPR4212G1ZI',
  address: 'CK 15/13, Bulanala, Varanasi 221001',
  addressShort: 'CK 15/13, Bulanala, Varanasi 221001',
  contact: '+91-8299883006 • info@connectmediasolutions.in',
  website: 'connectmediasolutions.in',
  angleDeg: -28,
});

const A4_W_PT = 595.28;
const A4_H_PT = 841.89;
const LOGICAL_W = 595;
const LOGICAL_H = 842;
// 2.5x A4 (~180 DPI) => 1488 x 2105 px — crisp print text & smooth on mobile RAM
const RASTER_SCALE = 2.5;
const FONT_SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function drawRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function truncateText(ctx, text, maxW) {
  const s = String(text ?? '');
  if (ctx.measureText(s).width <= maxW) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function loadImageSafe(src) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawQrFallbackFinder(ctx, x, y, size, color = '#0B111E') {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#FFFFFF';
  const b = size * (1 / 7);
  ctx.fillRect(x + b, y + b, size - 2 * b, size - 2 * b);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2 * b, y + 2 * b, size - 4 * b, size - 4 * b);
}

/**
 * Draws the mandatory, locked Connect Media Solutions tiled diagonal watermark (-28 deg)
 * across the entire page in logical coordinates (595 x 842).
 * Uses a subtle dual-tone pass (soft white halo + soft slate ink) so the watermark stays
 * readable across both light cards and dark header/3D render areas without obscuring specs.
 */
export function drawLockedWatermarkOnCanvas(ctx, pageW = LOGICAL_W, pageH = LOGICAL_H) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, pageW, pageH);
  ctx.clip();

  ctx.translate(pageW * 0.5, pageH * 0.5);
  ctx.rotate((LOCKED_CMS_WATERMARK.angleDeg * Math.PI) / 180);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const tileW = 248;
  const tileH = 126;
  const halfSpan = 820;

  let rowIdx = 0;
  for (let cy = -halfSpan; cy <= halfSpan; cy += tileH) {
    const rowOffset = rowIdx % 2 === 0 ? 0 : tileW * 0.5;
    for (let cx = -halfSpan - tileW * 0.5 + rowOffset; cx <= halfSpan + tileW * 0.5; cx += tileW) {
      // Subtle stamp border
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      drawRoundRect(ctx, cx - 101.2, cy - 27.2, 204, 59, 5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.065)';
      drawRoundRect(ctx, cx - 102, cy - 28, 204, 59, 5);
      ctx.stroke();

      // Light halo pass (slightly offset) for dark header bars & 3D snapshots
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillText(LOCKED_CMS_WATERMARK.company, cx + 0.8, cy - 13.2);

      ctx.font = `700 6.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.fillText(LOCKED_CMS_WATERMARK.gstin, cx + 0.8, cy - 2.7);

      ctx.font = `500 5.9px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fillText(LOCKED_CMS_WATERMARK.addressShort, cx + 0.8, cy + 6.7);
      ctx.fillText(LOCKED_CMS_WATERMARK.contact, cx + 0.8, cy + 15.2);

      ctx.font = `700 6.4px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.fillText(LOCKED_CMS_WATERMARK.website, cx + 0.8, cy + 24.0);

      // Dark slate pass for subtle crisp contrast on light cards
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.095)';
      ctx.fillText(LOCKED_CMS_WATERMARK.company, cx, cy - 14);

      ctx.font = `700 6.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.085)';
      ctx.fillText(LOCKED_CMS_WATERMARK.gstin, cx, cy - 3.5);

      ctx.font = `500 5.9px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.078)';
      ctx.fillText(LOCKED_CMS_WATERMARK.addressShort, cx, cy + 5.9);
      ctx.fillText(LOCKED_CMS_WATERMARK.contact, cx, cy + 14.4);

      ctx.font = `700 6.4px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.088)';
      ctx.fillText(LOCKED_CMS_WATERMARK.website, cx, cy + 23.2);
    }
    rowIdx += 1;
  }

  ctx.restore();
}

let cachedWatermarkPageDataUrl = '';
/**
 * Generates a high-DPI transparent A4 PNG data URL containing the locked Connect Media Solutions
 * tiled diagonal watermark for print preview / standalone HTML exports.
 */
export function getLockedWatermarkPageDataUrl() {
  if (cachedWatermarkPageDataUrl) return cachedWatermarkPageDataUrl;
  if (typeof document === 'undefined') return '';
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(LOGICAL_W * scale);
  canvas.height = Math.round(LOGICAL_H * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(scale, scale);
  drawLockedWatermarkOnCanvas(ctx, LOGICAL_W, LOGICAL_H);
  cachedWatermarkPageDataUrl = canvas.toDataURL('image/png');
  return cachedWatermarkPageDataUrl;
}

function drawSectionBox(ctx, x, top, width, height, heading, rows) {
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(ctx, x, top, width, height, 6);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.save();
  drawRoundRect(ctx, x, top, width, height, 6);
  ctx.clip();
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(x, top, width, 19);
  ctx.beginPath();
  ctx.moveTo(x, top + 19);
  ctx.lineTo(x + width, top + 19);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0B111E';
  ctx.font = `700 8.3px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(heading.toUpperCase(), x + 9, top + 9.8);

  let ry = top + 30;
  for (const [k, v] of rows) {
    ctx.fillStyle = '#64748B';
    ctx.font = `400 7.4px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(k, x + 9, ry);

    ctx.fillStyle = '#1E293B';
    ctx.font = `700 7.6px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(truncateText(ctx, v, width - 92), x + width - 9, ry);
    ry += 13.4;
  }
}

function drawMiniGrid(ctx, x, y, boxW, boxH, cols, rows, cellWmm, cellHmm) {
  const safeCols = Math.max(1, Number(cols) || 1);
  const safeRows = Math.max(1, Number(rows) || 1);
  const aspect = (safeCols * Math.max(1, cellWmm || 320)) / (safeRows * Math.max(1, cellHmm || 160));
  let gw;
  let gh;
  if (aspect >= boxW / boxH) {
    gw = boxW;
    gh = Math.max(8, boxW / aspect);
  } else {
    gh = boxH;
    gw = Math.max(8, boxH * aspect);
  }
  const gx0 = x + (boxW - gw) * 0.5;
  const gy0 = y + (boxH - gh) * 0.5;
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(gx0, gy0, gw, gh);

  const cellW = gw / safeCols;
  const cellH = gh / safeRows;
  ctx.strokeStyle = '#00A8CC';
  ctx.lineWidth = Math.max(0.18, Math.min(0.7, Math.min(cellW, cellH) * 0.14));
  ctx.beginPath();
  for (let gc = 0; gc <= safeCols; gc += 1) {
    const lx = gx0 + gc * cellW;
    ctx.moveTo(lx, gy0);
    ctx.lineTo(lx, gy0 + gh);
  }
  for (let gr = 0; gr <= safeRows; gr += 1) {
    const ly = gy0 + gr * cellH;
    ctx.moveTo(gx0, ly);
    ctx.lineTo(gx0 + gw, ly);
  }
  ctx.stroke();
}

function drawLockedAttributionFooter(ctx, x, y) {
  ctx.fillStyle = '#475569';
  ctx.font = `600 6.2px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    `Generated via ${LOCKED_CMS_WATERMARK.companyTitle} • ${LOCKED_CMS_WATERMARK.gstin} • ${LOCKED_CMS_WATERMARK.website}`,
    x,
    y,
  );
}

async function renderPage1Canvas(report, quote, effBrand, state, logoImg) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(LOGICAL_W * RASTER_SCALE);
  canvas.height = Math.round(LOGICAL_H * RASTER_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(RASTER_SCALE, RASTER_SCALE);

  const brandName = effBrand.displayName || LOCKED_CMS_WATERMARK.companyTitle;
  const gstinText = effBrand.gstin || state.brand.gstin || '';
  const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const footerTop = 740;

  // ── HEADER BAR (allows custom white-label brand alongside locked CMS watermark) ──
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, LOGICAL_W, 88);
  ctx.fillStyle = '#00A8CC';
  ctx.fillRect(0, 84, LOGICAL_W, 4);

  let textX = 28;
  if (logoImg) {
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, 26, 18, 48, 48, 6);
    ctx.fill();
    ctx.save();
    drawRoundRect(ctx, 28, 20, 44, 44, 4);
    ctx.clip();
    const imgRatio = logoImg.width / Math.max(1, logoImg.height);
    let dw = 44;
    let dh = 44;
    if (imgRatio > 1) dh = 44 / imgRatio;
    else dw = 44 * imgRatio;
    ctx.drawImage(logoImg, 28 + (44 - dw) * 0.5, 20 + (44 - dh) * 0.5, dw, dh);
    ctx.restore();
    textX = 84;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 15.5px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, brandName, 320), textX, 33);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `400 8.2px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, state.brand.tagline || 'LED Video Wall Supplier & Installation', 330), textX, 47);

  const metaContact = [
    state.brand.phone,
    state.brand.website,
    gstinText ? `GSTIN: ${gstinText}` : '',
  ].filter(Boolean).join('  |  ');
  ctx.fillText(truncateText(ctx, metaContact, 340), textX, 60);

  if (state.brand.address) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `400 7.1px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, state.brand.address, 340), textX, 73);
  }

  const badgeText = quote.isInternalView ? 'INTERNAL ESTIMATE' : 'CLIENT QUOTATION';
  ctx.fillStyle = quote.isInternalView ? '#D97706' : '#00A8CC';
  drawRoundRect(ctx, 437, 20, 130, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 7.8px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, 502, 31.2);

  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 8.1px ${FONT_SANS}`;
  ctx.fillText(`Ref: ${state.pricing.quoteRef}`, 567, 56);
  ctx.fillText(`Date: ${dateStr}`, 567, 69);

  // ── CLIENT & PROJECT META ───────────────────────────────────────────────
  let y = 102;
  ctx.fillStyle = '#F1F5F9';
  drawRoundRect(ctx, 28, y, 539, 40, 6);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = `600 6.8px ${FONT_SANS}`;
  ctx.fillText('CLIENT / SITE:', 38, y + 14);
  ctx.fillStyle = '#0B111E';
  ctx.font = `700 9.4px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, `${state.pricing.clientName} — ${state.input.buildName}`, 290), 38, y + 29);

  ctx.fillStyle = '#64748B';
  ctx.font = `600 6.8px ${FONT_SANS}`;
  ctx.fillText('SYSTEM TYPE & PITCH:', 344, y + 14);
  ctx.fillStyle = '#1E293B';
  ctx.font = `700 8.4px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `${report.env} • ${report.pitchLabel} • ${state.input.mounting.replace(/_/g, ' ')}`, 214),
    344,
    y + 29,
  );
  y += 50;

  // ── 2-COLUMN ENGINEERING SPECS ──────────────────────────────────────────
  drawSectionBox(
    ctx,
    28,
    y,
    264,
    126,
    report.isMagneticFrame ? 'Display Matrix & Magnetic Frame' : 'Display Matrix & Cabinet',
    [
      ['Exact Size (ft)', `${f2(report.exactWft)} × ${f2(report.exactHft)} ft`],
      ['Exact Size (m)', `${f2(report.exactWm)} × ${f2(report.exactHm)} m`],
      ['Area / Ratio', `${f1(report.areaSqFt)} ft² (${report.aspectRatioText})`],
      [
        report.isMagneticFrame ? 'Mag Grid' : 'Mod / Cab',
        report.isMagneticFrame
          ? `${report.modCols}×${report.modRows} mod (0 cab)`
          : `${report.modCols}×${report.modRows} • ${report.cabinet.cabCols}×${report.cabinet.cabRows}`,
      ],
      ['Resolution', `${report.totalResW}×${report.totalResH} (${f1(report.totalPixels / 1e6)} MP)`],
      ['Viewing Dist.', `Min ${f1(report.minViewM)}m / Opt ${f1(report.optViewM)}m`],
      [
        report.isMagneticFrame ? 'Magnets / Wt' : 'IP / Weight',
        report.isMagneticFrame
          ? `${report.magneticPillars}× mag • ${f0(report.totalWeightKg)} kg`
          : `${report.cabinet.spec.ip} • ${f0(report.totalWeightKg)} kg`,
      ],
    ],
  );

  drawSectionBox(
    ctx,
    303,
    y,
    264,
    126,
    'Electrical, Wiring & Metal',
    [
      ['Peak / Avg Load', `${f2(report.peakKw)} / ${f2(report.avgKw)} kW`],
      ['Main / Branch', `${report.mainBreakerLabel} / ${report.branchCircuits}×`],
      ['SMPS / DG', `${report.smpsCount}× (${report.genKva} kVA DG)`],
      ['Main AC Feeder', report.mainCableLabel],
      ['Controller', `${report.controller.model} (${report.ports8Bit}p)`],
      ['Frame Metal', report.primaryMetal.shortName],
      [
        'Fasteners',
        report.isMagneticFrame
          ? (report.env === 'OUTDOOR' ? 'Magnets + SS Tether' : 'M4/M6 Magnets')
          : (state.input.isCoastal ? 'SS316 Marine' : 'SS304'),
      ],
    ],
  );
  y += 135;

  // ── MINI MATRIX & ENVIRONMENT STRIP ─────────────────────────────────────
  ctx.fillStyle = '#FFFBEB';
  drawRoundRect(ctx, 28, y, 539, 40, 6);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#B45309';
  ctx.font = `700 7.3px ${FONT_SANS}`;
  ctx.fillText(
    report.isMagneticFrame ? 'MAGNETIC MS FRAME (CABINETLESS) & ENVIRONMENT' : 'CABINET LAYOUT & ENVIRONMENT',
    38,
    y + 13,
  );
  const envLine = [
    report.isMagneticFrame ? report.msFrameProfile : '',
    report.windLoadKn > 0 ? `Wind @${report.windSpeedKmh} km/h: ${f1(report.windLoadKn)} kN (${f0(report.windPressureNm2)} N/m²)` : 'Indoor',
    `RH ${report.humidity}%`,
    report.perPhaseHint,
  ].filter(Boolean).join(' • ');
  ctx.fillStyle = '#1E293B';
  ctx.font = `400 7.5px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, envLine, 438), 38, y + 27);

  if (report.isMagneticFrame) {
    drawMiniGrid(ctx, 492, y + 5, 66, 30, report.modCols, report.modRows, report.modW, report.modH);
  } else {
    drawMiniGrid(ctx, 492, y + 5, 66, 30, report.cabinet.cabCols, report.cabinet.cabRows, report.cabinet.spec.w, report.cabinet.spec.h);
  }
  y += 48;

  // ── PROJECT SOLUTION & BOM BOX ──────────────────────────────────────────
  if (report.projectSolution) {
    const ps = report.projectSolution;
    const bomH = 74;
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, 28, y, 539, bomH, 6);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.save();
    drawRoundRect(ctx, 28, y, 539, bomH, 6);
    ctx.clip();
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(28, y, 539, 18);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(28, y + 18);
    ctx.lineTo(567, y + 18);
    ctx.stroke();
    ctx.restore();

    const swNames = (ps.softwareStack || []).map((s) => s.name).join(' / ');
    ctx.fillStyle = '#0B111E';
    ctx.font = `700 8px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      truncateText(ctx, `PROJECT SOLUTION & BOM (${String(ps.brandLabel || '').toUpperCase()} • ${swNames})`, 518),
      37,
      y + 9.2,
    );

    const ctrlLabel = `${ps.controllerQty > 1 ? `${ps.controllerQty}× ` : ''}${ps.controller.brand} ${ps.controller.model} (Max ${f2(ps.controller.maxPx / 1e6)}M px, ${ps.controller.ports}p)`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 7.7px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, `Controller: ${ctrlLabel}`, 280), 37, y + 31);
    ctx.fillText(
      truncateText(ctx, `RX Cards: ${ps.rxCardCount}× ${ps.rxCard.model} (${ps.rxCard.capacityLabel})`, 245),
      316,
      y + 31,
    );

    const items = ps.bomItems || [];
    const colsCount = Math.min(5, Math.max(1, items.length));
    const gap = 4;
    const itemW = (521 - gap * (colsCount - 1)) / colsCount;
    items.slice(0, 5).forEach((it, idx) => {
      const ix = 37 + idx * (itemW + gap);
      ctx.fillStyle = '#F8FAFC';
      drawRoundRect(ctx, ix, y + 38, itemW, 30, 4);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 7px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, `${it.qty}× ${it.label}`, itemW - 8), ix + 4, y + 50);
      ctx.fillStyle = '#64748B';
      ctx.font = `400 6px ${FONT_SANS}`;
      ctx.fillText(truncateText(ctx, it.note || '', itemW - 8), ix + 4, y + 61);
    });
    y += bomH + 8;
  }

  // ── SPARES KIT BOX ──────────────────────────────────────────────────────
  const sparesH = 54;
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(ctx, 28, y, 539, sparesH, 6);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.save();
  drawRoundRect(ctx, 28, y, 539, sparesH, 6);
  ctx.clip();
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(28, y, 539, 16);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(28, y + 16);
  ctx.lineTo(567, y + 16);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0B111E';
  ctx.font = `700 7.7px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, `RECOMMENDED FIELD SPARES KIT (${report.spares.scaleNote})`, 518), 37, y + 8.2);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1E293B';
  ctx.font = `700 7.4px ${FONT_SANS}`;
  ctx.fillText(`• ${report.spares.modules}× LED Modules (same bin)`, 37, y + 29);
  ctx.fillText(`• ${report.spares.smps}× SMPS Units`, 226, y + 29);
  ctx.fillText(`• ${report.spares.rx}× Pre-flashed RX Cards`, 392, y + 29);
  ctx.font = `400 7.2px ${FONT_SANS}`;
  ctx.fillText(`• ${report.spares.hub75}× HUB75 Ribbons`, 37, y + 43);
  ctx.fillText(`• ${report.spares.cat6}× Cat6 STP Cables`, 226, y + 43);
  ctx.fillText(`• ${report.spares.kits}× SS304 / Sealant Kits`, 392, y + 43);
  y += sparesH + 6;

  // ── STRUCTURAL LOAD, MOUNTING & HARDWARE BOX ────────────────────────────
  if (report.structuralLoad) {
    const sl = report.structuralLoad;
    const cv = sl.civilRequirement || {};
    const structH = 82;
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, 28, y, 539, structH, 6);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.save();
    drawRoundRect(ctx, 28, y, 539, structH, 6);
    ctx.clip();
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(28, y, 539, 16);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(28, y + 16);
    ctx.lineTo(567, y + 16);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#92400E';
    ctx.font = `700 7.6px ${FONT_SANS}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(
      truncateText(ctx, `STRUCTURAL LOAD, MOUNTING & HARDWARE (${sl.categoryLabel.toUpperCase()} • +${sl.frameAllowancePct}% MS FRAME)`, 520),
      37,
      y + 8.2,
    );

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 7.1px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, `Dead Load: ${f1(sl.totalDeadLoadKg)} kg (Cab ${f1(sl.cabinetWeightKg)} + MS ${f1(sl.frameWeightKg)} kg • ${f1(sl.loadPerSqFtKg)} kg/ft²)`, 262), 37, y + 28);
    ctx.fillText(truncateText(ctx, `${cv.primaryLabel || 'Civil Req'}: ${cv.primaryValue || ''}`, 254), 305, y + 28);

    ctx.fillStyle = '#1E293B';
    ctx.font = `400 6.9px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, `MS Pipe: ${sl.msPipeRunningM} m (${sl.pipeProfile}) • ~${sl.msPipeStock6mLengths}× 6m lengths`, 262), 37, y + 40);
    ctx.fillText(truncateText(ctx, `${cv.secondaryLabel || 'Capacity'}: ${cv.secondaryValue || ''}`, 254), 305, y + 40);

    ctx.fillText(
      truncateText(ctx, `Hardware: ${sl.anchorFastenerQty}× M12×100mm Anchors • ${sl.interlockQty}× Interlocks • ${sl.clampQty}× Clamps/Patti • ${sl.safetyWireQty}× Safety Wire Ropes`, 522),
      37,
      y + 52,
    );
    const toolNames = (sl.equipmentChecklist || []).map((t) => t.label).join(' • ');
    ctx.fillStyle = '#334155';
    ctx.font = `400 6.5px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, `Equipment: ${toolNames}`, 522), 37, y + 63);

    ctx.fillStyle = '#B45309';
    ctx.font = `700 6.1px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, sl.disclaimer || '', 522), 37, y + 74);
    y += structH + 6;
  }

  // ── COMMERCIAL SUMMARY TABLE ────────────────────────────────────────────
  const pricingRows = quote.isInternalView
    ? [
        [`Hardware & Cabinet Base (${f1(report.areaSqFt)} ft²)`, formatMoney(quote.hw, quote.currency), '#1E293B', false],
        [`Structure Fabrication (${report.primaryMetal.shortName})`, formatMoney(quote.struct, quote.currency), '#1E293B', false],
        ['Controller / Processor', formatMoney(quote.proc, quote.currency), '#1E293B', false],
        ['Installation & DB Cabling', formatMoney(quote.inst, quote.currency), '#1E293B', false],
        ['Spares Allowance', formatMoney(quote.spr, quote.currency), '#1E293B', false],
        [`Internal Margin (${f1(quote.marginPct)}%)`, formatMoney(quote.margin, quote.currency), '#B45309', true],
      ]
    : [
        [`Turnkey LED Display System (${f1(report.areaSqFt)} ft² • ${report.pitchLabel})`, formatMoney(quote.hw + quote.struct + quote.margin * 0.72, quote.currency), '#1E293B', false],
        [`Video Processor (${report.controller.brand} ${report.controller.model})`, formatMoney(quote.proc + quote.margin * 0.14, quote.currency), '#1E293B', false],
        ['Installation, Mounting & Commissioning', formatMoney(quote.inst + quote.margin * 0.10, quote.currency), '#1E293B', false],
        ['Recommended Field Spares Kit', formatMoney(quote.spr + quote.margin * 0.04, quote.currency), '#1E293B', false],
      ];

  const availablePricingH = Math.max(122, footerTop - y - 6);
  const pricingRowStep = Math.min(13.2, Math.max(10.5, (availablePricingH - 82) / Math.max(1, pricingRows.length)));
  const pricingH = Math.min(availablePricingH, 28 + pricingRows.length * pricingRowStep + 56);
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(ctx, 28, y, 539, pricingH, 6);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.save();
  drawRoundRect(ctx, 28, y, 539, pricingH, 6);
  ctx.clip();
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(28, y, 539, 18);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(28, y + 18);
  ctx.lineTo(567, y + 18);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0B111E';
  ctx.font = `700 8px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(`COMMERCIAL SUMMARY (${quote.currency} • HSN ${state.brand.hsnCode || '8528'})`, 37, y + 9.2);

  ctx.textBaseline = 'alphabetic';
  let py = y + 29;
  for (const [label, val, col, isBold] of pricingRows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = isBold ? col : '#1E293B';
    ctx.font = `${isBold ? '700' : '400'} 7.6px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, label, 370), 37, py);

    ctx.textAlign = 'right';
    ctx.fillStyle = col;
    ctx.font = `700 7.8px ${FONT_MONO}`;
    ctx.fillText(val, 557, py);
    py += pricingRowStep;
  }

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(37, py - 6.5);
  ctx.lineTo(557, py - 6.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 7.8px ${FONT_SANS}`;
  ctx.fillText(`Subtotal (Ex-GST) • ~${formatMoney(quote.ratePerSqFt, quote.currency)}/ft²`, 37, py + 3);
  ctx.textAlign = 'right';
  ctx.font = `700 8px ${FONT_MONO}`;
  ctx.fillText(formatMoney(quote.subtotal, quote.currency), 557, py + 3);
  py += 13;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `400 7.4px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, `GST (${f0(quote.gstPct)}% — ${state.brand.gstNote || ''})`, 390), 37, py + 2);
  ctx.textAlign = 'right';
  ctx.font = `700 7.8px ${FONT_MONO}`;
  ctx.fillText(formatMoney(quote.gst, quote.currency), 557, py + 2);
  py += 9;

  const totalBarH = Math.min(24, Math.max(19, (y + pricingH) - py - 5));
  ctx.fillStyle = '#ECFDF5';
  drawRoundRect(ctx, 35, py, 524, totalBarH, 4);
  ctx.fill();
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = '#065F46';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 10px ${FONT_SANS}`;
  ctx.fillText('TOTAL PAYABLE (INC. GST)', 44, py + totalBarH * 0.5 + 0.5);
  ctx.textAlign = 'right';
  ctx.font = `800 10.6px ${FONT_MONO}`;
  ctx.fillText(formatMoney(quote.grandTotal, quote.currency), 550, py + totalBarH * 0.5 + 0.5);

  // ── FOOTER, BRAND, QR & LOCKED ATTRIBUTION ──────────────────────────────
  ctx.textBaseline = 'alphabetic';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(28, footerTop);
  ctx.lineTo(567, footerTop);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `400 7.7px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `Quote valid ${state.pricing.validityDays} days • ${state.brand.gstNote || ''} • Subject to site verification.`, 450),
    28,
    footerTop + 15,
  );
  ctx.fillStyle = '#B45309';
  ctx.font = `700 7.7px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, report.disclaimer || '', 450), 28, footerTop + 29);
  ctx.fillStyle = '#64748B';
  ctx.font = `400 7.1px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `${brandName}${gstinText ? ` • GSTIN: ${gstinText}` : ''} • ${state.brand.phone || ''} • ${state.brand.website || ''}`, 450),
    28,
    footerTop + 42,
  );
  if (state.brand.address) {
    ctx.font = `400 6.7px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, state.brand.address, 450), 28, footerTop + 53);
  }
  drawLockedAttributionFooter(ctx, 28, footerTop + 65);
  ctx.fillStyle = '#475569';
  ctx.font = `400 7.2px ${FONT_SANS}`;
  ctx.fillText('Authorized Signatory: _______________________________', 28, footerTop + 79);

  if (state.brand.showQr) {
    ctx.fillStyle = '#F8FAFC';
    drawRoundRect(ctx, 492, footerTop + 8, 75, 74, 5);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    drawQrFallbackFinder(ctx, 500, footerTop + 15, 18);
    drawQrFallbackFinder(ctx, 541, footerTop + 15, 18);
    drawQrFallbackFinder(ctx, 500, footerTop + 54, 18);
    ctx.fillStyle = '#0B111E';
    ctx.fillRect(524, footerTop + 22, 6, 6);
    ctx.fillRect(530, footerTop + 34, 8, 8);
    ctx.fillRect(522, footerTop + 42, 6, 6);
    ctx.fillRect(540, footerTop + 44, 12, 6);
    ctx.fillRect(526, footerTop + 58, 10, 8);
    ctx.fillRect(544, footerTop + 58, 12, 12);
    ctx.fillStyle = '#64748B';
    ctx.font = `600 5.4px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(truncateText(ctx, state.brand.website || LOCKED_CMS_WATERMARK.website, 70), 529.5, footerTop + 90);
  }

  // ── MANDATORY LOCKED WATERMARK COMPOSITED LAST ON TOP OF EVERYTHING ─────
  drawLockedWatermarkOnCanvas(ctx, LOGICAL_W, LOGICAL_H);
  return canvas;
}

async function renderPage2Canvas(report, effBrand, state, logoImg, renderSnapshotFn) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(LOGICAL_W * RASTER_SCALE);
  canvas.height = Math.round(LOGICAL_H * RASTER_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(RASTER_SCALE, RASTER_SCALE);

  const brandName = effBrand.displayName || LOCKED_CMS_WATERMARK.companyTitle;
  const gstinText = effBrand.gstin || state.brand.gstin || '';
  const footerTop = 740;

  // Header
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, LOGICAL_W, 70);
  ctx.fillStyle = '#00A8CC';
  ctx.fillRect(0, 66, LOGICAL_W, 4);

  let textX = 28;
  if (logoImg) {
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, 26, 12, 42, 42, 6);
    ctx.fill();
    ctx.drawImage(logoImg, 28, 14, 38, 38);
    textX = 78;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 13.5px ${FONT_SANS}`;
  ctx.fillText('3D Visual Preview — Multi-Angle Layout', textX, 31);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `400 8px ${FONT_SANS}`;
  const layoutSummary = report.isMagneticFrame
    ? `${report.totalModules} mag mods (0 cab)`
    : `${report.cabinet.cabCols}×${report.cabinet.cabRows} cabs`;
  ctx.fillText(
    truncateText(ctx, `${state.pricing.clientName} • ${f2(report.exactWft)}×${f2(report.exactHft)} ft • ${layoutSummary} • ${report.primaryMetal.shortName}`, 360),
    textX,
    47,
  );

  ctx.fillStyle = '#00A8CC';
  drawRoundRect(ctx, 476, 16, 91, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 7.5px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAGE 2 OF 2', 521.5, 26.2);

  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 8px ${FONT_SANS}`;
  ctx.fillText(`Ref: ${state.pricing.quoteRef}`, 567, 50);

  // 2x2 Multi-Angle 3D Snapshots
  const angles = [
    { title: 'ISO FRONT VIEW', sub: '3/4 Perspective • Full Wall', yaw: -32, pitch: 16, zoom: 1.0 },
    { title: 'FRONT ELEVATION', sub: 'Display Matrix & Cabinet Grid', yaw: 0, pitch: 0, zoom: 1.05 },
    { title: 'SIDE PROFILE', sub: 'Cabinet Depth & Mounting Frame', yaw: -78, pitch: 6, zoom: 1.06 },
    { title: 'REAR SERVICE VIEW', sub: 'SMPS, RX Card & Truss Rails', yaw: 156, pitch: 14, zoom: 1.02 },
  ];
  const positions = [
    [28, 92],
    [303, 92],
    [28, 332],
    [303, 332],
  ];
  const cardW = 264;
  const cardH = 224;

  for (let i = 0; i < angles.length; i += 1) {
    const a = angles[i];
    const [bx, by] = positions[i];
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, bx, by, cardW, cardH, 8);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    const snapUrl = renderSnapshotFn
      ? renderSnapshotFn(report, { subject: 'FULL_WALL', pattern: 'SHOWREEL', yaw: a.yaw, pitch: a.pitch, zoom: a.zoom, showGrid: true, exploded: false }, 640, 380)
      : '';
    const snapImg = await loadImageSafe(snapUrl);
    ctx.save();
    drawRoundRect(ctx, bx + 6, by + 6, cardW - 12, 166, 5);
    ctx.clip();
    ctx.fillStyle = '#0A0E17';
    ctx.fillRect(bx + 6, by + 6, cardW - 12, 166);
    if (snapImg) {
      ctx.drawImage(snapImg, bx + 6, by + 6, cardW - 12, 166);
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 8.8px ${FONT_SANS}`;
    ctx.fillText(a.title, bx + 12, by + 190);
    ctx.fillStyle = '#64748B';
    ctx.font = `400 7.4px ${FONT_SANS}`;
    ctx.fillText(a.sub, bx + 12, by + 206);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0284C7';
    ctx.font = `700 7.8px ${FONT_MONO}`;
    ctx.fillText(`${a.yaw}° / ${a.pitch}°`, bx + cardW - 12, by + 190);
  }

  // Configuration & BOM Notes Box
  const ps = report.projectSolution;
  const bomRows = [
    ['Display & Pitch', `${report.env} • ${report.pitchLabel} (${report.totalResW}×${report.totalResH} px)`],
    [
      report.isMagneticFrame ? 'Magnetic Mount' : 'Cabinet Array',
      report.isMagneticFrame
        ? `0 Cabinets • ${report.totalModules} mods (${report.magneticPillars}× magnets)`
        : `${report.cabinet.totalCabinets}× ${report.cabinet.spec.name} (${report.cabinet.cabCols}×${report.cabinet.cabRows})`,
    ],
    [
      'Controller / RX',
      ps
        ? `${ps.controllerQty > 1 ? `${ps.controllerQty}× ` : ''}${ps.controller.brand} ${ps.controller.model} • ${ps.rxCardCount}× ${ps.rxCard.model}`
        : `${report.controller.brand} ${report.controller.model}`,
    ],
    ['Structure Metal', `${report.primaryMetal.shortName} • ${report.fastenerSpec}`],
    ['Estimated Total Weight', `${f0(report.totalWeightKg)} kg`],
  ];
  drawSectionBox(ctx, 28, 578, 539, 98, '3D Configuration & BOM Notes', bomRows);

  // Footer
  ctx.textBaseline = 'alphabetic';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(28, footerTop);
  ctx.lineTo(567, footerTop);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#B45309';
  ctx.font = `700 7.7px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, report.disclaimer || '', 530), 28, footerTop + 18);
  ctx.fillStyle = '#475569';
  ctx.font = `400 7.5px ${FONT_SANS}`;
  ctx.fillText('3D renders are indicative for client visualization; final bezel, cable routing & brackets follow approved shop drawings.', 28, footerTop + 34);
  ctx.fillStyle = '#64748B';
  ctx.font = `400 7.2px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `${brandName}${gstinText ? ` • GSTIN: ${gstinText}` : ''} • ${state.brand.phone || ''} • ${state.brand.website || ''}`, 530),
    28,
    footerTop + 50,
  );
  drawLockedAttributionFooter(ctx, 28, footerTop + 65);

  // ── MANDATORY LOCKED WATERMARK COMPOSITED OVER PAGE 2 3D/BOM SHEET ─────
  drawLockedWatermarkOnCanvas(ctx, LOGICAL_W, LOGICAL_H);
  return canvas;
}

function canvasToJpegBytes(canvas, quality = 0.91) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Canvas JPEG export failed'));
        return;
      }
      blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf))).catch(reject);
    }, 'image/jpeg', quality);
  });
}

function encodeAscii(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function pdfEscapeString(str) {
  return String(str || '').replace(/([()\\])/g, '\\$1');
}

/**
 * Pure-JS PDF 1.4 binary builder wrapping full-bleed JPEG page streams (/DCTDecode).
 * Zero text objects or vector watermark paths are emitted — casual PDF readers
 * cannot select, copy, edit, or delete the flattened watermark or quote content.
 *
 * @param {Array<{ bytes: Uint8Array, width: number, height: number }>} jpegPages
 * @param {object} meta
 * @returns {Blob}
 */
export function buildRasterPdfBytes(jpegPages, meta = {}) {
  if (!Array.isArray(jpegPages) || jpegPages.length === 0) {
    throw new Error('At least one rendered PDF page is required');
  }
  const chunks = [];
  let offset = 0;
  const offsets = [0]; // object 0 is always free

  const pushBytes = (arr) => {
    chunks.push(arr);
    offset += arr.byteLength;
  };
  const pushStr = (str) => pushBytes(encodeAscii(str));

  const startObj = (id) => {
    offsets[id] = offset;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => pushStr('\nendobj\n');

  // Binary PDF header comment marks file as binary for transfer tools
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xff, 0xff, 0xff, 0xff, 0x0a]));

  // Object allocation:
  // 1: Catalog, 2: Pages, 3: Info
  // For each page i: imageObj, contentObj, pageObj
  const pageIds = [];
  let nextId = 4;
  const layout = jpegPages.map((pg) => {
    const imgId = nextId++;
    const contentId = nextId++;
    const pageId = nextId++;
    pageIds.push(pageId);
    return { pg, imgId, contentId, pageId };
  });

  // 1: Catalog
  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  // 2: Pages
  startObj(2);
  pushStr(`<< /Type /Pages /Count ${pageIds.length} /Kids [ ${pageIds.map((id) => `${id} 0 R`).join(' ')} ] >>`);
  endObj();

  // 3: Info
  startObj(3);
  const title = pdfEscapeString(meta.title || 'LED WallPro Quotation');
  const creator = pdfEscapeString(`${LOCKED_CMS_WATERMARK.companyTitle} (${LOCKED_CMS_WATERMARK.website})`);
  const subject = pdfEscapeString(`Watermarked flattened PDF • ${LOCKED_CMS_WATERMARK.gstin}`);
  pushStr(`<< /Title (${title}) /Author (${creator}) /Creator (${creator}) /Producer (LED WallPro Raster PDF Engine) /Subject (${subject}) >>`);
  endObj();

  for (const { pg, imgId, contentId, pageId } of layout) {
    // Image XObject (/DCTDecode JPEG)
    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.byteLength} >>\nstream\n`,
    );
    pushBytes(pg.bytes);
    pushStr('\nendstream');
    endObj();

    // Content stream drawing the single flattened raster page full-bleed
    const streamStr = `q\n${A4_W_PT.toFixed(2)} 0 0 ${A4_H_PT.toFixed(2)} 0 0 cm\n/Im1 Do\nQ\n`;
    const streamBytes = encodeAscii(streamStr);
    startObj(contentId);
    pushStr(`<< /Length ${streamBytes.byteLength} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('endstream');
    endObj();

    // Page object
    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W_PT.toFixed(2)} ${A4_H_PT.toFixed(2)}] ` +
      `/Resources << /XObject << /Im1 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    endObj();
  }

  // Cross-reference table
  const xrefStart = offset;
  const totalObjs = nextId;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id += 1) {
    const offStr = String(offsets[id] || 0).padStart(10, '0');
    pushStr(`${offStr} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R /Info 3 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF\n`,
  );

  // Concatenate into a single Uint8Array
  const totalLen = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

async function renderStructuralAppendixPageCanvas(report, effBrand, state, logoImg, renderStructuralSnapshotFn, pageNum, totalPages) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(LOGICAL_W * RASTER_SCALE);
  canvas.height = Math.round(LOGICAL_H * RASTER_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(RASTER_SCALE, RASTER_SCALE);

  const brandName = effBrand.displayName || LOCKED_CMS_WATERMARK.companyTitle;
  const gstinText = effBrand.gstin || state.brand.gstin || '';
  const sl = report.structuralLoad || {};
  const cv = sl.civilRequirement || {};
  const footerTop = 740;

  // Header bar
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, LOGICAL_W, 70);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 66, LOGICAL_W, 4);

  let textX = 28;
  if (logoImg) {
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, 26, 12, 42, 42, 6);
    ctx.fill();
    ctx.drawImage(logoImg, 28, 14, 38, 38);
    textX = 78;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 13px ${FONT_SANS}`;
  ctx.fillText('Structural 3D Drawing & Technical Appendix', textX, 31);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `400 7.9px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `${state.pricing.clientName} • ${sl.categoryLabel || ''} • ${f2(report.exactWft)}×${f2(report.exactHft)} ft (${report.env})`, 365),
    textX,
    47,
  );

  ctx.fillStyle = '#F59E0B';
  drawRoundRect(ctx, 470, 16, 97, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#0B111E';
  ctx.font = `800 7.3px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`PAGE ${pageNum} OF ${totalPages}`, 518.5, 26.2);

  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 8px ${FONT_SANS}`;
  ctx.fillText(`Ref: ${state.pricing.quoteRef}`, 567, 50);

  let y = 84;
  // Main Isometric 3D CAD Blueprint Snapshot
  const clearanceFt = Number(state.input?.groundClearanceFt) || 12;
  const isoUrl = renderStructuralSnapshotFn
    ? renderStructuralSnapshotFn(report, { preset: 'ISO', groundClearanceFt: clearanceFt }, 1120, 620)
    : '';
  const sideUrl = renderStructuralSnapshotFn
    ? renderStructuralSnapshotFn(report, { preset: 'SIDE', groundClearanceFt: clearanceFt }, 640, 380)
    : '';
  const frontUrl = renderStructuralSnapshotFn
    ? renderStructuralSnapshotFn(report, { preset: 'FRONT', groundClearanceFt: clearanceFt }, 640, 380)
    : '';

  const isoImg = await loadImageSafe(isoUrl);
  ctx.fillStyle = '#060D1A';
  drawRoundRect(ctx, 28, y, 539, 282, 7);
  ctx.fill();
  ctx.save();
  drawRoundRect(ctx, 28, y, 539, 282, 7);
  ctx.clip();
  if (isoImg) ctx.drawImage(isoImg, 28, y, 539, 282);
  ctx.restore();
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1;
  drawRoundRect(ctx, 28, y, 539, 282, 7);
  ctx.stroke();
  y += 290;

  // Front + Side Orthographic Mini Views
  const miniViews = [
    { url: frontUrl, title: 'FRONT ELEVATION VIEW', x: 28 },
    { url: sideUrl, title: 'SIDE PROFILE SECTION', x: 303 },
  ];
  for (const mv of miniViews) {
    const img = await loadImageSafe(mv.url);
    ctx.fillStyle = '#060D1A';
    drawRoundRect(ctx, mv.x, y, 264, 146, 6);
    ctx.fill();
    ctx.save();
    drawRoundRect(ctx, mv.x, y, 264, 146, 6);
    ctx.clip();
    if (img) ctx.drawImage(img, mv.x, y, 264, 146);
    ctx.restore();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.8;
    drawRoundRect(ctx, mv.x, y, 264, 146, 6);
    ctx.stroke();
  }
  y += 156;

  // 2-Column Structural Load & Fasteners Summary
  drawSectionBox(ctx, 28, y, 264, 118, 'Structural Load & Civil Basis', [
    ['Mounting Mode', sl.categoryLabel || 'Wall Mounted'],
    ['Cabinet Weight', `${f1(sl.cabinetWeightKg || 0)} kg`],
    ['Est. MS Frame', `+${f1(sl.frameWeightKg || 0)} kg (+${sl.frameAllowancePct || 30}%)`],
    ['Total Dead Load', `${f1(sl.totalDeadLoadKg || 0)} kg (${f1(sl.loadPerSqFtKg || 0)} kg/ft²)`],
    [cv.primaryLabel || 'Civil Req.', cv.primaryValue || '—'],
    [cv.secondaryLabel || 'Load Cap.', cv.secondaryValue || '—'],
    ['Wind Load', report.windLoadKn > 0 ? `${f1(report.windLoadKn)} kN @${report.windSpeedKmh} km/h` : 'Indoor (0 kN)'],
  ]);

  drawSectionBox(ctx, 303, y, 264, 118, 'Fasteners & Hardware Schedule', (sl.hardwareList || []).slice(0, 5).map((hw) => [
    hw.label.replace(/\([^)]*\)/g, '').trim(),
    `${hw.qty}`,
  ]));
  y += 126;

  // Site Installation Equipment Checklist Strip
  ctx.fillStyle = '#F8FAFC';
  drawRoundRect(ctx, 28, y, 539, 44, 6);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = '#0B111E';
  ctx.font = `700 7.4px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('REQUIRED SITE INSTALLATION EQUIPMENT CHECKLIST:', 37, y + 13);
  ctx.fillStyle = '#334155';
  ctx.font = `400 7.1px ${FONT_SANS}`;
  const toolLine = (sl.equipmentChecklist || []).map((t) => `✓ ${t.label}`).join('   •   ');
  ctx.fillText(truncateText(ctx, toolLine, 520), 37, y + 26);
  ctx.fillStyle = '#B45309';
  ctx.font = `700 6.5px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, sl.disclaimer || '', 520), 37, y + 38);

  // Footer + Locked Attribution
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(28, footerTop);
  ctx.lineTo(567, footerTop);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = `400 7.4px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `${brandName}${gstinText ? ` • GSTIN: ${gstinText}` : ''} • ${state.brand.phone || ''} • ${state.brand.website || ''}`, 520),
    28,
    footerTop + 16,
  );
  ctx.fillStyle = '#B45309';
  ctx.font = `700 7.3px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, sl.disclaimer || report.disclaimer || '', 520), 28, footerTop + 30);
  drawLockedAttributionFooter(ctx, 28, footerTop + 46);

  // Mandatory Locked Connect Media Solutions Watermark on Appendix Page
  drawLockedWatermarkOnCanvas(ctx, LOGICAL_W, LOGICAL_H);
  return canvas;
}

/**
 * Generates a flattened, rasterized PDF Blob containing Page 1, optional Page 2 3D/BOM,
 * and optional Structural 3D Drawing Technical Appendix page, all with the locked
 * Connect Media Solutions diagonal watermark baked into every page.
 */
export async function renderFlattenedQuotePdfBlob({
  report,
  quote,
  effBrand,
  state,
  logoSrc,
  renderSnapshotFn,
  renderStructuralSnapshotFn,
}) {
  const logoImg = await loadImageSafe(logoSrc);
  const include3d = Boolean(state.pricing.include3dViews);
  const includeStruct3d = Boolean(state.pricing.includeStructural3d && renderStructuralSnapshotFn);
  const totalPages = 1 + (include3d ? 1 : 0) + (includeStruct3d ? 1 : 0);

  const p1Canvas = await renderPage1Canvas(report, quote, effBrand, state, logoImg);
  const p1Bytes = await canvasToJpegBytes(p1Canvas, 0.91);
  const pages = [{ bytes: p1Bytes, width: p1Canvas.width, height: p1Canvas.height }];

  if (include3d) {
    const p2Canvas = await renderPage2Canvas(report, effBrand, state, logoImg, renderSnapshotFn);
    const p2Bytes = await canvasToJpegBytes(p2Canvas, 0.90);
    pages.push({ bytes: p2Bytes, width: p2Canvas.width, height: p2Canvas.height });
  }

  if (includeStruct3d) {
    const appPageNum = include3d ? 3 : 2;
    const p3Canvas = await renderStructuralAppendixPageCanvas(
      report,
      effBrand,
      state,
      logoImg,
      renderStructuralSnapshotFn,
      appPageNum,
      totalPages,
    );
    const p3Bytes = await canvasToJpegBytes(p3Canvas, 0.90);
    pages.push({ bytes: p3Bytes, width: p3Canvas.width, height: p3Canvas.height });
  }

  const pdfBytes = buildRasterPdfBytes(pages, {
    title: `${effBrand.displayName || LOCKED_CMS_WATERMARK.companyTitle} — ${state.pricing.quoteRef}`,
  });
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

/**
 * Generates a flattened, rasterized A4 PDF Blob for the Studio tab
 * (Cabinet Matrix, Curve Planner & Immersive LED Room) with the mandatory
 * locked Connect Media Solutions watermark composited into the page image.
 */
export async function renderFlattenedStudioPdfBlob({
  snap,
  effBrand,
  logoSrc,
  projectName = 'Studio Spec',
}) {
  const { matrix, curve, room } = snap || {};
  const logoImg = await loadImageSafe(logoSrc);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(LOGICAL_W * RASTER_SCALE);
  canvas.height = Math.round(LOGICAL_H * RASTER_SCALE);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not allocate canvas context for Studio PDF');
  }
  ctx.scale(RASTER_SCALE, RASTER_SCALE);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Header bar
  ctx.fillStyle = '#0B111E';
  ctx.fillRect(0, 0, LOGICAL_W, 74);
  if (logoImg) {
    ctx.save();
    drawRoundRect(ctx, 24, 16, 40, 40, 6);
    ctx.clip();
    ctx.drawImage(logoImg, 24, 16, 40, 40);
    ctx.restore();
  }
  const brandName = effBrand?.displayName || LOCKED_CMS_WATERMARK.companyTitle;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 15px ${FONT_SANS}`;
  ctx.fillText(truncateText(ctx, brandName, 360), logoImg ? 74 : 26, 33);
  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 8.5px ${FONT_SANS}`;
  ctx.fillText('Cabinet Matrix, Curve Planner & Immersive Room Studio Spec', logoImg ? 74 : 26, 47);
  ctx.fillText(
    truncateText(ctx, `${LOCKED_CMS_WATERMARK.address} • ${LOCKED_CMS_WATERMARK.contact}`, 380),
    logoImg ? 74 : 26,
    60,
  );

  // Badge on right
  ctx.fillStyle = '#0284C7';
  drawRoundRect(ctx, 456, 19, 114, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 8px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('STUDIO SPEC PDF', 513, 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 8px ${FONT_SANS}`;
  const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  ctx.fillText(truncateText(ctx, projectName, 145), 570, 50);
  ctx.fillText(dateStr, 570, 61);
  ctx.textAlign = 'left';

  let curY = 88;
  // Section 1: Cabinet Matrix
  if (matrix) {
    const mxRows = [
      ['Total Size / Aspect', `${f2(matrix.totalWFt)}×${f2(matrix.totalHFt)} ft (${f2(matrix.totalWM)}×${f2(matrix.totalHM)} m) • ${matrix.aspectRatio}`],
      ['Resolution / Pitch', `${matrix.totalResW}×${matrix.totalResH} px (${matrix.megapixels} MP) • P${matrix.pitchMm}`],
      ['Weight / Power', `${f0(matrix.totalWeightKg)} kg • ${f2(matrix.totalMaxKw)} kW max / ${f2(matrix.totalAvgKw)} kW avg`],
      ['Controller / Ports', `${matrix.controllerRec.qty}× ${matrix.controllerRec.controller.brand} ${matrix.controllerRec.controller.model} (${matrix.dataPortsUsed} ports)`],
      ['Spares', `${matrix.sparePct}% (+${matrix.spareCabinets} cab eq. / +${matrix.spareModules} est. modules)`],
    ];
    for (const b of (matrix.breakdown || []).slice(0, 5)) {
      mxRows.push([`${b.cabinet.sku} (${b.wMm}×${b.hMm} mm)`, `${b.qty}× • ${b.totalWeightKg} kg • ${(b.totalMaxW / 1000).toFixed(2)} kW`]);
    }
    const mxH = 26 + mxRows.length * 16;
    drawSectionBox(ctx, 24, curY, LOGICAL_W - 48, mxH, `1. CABINET MATRIX (${matrix.fitMode} • ${matrix.rounding})`, mxRows);
    curY += mxH + 12;
  }

  // Section 2: Curved Screen Planner
  if (curve) {
    const cvRows = [
      ['Selected Cabinet', `${curve.cabinet.sku} (${curve.cabinet.wMm}×${curve.cabinet.hMm} mm)`],
      ['Arc / Chord / Radius', `Arc ${curve.arcLengthM} m • Chord ${curve.chordWidthM} m • R=${curve.radiusM} m • Depth ${curve.sagittaM} m`],
      ['Joint Lock Check', `${curve.requiredAnglePerJoint}° / joint (limit ±${curve.directionalLimit}°) — ${curve.status}`],
      ['Recommended Design', `${curve.recommendation.cabinet.name} @ ${curve.recommendation.jointAngleDeg}° (${curve.recommendation.recommendedPitch})`],
    ];
    const cvH = 26 + cvRows.length * 16;
    drawSectionBox(ctx, 24, curY, LOGICAL_W - 48, cvH, `2. CURVED SCREEN PLANNER (${curve.direction} • ${curve.env})`, cvRows);
    curY += cvH + 12;
  }

  // Section 3: Immersive LED Room
  if (room) {
    const rmRows = [
      ['Room Totals', `${room.totalCabinets} cabs • ${room.totalAreaSqM} m² • ${room.totalPixels.toLocaleString('en-IN')} px (${room.megapixels} MP)`],
      ['Power / Weight', `${room.totalMaxKw} kW max • ${room.totalAvgKw} kW avg • ${f0(room.totalWeightKg)} kg`],
      ['Control & Redundancy', `${room.controllerBrand} • ${room.redundancy ? '1+1 Hot-Backup ENABLED' : 'Single Path'} • ${room.totalPorts} ports`],
    ];
    for (const s of (room.surfaces || []).slice(0, 6)) {
      rmRows.push([
        `${s.label} (P${s.pitchMm} • ${s.cabinetSku})`,
        `${s.cols}×${s.rows} = ${s.qty}× • ${s.resW}×${s.resH} px (${s.megapixels} MP)`,
      ]);
    }
    for (const b of (room.bomChecklist || []).slice(0, 6)) {
      rmRows.push([b.group, truncateText(ctx, b.item, 320)]);
    }
    const maxRmH = Math.max(90, LOGICAL_H - curY - 78);
    const rmH = Math.min(maxRmH, 26 + rmRows.length * 15);
    const maxFitRows = Math.max(3, Math.floor((rmH - 26) / 15));
    drawSectionBox(
      ctx,
      24,
      curY,
      LOGICAL_W - 48,
      rmH,
      `3. IMMERSIVE LED ROOM (${room.modeLabel} — ${room.widthM}×${room.lengthM}×${room.heightM} m)`,
      rmRows.slice(0, maxFitRows),
    );
  }

  // Locked footer
  const footerTop = LOGICAL_H - 60;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(24, footerTop);
  ctx.lineTo(LOGICAL_W - 24, footerTop);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = `500 7.2px ${FONT_SANS}`;
  ctx.fillText('Indicative engineering specification; confirm structural drawings, rigging loads & site power on-site.', 24, footerTop + 14);
  ctx.fillStyle = '#0B111E';
  ctx.font = `700 7.3px ${FONT_SANS}`;
  ctx.fillText(
    `${LOCKED_CMS_WATERMARK.companyTitle} • ${LOCKED_CMS_WATERMARK.gstin} • ${LOCKED_CMS_WATERMARK.address} • ${LOCKED_CMS_WATERMARK.contact} • ${LOCKED_CMS_WATERMARK.website}`,
    24,
    footerTop + 28,
    LOGICAL_W - 48,
  );
  ctx.fillStyle = '#64748B';
  ctx.font = `500 6.8px ${FONT_SANS}`;
  ctx.fillText('Archived flattened PDF — diagonal watermark permanently baked into page raster.', 24, footerTop + 41);

  // Mandatory locked diagonal watermark across entire Studio page
  drawLockedWatermarkOnCanvas(ctx, LOGICAL_W, LOGICAL_H);

  const bytes = await canvasToJpegBytes(canvas, 0.91);
  const pdfBytes = buildRasterPdfBytes([{ bytes, width: canvas.width, height: canvas.height }], {
    title: `${brandName} — ${projectName}`,
  });
  return new Blob([pdfBytes], { type: 'application/pdf' });
}
