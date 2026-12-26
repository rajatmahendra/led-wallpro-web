// LED WallPro — Cloud Room Config Persistence (Supabase led_room_configs)
// & Swipe Billing / HSN 85285900 BOM CSV Export Helpers (Zero-Bundler ES Module)

import { getSupabaseClient } from './auth.js';

export const DEFAULT_HSN_LED = '85285900';

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and applies RFC 4180 CSV quoting.
 */
export function csvCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Builds the exact structured Supabase `led_room_configs` payload for an Immersive LED Room state.
 */
export function buildRoomConfigPayload(roomResult, options = {}) {
  if (!roomResult) {
    throw new Error('Room configuration data is missing');
  }
  const project_name = String(
    options.project_name || `${roomResult.modeLabel} (${roomResult.widthM}×${roomResult.lengthM}×${roomResult.heightM} m)`
  ).trim().slice(0, 120);

  return {
    project_name,
    room_mode: roomResult.mode,
    dimensions_json: {
      lengthM: roomResult.lengthM,
      widthM: roomResult.widthM,
      heightM: roomResult.heightM,
      wallPitchMm: roomResult.wallPitchMm,
      ceilingPitchMm: roomResult.ceilingPitchMm,
      floorPitchMm: roomResult.floorPitchMm,
      redundancy: Boolean(roomResult.redundancy),
      controllerBrand: roomResult.controllerBrand,
    },
    surfaces_json: (roomResult.surfaces || []).map((s) => ({
      key: s.key,
      label: s.label,
      isFloor: Boolean(s.isFloor),
      cabinetSku: s.cabinetSku,
      cabinetName: s.cabinetName,
      wMm: s.wMm,
      hMm: s.hMm,
      pitchMm: s.pitchMm,
      cols: s.cols,
      rows: s.rows,
      qty: s.qty,
      actualWM: s.actualWM,
      actualHM: s.actualHM,
      areaSqM: s.areaSqM,
      resW: s.resW,
      resH: s.resH,
      pixels: s.pixels,
      megapixels: s.megapixels,
      weightKg: s.weightKg,
      maxKw: s.maxKw,
      avgKw: s.avgKw,
      ports: s.ports,
    })),
    bom_control_json: {
      controllerBrand: roomResult.controllerBrand,
      redundancy: Boolean(roomResult.redundancy),
      hasFloor: Boolean(roomResult.hasFloor),
      items: (roomResult.bomChecklist || []).map((b) => ({
        id: b.id,
        group: b.group,
        item: b.item,
        note: b.note,
        checked: Boolean(options.bomChecked?.[b.id]),
      })),
    },
    totals_json: {
      totalCabinets: roomResult.totalCabinets,
      totalAreaSqM: roomResult.totalAreaSqM,
      totalPixels: roomResult.totalPixels,
      megapixels: roomResult.megapixels,
      totalWeightKg: roomResult.totalWeightKg,
      totalMaxKw: roomResult.totalMaxKw,
      totalAvgKw: roomResult.totalAvgKw,
      totalPorts: roomResult.totalPorts,
    },
  };
}

/**
 * Saves or updates the active Studio room configuration into Supabase `public.led_room_configs`.
 * Gracefully increments `version` when updating an existing saved config row.
 */
export async function saveRoomConfig({ userId, roomResult, project_name, existingId = null, existingVersion = 0, bomChecked = {} }) {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, version: null, isUpdate: false, error: new Error('Supabase client unavailable (check connection).') };
  }
  if (!userId) {
    return { data: null, version: null, isUpdate: false, error: new Error('Please sign in to save room configurations to the cloud.') };
  }

  let payload;
  try {
    payload = buildRoomConfigPayload(roomResult, { project_name, bomChecked });
  } catch (err) {
    return { data: null, version: null, isUpdate: false, error: err };
  }

  const nextVersion = existingId ? Math.max(1, Number(existingVersion) || 1) + 1 : 1;
  const nowIso = new Date().toISOString();

  try {
    if (existingId) {
      const { data, error } = await client
        .from('led_room_configs')
        .update({
          ...payload,
          version: nextVersion,
          updated_at: nowIso,
        })
        .eq('id', existingId)
        .eq('user_id', userId)
        .select('id, version, project_name, updated_at')
        .maybeSingle();

      if (error) return { data: null, version: null, isUpdate: true, error };
      if (data) {
        return { data, version: data.version ?? nextVersion, isUpdate: true, error: null };
      }
      // Existing row was deleted remotely — fall through to insert new v1
    }

    const { data, error } = await client
      .from('led_room_configs')
      .insert({
        user_id: userId,
        ...payload,
        version: 1,
        updated_at: nowIso,
      })
      .select('id, version, project_name, updated_at')
      .single();

    if (error) return { data: null, version: null, isUpdate: false, error };
    return { data, version: data?.version ?? 1, isUpdate: false, error: null };
  } catch (err) {
    return { data: null, version: null, isUpdate: Boolean(existingId), error: err };
  }
}

