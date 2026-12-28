// LED WallPro — Hardened Engineering Calculator & Quote Engine (ES Module)
// Zero-division, NaN, Infinity, and absurd dimension guards enforced everywhere.

import {
  AC_SUPPLIES,
  CABINETS,
  CONTROLLER_ECOSYSTEMS,
  CONTROLLERS,
  ENGINEERING_DISCLAIMER,
  LENGTH_UNITS,
  PIXEL_PITCHES,
  SMPS_UNITS,
  SPARES_PRESETS,
  STRUCTURAL_METALS,
} from './data.js';

const COPPER_R = 0.0172;
const SAFE_SMPS_LOAD = 0.80;
const PX_PER_PORT_8BIT = 650000;
const PX_PER_PORT_10BIT = 320000;
const MAX_SINGLE_CTRL_PX = 8847360;

export function sanitize(val, fallback, minV, maxV) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(maxV, Math.max(minV, n));
}

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function f0(v) { return (Number.isFinite(v) ? v : 0).toFixed(0); }
export function f1(v) { return (Number.isFinite(v) ? v : 0).toFixed(1); }
export function f2(v) { return (Number.isFinite(v) ? v : 0).toFixed(2); }

export function formatMoney(amount, currency) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (currency === 'USD') {
    return '$' + safe.toLocaleString('en-US');
  }
  return '₹' + safe.toLocaleString('en-IN');
}

export function suggestCostPerSqFtInr(pitchMm, env) {
  if (env === 'INDOOR') {
    if (pitchMm <= 1.0) return 19500;
    if (pitchMm <= 1.3) return 13500;
    if (pitchMm <= 1.6) return 9800;
    if (pitchMm <= 1.9) return 7200;
    if (pitchMm <= 2.1) return 6100;
    if (pitchMm <= 2.6) return 4600;
    if (pitchMm <= 3.1) return 3900;
    return 3400;
  }
  if (pitchMm <= 2.6) return 7400;
  if (pitchMm <= 3.2) return 6400;
  if (pitchMm <= 4.1) return 5200;
  if (pitchMm <= 5.1) return 4400;
  if (pitchMm <= 6.8) return 3600;
  if (pitchMm <= 8.2) return 3100;
  return 2650;
}

export function convertLength(val, fromKey, toKey) {
  const from = LENGTH_UNITS[fromKey] || LENGTH_UNITS.ft;
  const to = LENGTH_UNITS[toKey] || LENGTH_UNITS.ft;
  const safeVal = sanitize(val, 1, 0.01, 100000);
  const out = (safeVal * from.toMm) / to.toMm;
  return Number.isFinite(out) ? out : safeVal;
}

function mm2ToAwg(mm2) {
  if (mm2 <= 1.0) return '18 AWG';
  if (mm2 <= 1.5) return '16 AWG';
  if (mm2 <= 2.5) return '14 AWG';
  if (mm2 <= 4.0) return '12 AWG';
  if (mm2 <= 6.0) return '10 AWG';
  if (mm2 <= 10.0) return '8 AWG';
  if (mm2 <= 16.0) return '6 AWG';
  if (mm2 <= 25.0) return '4 AWG';
  if (mm2 <= 35.0) return '2 AWG';
  if (mm2 <= 50.0) return '1 AWG';
  if (mm2 <= 70.0) return '2/0 AWG';
  if (mm2 <= 95.0) return '3/0 AWG';
  return '4/0 AWG';
}

function computeAcDropPct(amps, runM, mm2, lineV, threePhase) {
  const factor = threePhase ? Math.sqrt(3) : 2.0;
  const dropV = (factor * amps * runM * COPPER_R) / Math.max(0.5, mm2);
  return (dropV / Math.max(1, lineV)) * 100;
}

function pickCopperCable(designAmps, runM, lineV, threePhase) {
  const sizes = [
    [1.5, 15], [2.5, 21], [4, 28], [6, 36], [10, 50],
    [16, 68], [25, 89], [35, 110], [50, 134], [70, 171],
    [95, 207], [120, 239],
  ];
  let picked = 120;
  for (const [mm2, amp] of sizes) {
    if (amp >= designAmps) {
      const drop = computeAcDropPct(designAmps / 1.25, runM, mm2, lineV, threePhase);
      if (drop <= 3.0 || mm2 >= 120) {
        picked = mm2;
        break;
      }
    }
  }
  return { mm2: picked, awg: mm2ToAwg(picked) };
}

function pickBreaker(amps) {
  const list = [10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];
  return list.find((a) => a >= amps) || 400;
}

function pickGenKva(kva) {
  const list = [3, 5, 7, 10, 15, 20, 25, 30, 40, 50, 62, 82, 100, 125, 160, 200, 250];
  return list.find((k) => k >= kva) || Math.max(1, Math.ceil(kva / 50)) * 50;
}

function computeAspectRatio(r) {
  if (!Number.isFinite(r) || r <= 0) return '1:1';
  if (Math.abs(r - 16 / 9) < 0.08) return '16:9 (Widescreen)';
  if (Math.abs(r - 4 / 3) < 0.08) return '4:3 (Standard)';
  if (Math.abs(r - 1.0) < 0.08) return '1:1 (Square)';
  if (Math.abs(r - 2.0) < 0.12) return '2:1 (Panoramic)';
  if (Math.abs(r - 21 / 9) < 0.12) return '21:9 (Ultra-Wide)';
  return `${f2(r)}:1`;
}

function recommendCabinet(env, mounting, pitch, modW, modH, modCols, modRows, isCoastal) {
  const byId = (id) => CABINETS.find((c) => c.id === id) || CABINETS[0];
  if (mounting === 'MAGNETIC_FRAME') {
    const cab = env === 'OUTDOOR' ? byId('cab_mag_ms_out') : byId('cab_mag_ms_in');
    const modsPerCabW = Math.max(1, Math.round(cab.w / Math.max(1, modW)));
    const modsPerCabH = Math.max(1, Math.round(cab.h / Math.max(1, modH)));
    const cabCols = Math.max(1, Math.ceil(modCols / modsPerCabW));
    const cabRows = Math.max(1, Math.ceil(modRows / modsPerCabH));
    return {
      spec: cab,
      isMagneticFrame: true,
      cabCols,
      cabRows,
      totalCabinets: 0,
      modsPerCabW,
      modsPerCabH,
      coveragePct: 100,
    };
  }
  let cab;
  if (env === 'INDOOR') {
    if (mounting === 'TRUSS_HANGING') cab = byId('cab_diecast_500x1000');
    else if (pitch && pitch.fine) cab = byId('cab_diecast_640x480');
    else if (Math.round(modW) === 250 && Math.round(modH) === 250) cab = byId('cab_diecast_500x500');
    else if (Math.round(modW) === 192 && Math.round(modH) === 192) cab = byId('cab_iron_576x576');
    else cab = byId('cab_diecast_640x480');
  } else {
    if (mounting === 'TRUSS_HANGING' || (pitch && pitch.rental)) cab = byId('cab_out_rental_500x1000');
    else if (isCoastal || (Math.round(modW) <= 320 && mounting === 'WALL_MOUNT')) cab = byId('cab_out_mag_960x960');
    else if (Math.round(modW) === 256 && Math.round(modH) === 128) cab = byId('cab_out_ms_1024x768');
    else cab = byId('cab_out_ms_960x960');
  }

  const modsPerCabW = Math.max(1, Math.round(cab.w / Math.max(1, modW)));
  const modsPerCabH = Math.max(1, Math.round(cab.h / Math.max(1, modH)));
  const cabCols = Math.max(1, Math.ceil(modCols / modsPerCabW));
  const cabRows = Math.max(1, Math.ceil(modRows / modsPerCabH));
  const totalCabinets = cabCols * cabRows;
  const totalSlots = Math.max(1, totalCabinets * modsPerCabW * modsPerCabH);
  const coveragePct = Math.min(100, Math.max(50, Math.round(((modCols * modRows) / totalSlots) * 100)));

  return { spec: cab, isMagneticFrame: false, cabCols, cabRows, totalCabinets, modsPerCabW, modsPerCabH, coveragePct };
}

