// LED WallPro — Lightweight Interactive Canvas 2D & 3D Studio Renderers
// Zoom/Pan Cabinet Matrix (with data/power runs & click-to-inspect),
// Top-Down Curve CAD Planner, and Interactive 3D Immersive Room Preview.

const PORT_COLORS = [
  '#00D1FF', '#22C55E', '#A855F7', '#F43F5E', '#38BDF8', '#FACC15', '#FB923C', '#2DD4BF',
];

const POWER_COLORS = [
  '#FFB020', '#F97316', '#EAB308', '#F59E0B', '#FCD34D',
];

function sizeCanvasHiDpi(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(240, Math.round(rect.width));
  const h = Math.max(180, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/**
 * Interactive Zoom/Pan Cabinet Matrix Canvas Viewport.
 * Returns controller API: { fit, zoomIn, zoomOut, setOptions, setLayout, setSelected, destroy }.
 */
export function mountMatrixViewport(canvas, initialLayout, initialOptions = {}, onInspectCell = null, onMutateCells = null) {
  let layout = initialLayout;
  let opts = {
    showLabels: true,
    showDataRuns: true,
    showPowerRuns: false,
    showSeams: true,
    editMode: false,
    selectedCellId: null,
    ...initialOptions,
  };

  let scale = 1;
  let panX = 0;
  let panY = 0;
  let baseScale = 1;
  let dragging = false;
  let dragCell = null;
  let dragStartWorld = { x: 0, y: 0 };
  let dragCurOffset = { dx: 0, dy: 0 };
  let snapGuides = { x: null, y: null };
  let swapTargetId = null;
  let movedDist = 0;
  let lastX = 0;
  let lastY = 0;
  const activePointers = new Map();
  let lastPinchDist = 0;
  let destroyed = false;

  const SNAP_MM = 110;

  function computeFit() {
    const rect = canvas.getBoundingClientRect();
    const vw = Math.max(240, rect.width || 600);
    const vh = Math.max(200, rect.height || 360);
    const pad = 42;
    const tw = Math.max(100, layout?.totalWMm || 1000);
    const th = Math.max(100, layout?.totalHMm || 1000);
    baseScale = Math.min((vw - pad * 2) / tw, (vh - pad * 2) / th);
    scale = 1;
    panX = (vw - tw * baseScale) * 0.5;
    panY = (vh - th * baseScale) * 0.5;
  }

  function worldScale() {
    return baseScale * scale;
  }

  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const s = worldScale();
    return {
      x: (mx - panX) / Math.max(1e-6, s),
      y: (my - panY) / Math.max(1e-6, s),
    };
  }

  function computeMagneticSnap(cell, candX, candY) {
    const otherCells = (layout?.cells || []).filter((c) => c.id !== cell.id);
    const xTargets = [0];
    const yTargets = [0];
    otherCells.forEach((o) => {
      xTargets.push(o.xMm, o.xMm + o.wMm);
      yTargets.push(o.yMm, o.yMm + o.hMm);
    });

    let snappedX = candX;
    let bestDx = SNAP_MM;
    let guideX = null;
    for (const tx of xTargets) {
      const dLeft = Math.abs(candX - tx);
      if (dLeft < bestDx) { bestDx = dLeft; snappedX = tx; guideX = tx; }
      const dRight = Math.abs((candX + cell.wMm) - tx);
      if (dRight < bestDx) { bestDx = dRight; snappedX = tx - cell.wMm; guideX = tx; }
    }

    let snappedY = candY;
    let bestDy = SNAP_MM;
    let guideY = null;
    for (const ty of yTargets) {
      const dTop = Math.abs(candY - ty);
      if (dTop < bestDy) { bestDy = dTop; snappedY = ty; guideY = ty; }
      const dBot = Math.abs((candY + cell.hMm) - ty);
      if (dBot < bestDy) { bestDy = dBot; snappedY = ty - cell.hMm; guideY = ty; }
    }

    return {
      xMm: Math.round(snappedX),
      yMm: Math.round(snappedY),
      guideX,
      guideY,
    };
  }

  function findSwapTarget(cell, candX, candY) {
    const cx = candX + cell.wMm * 0.5;
    const cy = candY + cell.hMm * 0.5;
    return (layout?.cells || []).find(
      (o) => o.id !== cell.id && cx >= o.xMm && cx <= o.xMm + o.wMm && cy >= o.yMm && cy <= o.yMm + o.hMm,
    ) || null;
  }

  function draw() {
    if (destroyed || !layout) return;
    const { ctx, w, h } = sizeCanvasHiDpi(canvas);

    // Subtle engineering grid backdrop
    ctx.fillStyle = '#070A10';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    const bgStep = 24;
    ctx.beginPath();
    for (let gx = (panX % bgStep); gx < w; gx += bgStep) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    for (let gy = (panY % bgStep); gy < h; gy += bgStep) {
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    const s = worldScale();
    const totalPxW = layout.totalWMm * s;
    const totalPxH = layout.totalHMm * s;

    // Outer wall frame shadow
    ctx.fillStyle = layout.isExactMatch ? 'rgba(34, 197, 94, 0.08)' : 'rgba(0, 209, 255, 0.08)';
    ctx.fillRect(panX - 4, panY - 4, totalPxW + 8, totalPxH + 8);

    // Draw target bounding box dashed outline when layout differs from target
    if (layout.targetWMm > 0 && layout.targetHMm > 0 && !layout.isExactMatch) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 176, 32, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(panX, panY, layout.targetWMm * s, layout.targetHMm * s);
      ctx.restore();
    }

    // Draw each cabinet cell
    for (const cell of layout.cells) {
      const isDragged = dragCell && dragCell.id === cell.id && movedDist >= 6;
      const isSwapTarget = swapTargetId && swapTargetId === cell.id;
      const drawXmm = isDragged ? cell.xMm + dragCurOffset.dx : cell.xMm;
      const drawYmm = isDragged ? cell.yMm + dragCurOffset.dy : cell.yMm;
      const x = panX + drawXmm * s;
      const y = panY + drawYmm * s;
      const cw = cell.wMm * s;
      const ch = cell.hMm * s;
      if (x + cw < -40 || x > w + 40 || y + ch < -40 || y > h + 40) continue;

      const isSelected = opts.selectedCellId && opts.selectedCellId === cell.id;
      const portCol = PORT_COLORS[cell.portIdx % PORT_COLORS.length];

      ctx.save();
      if (isDragged) ctx.globalAlpha = 0.88;

      if (isSwapTarget) {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.34)';
      } else if (isSelected) {
        ctx.fillStyle = 'rgba(0, 209, 255, 0.36)';
      } else if (opts.showDataRuns) {
        ctx.fillStyle = cell.isSecondary ? 'rgba(255, 176, 32, 0.24)' : `${portCol}28`;
      } else {
        ctx.fillStyle = cell.isSecondary ? 'rgba(255, 176, 32, 0.26)' : 'rgba(18, 33, 52, 0.92)';
      }
      ctx.fillRect(x, y, cw, ch);

      if (opts.showSeams || isSwapTarget || isDragged) {
        ctx.strokeStyle = isSwapTarget
          ? '#22C55E'
          : (isSelected || isDragged ? '#FFFFFF' : (cell.isSecondary ? '#FFB020' : 'rgba(0, 209, 255, 0.68)'));
        ctx.lineWidth = (isSelected || isSwapTarget || isDragged) ? 2.4 : (Math.min(cw, ch) > 22 ? 1.15 : 0.7);
        ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, cw - 1), Math.max(0, ch - 1));
      }

      if (cw > 52 && ch > 38) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
      }

      if (opts.showLabels && cw >= 28 && ch >= 20) {
        ctx.fillStyle = isSelected || isDragged ? '#FFFFFF' : '#E2E8F0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSize = Math.max(8, Math.min(12, Math.floor(Math.min(cw / 5.2, ch / 2.8))));
        ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        if (cw >= 58 && ch >= 40) {
          ctx.fillText(cell.id, x + cw * 0.5, y + ch * 0.34);
          ctx.fillStyle = cell.isSecondary ? '#FDE68A' : '#7DD3FC';
          ctx.font = `600 ${Math.max(7, fontSize - 2)}px system-ui, sans-serif`;
          ctx.fillText(`${cell.wMm}×${cell.hMm}`, x + cw * 0.5, y + ch * 0.6);
          if (cw >= 78 && ch >= 58) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
            ctx.font = `500 ${Math.max(7, fontSize - 3)}px ui-monospace, monospace`;
            ctx.fillText(`P${cell.portIdx + 1} • AC${cell.powerGroupIdx + 1}`, x + cw * 0.5, y + ch * 0.8);
          }
        } else {
          ctx.fillText(cell.id, x + cw * 0.5, y + ch * 0.5);
        }
      }
      ctx.restore();
    }

    // Magnetic snap guide lines during cabinet drag
    if (dragCell && movedDist >= 6 && !swapTargetId) {
      ctx.save();
      ctx.strokeStyle = '#00D1FF';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      if (snapGuides.x !== null) {
        const sx = panX + snapGuides.x * s;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      if (snapGuides.y !== null) {
        const sy = panY + snapGuides.y * s;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Serpentine Data Run Overlay (Cat6 Ethernet port chains)
    if (opts.showDataRuns && layout.cells.length > 1 && !dragCell) {
      const byPort = new Map();
      layout.cells.forEach((cell) => {
        if (!byPort.has(cell.portIdx)) byPort.set(cell.portIdx, []);
        byPort.get(cell.portIdx).push(cell);
      });
      byPort.forEach((group, pIdx) => {
        group.sort((a, b) => a.orderSeq - b.orderSeq);
        const color = PORT_COLORS[pIdx % PORT_COLORS.length];
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.4, Math.min(2.6, s * 65));
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        group.forEach((c, idx) => {
          const cx = panX + (c.xMm + c.wMm * 0.5) * s;
          const cy = panY + (c.yMm + c.hMm * 0.5) * s;
          if (idx === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        });
        ctx.stroke();

        const first = group[0];
        const fx = panX + (first.xMm + first.wMm * 0.5) * s;
        const fy = panY + (first.yMm + first.hMm * 0.5) * s;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // AC Power Run Overlay (dashed amber branch groups)
    if (opts.showPowerRuns && layout.cells.length > 0 && !dragCell) {
      const byPwr = new Map();
      layout.cells.forEach((cell) => {
        if (!byPwr.has(cell.powerGroupIdx)) byPwr.set(cell.powerGroupIdx, []);
        byPwr.get(cell.powerGroupIdx).push(cell);
      });
      byPwr.forEach((group, gIdx) => {
        group.sort((a, b) => a.orderSeq - b.orderSeq);
        const color = POWER_COLORS[gIdx % POWER_COLORS.length];
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        group.forEach((c, idx) => {
          const cx = panX + (c.xMm + c.wMm * 0.5) * s;
          const cy = panY + (c.yMm + c.hMm * 0.22) * s;
          if (idx === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        });
        ctx.stroke();
        ctx.restore();
      });
    }

    // Outer dimension ruler callouts
    ctx.fillStyle = layout.isExactMatch ? '#4ADE80' : '#7DD3FC';
    ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      `${layout.totalWMm} mm (${layout.totalWFt.toFixed(2)} ft) • ${layout.totalResW} px`,
      panX + totalPxW * 0.5,
      Math.max(16, panY - 8),
    );
    ctx.save();
    ctx.translate(Math.max(14, panX - 10), panY + totalPxH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      `${layout.totalHMm} mm (${layout.totalHFt.toFixed(2)} ft) • ${layout.totalResH} px`,
      0,
      0,
    );
    ctx.restore();
  }

  function zoomAt(factor, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX !== undefined ? clientX - rect.left : rect.width * 0.5;
    const my = clientY !== undefined ? clientY - rect.top : rect.height * 0.5;
    const prevS = worldScale();
    scale = Math.max(0.4, Math.min(8, scale * factor));
    const nextS = worldScale();
    panX = mx - ((mx - panX) * nextS) / Math.max(1e-6, prevS);
    panY = my - ((my - panY) * nextS) / Math.max(1e-6, prevS);
    draw();
  }

  function hitTest(clientX, clientY) {
    const pt = clientToWorld(clientX, clientY);
    return (layout?.cells || []).find((c) => pt.x >= c.xMm && pt.x <= c.xMm + c.wMm && pt.y >= c.yMm && pt.y <= c.yMm + c.hMm) || null;
  }

  const onPointerDown = (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      dragging = true;
      movedDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      dragCell = null;
      swapTargetId = null;
      snapGuides = { x: null, y: null };
      if (opts.editMode && typeof onMutateCells === 'function') {
        const hit = hitTest(e.clientX, e.clientY);
        if (hit) {
          dragCell = hit;
          dragStartWorld = clientToWorld(e.clientX, e.clientY);
          dragCurOffset = { dx: 0, dy: 0 };
          opts.selectedCellId = hit.id;
          draw();
        }
      }
    } else if (activePointers.size === 2) {
      dragCell = null;
      swapTargetId = null;
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const onPointerMove = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDist > 5) {
        const cx = (pts[0].x + pts[1].x) * 0.5;
        const cy = (pts[0].y + pts[1].y) * 0.5;
        zoomAt(dist / lastPinchDist, cx, cy);
      }
      lastPinchDist = dist;
      movedDist = 99;
      return;
    }
    if (!dragging) return;
    const dxScreen = e.clientX - lastX;
    const dyScreen = e.clientY - lastY;
    movedDist += Math.hypot(dxScreen, dyScreen);
    lastX = e.clientX;
    lastY = e.clientY;

    if (dragCell) {
      const curW = clientToWorld(e.clientX, e.clientY);
      const rawX = dragCell.xMm + (curW.x - dragStartWorld.x);
      const rawY = dragCell.yMm + (curW.y - dragStartWorld.y);
      const swapHit = findSwapTarget(dragCell, rawX, rawY);
      if (swapHit) {
        swapTargetId = swapHit.id;
        snapGuides = { x: null, y: null };
        dragCurOffset = { dx: curW.x - dragStartWorld.x, dy: curW.y - dragStartWorld.y };
      } else {
        swapTargetId = null;
        const snapped = computeMagneticSnap(dragCell, rawX, rawY);
        snapGuides = { x: snapped.guideX, y: snapped.guideY };
        dragCurOffset = { dx: snapped.xMm - dragCell.xMm, dy: snapped.yMm - dragCell.yMm };
      }
      draw();
      return;
    }

    panX += dxScreen;
    panY += dyScreen;
    draw();
  };

  const onPointerUp = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = 0;

    if (dragCell && movedDist >= 6 && typeof onMutateCells === 'function') {
      const released = dragCell;
      const targetSwapId = swapTargetId;
      const moveDx = dragCurOffset.dx;
      const moveDy = dragCurOffset.dy;
      dragCell = null;
      swapTargetId = null;
      snapGuides = { x: null, y: null };
      dragging = false;

      if (targetSwapId) {
        const nextCells = layout.cells.map((c) => {
          if (c.id === released.id) {
            const tgt = layout.cells.find((o) => o.id === targetSwapId);
            return tgt ? { ...c, xMm: tgt.xMm, yMm: tgt.yMm } : c;
          }
          if (c.id === targetSwapId) {
            return { ...c, xMm: released.xMm, yMm: released.yMm };
          }
          return { ...c };
        });
        onMutateCells(nextCells, 'swap');
      } else {
        const nextCells = layout.cells.map((c) => (
          c.id === released.id
            ? { ...c, xMm: Math.round(c.xMm + moveDx), yMm: Math.round(c.yMm + moveDy) }
            : { ...c }
        ));
        onMutateCells(nextCells, 'move');
      }
      return;
    }

    dragCell = null;
    swapTargetId = null;
    snapGuides = { x: null, y: null };
    if (dragging && movedDist < 6 && activePointers.size === 0) {
      const cell = hitTest(e.clientX, e.clientY);
      if (cell) {
        opts.selectedCellId = cell.id;
        draw();
        onInspectCell?.(cell);
      }
    }
    dragging = false;
  };

  const onWheel = (e) => {
    e.preventDefault();
    zoomAt(e.deltaY < 0 ? 1.16 : 0.86, e.clientX, e.clientY);
  };

  const onResize = () => {
    computeFit();
    draw();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', onResize);

  computeFit();
  draw();

  return {
    fit: () => { computeFit(); draw(); },
    zoomIn: () => zoomAt(1.25),
    zoomOut: () => zoomAt(0.8),
    setOptions: (next) => { opts = { ...opts, ...next }; draw(); },
    setLayout: (nextLayout) => { layout = nextLayout; computeFit(); draw(); },
    setSelected: (id) => { opts.selectedCellId = id; draw(); },
    destroy: () => {
      destroyed = true;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
    },
  };
}

/**
 * Top-down CAD arc diagram for the Curved LED Screen Planner.
 */
export function drawCurveTopDown(canvas, curve) {
  if (!canvas || !curve) return;
  const { ctx, w, h } = sizeCanvasHiDpi(canvas);
  ctx.fillStyle = '#070A10';
  ctx.fillRect(0, 0, w, h);

  // Blueprint grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < w; gx += 24) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += 24) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }

  const pts = curve.arcPts || [];
  if (pts.length < 2) return;

  let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
  pts.forEach((p) => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  });

  const spanX = Math.max(0.5, maxX - minX);
  const spanZ = Math.max(0.5, maxZ - minZ);
  const padX = 48;
  const padTop = 36;
  const padBottom = 56;
  const scale = Math.min((w - padX * 2) / spanX, (h - padTop - padBottom) / Math.max(0.6, spanZ * 1.4));
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;
  const toScreen = (p) => ({
    x: w * 0.5 + (p.x - midX) * scale,
    y: padTop + (h - padTop - padBottom) * 0.45 + (p.z - midZ) * scale,
  });

  const sp = pts.map(toScreen);
  const first = sp[0];
  const last = sp[sp.length - 1];
  const midArc = sp[Math.floor(sp.length / 2)];

  // Chord line
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  ctx.lineTo(last.x, last.y);
  ctx.stroke();

  // Sagitta line
  const chordMidX = (first.x + last.x) * 0.5;
  const chordMidY = (first.y + last.y) * 0.5;
  ctx.strokeStyle = '#FFB020';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(chordMidX, chordMidY);
  ctx.lineTo(midArc.x, midArc.y);
  ctx.stroke();
  ctx.restore();

  // Draw individual cabinet segments colored by lock safety status
  const segColor = curve.status === 'OK' ? '#00D1FF' : (curve.status === 'WARNING' ? '#FFB020' : '#EF4444');
  for (let i = 0; i < sp.length - 1; i += 1) {
    ctx.strokeStyle = segColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sp[i].x, sp[i].y);
    ctx.lineTo(sp[i + 1].x, sp[i + 1].y);
    ctx.stroke();

    // Inner bright core
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sp[i].x, sp[i].y);
    ctx.lineTo(sp[i + 1].x, sp[i + 1].y);
    ctx.stroke();

    // Joint hinge marker
    if (i > 0) {
      ctx.fillStyle = segColor;
      ctx.beginPath();
      ctx.arc(sp[i].x, sp[i].y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Labels
  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#CBD5E1';
  ctx.textAlign = 'center';
  ctx.fillText(`Chord: ${curve.chordWidthM.toFixed(2)} m  •  Arc: ${curve.arcLengthM.toFixed(2)} m  •  R = ${curve.radiusM.toFixed(2)} m`, w * 0.5, 18);

  ctx.fillStyle = '#FFB020';
  ctx.fillText(`Depth: ${curve.sagittaM.toFixed(2)} m`, (chordMidX + midArc.x) * 0.5, (chordMidY + midArc.y) * 0.5 + (curve.direction === 'CONCAVE' ? -10 : 16));

  // Viewer icon
  const viewerY = h - 18;
  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.arc(w * 0.5, viewerY - 6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.fillText(
    `AUDIENCE / VIEWER (${curve.direction} • ${curve.viewingDistM.toFixed(1)} m) • Joint: ${curve.requiredAnglePerJoint.toFixed(2)}° / max ${curve.directionalLimit}°`,
    w * 0.5,
    viewerY + 8,
  );
}

/**
 * Interactive 3D Perspective / Isometric Immersive LED Room Preview (Canvas 2D).
 * Smooth 60fps on mobile browsers with zero heavy GPU dependency.
 */
export function mountImmersiveRoomCanvas(canvas, initialRoom, initialCam = {}, onCamChange = null) {
  let room = initialRoom;
  let yaw = initialCam.yaw ?? -32;
  let pitch = initialCam.pitch ?? 24;
  let zoom = initialCam.zoom ?? 1.0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rafId = null;
  let phase = 0;
  let destroyed = false;

  function project(x, y, z, w, h, camDist, fov) {
    const ry = (yaw * Math.PI) / 180;
    const rp = (pitch * Math.PI) / 180;
    const cosy = Math.cos(ry);
    const siny = Math.sin(ry);
    const cosp = Math.cos(rp);
    const sinp = Math.sin(rp);

    const x1 = x * cosy - z * siny;
    const z1 = x * siny + z * cosy;
    const y2 = y * cosp - z1 * sinp;
    const z2 = y * sinp + z1 * cosp + camDist;

    const k = fov / Math.max(0.4, z2);
    return { x: w * 0.5 + x1 * k, y: h * 0.54 - y2 * k, z: z2 };
  }

  function drawQuadFace(ctx, pts3d, fillColor, strokeColor, cols, rows, isFloor, w, h, camDist, fov) {
    const p2d = pts3d.map((p) => project(p[0], p[1], p[2], w, h, camDist, fov));
    const avgZ = p2d.reduce((s, p) => s + p.z, 0) / 4;

    return {
      avgZ,
      draw: () => {
        ctx.beginPath();
        ctx.moveTo(p2d[0].x, p2d[0].y);
        for (let i = 1; i < 4; i += 1) ctx.lineTo(p2d[i].x, p2d[i].y);
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Draw instanced cabinet seam grid by bilinear interpolation (lightweight cap keeps 60fps on mobile)
        const cDraw = Math.min(24, Math.max(1, cols));
        const rDraw = Math.min(24, Math.max(1, rows));
        const bilerp = (u, v) => {
          const topX = pts3d[0][0] * (1 - u) + pts3d[1][0] * u;
          const topY = pts3d[0][1] * (1 - u) + pts3d[1][1] * u;
          const topZ = pts3d[0][2] * (1 - u) + pts3d[1][2] * u;
          const botX = pts3d[3][0] * (1 - u) + pts3d[2][0] * u;
          const botY = pts3d[3][1] * (1 - u) + pts3d[2][1] * u;
          const botZ = pts3d[3][2] * (1 - u) + pts3d[2][2] * u;
          return project(
            topX * (1 - v) + botX * v,
            topY * (1 - v) + botY * v,
            topZ * (1 - v) + botZ * v,
            w, h, camDist, fov,
          );
        };

        // Subtle animated LED showreel bands
        for (let bi = 0; bi < 3; bi += 1) {
          const t0 = ((phase * 0.16 + bi * 0.33) % 1);
          const t1 = Math.min(1, t0 + 0.08);
          const a = bilerp(t0, 0);
          const b = bilerp(t1, 0);
          const c = bilerp(t1, 1);
          const d = bilerp(t0, 1);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineTo(c.x, c.y);
          ctx.lineTo(d.x, d.y);
          ctx.closePath();
          ctx.fillStyle = isFloor ? 'rgba(34, 197, 94, 0.14)' : 'rgba(0, 209, 255, 0.13)';
          ctx.fill();
        }

        ctx.strokeStyle = isFloor ? 'rgba(34, 197, 94, 0.48)' : 'rgba(0, 209, 255, 0.46)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (let i = 1; i < cDraw; i += 1) {
          const u = i / cDraw;
          const p0 = bilerp(u, 0);
          const p1 = bilerp(u, 1);
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
        }
        for (let j = 1; j < rDraw; j += 1) {
          const v = j / rDraw;
          const p0 = bilerp(0, v);
          const p1 = bilerp(1, v);
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
        }
        ctx.stroke();
      },
    };
  }

  function renderFrame() {
    if (destroyed || !room) return;
    const { ctx, w, h } = sizeCanvasHiDpi(canvas);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    bg.addColorStop(0, '#182438');
    bg.addColorStop(1, '#070A11');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const maxDim = Math.max(room.widthM, room.lengthM, room.heightM, 3);
    const hw = (room.widthM * 0.5) / maxDim;
    const hl = (room.lengthM * 0.5) / maxDim;
    const hh = room.heightM / maxDim;
    const camDist = 2.65 / Math.max(0.5, Math.min(2.6, zoom));
    const fov = Math.min(w, h) * 1.15;

    // Ground outer wireframe reference box
    const corners = [
      [-hw, -hh * 0.45, -hl], [hw, -hh * 0.45, -hl], [hw, -hh * 0.45, hl], [-hw, -hh * 0.45, hl],
      [-hw, hh * 0.55, -hl], [hw, hh * 0.55, -hl], [hw, hh * 0.55, hl], [-hw, hh * 0.55, hl],
    ];
    const pc = corners.map((p) => project(p[0], p[1], p[2], w, h, camDist, fov));
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => {
      ctx.moveTo(pc[a].x, pc[a].y);
      ctx.lineTo(pc[b].x, pc[b].y);
    });
    ctx.stroke();

    const y0 = -hh * 0.45;
    const y1 = hh * 0.55;
    const faces = [];

    for (const s of room.surfaces) {
      if (s.key === 'back') {
        faces.push(drawQuadFace(ctx, [[-hw, y1, -hl], [hw, y1, -hl], [hw, y0, -hl], [-hw, y0, -hl]], 'rgba(0, 140, 190, 0.34)', '#00D1FF', s.cols, s.rows, false, w, h, camDist, fov));
      } else if (s.key === 'front') {
        faces.push(drawQuadFace(ctx, [[hw, y1, hl], [-hw, y1, hl], [-hw, y0, hl], [hw, y0, hl]], 'rgba(0, 110, 155, 0.22)', '#38BDF8', s.cols, s.rows, false, w, h, camDist, fov));
      } else if (s.key === 'left') {
        faces.push(drawQuadFace(ctx, [[-hw, y1, hl], [-hw, y1, -hl], [-hw, y0, -hl], [-hw, y0, hl]], 'rgba(14, 165, 233, 0.28)', '#00D1FF', s.cols, s.rows, false, w, h, camDist, fov));
      } else if (s.key === 'right') {
        faces.push(drawQuadFace(ctx, [[hw, y1, -hl], [hw, y1, hl], [hw, y0, hl], [hw, y0, -hl]], 'rgba(14, 165, 233, 0.28)', '#00D1FF', s.cols, s.rows, false, w, h, camDist, fov));
      } else if (s.key === 'ceiling') {
        faces.push(drawQuadFace(ctx, [[-hw, y1, hl], [hw, y1, hl], [hw, y1, -hl], [-hw, y1, -hl]], 'rgba(168, 85, 247, 0.24)', '#C084FC', s.cols, s.rows, false, w, h, camDist, fov));
      } else if (s.key === 'floor') {
        faces.push(drawQuadFace(ctx, [[-hw, y0, -hl], [hw, y0, -hl], [hw, y0, hl], [-hw, y0, hl]], 'rgba(34, 197, 94, 0.26)', '#22C55E', s.cols, s.rows, true, w, h, camDist, fov));
      }
    }

    faces.sort((a, b) => b.avgZ - a.avgZ).forEach((f) => f.draw());

    // Viewer scale silhouette (1.7 m tall standing near center)
    const personH = (1.7 / Math.max(1, room.heightM)) * hh;
    const pBase = project(0, y0, hl * 0.12, w, h, camDist, fov);
    const pHead = project(0, y0 + personH, hl * 0.12, w, h, camDist, fov);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pBase.x, pBase.y);
    ctx.lineTo(pHead.x, pHead.y + 4);
    ctx.stroke();
    ctx.fillStyle = '#FFB020';
    ctx.beginPath();
    ctx.arc(pHead.x, pHead.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Dimension HUD text
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${room.modeLabel.toUpperCase()} • ${room.widthM.toFixed(1)}W × ${room.lengthM.toFixed(1)}L × ${room.heightM.toFixed(1)}H m`, 12, 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7DD3FC';
    ctx.fillText(`${room.totalCabinets} cabs • ${room.megapixels} MP`, w - 12, 18);

    phase += 0.025;
    rafId = requestAnimationFrame(renderFrame);
  }

  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    yaw += dx * 0.55;
    pitch = Math.max(-20, Math.min(72, pitch + dy * 0.45));
    onCamChange?.({ yaw, pitch, zoom });
  };
  const onUp = () => { dragging = false; };
  const onWheel = (e) => {
    e.preventDefault();
    zoom = Math.max(0.55, Math.min(2.4, zoom * (e.deltaY < 0 ? 1.1 : 0.91)));
    onCamChange?.({ yaw, pitch, zoom });
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  rafId = requestAnimationFrame(renderFrame);

  return {
    setRoom: (next) => { room = next; },
    setCamera: (next) => {
      if (next.yaw !== undefined) yaw = next.yaw;
      if (next.pitch !== undefined) pitch = next.pitch;
      if (next.zoom !== undefined) zoom = next.zoom;
    },
    destroy: () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}