/**
 * Generates a Swipe Billing / GST (HSN 85285900) ready BOM CSV string for the active tab & state.
 * Includes UTF-8 BOM so Microsoft Excel & Swipe CSV importers display symbols cleanly.
 */
export function buildBomCsv({ activeTab, studioSubTab, studioSnap, report, quote, gstPct = 18 }) {
  const rows = [
    ['Item #', 'Category', 'SKU', 'Description', 'HSN/SAC', 'Qty', 'Unit', 'Unit Rate (INR)', 'GST %', 'Notes'],
  ];
  let idx = 1;
  const addRow = (category, sku, description, qty, unit, rateInr, notes = '', hsn = DEFAULT_HSN_LED) => {
    rows.push([
      idx++,
      category,
      sku,
      description,
      hsn,
      qty,
      unit,
      Number.isFinite(Number(rateInr)) && Number(rateInr) > 0 ? Number(rateInr).toFixed(2) : '',
      gstPct,
      notes,
    ]);
  };

  if (activeTab === 'studio' && studioSnap) {
    if (studioSubTab === 'room' && studioSnap.room) {
      const room = studioSnap.room;
      room.surfaces.forEach((s) => {
        addRow(
          'LED Surface',
          s.cabinetSku,
          `${s.label} — ${s.cabinetName} (P${s.pitchMm}, ${s.cols}×${s.rows})`,
          s.qty,
          'PCS',
          0,
          `${s.actualWM}×${s.actualHM}m • ${s.resW}×${s.resH}px • ${s.maxKw}kW • ${s.weightKg}kg`,
        );
      });
      // Standard 5% spares line
      addRow(
        'Spares',
        'CMS-SPARE-KIT',
        `Recommended 5% Field Spares (${room.modeLabel})`,
        Math.max(2, Math.ceil(room.totalCabinets * 0.05)),
        'PCS',
        0,
        'Same bin/batch LED modules + RX cards',
      );
      room.bomChecklist.forEach((b) => {
        addRow(
          b.group,
          b.id.toUpperCase(),
          b.item,
          1,
          'SET',
          0,
          b.note,
          b.group.toLowerCase().includes('software') ? '998314' : DEFAULT_HSN_LED,
        );
      });
    } else if (studioSubTab === 'curve' && studioSnap.curve) {
      const cv = studioSnap.curve;
      addRow(
        'Curved LED Display',
        cv.cabinet.sku,
        `${cv.direction} Curved Screen — ${cv.cabinet.name} (${cv.cols} cols)`,
        cv.cols,
        'COL',
        cv.cabinet.unitRateInr || 0,
        `Arc ${cv.arcLengthM}m • Chord ${cv.chordWidthM}m • R=${cv.radiusM}m • Joint ${cv.requiredAnglePerJoint}°`,
      );
      addRow(
        'Recommended Framing',
        'CMS-CURVE-TRUSS',
        `Structural Framing / Truss (${cv.env})`,
        1,
        'LOT',
        0,
        cv.recommendation.framingGuidance,
        '73089090',
      );
    } else if (studioSnap.matrix) {
      const mx = studioSnap.matrix;
      mx.breakdown.forEach((b) => {
        addRow(
          'LED Cabinet',
          b.cabinet.sku,
          `${b.cabinet.name} (${b.wMm}×${b.hMm}mm, P${mx.pitchMm})`,
          b.qty,
          'PCS',
          b.cabinet.unitRateInr || 0,
          `${b.totalWeightKg}kg • ${(b.totalMaxW / 1000).toFixed(2)}kW max`,
        );
      });
      if (mx.spareCabinets > 0 || mx.spareModules > 0) {
        addRow(
          'Spares',
          'CMS-SPARE-KIT',
          `Spare Allowance (${mx.sparePct}% toggle)`,
          mx.spareModules,
          'MOD',
          0,
          `+${mx.spareCabinets} spare cabinet eq. • same bin/batch`,
        );
      }
      addRow(
        'Controller',
        mx.controllerRec.controller.model,
        `${mx.controllerRec.controller.brand} ${mx.controllerRec.controller.model} (${mx.controllerRec.controller.role})`,
        mx.controllerRec.qty,
        'NOS',
        0,
        `${mx.dataPortsUsed} active ports • ${mx.megapixels} MP`,
      );
      addRow(
        'Receiving Cards',
        mx.controllerRec.rxCard.model,
        `${mx.controllerRec.rxCard.brand} ${mx.controllerRec.rxCard.model}`,
        mx.totalCabinets,
        'NOS',
        0,
        mx.controllerRec.rxCard.capacityLabel,
      );
    }
  } else if (report) {
    // Default Calc / Pixels / 3D / Diagnose / Guide BOM CSV
    const unitLabel = report.isMagneticFrame ? 'MOD' : 'CAB';
    const mainQty = report.isMagneticFrame ? report.totalModules : report.cabinet.totalCabinets;
    const ratePerSqFt = quote?.ratePerSqFt || 0;
    const displaySub = quote ? quote.hw + quote.struct + quote.margin * 0.72 : 0;
    addRow(
      'LED Display System',
      report.pitchLabel,
      `${report.env} LED Video Wall ${report.pitchLabel} (${report.exactWft.toFixed(2)}×${report.exactHft.toFixed(2)} ft, ${report.totalResW}×${report.totalResH}px)`,
      Number(report.areaSqFt.toFixed(1)),
      'SQFT',
      ratePerSqFt || (report.areaSqFt > 0 ? displaySub / report.areaSqFt : 0),
      `${mainQty} ${unitLabel} • ${report.primaryMetal.shortName}`,
    );
    if (report.projectSolution) {
      const ps = report.projectSolution;
      addRow(
        'Controller',
        ps.controller.model,
        `${ps.controller.brand} ${ps.controller.model}`,
        ps.controllerQty,
        'NOS',
        quote ? (quote.proc + quote.margin * 0.14) / Math.max(1, ps.controllerQty) : 0,
        `Max ${(ps.controller.maxPx / 1e6).toFixed(2)} MP • ${ps.controller.ports} ports`,
      );
      addRow(
        'Receiving Cards',
        ps.rxCard.model,
        `${ps.rxCard.brand} ${ps.rxCard.model}`,
        ps.rxCardCount,
        'NOS',
        0,
        ps.rxCard.capacityLabel,
      );
      ps.bomItems.forEach((it) => {
        addRow('Accessories & Cabling', it.key || 'BOM-ITEM', it.label, it.qty, 'NOS', 0, it.note);
      });
    }
    if (report.spares) {
      addRow('Spares', 'SPARE-MOD', 'Spare LED Modules (same bin/batch)', report.spares.modules, 'MOD', 0, report.spares.scaleNote);
      addRow('Spares', 'SPARE-SMPS', 'Spare SMPS Power Supplies', report.spares.smps, 'NOS', 0, '');
      addRow('Spares', 'SPARE-RX', 'Spare Pre-flashed RX Cards', report.spares.rx, 'NOS', 0, '');
      addRow('Spares', 'SPARE-HUB75', 'Spare HUB75 Ribbon Cables', report.spares.hub75, 'NOS', 0, '');
      addRow('Spares', 'SPARE-CAT6', 'Spare Cat6 STP Cables', report.spares.cat6, 'NOS', 0, '');
    }
  }

  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