export function calculateWall(input, sparesState) {
  const warnings = [];
  const env = input.env === 'OUTDOOR' ? 'OUTDOOR' : 'INDOOR';
  const unit = LENGTH_UNITS[input.unit] || LENGTH_UNITS.ft;
  const ac = AC_SUPPLIES[input.acSupply] || AC_SUPPLIES.three_400;

  const pitch = !input.useCustomModule
    ? PIXEL_PITCHES.find((p) => p.id === input.pitchId) || PIXEL_PITCHES.find((p) => p.env === env)
    : null;

  const modW = input.useCustomModule ? sanitize(input.customModW, 320, 64, 2000) : sanitize(pitch.modW, 320, 64, 2000);
  const modH = input.useCustomModule ? sanitize(input.customModH, 160, 64, 2000) : sanitize(pitch.modH, 160, 64, 2000);
  const modResW = Math.round(input.useCustomModule ? sanitize(input.customResW, 80, 8, 2048) : sanitize(pitch.resW, 80, 8, 2048));
  const modResH = Math.round(input.useCustomModule ? sanitize(input.customResH, 40, 8, 2048) : sanitize(pitch.resH, 40, 8, 2048));
  const modPowerW = input.useCustomModule ? sanitize(input.customModWPower, 35, 2, 500) : sanitize(pitch.maxW, 35, 2, 500);
  const modVolt = input.useCustomModule ? sanitize(input.customModVolt, 5.0, 3.3, 24) : sanitize(pitch.volt, 5.0, 3.3, 24);

  const safeWInput = sanitize(input.width, 12, 0.05, 300000);
  const safeHInput = sanitize(input.height, 8, 0.05, 300000);
  const rawWmm = safeWInput * unit.toMm;
  const rawHmm = safeHInput * unit.toMm;
  const targetWmm = Math.min(100000, Math.max(modW, rawWmm));
  const targetHmm = Math.min(60000, Math.max(modH, rawHmm));

  if (rawWmm > 100000 || rawHmm > 60000) {
    warnings.push('Dimension Clamped: Exceeds practical single-wall span (100m × 60m). Values capped for safety.');
  }

  const modCols = Math.max(1, Math.round(targetWmm / modW));
  const modRows = Math.max(1, Math.round(targetHmm / modH));
  const totalModules = modCols * modRows;

  const exactWmm = modCols * modW;
  const exactHmm = modRows * modH;
  const exactWm = exactWmm / 1000;
  const exactHm = exactHmm / 1000;
  const exactWft = exactWmm / LENGTH_UNITS.ft.toMm;
  const exactHft = exactHmm / LENGTH_UNITS.ft.toMm;
  const areaSqM = Math.max(0.01, exactWm * exactHm);
  const areaSqFt = Math.max(0.1, exactWft * exactHft);
  const diagIn = Math.sqrt((exactWmm / 25.4) ** 2 + (exactHmm / 25.4) ** 2);

  const totalResW = modCols * modResW;
  const totalResH = modRows * modResH;
  const totalPixels = totalResW * totalResH;
  const densitySqM = Math.max(1, Math.round(totalPixels / areaSqM));

  const ratio = exactWmm / Math.max(1, exactHmm);
  const aspectRatioText = computeAspectRatio(ratio);
  if (ratio > 4.2 || ratio < 0.28) {
    warnings.push(`Uncommon Aspect Ratio (${f2(ratio)}:1): Standard 16:9 video will pillarbox/letterbox. Configure custom EDID scaling in processor.`);
  }
  if (totalPixels > MAX_SINGLE_CTRL_PX) {
    warnings.push(`Controller Limit Exceeded (${f1(totalPixels / 1e6)} MP): Exceeds single 4K master controller (8.85 MP). Use multi-controller frame-sync rack.`);
  }
  if (modW / modH > 4.0 || modH / modW > 4.0) {
    warnings.push(`Unusual Module Proportions (${f0(modW)}×${f0(modH)}mm): Verify exact cabinet cutout fit before fabrication.`);
  }
  if (pitch && pitch.env === 'INDOOR' && env === 'OUTDOOR') {
    warnings.push(`Environment Mismatch: ${pitch.code} is an INDOOR module (low IP/nits). Switch to an Outdoor IP65 pitch.`);
  }

  const derivedPitchMm = Math.max(0.5, modW / Math.max(1, modResW));
  const minViewM = pitch ? pitch.minM : Math.max(0.8, derivedPitchMm * 1.0);
  const optViewM = pitch ? pitch.optM : Math.max(1.8, derivedPitchMm * 2.2);
  const maxViewM = pitch ? pitch.maxM : Math.max(10, derivedPitchMm * 18.0);

  const isMagneticFrame = input.mounting === 'MAGNETIC_FRAME';
  const cabinet = recommendCabinet(env, input.mounting, pitch, modW, modH, modCols, modRows, input.isCoastal);
  const magneticPillars = isMagneticFrame ? totalModules * 4 : 0;
  const controlZones = isMagneticFrame ? Math.max(1, Math.ceil(totalModules / (env === 'OUTDOOR' ? 6 : 8))) : cabinet.totalCabinets;
  const msFrameProfile = isMagneticFrame
    ? (env === 'OUTDOOR' ? '40×40×2.0 mm Epoxy/HDG MS Tube Grid + Rear Canopy' : '25×25×1.6 mm Painted MS Tube Grid (Flat ±1.0 mm)')
    : '';

  const totalWeightKg = isMagneticFrame
    ? Math.max(totalModules * (env === 'OUTDOOR' ? 0.62 : 0.42), areaSqM * (env === 'OUTDOOR' ? 24 : 16))
    : Math.max(cabinet.totalCabinets * cabinet.spec.kg, areaSqM * (pitch ? pitch.kgSqM : 28));
  const windSpeedKmh = env === 'INDOOR' ? 0 : input.isCoastal ? 150 : input.isMonsoon ? 130 : 120;
  const windMs = windSpeedKmh / 3.6;
  const windPressureNm2 = windSpeedKmh > 0 ? 0.613 * windMs * windMs : 0;
  const windLoadKn = windPressureNm2 > 0 ? (areaSqM * windPressureNm2 * 1.3) / 1000 : 0;

  const humidity = Math.round(sanitize(input.humidity, 60, 10, 100));
  const ambientC = Math.round(sanitize(input.ambientC, 35, -10, 65));

  if (isMagneticFrame) {
    if (env === 'OUTDOOR') {
      warnings.push('Outdoor Magnetic MS Frame Safety: Attach SS304 steel safety tether wires on EVERY module, use IP65 front/rear potted modules, and enclose rear SMPS/RX bays with a waterproof ventilated canopy.');
      if (input.isCoastal || windSpeedKmh >= 150) {
        warnings.push('High Wind / Coastal Warning: Magnetic suction alone can dislodge panels in 150 km/h gusts. Use M6 high-pull neodymium magnets + safety screws, or switch to bolted IP65 cabinets.');
      }
      if (input.isMonsoon) {
        warnings.push('Outdoor Magnetic Rust Control: Coat welded MS tube joints with zinc-chromate primer + 2-coat epoxy PU so rust does not weaken magnetic grip.');
      }
    } else if (pitch && pitch.pitchMm <= 1.53) {
      warnings.push('Fine-Pitch Magnetic Alignment: Keep MS hollow-tube frame laser-flat within ±0.8 mm and use a vacuum suction tool only to avoid module seams or crushed SMD beads.');
    }
  }

  if (env === 'OUTDOOR') {
    if (input.isCoastal) {
      warnings.push(`Coastal Salt-Spray & Wind Alert (${windSpeedKmh} km/h, ${f0(windPressureNm2)} N/m²): Use Al Alloy 6061/Mag cabinet, SS316 marine fasteners & conformal PCB coating.`);
    }
    if (input.isMonsoon) {
      warnings.push('Monsoon Exposure Warning: Enforce U-shaped drip loops, neutral-cure UV silicone sealing, 100mA Type-A RCCB & open bottom weep louvers.');
    }
    if (humidity >= 80) {
      warnings.push(`High Humidity Alert (${humidity}% RH): Run dehumidify burn-in (15% white 1 hr/day) & inspect breather vents.`);
    }
    if (ambientC >= 45) {
      warnings.push(`Thermal Alert (${ambientC}°C ambient): Add thermostatic exhaust fans or shaded louvers behind cabinets.`);
    }
    if (input.mounting === 'UNIPOLE' && areaSqM > 15) {
      warnings.push(`Structural Sign-Off Required: Outdoor billboard (${f1(areaSqM)}m²) creates ${f1(windLoadKn)} kN wind force at ${windSpeedKmh} km/h. Obtain PE foundation drawings.`);
    }
  } else if (humidity >= 80) {
    warnings.push(`High Indoor Humidity (${humidity}% RH): Maintain HVAC dehumidification to prevent SMD oxidation & HUB75 pin tarnish.`);
  }

  // SMPS & Power
  const smps = SMPS_UNITS.find((s) => s.id === input.smpsId) || SMPS_UNITS[1];
  const smpsEff = Math.min(0.96, Math.max(0.65, smps.eff / 100));
  if (Math.abs(smps.v - modVolt) > 0.6) {
    warnings.push(`Voltage Warning: SMPS output (${f1(smps.v)}V) differs from module rail (${f1(modVolt)}V). Verify compatibility!`);
  }
  const thermalFactor = ambientC > 40 ? Math.max(0.65, 1 - (ambientC - 40) * 0.02) : 1.0;
  const effectiveSmpsW = Math.max(10, smps.w * SAFE_SMPS_LOAD * thermalFactor);
  const modsPerSmps = Math.max(1, Math.floor(effectiveSmpsW / modPowerW));
  const smpsCount = isMagneticFrame
    ? Math.max(1, Math.ceil(totalModules / modsPerSmps))
    : Math.max(cabinet.totalCabinets, Math.ceil(totalModules / modsPerSmps));

  const dcPeakW = totalModules * modPowerW;
  const overheadW = isMagneticFrame
    ? controlZones * (env === 'OUTDOOR' ? 22 : 12)
    : cabinet.totalCabinets * (env === 'OUTDOOR' ? 28 : 15);
  const peakAcW = dcPeakW / smpsEff + overheadW;
  const peakKw = peakAcW / 1000;
  const avgKw = peakKw * (env === 'OUTDOOR' ? 0.40 : 0.35);
  const pf = ac.isThreePhase ? 0.90 : 0.85;
  const apparentKva = peakKw / pf;
  const ampsPerPhase = ac.isThreePhase
    ? peakAcW / (Math.sqrt(3) * ac.lineV * pf)
    : peakAcW / (ac.lineV * pf);

  const mainBreakerA = pickBreaker(ampsPerPhase * 1.25);
  let branchCircuits = Math.max(1, Math.ceil(ampsPerPhase / 14));
  if (ac.isThreePhase) branchCircuits = Math.max(3, Math.ceil(branchCircuits / 3) * 3);
  const branchBreakerA = peakKw > 4.0 ? 16 : 10;
  const genKva = pickGenKva(apparentKva * 1.35);

  const acRunM = sanitize(input.acRunM, 25, 1, 500);
  const mainCable = pickCopperCable(ampsPerPhase * 1.25, acRunM, ac.lineV, ac.isThreePhase);
  const mainDropPct = computeAcDropPct(ampsPerPhase, acRunM, mainCable.mm2, ac.lineV, ac.isThreePhase);
  if (mainDropPct > 3.5) {
    warnings.push(`AC Cable Drop High (${f1(mainDropPct)}%): Upsize main feeder or move DB closer.`);
  }

  const perPhaseHint = ac.isThreePhase
    ? `Balance ~${f1(peakKw / 3)} kW (${f1(ampsPerPhase)} A) evenly across R, Y, and B phases.`
    : `Single-phase load: ${f1(peakKw)} kW (${f1(ampsPerPhase)} A). Use dedicated breaker.`;

  // Controller, Receiving Cards & Project Solution BOM (NovaStar / Huidu)
  const brandKey = input.controllerBrand === 'HUIDU' ? 'HUIDU' : 'NOVASTAR';
  const eco = CONTROLLER_ECOSYSTEMS[brandKey] || CONTROLLER_ECOSYSTEMS.NOVASTAR;
  const ports8Bit = Math.max(1, Math.ceil(totalPixels / PX_PER_PORT_8BIT));
  const ports10Bit = Math.max(1, Math.ceil(totalPixels / PX_PER_PORT_10BIT));
  const preferSync = input.mounting === 'TRUSS_HANGING' || Boolean(pitch && pitch.rental);
  const eligibleCtrls = eco.controllers.filter((c) => c.ports >= ports8Bit && c.maxPx >= totalPixels);
  let controller = eligibleCtrls.find((c) => (preferSync ? c.series === 'sync' : true)) || eligibleCtrls[0] || eco.controllers[eco.controllers.length - 1];
  const altController = eco.controllers.find((c) => c.id !== controller.id && c.maxPx >= totalPixels && c.ports >= ports8Bit && c.series !== controller.series)
    || eco.controllers.find((c) => c.id !== controller.id && c.maxPx > controller.maxPx)
    || null;
  const exceedsSingleController = totalPixels > controller.maxPx || ports8Bit > controller.ports;
  const controllerQty = exceedsSingleController
    ? Math.max(Math.ceil(totalPixels / Math.max(1, controller.maxPx)), Math.ceil(ports8Bit / Math.max(1, controller.ports)))
    : 1;
  const controllerUtilPct = Math.min(100, Math.round((totalPixels / Math.max(1, controller.maxPx * controllerQty)) * 100));
  const needsFiber = acRunM > 75 || ports8Bit > 8;

  // Receiving card calculation based on total resolution, column/row wiring groups, HUB75E port limit & per-card capacity
  const rxSpec = eco.receivingCard;
  const rxColsGroups = Math.max(1, Math.ceil(totalResW / rxSpec.maxW));
  const rxRowsGroups = Math.max(1, Math.ceil(totalResH / rxSpec.maxH));
  const rxByCapacity = rxColsGroups * rxRowsGroups;
  const rxByHubPorts = Math.max(1, Math.ceil(totalModules / rxSpec.hub75Ports));
  let rxCardCount = Math.max(rxByCapacity, rxByHubPorts);
  let rxNote = '';
  if (isMagneticFrame) {
    rxNote = `${rxColsGroups}W×${rxRowsGroups}H cap groups (${rxSpec.maxW}×${rxSpec.maxH}px), ${rxSpec.hub75Ports} HUB75/card`;
  } else {
    const cabResW = cabinet.modsPerCabW * modResW;
    const cabResH = cabinet.modsPerCabH * modResH;
    const cardsPerCab = Math.max(1, Math.ceil(cabResW / rxSpec.maxW) * Math.ceil(cabResH / rxSpec.maxH));
    rxCardCount = Math.max(rxCardCount, cabinet.totalCabinets * cardsPerCab);
    rxNote = `${cabinet.totalCabinets} cabs × ${cardsPerCab}/cab (max ${rxSpec.maxW}×${rxSpec.maxH}px/card)`;
  }

  // Accessories & Cabling BOM
  const longEthCount = Math.max(1, ports8Bit);
  const shortEthCount = Math.max(0, rxCardCount - longEthCount);
  const frcCount = totalModules; // 1 × total modules
  const peakDcWithHeadroomW = dcPeakW * 1.20;
  const bomSmpsCount = Math.max(1, Math.ceil(peakDcWithHeadroomW / Math.max(1, smps.w)));
  const softwareStack = controller.series === 'async' && eco.asyncSoftware
    ? [...eco.software, eco.asyncSoftware]
    : eco.software;

  const projectSolution = {
    brandKey,
    brandLabel: eco.label,
    controller,
    controllerQty,
    controllerUtilPct,
    exceedsSingleController,
    altController,
    rxCard: rxSpec,
    rxCardCount,
    rxColsGroups,
    rxRowsGroups,
    rxByCapacity,
    rxByHubPorts,
    rxNote,
    longEthCount,
    shortEthCount,
    frcCount,
    magneticPillarsCount: isMagneticFrame ? magneticPillars : 0,
    smpsBomCount: bomSmpsCount,
    peakDcWithHeadroomKw: peakDcWithHeadroomW / 1000,
    softwareStack,
    bomItems: [
      { key: 'long_eth', icon: 'cable', label: 'Long Ethernet Cables', qty: longEthCount, note: needsFiber ? 'Fiber + Cat6 main runs' : 'Controller → screen data runs' },
      { key: 'short_eth', icon: 'link', label: 'Short Ethernet Jumpers', qty: shortEthCount, note: 'Receiving card inter-connects' },
      { key: 'frc', icon: 'ribbon', label: 'Flat Ribbon Cables (FRC)', qty: frcCount, note: '1 × total modules (HUB75)' },
      ...(isMagneticFrame
        ? [{ key: 'magnets', icon: 'magnet', label: 'Magnetic Pillars', qty: magneticPillars, note: '4 × total modules (M4/M6)' }]
        : []),
      { key: 'smps_bom', icon: 'bolt', label: 'SMPS Power Supplies', qty: bomSmpsCount, note: `${f1(peakDcWithHeadroomW / 1000)} kW w/ +20% headroom (${f0(smps.w)}W)` },
    ],
  };

  // Structural Metal Scoring (SS304/316, Al Alloy 6061, Al Alloy 6063, Galvanized MS, Mild Steel)
  const recommendedId = (() => {
    if (isMagneticFrame) return env === 'OUTDOOR' ? 'metal_hdg_ms' : 'metal_ms_painted';
    if (input.mounting === 'TRUSS_HANGING') return 'metal_al6061';
    if (env === 'INDOOR' && totalWeightKg < 280) return 'metal_al6063';
    if (env === 'OUTDOOR' && input.isCoastal) return 'metal_al6061';
    if (env === 'OUTDOOR') return 'metal_hdg_ms';
    return 'metal_ms_painted';
  })();
  const overrideId = input.structureOverrideId && STRUCTURAL_METALS.some((m) => m.id === input.structureOverrideId)
    ? input.structureOverrideId
    : '';
  const primaryId = overrideId || recommendedId;

  if (isMagneticFrame && ['metal_al6061', 'metal_al6063', 'metal_ss304'].includes(primaryId)) {
    warnings.push(`Magnetic Hold Alert: Magnets do NOT stick directly to ${primaryId === 'metal_ss304' ? 'SS304/316' : 'Aluminum'}. Weld or rivet ferrous MS flat strips behind every module row.`);
  }

  const metalScores = STRUCTURAL_METALS.map((m) => {
    let score = 75;
    let verdict = '';
    if (isMagneticFrame) {
      if (m.id === 'metal_ms_painted') {
        score = env === 'INDOOR' ? 98 : 74;
        verdict = env === 'INDOOR' ? 'Best for magnetic direct-mount (strong hold, low cost)' : 'Magnetic hold OK — requires epoxy rust coating';
      } else if (m.id === 'metal_hdg_ms') {
        score = env === 'OUTDOOR' ? 97 : 86;
        verdict = env === 'OUTDOOR' ? 'Best outdoor MS magnetic grid (rust-resistant + hold)' : 'Heavy-duty galvanized magnetic frame';
      } else if (m.id === 'metal_ss304') {
        score = input.isCoastal ? 84 : 72;
        verdict = 'For bolts/anchors/safety tethers (low magnet hold)';
      } else {
        score = 38;
        verdict = 'Non-magnetic — needs MS flat strips for module magnets';
      }
    } else if (m.id === 'metal_al6061') {
      score = input.mounting === 'TRUSS_HANGING' ? 98 : input.isCoastal ? 95 : input.isMonsoon && env === 'OUTDOOR' ? 90 : env === 'INDOOR' ? 88 : 82;
      verdict = m.id === recommendedId ? 'Best overall structural choice' : input.mounting === 'UNIPOLE' ? 'Top rust resistance, higher cost' : 'Premium lightweight alloy';
    } else if (m.id === 'metal_al6063') {
      score = env === 'INDOOR' && input.mounting === 'WALL_MOUNT' ? 95 : env === 'OUTDOOR' ? 56 : 76;
      verdict = m.id === recommendedId ? 'Best overall indoor flat-mount choice' : 'Architectural indoor extrusion specialist';
    } else if (m.id === 'metal_hdg_ms') {
      score = input.mounting === 'UNIPOLE' ? 97 : env === 'OUTDOOR' && !input.isCoastal ? 95 : env === 'OUTDOOR' ? 83 : input.mounting === 'TRUSS_HANGING' ? 32 : 78;
      verdict = m.id === recommendedId ? 'Best overall outdoor value & rigidity' : input.mounting === 'TRUSS_HANGING' ? 'Too heavy for overhead truss' : 'Strong outdoor fixed frame';
    } else if (m.id === 'metal_ms_painted') {
      score = env === 'INDOOR' && input.mounting === 'WALL_MOUNT' ? 90 : env === 'OUTDOOR' && (input.isCoastal || input.isMonsoon) ? 32 : env === 'OUTDOOR' ? 52 : 25;
      verdict = env === 'OUTDOOR' ? 'High rust risk outdoors — avoid' : 'Economical welded indoor frame';
    } else {
      score = input.isCoastal ? 96 : 88;
      verdict = input.isCoastal ? 'Mandatory SS316 marine bolts & anchors' : 'Mandatory SS304 bolts, washers & anchors';
    }
    return { ...m, score, isRecommended: m.id === recommendedId, isSelected: m.id === primaryId, verdict };
  }).sort((a, b) => b.score - a.score);

  const primaryMetal = metalScores.find((m) => m.id === primaryId) || metalScores[0];
  const fastenerSpec = isMagneticFrame
    ? (env === 'OUTDOOR'
        ? `${magneticPillars}× M6 Neodymium Magnets + SS304 Safety Tethers`
        : `${magneticPillars}× M4/M6 Neodymium Magnets (4/mod) + Anchors`)
    : env === 'OUTDOOR'
      ? (input.isCoastal ? 'SS316 Marine-Grade M10/M12 Wedge Anchors' : 'SS304 M10/M12 Expansion Bolts & Lock Nuts')
      : 'Grade 8.8 Galv M8/M10 Anchors & SS304 Z-Clips';

  // Spares Kit (scalable & editable)
  const preset = SPARES_PRESETS[sparesState.preset] || SPARES_PRESETS.STANDARD;
  const envBoost = env === 'OUTDOOR' ? 1.25 : 1.0;
  const autoSpares = {
    modules: Math.max(2, Math.ceil(totalModules * preset.modulePct * envBoost)),
    smps: Math.max(1, Math.ceil(smpsCount * preset.smpsPct * envBoost)),
    rx: Math.max(1, Math.ceil(controlZones * preset.rxPct * envBoost)),
    hub75: Math.max(4, Math.ceil(totalModules * 0.06)),
    cat6: Math.max(2, ports8Bit + 1),
    kits: Math.max(1, Math.ceil(isMagneticFrame ? totalModules / 24 : cabinet.totalCabinets / 12)),
  };
  const scaleLabel = isMagneticFrame
    ? `Cabinetless magnetic MS frame (${totalModules} modules, ${env})`
    : `${cabinet.totalCabinets} cabinets (${env})`;
  const spares = sparesState.manual
    ? {
        modules: Math.max(0, Math.round(sparesState.modules)),
        smps: Math.max(0, Math.round(sparesState.smps)),
        rx: Math.max(0, Math.round(sparesState.rx)),
        hub75: Math.max(0, Math.round(sparesState.hub75)),
        cat6: Math.max(0, Math.round(sparesState.cat6)),
        kits: Math.max(0, Math.round(sparesState.kits)),
        scaleNote: `Custom manual counts (${scaleLabel})`,
      }
    : {
        ...autoSpares,
        scaleNote: `${preset.label} scaled for ${scaleLabel}${input.isCoastal ? ', coastal' : ''}${input.isMonsoon && env === 'OUTDOOR' ? ', monsoon' : ''}`,
      };

  const dailyKwh = avgKw * sanitize(input.dailyHours, 10, 0.5, 24);
  const monthlyKwh = dailyKwh * 30;
  const monthlyBillInr = monthlyKwh * sanitize(input.tariffInr, 8.5, 0, 200);

  const structuralLoad = calculateStructuralRequirements({
    mounting: input.mounting,
    env,
    areaSqFt,
    areaSqM,
    cabinetWeightKg: totalWeightKg,
    exactWft,
    exactHft,
    exactWm,
    exactHm,
    totalCabinets: cabinet.totalCabinets,
    totalModules,
    isMagneticFrame,
    isCoastal: Boolean(input.isCoastal),
    isMonsoon: Boolean(input.isMonsoon),
    windLoadKn,
    windSpeedKmh,
  });

  return {
    env,
    pitch,
    pitchLabel: pitch ? pitch.code : `Custom ${f0(modW)}×${f0(modH)}mm`,
    modW, modH, modResW, modResH, modPowerW, modVolt,
    modCols, modRows, totalModules,
    exactWmm, exactHmm, exactWm, exactHm, exactWft, exactHft,
    areaSqM, areaSqFt, diagIn, ratio, aspectRatioText,
    totalResW, totalResH, totalPixels, densitySqM,
    minViewM, optViewM, maxViewM,
    totalWeightKg, windSpeedKmh, windPressureNm2, windLoadKn,
    humidity, ambientC,
    isMagneticFrame, magneticPillars, controlZones, msFrameProfile,
    cabinet,
    smps, smpsCount, effectiveSmpsW, modsPerSmps,
    peakKw, avgKw, apparentKva, pf, ampsPerPhase,
    mainBreakerLabel: `${ac.isThreePhase ? '3P/4P' : '2P'} ${mainBreakerA}A ${mainBreakerA >= 100 ? 'MCCB' : 'MCB'} (C-Curve)`,
    branchCircuits, branchBreakerA, genKva,
    rccbLabel: env === 'OUTDOOR' ? '100mA Type-A RCCB' : '30mA Type-A RCCB',
    spdLabel: env === 'OUTDOOR' ? 'Type-2 SPD 40kA' : 'Type-2 SPD 20kA',
    mainCableLabel: `${f1(mainCable.mm2)} mm² (${mainCable.awg}) ${ac.isThreePhase ? '5-Core' : '3-Core'} Cu`,
    mainDropPct,
    perPhaseHint,
    dailyKwh, monthlyKwh, monthlyBillInr,
    ports8Bit, ports10Bit, controller, needsFiber, projectSolution,
    dataCableLabel: needsFiber ? 'Single-Mode OS2 Fiber (10G SFP+) + Cat6 STP' : `Cat6 STP Shielded ${env === 'OUTDOOR' ? 'Outdoor UV' : 'FTP/STP'} (T568B, ≤80m)`,
    primaryMetal, metalScores, fastenerSpec,
    structuralLoad,
    spares,
    autoSpares,
    warnings,
    disclaimer: ENGINEERING_DISCLAIMER,
  };
}

