// Supabase Edge Function: calculate-quote
// Authoritative server-side verification for:
//   - Plan / Admin entitlements (`action: 'entitlements'`)
//   - Protected Enterprise team rate-card presets (`action: 'rate_presets'`)
//   - Protected pitch base cost lookup (`action: 'suggest_rate'`)
//   - Sensitive commercial pricing, margin, & BOM calculation (`action: 'calculate'`)
//   - Strict 20/month Pro quota enforcement & Enterprise-only 3D/Studio/Structural 3D gating
//
// Required Edge Function secrets (auto-injected by Supabase):
//   - SUPABASE_URL
//   - SUPABASE_ANON_KEY
//   - SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const PRO_MONTHLY_QUOTE_LIMIT = 20;
const CMS_OWNER_EMAILS = new Set([
  'info@connectmediasolutions.in',
  'rajat.mahendra4u@gmail.com',
]);

const ALLOWED_EXACT_ORIGINS = new Set([
  'https://calc.connectmediasolutions.in',
  'https://connectmediasolutions.in',
]);

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') || '';
  const isAllowed =
    ALLOWED_EXACT_ORIGINS.has(origin) ||
    /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  return {
    'Access-Control-Allow-Origin': isAllowed ? origin : 'https://calc.connectmediasolutions.in',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function jsonResponse(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function getUtcMonthBounds(now = new Date()): { startIso: string; endIso: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

// Authoritative server-side controller ecosystems (kept on server for BOM computation)
const CONTROLLER_ECOSYSTEMS = {
  NOVASTAR: {
    key: 'NOVASTAR',
    label: 'NovaStar',
    controllers: [
      { id: 'ctrl_tb2', brand: 'NovaStar', model: 'TB2-4G', role: 'Async Media Player', maxPx: 650000, ports: 1, series: 'async' },
      { id: 'ctrl_tb30', brand: 'NovaStar', model: 'TB30 / TB40', role: 'Cloud Async Player', maxPx: 1300000, ports: 2, series: 'async' },
      { id: 'ctrl_tb60', brand: 'NovaStar', model: 'TB60', role: 'High-Load Async Box', maxPx: 2300000, ports: 4, series: 'async' },
      { id: 'ctrl_vx400', brand: 'NovaStar', model: 'VX400', role: 'All-in-One Processor', maxPx: 2600000, ports: 4, series: 'sync' },
      { id: 'ctrl_vx600', brand: 'NovaStar', model: 'VX600', role: 'Mid-Scale Live Processor', maxPx: 3900000, ports: 6, series: 'sync' },
      { id: 'ctrl_vx1000', brand: 'NovaStar', model: 'VX1000', role: 'Pro Broadcast Processor', maxPx: 6500000, ports: 10, series: 'sync' },
      { id: 'ctrl_mctrl4k', brand: 'NovaStar', model: 'MCTRL4K / H2 Series', role: '4K HDR Master Controller', maxPx: 8847360, ports: 16, series: 'sync' },
    ],
    receivingCard: { model: 'MRV416-N', brand: 'NovaStar', maxW: 160, maxH: 640, hub75Ports: 16 },
    software: [
      { name: 'NovaLCT', role: 'Setup & Calibration' },
      { name: 'VNNOX', role: 'Cloud Management' },
    ],
    asyncSoftware: { name: 'ViPlex Express', role: 'Async Publishing' },
  },
  HUIDU: {
    key: 'HUIDU',
    label: 'Huidu',
    controllers: [
      { id: 'ctrl_hd_a4l', brand: 'Huidu', model: 'HD-A4L', role: 'Async Cloud Box', maxPx: 655360, ports: 1, series: 'async' },
      { id: 'ctrl_hd_a5l', brand: 'Huidu', model: 'HD-A5L', role: 'Dual-Mode Sync/Async Box', maxPx: 1300000, ports: 2, series: 'async' },
      { id: 'ctrl_hd_a6l', brand: 'Huidu', model: 'HD-A6L', role: '4K Dual-Mode Player', maxPx: 2300000, ports: 4, series: 'async' },
      { id: 'ctrl_hd_vp620', brand: 'Huidu', model: 'HD-VP620', role: 'All-in-One Video Processor', maxPx: 3900000, ports: 6, series: 'sync' },
      { id: 'ctrl_hd_vp1020', brand: 'Huidu', model: 'HD-VP1020', role: 'Pro Video Processor', maxPx: 6500000, ports: 10, series: 'sync' },
      { id: 'ctrl_hd_vp1640a', brand: 'Huidu', model: 'HD-VP1640A', role: '4K Master Processor', maxPx: 10400000, ports: 16, series: 'sync' },
    ],
    receivingCard: { model: 'R512T', brand: 'Huidu', maxW: 256, maxH: 512, hub75Ports: 12 },
    software: [
      { name: 'HDPlayer', role: 'Setup & Playlist' },
      { name: 'XiaoHui Cloud', role: 'Cloud Management' },
    ],
    asyncSoftware: { name: 'HDSet', role: 'Screen Config' },
  },
} as const;

const FALLBACK_PITCH_RATES = {
  INDOOR: [
    [1.0, 19500], [1.3, 13500], [1.6, 9800], [1.9, 7200],
    [2.1, 6100], [2.6, 4600], [3.1, 3900], [99.0, 3400],
  ],
  OUTDOOR: [
    [2.6, 7400], [3.2, 6400], [4.1, 5200], [5.1, 4400],
    [6.8, 3600], [8.2, 3100], [99.0, 2650],
  ],
} as const;

function fallbackPitchRate(pitchMm: number, env: 'INDOOR' | 'OUTDOOR'): number {
  const tiers = FALLBACK_PITCH_RATES[env] || FALLBACK_PITCH_RATES.OUTDOOR;
  for (const [maxP, rate] of tiers) {
    if (pitchMm <= maxP) return rate;
  }
  return tiers[tiers.length - 1][1];
}

function evaluateProfileAccess(
  profile: {
    plan_tier?: string | null;
    subscription_status?: string | null;
    expires_at?: string | null;
    role?: string | null;
    is_admin?: boolean | null;
  } | null,
  callerEmail?: string | null,
) {
  const tier = String(profile?.plan_tier || 'free').trim().toLowerCase();
  const status = String(profile?.subscription_status || 'inactive').trim().toLowerCase();
  const role = String(profile?.role || '').trim().toLowerCase();
  const email = String(callerEmail || '').trim().toLowerCase();
  const expiresMs = profile?.expires_at ? new Date(profile.expires_at).getTime() : NaN;
  const isSubscriptionActive = status === 'active' && Number.isFinite(expiresMs) && expiresMs > Date.now();
  const isAdmin = profile?.is_admin === true || role === 'admin' || role === 'owner' || CMS_OWNER_EMAILS.has(email);
  const isEnterprise = isSubscriptionActive && tier === 'enterprise';
  const hasFullAccess = isAdmin || isEnterprise;
  const isPro = hasFullAccess || (isSubscriptionActive && tier === 'pro');
  return {
    planTier: isEnterprise ? 'enterprise' : (isAdmin ? 'admin' : (isSubscriptionActive ? tier : 'free')),
    subscriptionStatus: status,
    expiresAt: profile?.expires_at || null,
    isSubscriptionActive,
    isPro,
    isPaid: isPro,
    isEnterprise,
    isAdmin,
    hasFullAccess,
    isUnlimited: hasFullAccess,
    canAccess3D: hasFullAccess,
    canAccessStudio: hasFullAccess,
    canAccessStructural3D: hasFullAccess,
    canViewPdfArchive: isAdmin,
  };
}

function computeServerBom(specs: Record<string, unknown>) {
  const brandKey = String(specs.controllerBrand || 'NOVASTAR').toUpperCase() === 'HUIDU' ? 'HUIDU' : 'NOVASTAR';
  const eco = CONTROLLER_ECOSYSTEMS[brandKey];
  const totalResW = Math.max(1, Math.round(clampNum(specs.totalResW, 640, 1, 100000)));
  const totalResH = Math.max(1, Math.round(clampNum(specs.totalResH, 320, 1, 100000)));
  const totalPixels = Math.max(1, Math.round(clampNum(specs.totalPixels, totalResW * totalResH, 1, 500_000_000)));
  const totalModules = Math.max(1, Math.round(clampNum(specs.totalModules, 1, 1, 200000)));
  const totalCabinets = Math.max(0, Math.round(clampNum(specs.totalCabinets, 0, 0, 100000)));
  const modsPerCabW = Math.max(1, Math.round(clampNum(specs.modsPerCabW, 1, 1, 32)));
  const modsPerCabH = Math.max(1, Math.round(clampNum(specs.modsPerCabH, 1, 1, 32)));
  const modResW = Math.max(1, Math.round(clampNum(specs.modResW, 64, 1, 4096)));
  const modResH = Math.max(1, Math.round(clampNum(specs.modResH, 64, 1, 4096)));
  const dcPeakW = Math.max(0, clampNum(specs.dcPeakW, 0, 0, 5_000_000));
  const smpsW = Math.max(1, clampNum(specs.smpsW, 200, 1, 5000));
  const acRunM = clampNum(specs.acRunM, 15, 0, 1000);
  const isMagneticFrame = Boolean(specs.isMagneticFrame);
  const magneticPillars = Math.max(0, Math.round(clampNum(specs.magneticPillars, totalModules * 4, 0, 800000)));
  const mounting = String(specs.mounting || 'WALL_MOUNT').toUpperCase();
  const preferSync = mounting === 'TRUSS_HANGING' || Boolean(specs.isRental);

  const ports8Bit = Math.max(1, Math.ceil(totalPixels / 650000));
  const eligible = eco.controllers.filter((c) => c.ports >= ports8Bit && c.maxPx >= totalPixels);
  const controller = eligible.find((c) => (preferSync ? c.series === 'sync' : true))
    || eligible[0]
    || eco.controllers[eco.controllers.length - 1];
  const exceedsSingle = totalPixels > controller.maxPx || ports8Bit > controller.ports;
  const controllerQty = exceedsSingle
    ? Math.max(Math.ceil(totalPixels / Math.max(1, controller.maxPx)), Math.ceil(ports8Bit / Math.max(1, controller.ports)))
    : 1;
  const controllerUtilPct = Math.min(100, Math.round((totalPixels / Math.max(1, controller.maxPx * controllerQty)) * 100));
  const needsFiber = acRunM > 75 || ports8Bit > 8;

  const rxSpec = eco.receivingCard;
  const rxColsGroups = Math.max(1, Math.ceil(totalResW / rxSpec.maxW));
  const rxRowsGroups = Math.max(1, Math.ceil(totalResH / rxSpec.maxH));
  const rxByCapacity = rxColsGroups * rxRowsGroups;
  const rxByHubPorts = Math.max(1, Math.ceil(totalModules / rxSpec.hub75Ports));
  let rxCardCount = Math.max(rxByCapacity, rxByHubPorts);
  if (!isMagneticFrame && totalCabinets > 0) {
    const cabResW = modsPerCabW * modResW;
    const cabResH = modsPerCabH * modResH;
    const cardsPerCab = Math.max(1, Math.ceil(cabResW / rxSpec.maxW) * Math.ceil(cabResH / rxSpec.maxH));
    rxCardCount = Math.max(rxCardCount, totalCabinets * cardsPerCab);
  }

  const longEthCount = Math.max(1, ports8Bit);
  const shortEthCount = Math.max(0, rxCardCount - longEthCount);
  const frcCount = totalModules;
  const peakDcWithHeadroomW = dcPeakW * 1.20;
  const smpsBomCount = Math.max(1, Math.ceil(peakDcWithHeadroomW / smpsW));

  const softwareStack = controller.series === 'async'
    ? [...eco.software, eco.asyncSoftware]
    : [...eco.software];

  return {
    brandKey,
    brandLabel: eco.label,
    controller,
    controllerQty,
    controllerUtilPct,
    exceedsSingleController: exceedsSingle,
    rxCard: rxSpec,
    rxCardCount,
    longEthCount,
    shortEthCount,
    frcCount,
    magneticPillarsCount: isMagneticFrame ? magneticPillars : 0,
    smpsBomCount,
    peakDcWithHeadroomKw: Number((peakDcWithHeadroomW / 1000).toFixed(2)),
    softwareStack,
    bomItems: [
      { key: 'long_eth', icon: 'cable', label: 'Long Ethernet Cables', qty: longEthCount, note: needsFiber ? 'Fiber + Cat6 main runs' : 'Controller → screen data runs' },
      { key: 'short_eth', icon: 'link', label: 'Short Ethernet Jumpers', qty: shortEthCount, note: 'Receiving card inter-connects' },
      { key: 'frc', icon: 'ribbon', label: 'Flat Ribbon Cables (FRC)', qty: frcCount, note: '1 × total modules (HUB75)' },
      ...(isMagneticFrame
        ? [{ key: 'magnets', icon: 'magnet', label: 'Magnetic Pillars', qty: magneticPillars, note: '4 × total modules (M4/M6)' }]
        : []),
      { key: 'smps_bom', icon: 'bolt', label: 'SMPS Power Supplies', qty: smpsBomCount, note: `${(peakDcWithHeadroomW / 1000).toFixed(1)} kW w/ +20% headroom (${Math.round(smpsW)}W)` },
    ],
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse(req, { ok: false, error: 'Server configuration incomplete' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse(req, { ok: false, error: 'Authentication required' }, 401);
  }

  // 1. Verify caller JWT using user-scoped client
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResponse(req, { ok: false, error: 'Invalid or expired session' }, 401);
  }
  const caller = userData.user;

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, { ok: false, error: 'Invalid JSON payload' }, 400);
  }

  const action = String(body.action || 'calculate').trim().toLowerCase();
  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  // 2. Load authoritative profile & monthly usage on the server
  const { data: profileRow } = await adminClient
    .from('profiles')
    .select('plan_tier, subscription_status, expires_at, role, is_admin')
    .eq('id', caller.id)
    .maybeSingle();

  const access = evaluateProfileAccess(profileRow, caller.email);
  const { startIso, endIso } = getUtcMonthBounds();
  const { count: monthCount, error: countErr } = await adminClient
    .from('client_pdf_exports')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', caller.id)
    .gte('created_at', startIso)
    .lt('created_at', endIso);

  if (countErr) {
    return jsonResponse(req, { ok: false, error: 'Could not verify monthly quota' }, 500);
  }

  const used = Math.max(0, Number(monthCount || 0));
  const limit = access.hasFullAccess ? null : (access.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0);
  const remaining = limit === null ? null : Math.max(0, limit - used);
  const quotaAllowed = access.hasFullAccess ? true : (access.isPro && used < PRO_MONTHLY_QUOTE_LIMIT);

  const entitlements = {
    ...access,
    monthlyQuoteLimit: limit,
    monthlyQuoteUsed: used,
    monthlyQuoteRemaining: remaining,
    quotaAllowed,
    periodStart: startIso,
    periodEnd: endIso,
  };

  if (action === 'entitlements') {
    return jsonResponse(req, { ok: true, entitlements });
  }

  if (action === 'rate_presets') {
    if (!access.hasFullAccess) {
      return jsonResponse(
        req,
        { ok: false, code: 'ENTERPRISE_REQUIRED', error: 'Team rate-card presets require Enterprise or Admin access.' },
        403,
      );
    }
    const { data: rows, error: rcErr } = await adminClient
      .from('wallpro_rate_cards')
      .select('id, label, margin_pct, structure_per_sqft_inr, install_inr, gst_pct')
      .order('sort_order', { ascending: true });
    if (rcErr) {
      return jsonResponse(req, { ok: false, error: 'Could not load rate presets' }, 500);
    }
    const presets = (rows || []).map((r) => ({
      id: r.id,
      label: r.label,
      marginPct: Number(r.margin_pct),
      structurePerSqFtInr: Number(r.structure_per_sqft_inr),
      installInr: Number(r.install_inr),
      gstPct: Number(r.gst_pct),
    }));
    return jsonResponse(req, { ok: true, presets, entitlements });
  }

  if (!access.isPro) {
    return jsonResponse(
      req,
      { ok: false, code: 'PLAN_REQUIRED', error: 'Active Pro or Enterprise plan required.' },
      403,
    );
  }

  async function lookupPitchRate(pitchMm: number, envRaw: unknown): Promise<number> {
    const env = String(envRaw || 'OUTDOOR').toUpperCase() === 'INDOOR' ? 'INDOOR' : 'OUTDOOR';
    const { data: rateRows } = await adminClient
      .from('wallpro_pitch_rates')
      .select('max_pitch_mm, cost_per_sqft_inr')
      .eq('env', env)
      .order('max_pitch_mm', { ascending: true });
    if (Array.isArray(rateRows) && rateRows.length > 0) {
      const match = rateRows.find((r) => pitchMm <= Number(r.max_pitch_mm)) || rateRows[rateRows.length - 1];
      return Number(match.cost_per_sqft_inr);
    }
    return fallbackPitchRate(pitchMm, env);
  }

  if (action === 'suggest_rate') {
    const pitchMm = clampNum(body.pitchMm, 4.0, 0.5, 50);
    const costPerSqFtInr = await lookupPitchRate(pitchMm, body.env);
    return jsonResponse(req, { ok: true, costPerSqFtInr, entitlements });
  }

  if (action !== 'calculate') {
    return jsonResponse(req, { ok: false, error: `Unknown action: ${action}` }, 400);
  }

  // Enforce Enterprise/Admin gating on 3D, Studio, Structural 3D & 2-Page PDF requests
  const sourceTab = String(body.sourceTab || 'calc').trim().toLowerCase();
  const include3dViews = Boolean(body.include3dViews);
  const includeStructural3d = Boolean(body.includeStructural3d);
  const requestedFeature = String(body.requireFeature || '').trim().toLowerCase();

  if (
    !access.hasFullAccess &&
    (include3dViews || includeStructural3d || sourceTab === 'view3d' || sourceTab === 'studio'
      || ['view3d', 'studio', 'structural3d', 'pdf_3d'].includes(requestedFeature))
  ) {
    return jsonResponse(
      req,
      {
        ok: false,
        code: 'ENTERPRISE_REQUIRED',
        error: '3D View, Studio, Structural 3D & 2-Page PDF (w/ 3D) require Enterprise or Admin access.',
        entitlements,
      },
      403,
    );
  }

  // Enforce strict 20/month Pro quota when exporting or saving a quotation
  const forExport = Boolean(body.forExport);
  if (forExport && !access.hasFullAccess && !quotaAllowed) {
    return jsonResponse(
      req,
      {
        ok: false,
        code: 'QUOTA_EXCEEDED',
        used,
        limit: PRO_MONTHLY_QUOTE_LIMIT,
        remaining: 0,
        error: `Monthly Pro limit reached (${PRO_MONTHLY_QUOTE_LIMIT}/${PRO_MONTHLY_QUOTE_LIMIT} quotations). Upgrade to Enterprise for unlimited access.`,
        entitlements,
      },
      429,
    );
  }

  const pricing = (body.pricing && typeof body.pricing === 'object' ? body.pricing : {}) as Record<string, unknown>;
  const specs = (body.specs && typeof body.specs === 'object' ? body.specs : {}) as Record<string, unknown>;
  const env = String(specs.env || 'OUTDOOR').toUpperCase() === 'INDOOR' ? 'INDOOR' : 'OUTDOOR';
  const pitchMm = clampNum(specs.pitchMm, 4.0, 0.5, 50);
  const areaFt2 = Math.max(1.0, clampNum(specs.areaSqFt, 100, 1, 50000));
  const currency = String(pricing.currency || 'INR').toUpperCase() === 'USD' ? 'USD' : 'INR';
  const divisor = currency === 'USD' ? 84.0 : 1.0;

  let baseCostPerSqFt = await lookupPitchRate(pitchMm, env);
  if (pricing.costPerSqFtInr !== undefined && Number(pricing.costPerSqFtInr) > 0) {
    baseCostPerSqFt = clampNum(pricing.costPerSqFtInr, baseCostPerSqFt, 0, 100000);
  }

  let structRate = clampNum(pricing.structurePerSqFtInr, 650, 0, 50000);
  let procInr = clampNum(pricing.processorInr, 55000, 0, 5000000);
  let instInr = clampNum(pricing.installInr, 25000, 0, 5000000);
  let sprInr = clampNum(pricing.sparesInr, 18000, 0, 5000000);
  let marginPct = clampNum(pricing.marginPct, 22, 0, 150);
  let gstPct = clampNum(pricing.gstPct, 18, 0, 28);

  // Optional Enterprise server-side rate-card preset lookup
  const presetId = String(body.presetId || '').trim();
  if (presetId) {
    if (!access.hasFullAccess) {
      return jsonResponse(
        req,
        { ok: false, code: 'ENTERPRISE_REQUIRED', error: 'Rate-card presets require Enterprise or Admin access.' },
        403,
      );
    }
    const { data: presetRow } = await adminClient
      .from('wallpro_rate_cards')
      .select('margin_pct, structure_per_sqft_inr, install_inr, gst_pct')
      .eq('id', presetId)
      .maybeSingle();
    if (presetRow) {
      marginPct = Number(presetRow.margin_pct);
      structRate = Number(presetRow.structure_per_sqft_inr);
      instInr = Number(presetRow.install_inr);
      gstPct = Number(presetRow.gst_pct);
    }
  }

  const hwInr = areaFt2 * baseCostPerSqFt;
  const structInr = areaFt2 * structRate;
  const internalInr = hwInr + structInr + procInr + instInr + sprInr;
  const marginInr = internalInr * (marginPct / 100);
  const subtotalInr = internalInr + marginInr;
  const gstInr = subtotalInr * (gstPct / 100);
  const grandInr = subtotalInr + gstInr;

  const isInternalView = Boolean(pricing.isInternalView);
  const revealInternal = isInternalView && access.hasFullAccess;

  const quote = {
    currency,
    isInternalView: revealInternal,
    hw: hwInr / divisor,
    struct: structInr / divisor,
    proc: procInr / divisor,
    inst: instInr / divisor,
    spr: sprInr / divisor,
    internalTotal: revealInternal ? internalInr / divisor : 0,
    marginPct: revealInternal ? marginPct : 0,
    margin: revealInternal ? marginInr / divisor : 0,
    subtotal: subtotalInr / divisor,
    gstPct,
    gst: gstInr / divisor,
    grandTotal: grandInr / divisor,
    ratePerSqFt: subtotalInr / divisor / areaFt2,
    serverVerified: true,
    costPerSqFtInr: baseCostPerSqFt,
  };

  const bom = computeServerBom(specs);

  return jsonResponse(req, {
    ok: true,
    quote,
    bom,
    entitlements,
    quota: {
      used,
      limit,
      remaining,
      unlimited: access.hasFullAccess,
      allowed: quotaAllowed,
    },
  });
});