export const STRUCTURAL_DISCLAIMER =
  'Note: Structural & foundation values are standard industry estimates. Final civil/structural design should be verified on-site by a structural engineer based on soil and wind conditions.';

export function calculateStructuralRequirements({
  mounting = 'WALL_MOUNT',
  env = 'INDOOR',
  areaSqFt = 100,
  areaSqM = 9.29,
  cabinetWeightKg = 250,
  exactWft = 12,
  exactHft = 8,
  exactWm = 3.66,
  exactHm = 2.44,
  totalCabinets = 12,
  totalModules = 72,
  isMagneticFrame = false,
  isCoastal = false,
  isMonsoon = false,
  windLoadKn = 0,
  windSpeedKmh = 0,
} = {}) {
  const safeEnv = env === 'OUTDOOR' ? 'OUTDOOR' : 'INDOOR';
  const safeAreaFt = Math.max(0.5, Number(areaSqFt) || 1);
  const safeAreaM = Math.max(0.05, Number(areaSqM) || 0.1);
  const safeCabWt = Math.max(1, Number(cabinetWeightKg) || 1);
  const safeWft = Math.max(0.5, Number(exactWft) || 1);
  const safeHft = Math.max(0.5, Number(exactHft) || 1);
  const safeWm = Math.max(0.2, Number(exactWm) || 0.5);
  const safeHm = Math.max(0.2, Number(exactHm) || 0.5);
  const safeCabs = Math.max(0, Math.round(Number(totalCabinets) || 0));
  const safeMods = Math.max(1, Math.round(Number(totalModules) || 1));

  // Map raw mounting key to the 3 canonical engineering structural categories
  let category = 'WALL_MOUNT';
  if (mounting === 'UNIPOLE' || mounting === 'GROUND_STACK') category = 'UNIPOLE';
  else if (mounting === 'TRUSS_HANGING') category = 'TRUSS_HANGING';

  const categoryLabel = category === 'UNIPOLE'
    ? (mounting === 'GROUND_STACK' ? 'Ground Stack / Pole Base' : 'Pole / Unipole Mounted (Outdoor)')
    : category === 'TRUSS_HANGING'
      ? 'Hanging / Truss Rigging (Rental)'
      : 'Wall Mounted (Indoor / Outdoor)';

  // Dead load calculation: +30% Indoor MS Frame, +45% Outdoor MS Frame
  const frameAllowancePct = safeEnv === 'OUTDOOR' ? 45 : 30;
  const frameWeightKg = Number((safeCabWt * (frameAllowancePct / 100)).toFixed(1));
  const totalDeadLoadKg = Number((safeCabWt + frameWeightKg).toFixed(1));
  const loadPerSqFtKg = Number((totalDeadLoadKg / safeAreaFt).toFixed(1));
  const loadPerSqMKg = Number((totalDeadLoadKg / safeAreaM).toFixed(1));

  // Anchor fastener base count (~1 per 4 sq. ft., minimum 4)
  const anchorFastenerQty = Math.max(4, Math.ceil(safeAreaFt / 4));
  const anchorSpec = safeEnv === 'OUTDOOR' && isCoastal
    ? 'M12 × 100 mm SS316 Hilti/Fischer Expansion Bolts'
    : 'M12 × 100 mm Hilti/Fischer Expansion Bolts';

  // MS Box Pipe Frame estimate (perimeter + ~1m vertical/horizontal grid + bracing/waste)
  const pipeProfile = (safeEnv === 'OUTDOOR' || safeAreaFt > 100 || totalDeadLoadKg > 350)
    ? '50×50×3 mm MS Square Box Pipe'
    : '40×40×2 mm MS Square Box Pipe';
  const perimeterM = 2 * (safeWm + safeHm);
  const vertMembers = Math.max(2, Math.ceil(safeWm / 1.0) + 1);
  const horizMembers = Math.max(2, Math.ceil(safeHm / 0.96) + 1);
  const gridM = vertMembers * safeHm + horizMembers * safeWm;
  const bracingFactor = safeEnv === 'OUTDOOR' ? 1.15 : 1.08;
  const msPipeRunningM = Math.ceil((perimeterM + gridM) * bracingFactor);
  const msPipeStock6mLengths = Math.max(1, Math.ceil(msPipeRunningM / 6));

  // Cabinet Interlock Bolts / Magnetic Pillars
  const interlockQty = isMagneticFrame ? safeMods * 4 : Math.max(8, safeCabs * 4);
  const interlockLabel = isMagneticFrame
    ? 'High-Pull Neodymium Magnetic Pillars + M6 Safety Screws'
    : 'Cabinet Interlock Bolts (M8/M10 High-Tensile + Lock Washers)';

  // Mounting-specific Load Bearing & Civil Requirements
  let civilRequirement = {};
  let clampQty = Math.max(4, Math.ceil(safeAreaFt / 6) * 2);
  let clampLabel = 'U-Clamps / Flat Patti (MS Bracket Sets)';
  let clampNote = 'Perimeter + mullion frame locking plates (3–5 mm thick)';
  let safetyWireQty = Math.max(2, safeEnv === 'OUTDOOR' ? Math.ceil((safeCabs || safeMods / 4) / 2) : Math.ceil(safeWft / 6));
  let safetyWireSpec = '4–6 mm SS304 Safety Steel Wire Ropes (with Thimbles & Clamps)';

  if (category === 'WALL_MOUNT') {
    const pullOutFos = safeEnv === 'OUTDOOR' ? 3.0 : 2.5;
    const pullOutPerPointKg = Math.ceil((totalDeadLoadKg * pullOutFos) / anchorFastenerQty);
    const pullOutPerPointKn = Number(((pullOutPerPointKg * 9.81) / 1000).toFixed(2));
    const heavyWall = totalDeadLoadKg > 450 || (safeEnv === 'OUTDOOR' && safeAreaFt > 80);
    const minWallText = heavyWall
      ? 'Minimum 9-inch solid brick wall with RCC columns/beam tie-back required (no hollow AAC/drywall)'
      : 'Minimum 9-inch solid brick wall or RCC column required';
    civilRequirement = {
      headline: minWallText,
      primaryLabel: 'Min. Wall / Substrate',
      primaryValue: heavyWall ? '9" Solid Brick + RCC Tie-Back' : '9" Solid Brick / RCC Column',
      secondaryLabel: 'Pull-Out Load / Anchor',
      secondaryValue: `≥ ${pullOutPerPointKg} kg (${pullOutPerPointKn} kN) per point`,
      detail: `Distributed across ${anchorFastenerQty} anchors (includes ${pullOutFos}× safety factor${safeEnv === 'OUTDOOR' && windLoadKn > 0 ? ` + ${f1(windLoadKn)} kN wind @${windSpeedKmh} km/h` : ''}). Embedment 85–100 mm; use chemical anchors on aged masonry.`,
      pullOutPerPointKg,
      pullOutPerPointKn,
    };
  } else if (category === 'UNIPOLE') {
    // Tier sizing by total screen area, bumped +1 tier for tall displays (>= 14 ft) or high coastal wind
    let tier = 0;
    if (safeAreaFt > 300) tier = 3;
    else if (safeAreaFt > 150) tier = 2;
    else if (safeAreaFt > 60) tier = 1;
    if ((safeHft >= 14 || isCoastal) && tier < 3) tier += 1;

    const poleSpecs = [
      { dia: '8" NB (219 mm OD)', thick: '6 mm', pit: [5, 5, 6], plate: '500×500×16 mm + 8× M20 J-Bolts', grade: 'M25 RCC' },
      { dia: '12" NB (324 mm OD)', thick: '8 mm', pit: [6, 6, 7], plate: '600×600×20 mm + 8× M24 J-Bolts', grade: 'M25 RCC' },
      { dia: '16" NB (406 mm OD)', thick: '10 mm', pit: [8, 8, 8], plate: '750×750×22 mm + 12× M24 J-Bolts', grade: 'M25 RCC' },
      { dia: '20" NB (508 mm OD)', thick: '12 mm', pit: [10, 10, 10], plate: '900×900×25 mm + 12× M27 J-Bolts', grade: 'M30 RCC' },
    ];
    const spec = poleSpecs[tier];
    const [pitL, pitW, pitD] = spec.pit;
    const concreteCuFt = pitL * pitW * pitD;
    const concreteCuM = Number((concreteCuFt * 0.0283168).toFixed(1));
    const isStack = mounting === 'GROUND_STACK';
    civilRequirement = {
      headline: isStack
        ? `Ground plinth/ballast base + ${spec.grade} pad (${pitL} × ${pitW} × ${Math.max(3, Math.round(pitD / 2))} ft) or rear-braced frame`
        : `${spec.dia} × ${spec.thick} MS Pipe • ${spec.grade} Pit ${pitL} × ${pitW} × ${pitD} ft (L×W×D)`,
      primaryLabel: 'Recommended MS Pole',
      primaryValue: `${spec.dia} × ${spec.thick} thick`,
      secondaryLabel: 'RCC Foundation Pit',
      secondaryValue: `${pitL} × ${pitW} × ${pitD} ft (${concreteCuFt} ft³ / ${concreteCuM} m³)`,
      detail: `Baseplate: ${spec.plate}. Soil bearing assumption ≥150 kN/m²; ${windLoadKn > 0 ? `wind load ${f1(windLoadKn)} kN @${windSpeedKmh} km/h. ` : ''}Verify M-grade & rebar cage per IS 456 / IS 875.`,
      poleDia: spec.dia,
      poleThickness: spec.thick,
      pitSizeFt: `${pitL} × ${pitW} × ${pitD} ft`,
      concreteCuFt,
      concreteCuM,
    };
  } else {
    // Hanging / Truss Rigging (Rental)
    const hoistPoints = Math.max(2, Math.ceil(safeWft / 8));
    const pointLoadKg = Math.ceil((totalDeadLoadKg * 1.25) / hoistPoints);
    const pointLoadKn = Number(((pointLoadKg * 9.81) / 1000).toFixed(2));
    const hoistRating = pointLoadKg <= 450
      ? '500 kg (0.5 Ton) Chain Hoist'
      : pointLoadKg <= 900
        ? '1,000 kg (1 Ton) Chain Hoist'
        : '2,000 kg (2 Ton) Chain Hoist';
    const trussSpec = safeWft > 20 ? '400×400 mm Box Truss (Al 6061-T6)' : '290×290 mm Box Truss (Al 6061-T6)';
    clampQty = hoistPoints * 2;
    clampLabel = 'Heavy-Duty Truss C/O-Clamps & Hanging Bars';
    clampNote = `${hoistPoints} rigging points × 2 clamps (min. 5:1 rigging SWL)`;
    safetyWireQty = hoistPoints * 2;
    safetyWireSpec = '6 mm SS304 Secondary Safety Steel Wire Ropes (1 m rated slings)';
    civilRequirement = {
      headline: `${hoistPoints}× ${hoistRating} • Min. ${pointLoadKg} kg (${pointLoadKn} kN) per truss point`,
      primaryLabel: 'Chain Hoists / Points',
      primaryValue: `${hoistPoints}× Lifting Points (${hoistRating})`,
      secondaryLabel: 'Min. Truss Point Load',
      secondaryValue: `≥ ${pointLoadKg} kg (${pointLoadKn} kN) / point`,
      detail: `Rigging beam: ${trussSpec}. Includes 1.25× dynamic/uneven load factor; enforce certified 5:1 WLL rigging shackles & dual safety steels on every hanging bar.`,
      hoistPoints,
      pointLoadKg,
      pointLoadKn,
      hoistRating,
      trussSpec,
    };
  }

  // Fasteners & Hardware List
  const hardwareList = [
    {
      key: 'anchors',
      label: category === 'TRUSS_HANGING' ? 'Rigging Shackles & Backup Anchors (M12)' : 'Heavy-Duty Anchor Fasteners',
      spec: category === 'UNIPOLE'
        ? `${anchorSpec} (bracket/frame) + Foundation J-Bolts`
        : anchorSpec,
      qty: `${anchorFastenerQty} pcs`,
      count: anchorFastenerQty,
      note: 'Approx. 1 fastener / 4 sq. ft. (min. 4)',
    },
    {
      key: 'ms_pipe',
      label: 'MS Box Pipe Frame Estimate',
      spec: pipeProfile,
      qty: `${msPipeRunningM} m`,
      count: msPipeRunningM,
      note: `~${msPipeStock6mLengths} stock lengths (6 m) • perimeter + grid + ${safeEnv === 'OUTDOOR' ? '15%' : '8%'} bracing`,
    },
    {
      key: 'interlock',
      label: interlockLabel,
      spec: isMagneticFrame ? 'Front-service magnetic hold (4/module)' : 'Frame-to-cabinet / cabinet-to-cabinet locks',
      qty: `${interlockQty} pcs`,
      count: interlockQty,
      note: isMagneticFrame ? '4 per LED module' : '4 per cabinet slot',
    },
    {
      key: 'clamps',
      label: clampLabel,
      spec: safeEnv === 'OUTDOOR' ? 'Hot-dip galvanized / SS304' : 'Zinc-plated / painted MS',
      qty: `${clampQty} pcs`,
      count: clampQty,
      note: clampNote,
    },
    {
      key: 'safety_wires',
      label: 'Safety Steel Wire Ropes',
      spec: safetyWireSpec,
      qty: `${safetyWireQty} pcs`,
      count: safetyWireQty,
      note: 'Secondary fall-arrest retention tethers',
    },
  ];

  // Site Installation Equipment Checklist (driven by height & mounting type)
  const equipmentChecklist = [
    {
      label: 'Heavy-Duty Hammer Drill (SDS-Plus)',
      detail: 'With 12 mm / 16 mm masonry bits & blow-out pump for anchor holes',
      required: true,
    },
    {
      label: 'Laser Level & Precision Spirit Level',
      detail: 'Flatness verification within ±1.0 mm across frame mullions',
      required: true,
    },
  ];

  if (category === 'WALL_MOUNT' || category === 'UNIPOLE') {
    equipmentChecklist.push({
      label: 'Welding Machine & Angle Grinder',
      detail: 'For on-site MS box pipe frame fabrication, gussets & baseplates',
      required: true,
    });
  }

  if (category === 'UNIPOLE') {
    equipmentChecklist.push({
      label: 'Excavator / Earth Auger & Concrete Mixer',
      detail: 'RCC foundation pit excavation, rebar cage & M25/M30 pouring',
      required: true,
    });
    equipmentChecklist.push({
      label: 'Mobile Crane / Hydra Lift',
      detail: 'Safe erection of MS unipole & upper cabinet frame sections',
      required: true,
    });
  }

  if (category === 'TRUSS_HANGING') {
    equipmentChecklist.push({
      label: 'Chain Hoist Controller & Load Monitor',
      detail: `Synchronized lift control across ${civilRequirement.hoistPoints} lifting points`,
      required: true,
    });
    equipmentChecklist.push({
      label: 'Certified Rigging Slings & Spansets',
      detail: 'Rated round-slings, bow shackles & safety gloves for overhead crew',
      required: true,
    });
  }

  if (safeHft > 10 || category === 'UNIPOLE') {
    equipmentChecklist.push({
      label: 'Scaffolding / Scissor Lift',
      detail: `Recommended for working height > 10 ft (screen height: ${f1(safeHft)} ft)`,
      required: true,
      highlight: true,
    });
  } else {
    equipmentChecklist.push({
      label: 'Heavy-Duty A-Frame Ladder / Mini Scaffold',
      detail: `Sufficient for screen height ≤ 10 ft (${f1(safeHft)} ft)`,
      required: true,
    });
  }

  if (isMagneticFrame) {
    equipmentChecklist.push({
      label: 'Front-Service Vacuum Suction Tool',
      detail: 'Damage-free magnetic LED module alignment & swap',
      required: true,
    });
  }

  if (safeEnv === 'OUTDOOR' || isMonsoon) {
    equipmentChecklist.push({
      label: 'Anti-Rust Primer & Neutral UV Silicone Gun',
      detail: 'Zinc-chromate weld touch-up & IP65 perimeter weatherproofing',
      required: true,
    });
  }

  equipmentChecklist.push({
    label: 'PPE, Torque Wrench & Safety Harness Kit',
    detail: 'Hard hats, insulated gloves, full-body harness & torque verification',
    required: true,
  });

  return {
    mountingKey: mounting,
    category,
    categoryLabel,
    env: safeEnv,
    areaSqFt: Number(safeAreaFt.toFixed(1)),
    cabinetWeightKg: Number(safeCabWt.toFixed(1)),
    frameAllowancePct,
    frameWeightKg,
    totalDeadLoadKg,
    loadPerSqFtKg,
    loadPerSqMKg,
    pipeProfile,
    msPipeRunningM,
    msPipeStock6mLengths,
    anchorFastenerQty,
    anchorSpec,
    interlockQty,
    clampQty,
    safetyWireQty,
    civilRequirement,
    hardwareList,
    equipmentChecklist,
    disclaimer: STRUCTURAL_DISCLAIMER,
  };
}

export function calculateQuote(report, pricing) {
  const currency = pricing.currency === 'USD' ? 'USD' : 'INR';
  const divisor = currency === 'USD' ? 84.0 : 1.0;
  const areaFt2 = Math.max(1.0, report.areaSqFt);
  const hwInr = areaFt2 * sanitize(pricing.costPerSqFtInr, 4200, 0, 100000);
  const structInr = areaFt2 * sanitize(pricing.structurePerSqFtInr, 650, 0, 50000);
  const procInr = sanitize(pricing.processorInr, 55000, 0, 5000000);
  const instInr = sanitize(pricing.installInr, 25000, 0, 5000000);
  const sprInr = sanitize(pricing.sparesInr, 18000, 0, 5000000);

  const internalInr = hwInr + structInr + procInr + instInr + sprInr;
  const marginPct = sanitize(pricing.marginPct, 22, 0, 150);
  const marginInr = internalInr * (marginPct / 100);
  const subtotalInr = internalInr + marginInr;
  const gstPct = sanitize(pricing.gstPct, 18, 0, 28);
  const gstInr = subtotalInr * (gstPct / 100);
  const grandInr = subtotalInr + gstInr;

  return {
    currency,
    isInternalView: Boolean(pricing.isInternalView),
    hw: hwInr / divisor,
    struct: structInr / divisor,
    proc: procInr / divisor,
    inst: instInr / divisor,
    spr: sprInr / divisor,
    internalTotal: internalInr / divisor,
    marginPct,
    margin: marginInr / divisor,
    subtotal: subtotalInr / divisor,
    gstPct,
    gst: gstInr / divisor,
    grandTotal: grandInr / divisor,
    ratePerSqFt: subtotalInr / divisor / areaFt2,
  };
}

export function getDisplayBrandName(brand) {
  if (brand.whiteLabelActive && brand.customBrandName.trim()) {
    return brand.customBrandName.trim();
  }
  return brand.companyName.trim() || 'Connect Media Solutions';
}

export function buildWhatsAppSummary(report, pricing, quote, brand, buildName) {
  const brandTitle = getDisplayBrandName(brand).toUpperCase();
  const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const lines = [
    `*${brandTitle}* — LED Video Wall Estimate`,
  ];
  if (pricing.isInternalView) {
    lines.push('_INTERNAL COST & MARGIN SHEET (Do Not Forward to Client)_');
  }
  lines.push(`Ref: ${pricing.quoteRef} • ${dateStr}`);
  lines.push(`Client/Site: ${pricing.clientName} (${buildName})`);
  lines.push('');
  lines.push('*1. Display Specifications*');
  lines.push(`• Type: ${report.env === 'OUTDOOR' ? 'Outdoor' : 'Indoor'} • ${report.isMagneticFrame ? 'Magnetic MS Frame (Cabinetless)' : 'Cabinet System'} • ${report.pitchLabel}`);
  lines.push(`• Size: *${f2(report.exactWft)} × ${f2(report.exactHft)} ft* (${f2(report.exactWm)} × ${f2(report.exactHm)} m)`);
  lines.push(`• Area: ${f1(report.areaSqFt)} ft² (${f2(report.areaSqM)} m²) • ${report.aspectRatioText}`);
  lines.push(`• Resolution: *${report.totalResW} × ${report.totalResH} px* (${f1(report.totalPixels / 1e6)} MP)`);
  if (report.isMagneticFrame) {
    lines.push(`• Mount: *0 Cabinets* — ${report.totalModules} modules stuck via ${report.magneticPillars}× magnets on MS Frame`);
    lines.push(`• Frame Tube: ${report.msFrameProfile}`);
  } else {
    lines.push(`• Cabinet: ${report.cabinet.totalCabinets}× ${report.cabinet.spec.name} (${report.cabinet.spec.ip})`);
  }
  lines.push(`• Structure Metal: *${report.primaryMetal.shortName}* (${report.fastenerSpec})`);
  lines.push('');
  lines.push('*2. Power & Electrical Estimate*');
  lines.push(`• Peak Load: *${f2(report.peakKw)} kW* (${f2(report.apparentKva)} kVA) | Avg: ${f2(report.avgKw)} kW`);
  lines.push(`• ${report.perPhaseHint}`);
  lines.push(`• Breaker: ${report.mainBreakerLabel} | ${report.rccbLabel}`);
  lines.push(`• SMPS: ${report.smpsCount}× ${report.smps.label} | DG: ${report.genKva} kVA`);
  if (report.windLoadKn > 0) {
    lines.push(`• Wind Load @${report.windSpeedKmh}km/h: ${f1(report.windLoadKn)} kN (${f0(report.windPressureNm2)} N/m²)`);
  }
  lines.push('');
  if (report.projectSolution) {
    const ps = report.projectSolution;
    lines.push('');
    lines.push(`*3. Project Solution & BOM (${ps.brandLabel})*`);
    lines.push(`• Controller: *${ps.controllerQty > 1 ? `${ps.controllerQty}× ` : ''}${ps.controller.brand} ${ps.controller.model}* (max ${f2(ps.controller.maxPx / 1e6)}M px)`);
    lines.push(`• Receiving Cards: *${ps.rxCardCount}× ${ps.rxCard.model}* (${ps.rxNote})`);
    ps.bomItems.forEach((item) => {
      lines.push(`• ${item.qty}× ${item.label} (${item.note})`);
    });
    lines.push(`• Software: ${ps.softwareStack.map((s) => s.name).join(' / ')}`);
  }
  lines.push('');
  lines.push('*4. Recommended Field Spares Kit*');
  lines.push(`• ${report.spares.modules}× LED Modules (same bin/batch)`);
  lines.push(`• ${report.spares.smps}× SMPS • ${report.spares.rx}× Pre-flashed RX Cards`);
  lines.push(`• ${report.spares.hub75}× HUB75 Ribbons • ${report.spares.cat6}× Cat6 STP • ${report.spares.kits}× SS304/Sealant Kit`);
  lines.push('');
  lines.push(`*5. Commercial Summary (${quote.currency})*`);
  if (pricing.isInternalView) {
    lines.push(`• Internal Base Cost: ${formatMoney(quote.internalTotal, quote.currency)}`);
    lines.push(`• Target Margin (${f1(quote.marginPct)}%): ${formatMoney(quote.margin, quote.currency)}`);
  }
  lines.push(`• Subtotal (Ex-GST, HSN ${brand.hsnCode}): ${formatMoney(quote.subtotal, quote.currency)}`);
  lines.push(`• Effective Rate: ~${formatMoney(quote.ratePerSqFt, quote.currency)}/ft²`);
  lines.push(`• GST (${f0(quote.gstPct)}%): ${formatMoney(quote.gst, quote.currency)}`);
  lines.push(`• *Total Inc. GST: ${formatMoney(quote.grandTotal, quote.currency)}*`);
  lines.push(`_${brand.gstNote}_`);
  lines.push('');
  lines.push(`_${report.disclaimer}_`);
  if (brand.gstin) lines.push(`GSTIN: ${brand.gstin} • ${brand.phone} • ${brand.website}`);
  else lines.push(`${brand.phone} • ${brand.website}`);
  if (brand.address) lines.push(brand.address);
  return lines.join('\n');
}
