// LED WallPro — Standalone Static Web / PWA Application (Zero-Bundler ES Module)

import {
  AC_SUPPLIES,
  DEFAULT_BRAND,
  FAULT_CHECKLIST,
  INSTALL_GUIDE_SECTIONS,
  LENGTH_UNITS,
  MOUNTING_TYPES,
  PIXEL_PITCHES,
  RX_LED_PATTERNS,
  SMPS_UNITS,
  SPARES_PRESETS,
} from './data.js';
import {
  buildWhatsAppSummary,
  calculateQuote,
  calculateWall,
  convertLength,
  esc,
  f0,
  f1,
  f2,
  formatMoney,
  getDisplayBrandName,
  suggestCostPerSqFtInr,
} from './engine.js';
import { mount3DViewport, renderSnapshotDataUrl } from './viewer3d.js';
import {
  calculateQuoteOnServer,
  checkCurrentAuthUser,
  clearCachedPlanState,
  consumeQuotationCredit,
  deleteSavedProject,
  fetchEnterpriseRatePresets,
  fetchMonthlyQuoteUsage,
  fetchQuotationQuota,
  fetchServerEntitlements,
  fetchUserProfile,
  formatExpiryDate,
  formatQuotaDeniedMessage,
  getAuthDiagnostics,
  getEntitlements,
  initAuthListener,
  installDefaultRazorpayHook,
  listSavedProjects,
  PRO_MONTHLY_QUOTE_LIMIT,
  PRO_PRICING,
  refreshAuthSession,
  sanitizeLogoUrl,
  saveProjectToCloud,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  suggestRateOnServer,
  updateWhiteLabelProfile,
  verifyFeatureAccessOnServer,
} from './auth.js';
import {
  getLockedWatermarkPageDataUrl,
  LOCKED_CMS_WATERMARK,
  renderFlattenedQuotePdfBlob,
  renderFlattenedStudioPdfBlob,
} from './pdf-export.js';
import {
  mountStructural3DViewer,
  renderStructuralSnapshotDataUrl,
} from './structural-viewer3d.js';
import {
  archiveAndNotifyClientPdf,
  createSignedPdfUrl,
  isArchiveAdmin,
  listArchivedPdfExports,
} from './pdf-archive.js';
import {
  buildStudioPrintHtml,
  closeStudioMatrixModal,
  computeStudioSnapshot,
  DEFAULT_STUDIO_STATE,
  destroyStudioCanvases,
  renderStudioTab,
} from './studio-ui.js';
import { buildStudioExportJson } from './studio-catalog.js';
import { normalizeUnifiedBuilderState } from './wall-builder-engine.js';
import {
  buildBomCsv,
  buildRoomConfigPayload,
  saveRoomConfig,
} from './room-configs.js';

const STORAGE_KEY = 'led_wallpro_pwa_v1';

// Runtime-only auth & subscription state (never cached in localStorage so Pro/Admin cannot be spoofed)
const authState = {
  user: null,
  profile: null,
  quota: null,
  serverEnt: null,
  ratePresets: [],
  serverQuote: null,
  savedProjects: [],
  authMode: 'signin',
  selectedPlan: 'yearly',
  activeTeamPreset: '',
  monthlyQuota: {
    used: 0,
    limit: null,
    remaining: null,
    unlimited: false,
    allowed: true,
    source: 'init',
    loaded: false,
  },
};

function getEnt() {
  return getEntitlements(authState.profile, authState.serverEnt, authState.quota);
}

function getUiPlanMode(ent = getEnt()) {
  if (ent?.hasFullAccess || ent?.isAdmin || ent?.isEnterprise) return 'admin';
  if (ent?.isStrictPro) return 'pro';
  return 'free';
}

function buildServerCalcPayload(r, { forExport = false, requireFeature = '', presetId = '' } = {}) {
  const ent = getEnt();
  const include3d = ent.hasFullAccess && Boolean(state.pricing.include3dViews);
  const includeStruct = ent.hasFullAccess && (state.pricing.includeStructural3d !== false);
  return {
    forExport,
    sourceTab: state.activeTab || 'calc',
    requireFeature,
    include3dViews: include3d,
    includeStructural3d: includeStruct,
    presetId,
    pricing: {
      currency: state.pricing.currency,
      isInternalView: Boolean(state.pricing.isInternalView),
      costPerSqFtInr: Number(state.pricing.costPerSqFtInr) || 0,
      structurePerSqFtInr: Number(state.pricing.structurePerSqFtInr) || 0,
      processorInr: Number(state.pricing.processorInr) || 0,
      installInr: Number(state.pricing.installInr) || 0,
      sparesInr: Number(state.pricing.sparesInr) || 0,
      marginPct: Number(state.pricing.marginPct) || 0,
      gstPct: Number(state.pricing.gstPct) || 18,
    },
    specs: {
      env: r.env,
      pitchMm: r.pitch?.pitchMm || 4.0,
      areaSqFt: r.areaSqFt,
      totalResW: r.totalResW,
      totalResH: r.totalResH,
      totalPixels: r.totalPixels,
      totalModules: r.totalModules,
      totalCabinets: r.isMagneticFrame ? 0 : (r.cabinet?.totalCabinets || 0),
      modsPerCabW: r.cabinet?.modsPerCabW || 1,
      modsPerCabH: r.cabinet?.modsPerCabH || 1,
      modResW: r.modResW || 64,
      modResH: r.modResH || 64,
      dcPeakW: (r.peakKw || 0) * 1000,
      smpsW: r.smps?.w || 200,
      acRunM: Number(state.input?.acRunM) || 15,
      isMagneticFrame: Boolean(r.isMagneticFrame),
      magneticPillars: r.magneticPillars || 0,
      mounting: state.input?.mounting || 'WALL_MOUNT',
      controllerBrand: state.input?.controllerBrand || 'NOVASTAR',
      isRental: Boolean(r.pitch?.rental),
    },
  };
}

async function applyServerEntitlements() {
  if (!authState.user?.id) {
    authState.serverEnt = null;
    authState.quota = null;
    authState.ratePresets = [];
    syncQuotaReadouts();
    syncEntitlementDebugObject();
    return null;
  }
  const [{ entitlements }, { quota }] = await Promise.all([
    fetchServerEntitlements(authState.user.id),
    fetchQuotationQuota(),
  ]);
  if (entitlements) authState.serverEnt = entitlements;
  if (quota) authState.quota = quota;

  const resolved = getEnt();
  authState.monthlyQuota = {
    used: resolved.monthlyQuoteUsed,
    limit: resolved.monthlyQuoteLimit,
    remaining: resolved.monthlyQuoteRemaining,
    unlimited: resolved.isUnlimited,
    allowed: resolved.quotaAllowed,
    source: quota ? 'get_quotation_quota' : (entitlements ? 'server_entitlements' : 'profile'),
    loaded: true,
  };
  if (resolved.hasFullAccess) {
    const { presets } = await fetchEnterpriseRatePresets();
    authState.ratePresets = Array.isArray(presets) ? presets : [];
  } else {
    authState.ratePresets = [];
  }
  syncQuotaReadouts();
  syncEntitlementDebugObject();
  return authState.serverEnt;
}

async function requestServerQuoteAndGate(r, { forExport = false, requireFeature = '', presetId = '', actionLabel = 'Export PDF Quotation' } = {}) {
  const ent = getEnt();
  if (!authState.user?.id || !ent.isPro) {
    openUpgradeModal(actionLabel);
    return null;
  }
  const res = await calculateQuoteOnServer(buildServerCalcPayload(r, { forExport, requireFeature, presetId }));
  if (res.entitlements) {
    authState.serverEnt = res.entitlements;
    authState.monthlyQuota = {
      used: res.entitlements.monthlyQuoteUsed,
      limit: res.entitlements.monthlyQuoteLimit,
      remaining: res.entitlements.monthlyQuoteRemaining,
      unlimited: res.entitlements.isUnlimited,
      allowed: res.entitlements.quotaAllowed,
      source: 'calculate_quote',
      loaded: true,
    };
    syncEntitlementUI();
  }
  if (!res.ok) {
    if (res.code === 'QUOTA_EXCEEDED' || res.status === 429) {
      closeExportModal();
      const qData = {
        plan: res.quota?.plan ?? res.entitlements?.planTier ?? getEnt().planTier,
        remaining: res.quota?.remaining ?? res.entitlements?.monthlyQuoteRemaining ?? null,
        reason: res.error,
      };
      const msg = formatQuotaDeniedMessage(qData, 'Upgrade to Pro to export or save quotations.');
      openUpgradeModal(msg);
      showToast(msg);
      return null;
    }
    if (res.code === 'ENTERPRISE_REQUIRED' || res.code === 'PLAN_REQUIRED' || res.status === 403) {
      closeExportModal();
      openUpgradeModal(res.error || 'Upgrade to Pro to export or save quotations.');
      return null;
    }
    showToast(res.error || 'Server pricing verification failed — please retry online.');
    return null;
  }
  authState.serverQuote = res.quote;
  if (res.quote?.serverVerified && res.bom) {
    r.projectSolution = { ...(r.projectSolution || {}), ...res.bom };
  }
  return res;
}

async function syncSuggestedRateFromServer(pitchMm, env) {
  if (!authState.user?.id || !getEnt().isPro) return;
  const { costPerSqFtInr } = await suggestRateOnServer(pitchMm, env);
  if (costPerSqFtInr && costPerSqFtInr > 0) {
    state.pricing.costPerSqFtInr = costPerSqFtInr;
    saveState();
    const inp = document.getElementById('inp-cost-sqft');
    if (inp) inp.value = String(costPerSqFtInr);
    updateCalcLiveOutputs();
  }
}

function getEffectivePdfState() {
  const ent = getEnt();
  return {
    ...state,
    pricing: {
      ...state.pricing,
      include3dViews: ent.hasFullAccess ? Boolean(state.pricing.include3dViews) : false,
      includeStructural3d: ent.hasFullAccess ? (state.pricing.includeStructural3d !== false) : false,
    },
  };
}

function renderQuotaMeterHtml() {
  const ent = getEnt();
  if (!authState.user?.id || !ent.isPro) return '';
  if (ent.hasFullAccess) {
    return `
      <div class="quota-meter-row">
        <strong>Enterprise • Unlimited Quotations</strong>
        <span class="badge green">ENTERPRISE</span>
      </div>
      <div class="quota-meter-sub">Full access to 3D View, Studio, Structural 3D &amp; multi-page PDF exports.</div>
    `;
  }
  const q = authState.quota || authState.monthlyQuota || {};
  const limit = PRO_MONTHLY_QUOTE_LIMIT;
  const used = Math.max(0, Number(q.used ?? authState.monthlyQuota?.used ?? 0));
  const remaining = Math.max(0, limit - used);
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const stateLabel = used >= limit ? 'LIMIT REACHED' : `${remaining} LEFT`;
  const badgeCls = used >= limit ? 'red' : used >= Math.floor(limit * 0.8) ? 'amber' : 'green';
  return `
    <div class="quota-meter-row">
      <strong>Monthly Quota: <span class="mono">${used} / ${limit}</span> used this month</strong>
      <span class="badge ${badgeCls}">${stateLabel}</span>
    </div>
    <div class="quota-meter-bar" aria-hidden="true"><div class="quota-meter-fill" style="width:${pct}%;"></div></div>
    <div class="quota-meter-row">
      <span class="quota-meter-sub">${used >= limit ? 'Monthly Pro cap reached. Upgrade to Enterprise for unlimited exports.' : 'Standard watermarked PDF exports.'}</span>
      <button type="button" class="quota-upgrade-link" data-upgrade-enterprise="1">Upgrade to Enterprise</button>
    </div>
  `;
}

function syncQuotaReadouts() {
  const ent = getEnt();
  const q = authState.quota || authState.monthlyQuota || {};
  const limit = PRO_MONTHLY_QUOTE_LIMIT;
  const used = Math.max(0, Number(q.used ?? authState.monthlyQuota?.used ?? 0));
  const toneClass = ent.hasFullAccess
    ? 'unlimited'
    : (used >= limit ? 'limit' : used >= Math.floor(limit * 0.8) ? 'warn' : '');
  const html = renderQuotaMeterHtml();
  const show = Boolean(html);

  ['calc-quota-banner', 'exp-quota-banner'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `quota-meter ${toneClass} ${show ? '' : 'hidden'}`.trim();
    el.innerHTML = html;
    el.querySelectorAll('[data-upgrade-enterprise]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeExportModal();
        openUpgradeModal('Unlimited Quotations, 3D View, Studio & Structural 3D');
      });
    });
  });
  syncExportPopoverContext();
}

async function refreshMonthlyQuota() {
  const ent = getEnt();
  if (!authState.user?.id || !ent.isPro) {
    authState.quota = null;
    authState.monthlyQuota = {
      used: 0,
      limit: 0,
      remaining: 0,
      unlimited: false,
      allowed: false,
      source: 'unauth_or_free',
      loaded: true,
    };
    syncQuotaReadouts();
    syncEntitlementDebugObject();
    return authState.monthlyQuota;
  }
  const { quota } = await fetchQuotationQuota();
  if (quota) {
    authState.quota = quota;
    const resolved = getEnt();
    authState.monthlyQuota = {
      used: resolved.monthlyQuoteUsed,
      limit: resolved.isUnlimited ? null : PRO_MONTHLY_QUOTE_LIMIT,
      remaining: resolved.isUnlimited ? null : Math.max(0, PRO_MONTHLY_QUOTE_LIMIT - resolved.monthlyQuoteUsed),
      unlimited: resolved.isUnlimited,
      allowed: resolved.quotaAllowed,
      source: 'get_quotation_quota',
      loaded: true,
    };
    syncQuotaReadouts();
    syncEntitlementDebugObject();
    return authState.monthlyQuota;
  }
  const usage = await fetchMonthlyQuoteUsage(authState.user.id, ent);
  const used = Math.max(0, Number(usage.used || 0));
  const limit = usage.unlimited ? null : PRO_MONTHLY_QUOTE_LIMIT;
  authState.monthlyQuota = {
    ...usage,
    used,
    limit,
    remaining: usage.unlimited ? null : Math.max(0, PRO_MONTHLY_QUOTE_LIMIT - used),
    loaded: true,
  };
  syncQuotaReadouts();
  syncEntitlementDebugObject();
  return authState.monthlyQuota;
}

async function ensureQuoteQuotaAvailable(actionLabel = 'Export PDF Quotation') {
  const ent = getEnt();
  if (!ent.isPro) {
    openUpgradeModal(actionLabel);
    return false;
  }
  if (ent.hasFullAccess) return true;
  if (!authState.user?.id) {
    openAuthModal('signin');
    return false;
  }
  const usage = await refreshMonthlyQuota();
  const resolvedPlan = String(authState.quota?.plan ?? usage.plan ?? ent.planTier ?? '').trim().toLowerCase();
  const limit = Number(usage.limit || PRO_MONTHLY_QUOTE_LIMIT);
  const used = Math.max(0, Number(usage.used || 0));
  const remaining = usage.remaining != null ? Number(usage.remaining) : (resolvedPlan === 'pro' ? Math.max(0, limit - used) : null);
  if (!usage.allowed || (resolvedPlan === 'pro' && remaining === 0)) {
    closeExportModal();
    const msg = formatQuotaDeniedMessage({
      plan: resolvedPlan,
      remaining,
      reason: authState.quota?.reason || usage.reason || 'Upgrade to Pro to export or save quotations.',
    });
    openUpgradeModal(msg);
    showToast(msg);
    return false;
  }
  return true;
}

function getEffectiveBrand() {
  const ent = getEnt();
  if (ent.isPro && authState.profile) {
    const remoteLogo = sanitizeLogoUrl(authState.profile.logo_url);
    const localLogo = state.brand.logoDataUrl && state.brand.logoDataUrl.startsWith('data:image/')
      ? state.brand.logoDataUrl
      : '';
    return {
      ...state.brand,
      displayName: authState.profile.company_name || 'Connect Media Solutions',
      gstin: authState.profile.company_gst || state.brand.gstin,
      logoSrc: remoteLogo || localLogo || './icons/cms-logo.png',
      isCloudWhiteLabel: Boolean(authState.profile.company_name || authState.profile.company_gst || remoteLogo),
    };
  }
  const localLogo = state.brand.logoDataUrl && state.brand.logoDataUrl.startsWith('data:image/')
    ? state.brand.logoDataUrl
    : '';
  return {
    ...state.brand,
    displayName: getDisplayBrandName(state.brand) || 'Connect Media Solutions',
    gstin: state.brand.gstin,
    logoSrc: localLogo || './icons/cms-logo.png',
    isCloudWhiteLabel: false,
  };
}

const DEFAULT_STATE = {
  theme: 'dark',
  activeTab: 'calc',
  pixelFilter: 'ALL',
  input: {
    buildName: 'Main LED Display',
    env: 'OUTDOOR',
    mounting: 'WALL_MOUNT',
    structureOverrideId: '',
    controllerBrand: 'NOVASTAR',
    unit: 'ft',
    width: 12,
    height: 8,
    pitchId: 'p4_out',
    useCustomModule: false,
    customModW: 320,
    customModH: 160,
    customResW: 80,
    customResH: 40,
    customModWPower: 40,
    customModVolt: 5.0,
    smpsId: 'smps_5v_60a',
    acSupply: 'three_400',
    acRunM: 25,
    ambientC: 36,
    humidity: 65,
    isCoastal: false,
    isMonsoon: true,
    dailyHours: 10,
    tariffInr: 8.5,
    groundClearanceFt: 12,
  },
  spares: {
    preset: 'STANDARD',
    manual: false,
    modules: 6,
    smps: 2,
    rx: 1,
    hub75: 6,
    cat6: 3,
    kits: 1,
  },
  pricing: {
    clientName: 'Client Proposal',
    quoteRef: 'CMS-LED-2026-01',
    currency: 'INR',
    isInternalView: false,
    include3dViews: false,
    includeStructural3d: true,
    costPerSqFtInr: 0,
    structurePerSqFtInr: 0,
    processorInr: 0,
    installInr: 0,
    sparesInr: 0,
    marginPct: 0,
    gstPct: 18,
    validityDays: 15,
  },
  brand: { ...DEFAULT_BRAND },
  view3d: {
    subject: 'FULL_WALL',
    pattern: 'SHOWREEL',
    yaw: -32,
    pitch: 16,
    zoom: 1.0,
    showGrid: true,
    exploded: false,
    autoRotate: false,
    forceFallback: false,
  },
  studio: structuredClone(DEFAULT_STUDIO_STATE),
  diagChecked: {},
  guideChecked: {},
};

let state = loadState();
let deferredInstallPrompt = null;
let toastTimer = null;
let unmount3D = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const mergedBrand = { ...DEFAULT_BRAND, ...(parsed.brand || {}) };
    if (String(mergedBrand.phone || '').includes('98XXX')) mergedBrand.phone = DEFAULT_BRAND.phone;
    if (mergedBrand.email === 'sales@connectmediasolutions.in') mergedBrand.email = DEFAULT_BRAND.email;
    if (mergedBrand.website === 'calc.connectmediasolutions.in') mergedBrand.website = DEFAULT_BRAND.website;
    if (!mergedBrand.gstin) mergedBrand.gstin = DEFAULT_BRAND.gstin;
    if (!mergedBrand.address) mergedBrand.address = DEFAULT_BRAND.address;
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      input: { ...DEFAULT_STATE.input, ...(parsed.input || {}) },
      spares: { ...DEFAULT_STATE.spares, ...(parsed.spares || {}) },
      pricing: { ...DEFAULT_STATE.pricing, ...(parsed.pricing || {}) },
      brand: mergedBrand,
      view3d: { ...DEFAULT_STATE.view3d, ...(parsed.view3d || {}) },
      studio: {
        ...structuredClone(DEFAULT_STUDIO_STATE),
        ...(parsed.studio || {}),
        matrixOpts: { ...DEFAULT_STUDIO_STATE.matrixOpts, ...(parsed.studio?.matrixOpts || {}) },
        curve: { ...DEFAULT_STUDIO_STATE.curve, ...(parsed.studio?.curve || {}) },
        room: { ...DEFAULT_STUDIO_STATE.room, ...(parsed.studio?.room || {}) },
        customCabinets: Array.isArray(parsed.studio?.customCabinets) ? parsed.studio.customCabinets : [],
        unifiedBuilder: normalizeUnifiedBuilderState(parsed.studio?.unifiedBuilder),
      },
      diagChecked: parsed.diagChecked || {},
      guideChecked: parsed.guideChecked || {},
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded (e.g. very large logo) — ignore gracefully
  }
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  const icon = document.getElementById('theme-icon');
  if (icon) icon.textContent = state.theme === 'dark' ? '☀️' : '🌙';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#0B0E14' : '#F2F5F9');
}

function applyHeaderBranding() {
  const nameEl = document.getElementById('header-brand-name');
  const logoEl = document.getElementById('header-logo');
  const eff = getEffectiveBrand();
  if (nameEl) nameEl.textContent = eff.displayName;
  if (logoEl) {
    logoEl.src = eff.logoSrc;
    logoEl.onerror = () => {
      if (logoEl.getAttribute('src') !== './icons/cms-logo.png') {
        logoEl.src = './icons/cms-logo.png';
      }
    };
  }
}

function syncEntitlementDebugObject() {
  if (typeof window === 'undefined') return;
  const ent = getEnt();
  const d = getAuthDiagnostics();
  window.__LED_ENTITLEMENT__ = {
    userId: authState.user?.id || d.userId || null,
    profile: authState.profile
      ? {
          plan: authState.profile.plan,
          plan_tier: authState.profile.plan_tier,
          is_admin: authState.profile.is_admin,
          subscription_status: authState.profile.subscription_status,
          expires_at: authState.profile.expires_at,
          raw_expires_at: authState.profile.raw_expires_at ?? authState.profile.expires_at,
        }
      : null,
    quota: authState.quota
      ? {
          plan: authState.quota.plan,
          is_admin: authState.quota.is_admin,
          unlimited: authState.quota.unlimited,
          used: authState.quota.used,
          limit: authState.quota.limit,
        }
      : null,
    isSubscriptionActive: ent.isSubscriptionActive,
    isPro: ent.isPro,
    isPaid: ent.isPro,
    isEnterprise: ent.isEnterprise,
    isAdmin: ent.isAdmin,
    hasFullAccess: ent.hasFullAccess,
    isStrictPro: ent.isStrictPro,
    canAccess3D: ent.canAccess3D,
    canAccessStudio: ent.canAccessStudio,
    canAccessStructural3D: ent.canAccessStructural3D,
    monthlyQuotaUsed: authState.monthlyQuota?.used ?? 0,
    monthlyQuotaLimit: ent.monthlyQuoteLimit,
    planTier: ent.planTier,
    uiPlanMode: getUiPlanMode(ent),
    profileStatus: d.profileStatus,
    quotaStatus: d.quotaStatus,
    getSessionStatus: d.getSessionStatus,
    getUserStatus: d.getUserStatus,
    error: d.profileError || d.getUserError || d.getSessionError || null,
    lastEvent: d.lastEvent,
    lastCheckedAt: d.lastCheckedAt,
    serverVerified: Boolean(ent.serverVerified),
    swCache: 'led-wallpro-v28',
  };
}

function syncEntitlementUI() {
  const ent = getEnt();
  syncEntitlementDebugObject();
  const authBtn = document.getElementById('auth-header-btn');
  const authLabel = document.getElementById('auth-header-label');
  const tierBadge = document.getElementById('auth-tier-badge');
  const exportLock = document.getElementById('export-lock-dot');
  const nav3dLock = document.getElementById('nav-3d-lock');
  const nav3dBtn = document.querySelector('.nav-btn[data-tab="view3d"]');
  const navStudioBtn = document.querySelector('.nav-btn[data-tab="studio"]');

  if (authBtn && authLabel && tierBadge) {
    authBtn.classList.toggle('signed-in', Boolean(authState.user));
    authBtn.classList.toggle('is-pro', ent.isPro && !ent.hasFullAccess);
    authBtn.classList.toggle('is-enterprise', ent.hasFullAccess);

    if (authState.user) {
      const shortUser = (authState.user.email || 'Account').split('@')[0].slice(0, 10);
      authLabel.textContent = shortUser;
      tierBadge.classList.remove('hidden');
      if (ent.hasFullAccess) {
        tierBadge.textContent = 'ENTERPRISE';
        tierBadge.className = 'tier-pill enterprise';
      } else if (ent.isPro) {
        tierBadge.textContent = 'PRO';
        tierBadge.className = 'tier-pill pro';
      } else {
        tierBadge.textContent = 'FREE';
        tierBadge.className = 'tier-pill';
      }
    } else {
      authLabel.textContent = 'Sign In';
      tierBadge.classList.add('hidden');
    }
  }

  // Hide 3D tab only when strictly 'pro' (is_admin === false). Studio tab is always visible for all plans.
  nav3dBtn?.classList.toggle('hidden', ent.isStrictPro);
  navStudioBtn?.classList.remove('hidden');

  exportLock?.classList.toggle('hidden', ent.isPro);
  nav3dLock?.classList.toggle('hidden', ent.hasFullAccess);
  document.getElementById('exp-pop-cloud-room')?.classList.toggle('hidden', !ent.hasFullAccess);
  document.getElementById('exp-3d-toggle-row')?.classList.toggle('hidden', !ent.hasFullAccess);
  document.getElementById('exp-download-3d')?.classList.toggle('hidden', !ent.hasFullAccess);

  const canViewArchive = isArchiveAdmin(authState.serverEnt, authState.profile, authState.quota);
  document.getElementById('exp-pop-archive')?.classList.toggle('hidden', !canViewArchive);
  document.getElementById('profile-pdf-archive-section')?.classList.toggle('hidden', !canViewArchive);
  applyHeaderBranding();
  syncInclude3dUI();
  syncQuotaReadouts();
  syncExportPopoverContext();
}

function switchTab(tabId, { silentRedirect = false } = {}) {
  closeExportPopover();
  const ent = getEnt();
  const uiMode = getUiPlanMode(ent);
  let targetTab = tabId || 'calc';
  if (targetTab === 'view3d' && ent.isStrictPro) {
    if (!silentRedirect) {
      openUpgradeModal('Interactive 3D View (Enterprise / Admin)');
    }
    targetTab = 'calc';
  }
  if (targetTab === 'studio' && uiMode !== 'admin' && state.studio?.subTab === 'matrix') {
    state.studio.subTab = 'catalog';
  }
  if (targetTab !== 'view3d' && unmount3D) {
    unmount3D();
    unmount3D = null;
  }
  if (targetTab !== 'studio') {
    destroyStudioCanvases();
  }
  state.activeTab = targetTab;
  saveState();
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${targetTab}`));
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === targetTab));
  renderActiveTab();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function applyStudioToQuote({ source, matrix, curve, room, unifiedSolved }) {
  if (source === 'catalog' && unifiedSolved) {
    state.input.unit = 'm';
    state.input.width = Number(Math.max(0.5, unifiedSolved.totals.pathLengthM).toFixed(2));
    state.input.height = Number(Math.max(0.5, unifiedSolved.wallHeightMm / 1000).toFixed(2));
    state.input.env = 'INDOOR';
    const closestPitch = PIXEL_PITCHES
      .filter((p) => p.env === 'INDOOR')
      .sort((a, b) => Math.abs(a.pitchMm - unifiedSolved.moduleSpec.pitchMm) - Math.abs(b.pitchMm - unifiedSolved.moduleSpec.pitchMm))[0];
    if (closestPitch) state.input.pitchId = closestPitch.id;
    state.input.useCustomModule = true;
    state.input.customModWmm = unifiedSolved.moduleSpec.wMm;
    state.input.customModHmm = unifiedSolved.moduleSpec.hMm;
    state.input.buildName = `${unifiedSolved.moduleSpec.isFlexible ? 'Flex' : 'Rigid'} ${unifiedSolved.segments.length}-Seg Wall (${unifiedSolved.totals.pathLengthM}m)`;
    state.spares.manual = true;
    state.spares.rx = Math.max(1, Math.ceil(unifiedSolved.totals.receivingCards * 0.05));
    showToast(`Applied ${unifiedSolved.segments.length}-segment wall (${unifiedSolved.totals.pathLengthM} m) to Quote / BOQ!`);
  } else if (source === 'room' && room) {
    const equivH = room.heightM;
    const equivW = Math.max(1, room.totalAreaSqM / Math.max(0.5, equivH));
    state.input.unit = 'm';
    state.input.width = Number(equivW.toFixed(2));
    state.input.height = Number(equivH.toFixed(2));
    state.input.controllerBrand = room.controllerBrand === 'HUIDU' ? 'HUIDU' : 'NOVASTAR';
    state.input.env = 'INDOOR';
    const closestPitch = PIXEL_PITCHES
      .filter((p) => p.env === 'INDOOR')
      .sort((a, b) => Math.abs(a.pitchMm - room.wallPitchMm) - Math.abs(b.pitchMm - room.wallPitchMm))[0];
    if (closestPitch) state.input.pitchId = closestPitch.id;
    state.input.useCustomModule = false;
    state.input.buildName = `${room.modeLabel} (${room.widthM}×${room.lengthM}×${room.heightM}m • ${room.totalCabinets} cabs)`;
    state.spares.manual = true;
    state.spares.rx = Math.max(2, Math.ceil(room.totalCabinets * 0.05));
    showToast(`Applied ${room.modeLabel} (${room.totalAreaSqM} m²) to Quote / BOQ!`);
  } else if (source === 'curve' && curve) {
    state.input.unit = 'm';
    state.input.width = Number(curve.actualArcM.toFixed(2));
    state.input.height = Number(Math.max(1.5, ((matrix?.totalHM || 3.0))).toFixed(2));
    state.input.env = curve.env === 'OUTDOOR' ? 'OUTDOOR' : 'INDOOR';
    state.input.controllerBrand = matrix?.controllerRec.ecoLabel === 'Huidu' ? 'HUIDU' : 'NOVASTAR';
    state.input.useCustomModule = false;
    state.input.buildName = `Curved ${curve.direction} ${curve.arcLengthM}m @ ${curve.totalAngleDeg}° (${curve.cabinet.sku})`;
    showToast(`Applied Curved ${curve.direction} (${curve.actualArcM} m arc) to Quote / BOQ!`);
  } else if (matrix) {
    state.input.unit = 'ft';
    state.input.width = Number(matrix.totalWFt.toFixed(2));
    state.input.height = Number(matrix.totalHFt.toFixed(2));
    state.input.controllerBrand = matrix.controllerRec.ecoLabel === 'Huidu' ? 'HUIDU' : 'NOVASTAR';
    state.input.env = matrix.primaryCabinet.env === 'INDOOR' ? 'INDOOR' : 'OUTDOOR';
    const closestPitch = PIXEL_PITCHES
      .filter((p) => p.env === state.input.env)
      .sort((a, b) => Math.abs(a.pitchMm - matrix.pitchMm) - Math.abs(b.pitchMm - matrix.pitchMm))[0];
    if (closestPitch) state.input.pitchId = closestPitch.id;
    state.input.useCustomModule = false;
    state.input.buildName = `${matrix.primaryCabinet.sku} ${matrix.fitMode === 'MIXED' ? 'Mixed' : 'Single'} Matrix`;
    if (matrix.totalCustomRateInr > 0 && matrix.areaSqFt > 0) {
      state.pricing.costPerSqFtInr = Math.round(matrix.totalCustomRateInr / matrix.areaSqFt);
    }
    if (matrix.spareCabinets > 0) {
      state.spares.manual = true;
      state.spares.modules = Math.max(2, matrix.spareModules);
    }
    showToast('Applied Studio Matrix specs to Quote / BOQ!');
  }
  saveState();
  switchTab('calc');
}

function renderActiveTab() {
  const report = calculateWall(state.input, state.spares);
  const quote = calculateQuote(report, state.pricing);
  renderPrintQuote(report, quote);

  if (state.activeTab === 'calc') renderCalcTab(report, quote);
  else if (state.activeTab === 'pixels') renderPixelsTab(report);
  else if (state.activeTab === 'view3d') render3DTab(report);
  else if (state.activeTab === 'studio') {
    renderStudioTab({
      container: document.getElementById('tab-studio'),
      studio: state.studio,
      onSave: saveState,
      onApplyToQuote: applyStudioToQuote,
      getEffectiveBrand,
      triggerDownload: triggerFileDownload,
      showToast,
      planMode: getUiPlanMode(getEnt()),
      onUpgradePrompt: openUpgradeModal,
    });
  }
  else if (state.activeTab === 'diagnose') renderDiagnoseTab();
  else if (state.activeTab === 'guide') renderGuideTab();
}

function updateCalcLiveOutputs() {
  const report = calculateWall(state.input, state.spares);
  const quote = calculateQuote(report, state.pricing);
  const out = document.getElementById('calc-live-outputs');
  if (out) out.innerHTML = buildCalcOutputsHtml(report, quote);
  const qOut = document.getElementById('quote-live-summary');
  if (qOut) qOut.innerHTML = buildQuoteSummaryHtml(report, quote);
  const spOut = document.getElementById('spares-live-list');
  if (spOut) spOut.innerHTML = buildSparesListHtml(report);
  bindDynamicOutputEvents(report, quote);
  renderPrintQuote(report, quote);
}

function buildCabinetGridSvg(cols, rows, maxWidth = 176, maxHeight = 176, cellWmm = 320, cellHmm = 160, showCaption = false) {
  const c = Math.max(1, Math.round(Number(cols) || 1));
  const r = Math.max(1, Math.round(Number(rows) || 1));
  const cwMm = Math.max(1, Number(cellWmm) || 320);
  const chMm = Math.max(1, Number(cellHmm) || 160);
  const wallAspect = (c * cwMm) / Math.max(1, r * chMm);

  let width = maxWidth;
  let height = width / wallAspect;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * wallAspect;
  }
  width = Math.max(24, width);
  height = Math.max(24, height);

  const cw = width / c;
  const ch = height / r;
  const minCell = Math.min(cw, ch);
  const gap = minCell >= 10 ? 0.9 : minCell >= 5 ? 0.5 : 0.25;
  const sw = minCell >= 10 ? 0.9 : minCell >= 5 ? 0.55 : 0.35;
  const rx = minCell >= 10 ? 1.5 : minCell >= 5 ? 0.6 : 0;

  // Build crisp exact module grid — zero hardcoded row/column caps
  let rects = `<rect x="0" y="0" width="${width.toFixed(1)}" height="${height.toFixed(1)}" fill="rgba(11,17,30,0.92)" stroke="#00D1FF" stroke-width="0.9"/>`;
  for (let row = 0; row < r; row++) {
    const y = (row * ch + gap * 0.5).toFixed(2);
    const h = Math.max(0.4, ch - gap).toFixed(2);
    for (let col = 0; col < c; col++) {
      const x = (col * cw + gap * 0.5).toFixed(2);
      const w = Math.max(0.4, cw - gap).toFixed(2);
      rects += `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx > 0 ? ` rx="${rx}"` : ''} fill="rgba(0,209,255,0.18)" stroke="#00D1FF" stroke-width="${sw}"/>`;
    }
  }
  const svg = `<svg width="${width.toFixed(0)}" height="${height.toFixed(0)}" viewBox="0 0 ${width.toFixed(1)} ${height.toFixed(1)}" role="img" aria-label="Grid matrix ${c} columns by ${r} rows (${c * r} total)">${rects}</svg>`;
  if (!showCaption) return svg;
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;">${svg}<span class="mono" style="font-size:10px;color:var(--text-muted);">${c}×${r} = ${c * r}</span></div>`;
}

function buildQrSvg(text, size = 68) {
  // Deterministic decorative matrix pattern keyed to brand portal string (placeholder QR block)
  const cells = 11;
  const step = size / cells;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const drawFinder = (gx, gy) =>
    `<rect x="${gx * step}" y="${gy * step}" width="${3 * step}" height="${3 * step}" fill="#0B111E"/>` +
    `<rect x="${(gx + 0.5) * step}" y="${(gy + 0.5) * step}" width="${2 * step}" height="${2 * step}" fill="#FFFFFF"/>` +
    `<rect x="${(gx + 1) * step}" y="${(gy + 1) * step}" width="${step}" height="${step}" fill="#0B111E"/>`;

  let body = drawFinder(0, 0) + drawFinder(cells - 3, 0) + drawFinder(0, cells - 3);
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const inFinder = (x < 4 && y < 4) || (x >= cells - 4 && y < 4) || (x < 4 && y >= cells - 4);
      if (inFinder) continue;
      hash = Math.imul(hash ^ (x * 31 + y * 17), 16777619);
      if ((hash >>> 0) % 2 === 0) {
        body += `<rect x="${(x * step).toFixed(1)}" y="${(y * step).toFixed(1)}" width="${step.toFixed(1)}" height="${step.toFixed(1)}" fill="#0B111E"/>`;
      }
    }
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="Portal QR code">${body}</svg>`;
}

// ── CALC TAB ────────────────────────────────────────────────────────────────
function renderCalcTab(report, quote) {
  const el = document.getElementById('tab-calc');
  const envPitches = PIXEL_PITCHES.filter((p) => p.env === state.input.env);
  const effBrand = getEffectiveBrand();
  const displayBrand = effBrand.displayName;
  const ent = getEnt();

  el.innerHTML = `
    <div id="calc-live-outputs" style="display:flex;flex-direction:column;gap:14px;">
      ${buildCalcOutputsHtml(report, quote)}
    </div>

    <!-- INPUTS -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Wall Parameters</h2>
          <p class="card-sub">Switch units (FT / M / IN / MM) — dimensions auto-convert</p>
        </div>
        <span class="badge">${state.input.env}</span>
      </div>

      <div class="field">
        <label for="inp-build-name">Project / Site Name</label>
        <input id="inp-build-name" type="text" value="${esc(state.input.buildName)}" placeholder="e.g. City Mall Facade" />
      </div>

      <div class="segmented" role="group" aria-label="Environment">
        <button type="button" data-env="INDOOR" class="${state.input.env === 'INDOOR' ? 'active' : ''}">Indoor</button>
        <button type="button" data-env="OUTDOOR" class="${state.input.env === 'OUTDOOR' ? 'active' : ''}">Outdoor</button>
      </div>

      <div class="chip-row" role="group" aria-label="Mounting Structure">
        ${MOUNTING_TYPES.map((m) => `<button type="button" class="chip ${state.input.mounting === m.key ? 'active' : ''}" data-mount="${m.key}">${esc(m.label)}</button>`).join('')}
      </div>

      <div class="segmented" role="group" aria-label="Length Unit">
        ${Object.values(LENGTH_UNITS).map((u) => `<button type="button" data-unit="${u.key}" class="${state.input.unit === u.key ? 'active' : ''}">${u.label}</button>`).join('')}
      </div>

      <div class="field-grid">
        <div class="field">
          <label for="inp-width">Width (${LENGTH_UNITS[state.input.unit].key})</label>
          <input id="inp-width" class="mono" type="number" step="0.1" min="0.1" value="${esc(roundClean(state.input.width))}" />
        </div>
        <div class="field">
          <label for="inp-height">Height (${LENGTH_UNITS[state.input.unit].key})</label>
          <input id="inp-height" class="mono" type="number" step="0.1" min="0.1" value="${esc(roundClean(state.input.height))}" />
        </div>
      </div>

      <div class="switch-row">
        <div>
          <strong>Custom Module Specs</strong>
          <span>Override preset pitch size, pixels &amp; wattage</span>
        </div>
        <label class="toggle">
          <input id="chk-custom-mod" type="checkbox" ${state.input.useCustomModule ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>

      ${!state.input.useCustomModule ? `
        <div class="chip-row" role="group" aria-label="Pixel Pitch">
          ${envPitches.map((p) => `<button type="button" class="chip ${state.input.pitchId === p.id ? 'active' : ''}" data-pitch="${p.id}">${esc(p.code)}</button>`).join('')}
        </div>
      ` : `
        <div class="field-grid cols-3">
          <div class="field"><label for="inp-cw">Mod W (mm)</label><input id="inp-cw" class="mono" type="number" value="${esc(state.input.customModW)}" /></div>
          <div class="field"><label for="inp-ch">Mod H (mm)</label><input id="inp-ch" class="mono" type="number" value="${esc(state.input.customModH)}" /></div>
          <div class="field"><label for="inp-cp">Max W</label><input id="inp-cp" class="mono" type="number" value="${esc(state.input.customModWPower)}" /></div>
          <div class="field"><label for="inp-crw">Res W (px)</label><input id="inp-crw" class="mono" type="number" value="${esc(state.input.customResW)}" /></div>
          <div class="field"><label for="inp-crh">Res H (px)</label><input id="inp-crh" class="mono" type="number" value="${esc(state.input.customResH)}" /></div>
          <div class="field"><label for="inp-cv">Rail (V)</label><input id="inp-cv" class="mono" type="number" step="0.1" value="${esc(state.input.customModVolt)}" /></div>
        </div>
      `}

      <div class="field-grid">
        <div class="field">
          <label for="sel-smps">SMPS Rating</label>
          <select id="sel-smps">
            ${SMPS_UNITS.map((s) => `<option value="${s.id}" ${state.input.smpsId === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="sel-ac">AC Mains Supply</label>
          <select id="sel-ac">
            ${Object.values(AC_SUPPLIES).map((a) => `<option value="${a.key}" ${state.input.acSupply === a.key ? 'selected' : ''}>${esc(a.label)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="inp-ac-run">AC / Data Run (m)</label>
          <input id="inp-ac-run" class="mono" type="number" min="1" max="500" value="${esc(state.input.acRunM)}" />
        </div>
        <div class="field">
          <label for="inp-humidity">Humidity (% RH)</label>
          <input id="inp-humidity" class="mono" type="number" min="10" max="100" value="${esc(state.input.humidity)}" />
        </div>
      </div>

      <div class="field">
        <label for="inp-temp">Peak Ambient Temp: <span id="lbl-temp" class="mono">${esc(state.input.ambientC)}°C</span></label>
        <input id="inp-temp" type="range" min="15" max="55" value="${esc(state.input.ambientC)}" />
      </div>

      <div class="switch-row">
        <div>
          <strong>Coastal / Salt-Spray / High Wind (150 km/h)</strong>
          <span>Prioritizes Al Alloy 6061 &amp; SS316 marine fasteners</span>
        </div>
        <label class="toggle">
          <input id="chk-coastal" type="checkbox" ${state.input.isCoastal ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="switch-row">
        <div>
          <strong>Monsoon / Heavy Rain Exposure (130 km/h)</strong>
          <span>Adds drip loops, silicone seal &amp; 100mA RCCB alerts</span>
        </div>
        <label class="toggle">
          <input id="chk-monsoon" type="checkbox" ${state.input.isMonsoon ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <!-- RECOMMENDED FIELD SPARES KIT -->
    <div class="card accent-cyan">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recommended Field Spares Kit</h2>
          <p class="card-sub">Editable counts scaled by cabinet count &amp; environment</p>
        </div>
        ${state.spares.manual ? '<button id="btn-spares-auto" class="chip" type="button">Reset Auto</button>' : ''}
      </div>
      <div class="chip-row">
        ${Object.values(SPARES_PRESETS).map((pr) => `<button type="button" class="chip ${!state.spares.manual && state.spares.preset === pr.key ? 'active' : ''}" data-preset="${pr.key}">${esc(pr.label)}</button>`).join('')}
      </div>
      <div class="alert info">Order spare LED modules from the <strong>SAME factory LED bin/batch code</strong> to prevent visible color patchiness.</div>
      <div id="spares-live-list">${buildSparesListHtml(report)}</div>
    </div>

    <!-- CLIENT QUOTE, EXPORT & WHITE-LABEL BRANDING -->
    <div id="quote-export-card" class="card ${state.pricing.isInternalView ? 'accent-amber' : 'accent-green'}">
      <div class="card-header">
        <div>
          <h2 class="card-title">Client Quote &amp; Export</h2>
          <p class="card-sub">${esc(displayBrand)} • HSN ${esc(state.brand.hsnCode)}</p>
        </div>
        <span class="badge ${ent.hasFullAccess ? 'amber' : state.pricing.isInternalView ? 'amber' : 'green'}">${ent.hasFullAccess ? 'ENTERPRISE' : state.pricing.isInternalView ? 'INTERNAL' : ent.isPro ? 'PRO VIEW' : 'LOCKED'}</span>
      </div>

      ${ent.hasFullAccess && Array.isArray(authState.ratePresets) && authState.ratePresets.length ? `
        <div class="enterprise-rate-strip">
          <div class="label-row">
            <span>🏢 Team Rate-Card Presets</span>
            <span class="badge amber">SERVER-VERIFIED</span>
          </div>
          <div class="chip-row">
            ${authState.ratePresets.map((tp) => `<button type="button" class="chip ${authState.activeTeamPreset === tp.id ? 'active' : ''}" data-team-preset="${esc(tp.id)}">${esc(tp.label)} (${tp.marginPct}%)</button>`).join('')}
          </div>
        </div>
      ` : ''}

      <div class="segmented" role="group" aria-label="Currency">
        <button type="button" data-curr="INR" class="${state.pricing.currency === 'INR' ? 'active' : ''}">INR (₹)</button>
        <button type="button" data-curr="USD" class="${state.pricing.currency === 'USD' ? 'active' : ''}">USD ($)</button>
      </div>

      <div class="switch-row">
        <div>
          <strong>${state.pricing.isInternalView ? 'Internal View (Cost & Margin Visible)' : 'Client View (Margins Hidden)'}</strong>
          <span>${state.pricing.isInternalView ? 'Team mode — switch OFF before sharing with client' : 'PDF & WhatsApp export hide internal cost and profit %'}</span>
        </div>
        <label class="toggle">
          <input id="chk-internal" type="checkbox" ${state.pricing.isInternalView ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>

      ${ent.hasFullAccess ? `
        <div class="switch-row">
          <div>
            <strong>Include 3D View Angles in PDF Quote (Optional)</strong>
            <span>Adds Page 2 with Iso Front, Front, Side &amp; Rear SMPS/RX renders</span>
          </div>
          <label class="toggle">
            <input id="chk-include-3d" type="checkbox" ${state.pricing.include3dViews ? 'checked' : ''} />
            <span class="toggle-slider"></span>
          </label>
        </div>
      ` : ''}

      <div class="field">
        <label>Quote Structure (${esc(report.primaryMetal.shortName)} • Price Unchanged)</label>
        <div class="chip-row">
          <button type="button" class="chip ${!state.input.structureOverrideId ? 'active' : ''}" data-struct-id="">Auto</button>
          ${report.metalScores.map((m) => `<button type="button" class="chip ${state.input.structureOverrideId === m.id ? 'active' : ''}" data-struct-id="${m.id}">${esc(m.shortName)}</button>`).join('')}
        </div>
      </div>

      <div class="field-grid">
        <div class="field">
          <label for="inp-client">Client Name</label>
          <input id="inp-client" type="text" value="${esc(state.pricing.clientName)}" />
        </div>
        <div class="field">
          <label for="inp-ref">Quote Ref</label>
          <input id="inp-ref" class="mono" type="text" value="${esc(state.pricing.quoteRef)}" />
        </div>
      </div>

      ${state.pricing.isInternalView ? `
        <div class="field-grid cols-3">
          <div class="field"><label for="inp-cost-sqft">Base ₹/ft²</label><input id="inp-cost-sqft" class="mono" type="number" value="${esc(state.pricing.costPerSqFtInr)}" /></div>
          <div class="field"><label for="inp-struct-sqft">Struct ₹/ft²</label><input id="inp-struct-sqft" class="mono" type="number" value="${esc(state.pricing.structurePerSqFtInr)}" /></div>
          <div class="field"><label for="inp-proc-cost">Processor ₹</label><input id="inp-proc-cost" class="mono" type="number" value="${esc(state.pricing.processorInr)}" /></div>
          <div class="field"><label for="inp-inst-cost">Install ₹</label><input id="inp-inst-cost" class="mono" type="number" value="${esc(state.pricing.installInr)}" /></div>
          <div class="field"><label for="inp-spares-cost">Spares ₹</label><input id="inp-spares-cost" class="mono" type="number" min="0" step="500" value="${esc(state.pricing.sparesInr)}" /></div>
          <div class="field"><label for="inp-margin">Margin %</label><input id="inp-margin" class="mono" type="number" step="0.5" value="${esc(state.pricing.marginPct)}" /></div>
          <div class="field"><label for="inp-gst">GST %</label><input id="inp-gst" class="mono" type="number" step="0.5" value="${esc(state.pricing.gstPct)}" /></div>
        </div>
      ` : ''}

      <div id="quote-live-summary">${buildQuoteSummaryHtml(report, quote)}</div>

      <div id="calc-quota-banner" class="quota-meter ${ent.isPro && authState.user?.id ? '' : 'hidden'}" role="status" aria-live="polite">${renderQuotaMeterHtml()}</div>

      <div class="btn-row">
        <button id="btn-print-quote" class="btn primary" type="button">${ent.isPro ? '🖨️' : '🔒'} ${ent.hasFullAccess && state.pricing.include3dViews ? 'Export 2-Page PDF (w/ 3D)' : 'Export PDF'}</button>
        <button id="btn-download-quote" class="btn" type="button">${ent.isPro ? '⬇️' : '🔒'} Download Quote</button>
        <button id="btn-save-project" class="btn" type="button">${ent.isPro ? '💾' : '🔒'} Save Project</button>
        <button id="btn-whatsapp" class="btn success" type="button">${ent.isPro ? '📋' : '🔒'} WhatsApp</button>
      </div>

      <!-- White-Label Branding Settings -->
      <details>
        <summary style="cursor:pointer;font-weight:700;padding:8px 0;color:var(--cyan);">Branding, Logo &amp; White-Label Settings</summary>
        <div style="display:flex;flex-direction:column;gap:10px;padding-top:8px;">
          <div class="switch-row">
            <div>
              <strong>White-Label Proprietary Brand</strong>
              <span>Override Connect Media Solutions on header &amp; exports</span>
            </div>
            <label class="toggle">
              <input id="chk-whitelabel" type="checkbox" ${state.brand.whiteLabelActive ? 'checked' : ''} />
              <span class="toggle-slider"></span>
            </label>
          </div>
          <div class="field">
            <label for="inp-brand-name">${state.brand.whiteLabelActive ? 'Proprietary LED Brand Name' : 'Company Name'}</label>
            <input id="inp-brand-name" type="text" value="${esc(state.brand.whiteLabelActive ? state.brand.customBrandName : state.brand.companyName)}" placeholder="e.g. LumiPro LED Systems" />
          </div>
          <div class="field-grid">
            <div class="field"><label for="inp-brand-phone">Contact Phone</label><input id="inp-brand-phone" type="text" value="${esc(state.brand.phone)}" /></div>
            <div class="field"><label for="inp-brand-hsn">HSN Code</label><input id="inp-brand-hsn" class="mono" type="text" value="${esc(state.brand.hsnCode)}" /></div>
          </div>
          <div class="field">
            <label for="inp-brand-web">Website Name</label>
            <input id="inp-brand-web" type="text" value="${esc(state.brand.website)}" />
          </div>
          <div class="field-grid">
            <div class="field"><label for="inp-brand-gstin">GSTIN</label><input id="inp-brand-gstin" class="mono" type="text" value="${esc(state.brand.gstin || '')}" /></div>
            <div class="field"><label for="inp-brand-email">Email</label><input id="inp-brand-email" type="email" value="${esc(state.brand.email || '')}" /></div>
          </div>
          <div class="field">
            <label for="inp-brand-address">Corporate Address</label>
            <input id="inp-brand-address" type="text" value="${esc(state.brand.address || '')}" />
          </div>
          <div class="field">
            <label for="inp-brand-gst">GST Footer Note</label>
            <input id="inp-brand-gst" type="text" value="${esc(state.brand.gstNote)}" />
          </div>
          <div class="field-grid">
            <div class="field">
              <label for="inp-logo-file">Upload Brand Logo (PNG/SVG/JPG, &lt;350 KB)</label>
              <input id="inp-logo-file" type="file" accept="image/*" />
            </div>
            <div style="display:flex;align-items:flex-end;">
              <button id="btn-clear-logo" class="btn" type="button">Reset Logo</button>
            </div>
          </div>
          <div class="switch-row">
            <div>
              <strong>Show QR Footer on PDF Quote</strong>
              <span>Encodes portal block at bottom-right of print sheet</span>
            </div>
            <label class="toggle">
              <input id="chk-qr" type="checkbox" ${state.brand.showQr ? 'checked' : ''} />
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>
      </details>
    </div>

    <div class="disclaimer-banner">
      <span>⚠️</span>
      <span>${esc(report.disclaimer)}</span>
    </div>
  `;

  bindCalcEvents();
  bindDynamicOutputEvents(report, quote);
}

function buildCalcOutputsHtml(r) {
  return `
    <!-- KPI Strip -->
    <div class="metric-grid">
      <div class="metric-box">
        <div class="metric-label">Exact Size</div>
        <div class="metric-value">${f2(r.exactWft)}×${f2(r.exactHft)} ft</div>
        <div class="metric-note">${f2(r.exactWm)}×${f2(r.exactHm)} m • ${f1(r.areaSqFt)} ft²</div>
      </div>
      <div class="metric-box">
        <div class="metric-label">Resolution</div>
        <div class="metric-value">${r.totalResW}×${r.totalResH}</div>
        <div class="metric-note">${f1(r.totalPixels / 1e6)} MP • ${esc(r.aspectRatioText)}</div>
      </div>
      <div class="metric-box">
        <div class="metric-label">Peak / Avg Load</div>
        <div class="metric-value">${f2(r.peakKw)} kW</div>
        <div class="metric-note">Avg ${f2(r.avgKw)} kW • ${r.genKva} kVA DG</div>
      </div>
      <div class="metric-box">
        <div class="metric-label">${r.isMagneticFrame ? 'Magnetic Mount' : 'Cabinets'}</div>
        <div class="metric-value">${r.isMagneticFrame ? '0 Cabinets' : `${r.cabinet.totalCabinets} pcs`}</div>
        <div class="metric-note">${r.isMagneticFrame ? `${r.totalModules} mods • ${r.magneticPillars} magnets` : `${r.cabinet.cabCols}×${r.cabinet.cabRows} • ${f0(r.totalWeightKg)} kg`}</div>
      </div>
    </div>

    <!-- Quick Export & Save Strip -->
    <div class="quick-export-bar" role="region" aria-label="Quick Export Actions">
      <button id="btn-quick-export" class="btn primary" type="button">${getEnt().isPro ? '⬇️' : '🔒'} Export Quote &amp; PDF</button>
      <button id="btn-quick-save" class="chip" type="button">${getEnt().isPro ? '💾 Save' : '🔒 Save'}</button>
      ${getEnt().hasFullAccess ? `
        <button id="btn-quick-toggle-3d" class="chip ${state.pricing.include3dViews ? 'active' : ''}" type="button" title="Toggle Page 2 multi-angle 3D preview inside PDF quote">
          ${state.pricing.include3dViews ? '✓ Page 2: 3D ON' : '+ Page 2: 3D OFF'}
        </button>
      ` : ''}
      <button id="btn-quick-jump-quote" class="chip" type="button">Quote ↓</button>
    </div>

    ${r.warnings.length ? `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${r.warnings.map((w) => `<div class="alert">⚠️ ${esc(w)}</div>`).join('')}
      </div>
    ` : ''}

    <!-- Cabinet Layout & Power Summary -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${r.isMagneticFrame ? 'Magnetic MS Frame Layout &amp; Electrical' : 'Cabinet Layout &amp; Electrical Summary'}</h2>
          <p class="card-sub">${esc(r.cabinet.spec.name)} (${esc(r.cabinet.spec.ip)})</p>
        </div>
        <span class="badge">${r.modCols}×${r.modRows} mods</span>
      </div>
      <div class="cab-preview-wrap">
        <div class="cab-svg-box">${r.isMagneticFrame
          ? buildCabinetGridSvg(r.modCols, r.modRows, 176, 176, r.modW, r.modH, true)
          : buildCabinetGridSvg(r.cabinet.cabCols, r.cabinet.cabRows, 176, 120, r.cabinet.spec.w, r.cabinet.spec.h, true)}</div>
        <div class="spec-list" style="flex:1;min-width:210px;">
          ${r.isMagneticFrame ? `
            <div class="spec-row"><span class="spec-k">Mount Type</span><span class="spec-v" style="color:var(--green);">Cabinetless • Magnets on MS</span></div>
            <div class="spec-row"><span class="spec-k">MS Tube Profile</span><span class="spec-v" style="font-size:11px;">${esc(r.msFrameProfile)}</span></div>
            <div class="spec-row"><span class="spec-k">Magnetic Pillars</span><span class="spec-v">${r.magneticPillars}× (4/mod) • ${f0(r.totalWeightKg)} kg</span></div>
            <div class="spec-row"><span class="spec-k">RX Control Zones</span><span class="spec-v">${r.controlZones} zones</span></div>
          ` : ''}
          <div class="spec-row"><span class="spec-k">Per-Phase Hint</span><span class="spec-v" style="font-size:11.5px;">${esc(r.perPhaseHint)}</span></div>
          <div class="spec-row"><span class="spec-k">Main Breaker</span><span class="spec-v">${esc(r.mainBreakerLabel)}</span></div>
          <div class="spec-row"><span class="spec-k">Branch / Safety</span><span class="spec-v">${r.branchCircuits}× C${r.branchBreakerA}A • ${esc(r.rccbLabel)}</span></div>
          <div class="spec-row"><span class="spec-k">SMPS Count</span><span class="spec-v">${r.smpsCount}× ${esc(r.smps.label)}</span></div>
          <div class="spec-row"><span class="spec-k">Main AC Feeder</span><span class="spec-v">${esc(r.mainCableLabel)} (${f1(r.mainDropPct)}%)</span></div>
          ${r.windLoadKn > 0 ? `<div class="spec-row"><span class="spec-k">Wind Load (${r.windSpeedKmh} km/h)</span><span class="spec-v">${f1(r.windLoadKn)} kN (${f0(r.windPressureNm2)} N/m²)</span></div>` : ''}
        </div>
      </div>
    </div>

    ${buildStructuralLoadSectionHtml(r)}

    ${buildProjectSolutionHtml(r)}

    <!-- Structural Material Scores -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Structural Material Scores</h2>
          <p class="card-sub">Fasteners: ${esc(r.fastenerSpec)} • Pick any below (price unchanged)</p>
        </div>
        <span class="badge green">${esc(r.primaryMetal.shortName)}</span>
      </div>
      <div class="chip-row">
        <button type="button" class="chip ${!state.input.structureOverrideId ? 'active' : ''}" data-struct-id="">Auto</button>
        ${r.metalScores.map((m) => `<button type="button" class="chip ${state.input.structureOverrideId === m.id ? 'active' : ''}" data-struct-id="${m.id}">${esc(m.shortName)}</button>`).join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${r.metalScores.map((m) => `
          <div class="metal-card ${m.isSelected ? 'recommended' : ''}" data-struct-id="${m.id}" style="cursor:pointer;">
            <div class="metal-top">
              <strong>${esc(m.shortName)} ${m.isSelected && state.input.structureOverrideId ? '✓ SELECTED' : m.isRecommended ? '★' : ''}</strong>
              <span class="mono" style="font-weight:700;color:${m.score >= 85 ? 'var(--green)' : m.score < 55 ? 'var(--red)' : 'var(--cyan)'};">${m.score}/100</span>
            </div>
            <div class="score-track">
              <div class="score-fill ${m.score >= 85 ? 'top' : m.score < 55 ? 'low' : ''}" style="width:${m.score}%;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--text-muted);">
              <span>${esc(m.verdict)}</span>
              <span class="mono">${esc(m.costIndex)}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function buildStructuralLoadSectionHtml(r) {
  const mode = getUiPlanMode();
  if (mode === 'pro') return '';
  if (mode === 'free') {
    return `
      <div class="card accent-amber locked-entry-card" id="structural-load-locked" role="button" tabindex="0" aria-label="Unlock Structural Load, Mounting and Hardware Requirements">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title"><span class="lock-inline-ico" aria-hidden="true">🔒</span> Structural Load, Mounting &amp; Hardware Requirements</h2>
            <p class="card-sub">Dead load, foundation pit, fasteners &amp; interactive 3D drawing — tap to unlock</p>
          </div>
          <span class="badge amber">🔒 LOCKED</span>
        </div>
      </div>
    `;
  }
  return buildStructuralLoadCardHtml(r);
}

function buildStructuralLoadCardHtml(r) {
  const sl = r.structuralLoad;
  if (!sl) return '';
  const mountOptions = [
    { key: 'WALL_MOUNT', label: 'Wall Mounted', sub: 'Indoor / Outdoor' },
    { key: 'UNIPOLE', label: 'Pole / Unipole', sub: 'Outdoor Civil' },
    { key: 'TRUSS_HANGING', label: 'Hanging / Truss', sub: 'Rental Rigging' },
  ];
  const civil = sl.civilRequirement || {};
  return `
    <!-- Structural Load, Mounting & Hardware Requirements -->
    <div class="card accent-amber" id="structural-load-card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Structural Load, Mounting &amp; Hardware Requirements</h2>
          <p class="card-sub">Estimated dead load, civil bearing, fasteners &amp; site equipment (${esc(sl.env)} • ${f1(sl.areaSqFt)} sq. ft.)</p>
        </div>
        <span class="badge ${sl.env === 'OUTDOOR' ? 'amber' : 'cyan'}">+${sl.frameAllowancePct}% Frame</span>
      </div>

      <div class="struct-mount-selector" role="radiogroup" aria-label="Structural Mounting Type">
        ${mountOptions.map((opt) => {
          const active = sl.category === opt.key;
          return `
            <button type="button" class="struct-mount-btn ${active ? 'active' : ''}" data-struct-mount="${opt.key}" role="radio" aria-checked="${active ? 'true' : 'false'}">
              <strong>${esc(opt.label)}</strong>
              <small>${esc(opt.sub)}</small>
            </button>
          `;
        }).join('')}
      </div>
      ${state.input.mounting === 'MAGNETIC_FRAME' ? `<div class="struct-mode-note">Active wall parameter: <strong>Magnetic (MS Frame)</strong> — using Wall Mounted structural basis with magnetic pillar fasteners.</div>` : ''}
      ${state.input.mounting === 'GROUND_STACK' ? `<div class="struct-mode-note">Active wall parameter: <strong>Ground Stack</strong> — showing ground/plinth base equivalent civil guidance.</div>` : ''}

      <div class="struct-load-grid">
        <div class="struct-load-box">
          <div class="struct-k">Cabinet / Module Weight</div>
          <div class="struct-v mono">${f1(sl.cabinetWeightKg)} kg</div>
          <div class="struct-sub">${r.isMagneticFrame ? `${r.totalModules} mag modules` : `${r.cabinet.totalCabinets} cabinets`}</div>
        </div>
        <div class="struct-load-box">
          <div class="struct-k">Est. MS Frame Weight</div>
          <div class="struct-v mono">+${f1(sl.frameWeightKg)} kg</div>
          <div class="struct-sub">+${sl.frameAllowancePct}% (${esc(sl.env)})</div>
        </div>
        <div class="struct-load-box highlight">
          <div class="struct-k">Total Dead Load</div>
          <div class="struct-v mono">${f1(sl.totalDeadLoadKg)} kg</div>
          <div class="struct-sub">${f1(sl.loadPerSqFtKg)} kg/ft² • ${f1(sl.loadPerSqMKg)} kg/m²</div>
        </div>
      </div>

      <div class="struct-civil-box">
        <div class="struct-section-k">LOAD BEARING &amp; CIVIL REQUIREMENT</div>
        <div class="struct-civil-grid">
          <div>
            <small>${esc(civil.primaryLabel || 'Requirement')}</small>
            <strong>${esc(civil.primaryValue || '')}</strong>
          </div>
          <div>
            <small>${esc(civil.secondaryLabel || 'Load Capacity')}</small>
            <strong class="mono">${esc(civil.secondaryValue || '')}</strong>
          </div>
        </div>
        <p class="struct-civil-detail">${esc(civil.headline || '')}${civil.detail ? ` — ${esc(civil.detail)}` : ''}</p>
      </div>

      <div class="struct-cad-section">
        <div class="struct-cad-head">
          <div>
            <div class="struct-section-k" style="margin:0;">INTERACTIVE 3D / TECHNICAL STRUCTURAL DRAWING</div>
            <small class="struct-cad-sub">Drag to orbit • Scroll to zoom • Double-tap to reset</small>
          </div>
          <div class="struct-cad-toolbar" role="group" aria-label="Structural Drawing View Presets">
            <button type="button" class="chip active" data-struct-view="ISO">Isometric 3D</button>
            <button type="button" class="chip" data-struct-view="FRONT">Front View</button>
            <button type="button" class="chip" data-struct-view="SIDE">Side View</button>
            <button type="button" class="chip" id="btn-struct-zoom-out" aria-label="Zoom out structural drawing">−</button>
            <button type="button" class="chip" id="btn-struct-zoom-in" aria-label="Zoom in structural drawing">+</button>
          </div>
        </div>

        ${sl.category === 'UNIPOLE' ? `
          <div class="struct-clearance-row">
            <label for="inp-struct-clearance">Ground Clearance: <strong id="lbl-struct-clearance" class="mono">${esc(state.input.groundClearanceFt || 12)} ft</strong></label>
            <input id="inp-struct-clearance" type="range" min="6" max="25" step="1" value="${esc(state.input.groundClearanceFt || 12)}" />
          </div>
        ` : ''}

        <div class="struct-canvas-shell">
          <canvas id="struct-3d-canvas" class="struct-3d-canvas" aria-label="Interactive 3D structural engineering drawing"></canvas>
        </div>

        <div class="struct-export-bar">
          <label class="struct-pdf-toggle">
            <input id="chk-include-struct-3d" type="checkbox" ${state.pricing.includeStructural3d !== false ? 'checked' : ''} />
            <span>Include Structural 3D Drawing in Client PDF Quotation</span>
          </label>
          <button type="button" id="btn-download-struct-png" class="btn primary struct-dl-btn">⬇ Download Drawing (PNG)</button>
        </div>
      </div>

      <div class="struct-section-k">AUTO-CALCULATED FASTENERS &amp; HARDWARE LIST</div>
      <div class="struct-hw-list">
        ${(sl.hardwareList || []).map((hw) => `
          <div class="struct-hw-row">
            <div class="struct-hw-info">
              <strong>${esc(hw.label)}</strong>
              <span class="struct-hw-spec">${esc(hw.spec)}</span>
              <small>${esc(hw.note)}</small>
            </div>
            <div class="struct-hw-qty mono">${esc(hw.qty)}</div>
          </div>
        `).join('')}
      </div>

      <div class="struct-section-k">REQUIRED SITE INSTALLATION EQUIPMENT CHECKLIST</div>
      <ul class="struct-equip-list">
        ${(sl.equipmentChecklist || []).map((eq) => `
          <li class="${eq.highlight ? 'highlight' : ''}">
            <span class="struct-chk" aria-hidden="true">✓</span>
            <div>
              <strong>${esc(eq.label)}</strong>
              <small>${esc(eq.detail)}</small>
            </div>
          </li>
        `).join('')}
      </ul>

      <div class="struct-disclaimer">
        <span>⚠️</span>
        <span>${esc(sl.disclaimer)}</span>
      </div>
    </div>
  `;
}

function getBomIconSvg(icon) {
  switch (icon) {
    case 'cable':
      return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 19a1 1 0 0 1-1-1v-2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1z"/><path d="M17 21v-2"/><path d="M19 14V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V10"/><path d="M21 21v-2"/><path d="M3 5V3"/><path d="M4 10a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a2 2 0 0 1-2 2z"/><path d="M7 5V3"/></svg>';
    case 'link':
      return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
    case 'ribbon':
      return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="14" x2="21" y2="14"/></svg>';
    case 'magnet':
      return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/></svg>';
    case 'bolt':
    default:
      return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
  }
}

function buildProjectSolutionHtml(r) {
  const ps = r.projectSolution;
  if (!ps) return '';
  if (!getEnt().isPro) {
    return `
      <div class="card accent-cyan locked-card" id="project-solution-locked" role="button" tabindex="0" aria-label="Unlock Project Solution and BOM Details">
        <div class="card-header">
          <div>
            <h2 class="card-title">Project Solution &amp; BOM Details</h2>
            <p class="card-sub">Controller, receiving cards, cabling &amp; cloud software stack</p>
          </div>
          <span class="badge amber">🔒 PRO</span>
        </div>
        <div class="locked-card-preview" aria-hidden="true">
          <div class="ps-hw-grid">
            <div class="ps-hw-box">
              <div class="ps-hw-kicker">CONTROLLER RECOMMENDATION</div>
              <div class="ps-hw-title">NovaStar VX / TB Series</div>
              <div class="ps-hw-sub">Pixel capacity &amp; load balancing bar</div>
            </div>
            <div class="ps-hw-box">
              <div class="ps-hw-kicker">RECEIVING CARDS</div>
              <div class="ps-hw-title">XX× MRV416-N / R512T</div>
              <div class="ps-hw-sub">Auto HUB75E &amp; resolution groups</div>
            </div>
          </div>
          <div class="bom-grid" style="margin-top:8px;">
            <div class="bom-card"><div class="bom-info"><div class="bom-qty">XX pcs</div><div class="bom-name">Long Ethernet</div></div></div>
            <div class="bom-card"><div class="bom-info"><div class="bom-qty">XX pcs</div><div class="bom-name">FRC Cables</div></div></div>
            <div class="bom-card"><div class="bom-info"><div class="bom-qty">XX pcs</div><div class="bom-name">SMPS (+20%)</div></div></div>
          </div>
        </div>
        <div class="locked-overlay">
          <strong>🔒 Unlock Project Solution &amp; BOM</strong>
          <span>Get automatic NovaStar / Huidu controller selection, exact receiving card count, cabling BOM &amp; SMPS headroom.</span>
          <button type="button" class="btn primary" data-open-upgrade="Project Solution &amp; BOM Details">Upgrade to Pro — ₹99/mo</button>
        </div>
      </div>
    `;
  }
  const maxPxM = f2(ps.controller.maxPx / 1e6);
  const usedPxM = f2(r.totalPixels / 1e6);
  const ctrlTitle = `${ps.controllerQty > 1 ? `${ps.controllerQty}× ` : ''}${ps.controller.brand} ${ps.controller.model}`;
  return `
    <!-- Project Solution & BOM Details (VNNOX Care Inspired) -->
    <div class="card accent-cyan" id="project-solution-card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Project Solution &amp; BOM Details</h2>
          <p class="card-sub">Controller, receiving cards, cabling &amp; cloud software stack</p>
        </div>
        <span class="badge ${ps.exceedsSingleController ? 'amber' : 'green'}">${esc(ps.brandLabel.toUpperCase())}</span>
      </div>

      <div class="segmented" role="group" aria-label="Controller Brand Ecosystem">
        <button type="button" data-ctrl-brand="NOVASTAR" class="${ps.brandKey === 'NOVASTAR' ? 'active' : ''}">NovaStar</button>
        <button type="button" data-ctrl-brand="HUIDU" class="${ps.brandKey === 'HUIDU' ? 'active' : ''}">Huidu</button>
      </div>

      <div class="ps-hw-grid">
        <div class="ps-hw-box">
          <div class="ps-hw-kicker">CONTROLLER RECOMMENDATION</div>
          <div class="ps-hw-title">${esc(ctrlTitle)}</div>
          <div class="ps-hw-sub">${esc(ps.controller.role)} • ${ps.controller.ports} ports${ps.altController ? ` • Alt: ${esc(ps.altController.model)}` : ''}</div>
          <div class="ps-cap-meta">
            <span>Load: <strong>${usedPxM}M</strong> / ${maxPxM}M px${ps.controllerQty > 1 ? ` ×${ps.controllerQty}` : ''}</span>
            <span class="mono" style="color:${ps.controllerUtilPct > 90 ? 'var(--amber)' : 'var(--green)'};">${ps.controllerUtilPct}%</span>
          </div>
          <div class="score-track"><div class="score-fill ${ps.controllerUtilPct > 90 ? '' : 'top'}" style="width:${ps.controllerUtilPct}%;"></div></div>
          <div class="ps-hw-foot">Inputs: ${esc(ps.controller.inputs)}</div>
        </div>

        <div class="ps-hw-box">
          <div class="ps-hw-kicker">RECEIVING CARDS</div>
          <div class="ps-hw-title">${ps.rxCardCount}× ${esc(ps.rxCard.brand)} ${esc(ps.rxCard.model)}</div>
          <div class="ps-hw-sub">Per-card capacity: ${esc(ps.rxCard.capacityLabel)}</div>
          <div class="spec-list" style="margin-top:6px;">
            <div class="spec-row"><span class="spec-k">Wiring Groups</span><span class="spec-v">${ps.rxColsGroups}W × ${ps.rxRowsGroups}H (${ps.rxByCapacity})</span></div>
            <div class="spec-row"><span class="spec-k">HUB75E Limit</span><span class="spec-v">${ps.rxByHubPorts} min (${r.totalModules} mods)</span></div>
            <div class="spec-row"><span class="spec-k">Basis</span><span class="spec-v" style="font-size:10.5px;">${esc(ps.rxNote)}</span></div>
          </div>
        </div>
      </div>

      <div class="ps-section-label">ACCESSORIES &amp; CABLING BOM</div>
      <div class="bom-grid">
        ${ps.bomItems.map((item) => `
          <div class="bom-card">
            <div class="bom-icon">${getBomIconSvg(item.icon)}</div>
            <div class="bom-info">
              <div class="bom-qty">${item.qty} <small>pcs</small></div>
              <div class="bom-name">${esc(item.label)}</div>
              <div class="bom-note">${esc(item.note)}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="ps-software-row">
        <span class="ps-section-label" style="margin:0;">SOFTWARE STACK</span>
        <div class="chip-row" style="gap:6px;">
          ${ps.softwareStack.map((sw) => `
            <span class="sw-badge" title="${esc(sw.role)}">
              <strong>${esc(sw.name)}</strong>
              <small>${esc(sw.role)}</small>
            </span>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function buildSparesListHtml(r) {
  const rows = [
    ['modules', 'LED Modules (same bin/batch)', r.spares.modules],
    ['smps', 'SMPS Power Supplies', r.spares.smps],
    ['rx', 'Pre-Flashed Receiving Cards', r.spares.rx],
    ['hub75', 'HUB75 Ribbon Cables', r.spares.hub75],
    ['cat6', 'Shielded Cat6 STP Cables', r.spares.cat6],
    ['kits', 'SS304 Fastener / Sealant Kits', r.spares.kits],
  ];
  return `
    <p style="margin:0;font-size:11.5px;color:var(--text-muted);">${esc(r.spares.scaleNote)}</p>
    <div>
      ${rows.map(([key, label, val]) => `
        <div class="spare-row">
          <span style="font-size:13px;">${esc(label)}</span>
          <div class="stepper">
            <button type="button" data-spare-key="${key}" data-delta="-1" aria-label="Decrease ${esc(label)}">−</button>
            <span>${val}</span>
            <button type="button" data-spare-key="${key}" data-delta="1" aria-label="Increase ${esc(label)}">+</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function buildQuoteSummaryHtml(r, q) {
  return `
    <div class="spec-list">
      ${q.isInternalView ? `
        <div class="spec-row"><span class="spec-k">Spares Allowance</span><span class="spec-v">${formatMoney(q.spr, q.currency)}</span></div>
        <div class="spec-row"><span class="spec-k">Internal Base Cost</span><span class="spec-v">${formatMoney(q.internalTotal, q.currency)}</span></div>
        <div class="spec-row"><span class="spec-k">Target Margin (${f1(q.marginPct)}%)</span><span class="spec-v" style="color:var(--amber);">${formatMoney(q.margin, q.currency)}</span></div>
      ` : ''}
      <div class="spec-row"><span class="spec-k">Subtotal (Ex-GST)</span><span class="spec-v">${formatMoney(q.subtotal, q.currency)}</span></div>
      <div class="spec-row"><span class="spec-k">Effective Rate / ft²</span><span class="spec-v">${formatMoney(q.ratePerSqFt, q.currency)} / ft²</span></div>
      <div class="spec-row"><span class="spec-k">GST (${f0(q.gstPct)}%)</span><span class="spec-v">${formatMoney(q.gst, q.currency)}</span></div>
    </div>
    <div class="total-box" style="margin-top:8px;">
      <div>
        <div class="label">TOTAL PAYABLE (INC. GST)</div>
        <div class="sub">${esc(state.brand.gstNote)}</div>
      </div>
      <div class="amount">${formatMoney(q.grandTotal, q.currency)}</div>
    </div>
  `;
}

function bindDynamicOutputEvents() {
  document.getElementById('btn-quick-export')?.addEventListener('click', openExportModal);
  document.getElementById('btn-quick-save')?.addEventListener('click', handleSaveCurrentProject);
  document.getElementById('btn-quick-toggle-3d')?.addEventListener('click', () => {
    if (!getEnt().hasFullAccess) {
      openUpgradeModal('3D Views in PDF Quote (Enterprise / Admin)');
      return;
    }
    state.pricing.include3dViews = !state.pricing.include3dViews;
    saveState();
    syncInclude3dUI();
    updateCalcLiveOutputs();
    showToast(state.pricing.include3dViews ? 'Page 2 (3D Views) enabled for PDF quote' : 'Page 2 (3D Views) turned off');
  });
  document.getElementById('btn-quick-jump-quote')?.addEventListener('click', () => {
    document.getElementById('quote-export-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const lockedBom = document.getElementById('project-solution-locked');
  if (lockedBom) {
    lockedBom.addEventListener('click', () => openUpgradeModal('Project Solution & BOM Details'));
    lockedBom.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openUpgradeModal('Project Solution & BOM Details');
      }
    });
  }

  const lockedStruct = document.getElementById('structural-load-locked');
  if (lockedStruct) {
    lockedStruct.addEventListener('click', () => openUpgradeModal('Structural Load, Mounting & Hardware Requirements'));
    lockedStruct.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openUpgradeModal('Structural Load, Mounting & Hardware Requirements');
      }
    });
  }

  document.querySelectorAll('[data-ctrl-brand]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!getEnt().isPro) {
        openUpgradeModal('Project Solution & BOM Details');
        return;
      }
      state.input.controllerBrand = el.dataset.ctrlBrand === 'HUIDU' ? 'HUIDU' : 'NOVASTAR';
      saveState();
      updateCalcLiveOutputs();
    });
  });

  document.querySelectorAll('[data-struct-mount]').forEach((el) => {
    el.addEventListener('click', () => {
      const nextMount = el.dataset.structMount;
      if (!nextMount || state.input.mounting === nextMount) return;
      state.input.mounting = nextMount;
      saveState();
      renderActiveTab();
    });
  });

  // Mount interactive 3D / CAD structural drawing viewer (Enterprise / Admin only)
  const structCanvas = document.getElementById('struct-3d-canvas');
  if (window.__activeStructViewer) {
    try { window.__activeStructViewer.destroy(); } catch {}
    window.__activeStructViewer = null;
  }
  if (structCanvas && getUiPlanMode() === 'admin') {
    const structReport = calculateWall(state.input, state.spares);
    const viewer = mountStructural3DViewer(structCanvas, structReport, {
      preset: 'ISO',
      groundClearanceFt: Number(state.input.groundClearanceFt) || 12,
    }, (vs) => {
      document.querySelectorAll('[data-struct-view]').forEach((b) => {
        b.classList.toggle('active', b.dataset.structView === vs.preset);
      });
    });
    window.__activeStructViewer = viewer;

    document.querySelectorAll('[data-struct-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.structView || 'ISO';
        viewer?.setViewPreset(mode);
        document.querySelectorAll('[data-struct-view]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
    document.getElementById('btn-struct-zoom-in')?.addEventListener('click', () => viewer?.zoomIn());
    document.getElementById('btn-struct-zoom-out')?.addEventListener('click', () => viewer?.zoomOut());

    const clearInp = document.getElementById('inp-struct-clearance');
    const clearLbl = document.getElementById('lbl-struct-clearance');
    clearInp?.addEventListener('input', (e) => {
      const val = Math.min(25, Math.max(6, Number(e.target.value) || 12));
      state.input.groundClearanceFt = val;
      if (clearLbl) clearLbl.textContent = `${val} ft`;
      viewer?.update(calculateWall(state.input, state.spares), { groundClearanceFt: val });
      saveState();
    });

    document.getElementById('chk-include-struct-3d')?.addEventListener('change', (e) => {
      state.pricing.includeStructural3d = Boolean(e.target.checked);
      saveState();
      showToast(state.pricing.includeStructural3d ? 'Structural 3D Drawing will be included in Client PDF' : 'Structural 3D Appendix turned off for PDF');
    });

    document.getElementById('btn-download-struct-png')?.addEventListener('click', () => {
      const curReport = calculateWall(state.input, state.spares);
      const effBrand = getEffectiveBrand();
      const pngUrl = viewer
        ? viewer.exportPngDataUrl({ brandName: effBrand.displayName, quoteRef: state.pricing.quoteRef })
        : renderStructuralSnapshotDataUrl(curReport, { preset: 'ISO', groundClearanceFt: state.input.groundClearanceFt || 12 }, 1280, 760, { brandName: effBrand.displayName, quoteRef: state.pricing.quoteRef });
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `${safeFilenamePart(state.pricing.quoteRef)}_Structural_${curReport.structuralLoad?.category || 'WALL'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Downloaded Structural Drawing (PNG) for WhatsApp / Email');
    });
  }

  document.querySelectorAll('[data-struct-id]').forEach((el) => {
    el.addEventListener('click', () => {
      state.input.structureOverrideId = el.dataset.structId || '';
      saveState();
      const rep = calculateWall(state.input, state.spares);
      renderCalcTab(rep, calculateQuote(rep, state.pricing));
    });
  });

  document.querySelectorAll('[data-spare-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.spareKey;
      const delta = Number(btn.dataset.delta);
      const report = calculateWall(state.input, state.spares);
      if (!state.spares.manual) {
        state.spares = { ...state.spares, ...report.autoSpares, manual: true };
      }
      state.spares[key] = Math.max(0, (Number(state.spares[key]) || 0) + delta);
      saveState();
      renderCalcTab(calculateWall(state.input, state.spares), calculateQuote(calculateWall(state.input, state.spares), state.pricing));
    });
  });
}

function bindCalcEvents() {
  const bindVal = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      fn(e.target.value);
      saveState();
      updateCalcLiveOutputs();
    });
  };

  bindVal('inp-build-name', (v) => { state.input.buildName = v; });
  bindVal('inp-width', (v) => { const n = parseFloat(v); if (n > 0) state.input.width = n; });
  bindVal('inp-height', (v) => { const n = parseFloat(v); if (n > 0) state.input.height = n; });
  bindVal('inp-cw', (v) => { state.input.customModW = Number(v); });
  bindVal('inp-ch', (v) => { state.input.customModH = Number(v); });
  bindVal('inp-cp', (v) => { state.input.customModWPower = Number(v); });
  bindVal('inp-crw', (v) => { state.input.customResW = Number(v); });
  bindVal('inp-crh', (v) => { state.input.customResH = Number(v); });
  bindVal('inp-cv', (v) => { state.input.customModVolt = Number(v); });
  bindVal('inp-ac-run', (v) => { state.input.acRunM = Number(v); });
  bindVal('inp-humidity', (v) => { state.input.humidity = Number(v); });
  bindVal('inp-temp', (v) => {
    state.input.ambientC = Number(v);
    const lbl = document.getElementById('lbl-temp');
    if (lbl) lbl.textContent = `${v}°C`;
  });

  bindVal('inp-client', (v) => { state.pricing.clientName = v; });
  bindVal('inp-ref', (v) => { state.pricing.quoteRef = v; });
  bindVal('inp-cost-sqft', (v) => { state.pricing.costPerSqFtInr = Number(v); });
  bindVal('inp-struct-sqft', (v) => { state.pricing.structurePerSqFtInr = Number(v); });
  bindVal('inp-proc-cost', (v) => { state.pricing.processorInr = Number(v); });
  bindVal('inp-inst-cost', (v) => { state.pricing.installInr = Math.max(0, Number(v) || 0); });
  bindVal('inp-spares-cost', (v) => { state.pricing.sparesInr = Math.max(0, Number(v) || 0); });
  bindVal('inp-margin', (v) => { state.pricing.marginPct = Number(v); });
  bindVal('inp-gst', (v) => { state.pricing.gstPct = Number(v); });

  bindVal('inp-brand-name', (v) => {
    if (state.brand.whiteLabelActive) state.brand.customBrandName = v;
    else state.brand.companyName = v;
    applyHeaderBranding();
  });
  bindVal('inp-brand-phone', (v) => { state.brand.phone = v; });
  bindVal('inp-brand-hsn', (v) => { state.brand.hsnCode = v; });
  bindVal('inp-brand-web', (v) => { state.brand.website = v; });
  bindVal('inp-brand-gstin', (v) => { state.brand.gstin = v; });
  bindVal('inp-brand-email', (v) => { state.brand.email = v; });
  bindVal('inp-brand-address', (v) => { state.brand.address = v; });
  bindVal('inp-brand-gst', (v) => { state.brand.gstNote = v; });

  const bindSel = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', (e) => { fn(e.target.value); saveState(); updateCalcLiveOutputs(); });
  };
  bindSel('sel-smps', (v) => { state.input.smpsId = v; });
  bindSel('sel-ac', (v) => { state.input.acSupply = v; });

  const bindChk = (id, fn, fullRerender = true) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', (e) => {
      fn(e.target.checked);
      saveState();
      applyHeaderBranding();
      if (fullRerender) renderActiveTab();
      else updateCalcLiveOutputs();
    });
  };
  bindChk('chk-custom-mod', (v) => { state.input.useCustomModule = v; });
  bindChk('chk-coastal', (v) => { state.input.isCoastal = v; }, false);
  bindChk('chk-monsoon', (v) => { state.input.isMonsoon = v; }, false);
  bindChk('chk-internal', (v) => { state.pricing.isInternalView = v; });
  document.getElementById('chk-include-3d')?.addEventListener('change', (e) => {
    if (!getEnt().hasFullAccess) {
      e.target.checked = false;
      openUpgradeModal('3D Views in PDF Quote (Enterprise / Admin)');
      return;
    }
    state.pricing.include3dViews = e.target.checked;
    saveState();
    syncInclude3dUI();
    updateCalcLiveOutputs();
  });
  bindChk('chk-whitelabel', (v) => { state.brand.whiteLabelActive = v; });
  bindChk('chk-qr', (v) => { state.brand.showQr = v; }, false);

  document.querySelectorAll('[data-env]').forEach((b) => {
    b.addEventListener('click', () => {
      const nextEnv = b.dataset.env;
      state.input.env = nextEnv;
      const first = PIXEL_PITCHES.find((p) => p.env === nextEnv);
      if (first) {
        state.input.pitchId = first.id;
        state.pricing.costPerSqFtInr = suggestCostPerSqFtInr(first.pitchMm, nextEnv);
        syncSuggestedRateFromServer(first.pitchMm, nextEnv).catch(() => {});
      }
      state.spares.manual = false;
      saveState();
      renderActiveTab();
    });
  });

  document.querySelectorAll('[data-mount]').forEach((b) => {
    b.addEventListener('click', () => {
      state.input.mounting = b.dataset.mount;
      saveState();
      renderActiveTab();
    });
  });

  document.querySelectorAll('[data-unit]').forEach((b) => {
    b.addEventListener('click', () => {
      const nextUnit = b.dataset.unit;
      if (nextUnit === state.input.unit) return;
      state.input.width = roundNum(convertLength(state.input.width, state.input.unit, nextUnit));
      state.input.height = roundNum(convertLength(state.input.height, state.input.unit, nextUnit));
      state.input.unit = nextUnit;
      saveState();
      renderActiveTab();
    });
  });

  document.querySelectorAll('[data-pitch]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = PIXEL_PITCHES.find((x) => x.id === b.dataset.pitch);
      if (!p) return;
      state.input.pitchId = p.id;
      state.pricing.costPerSqFtInr = suggestCostPerSqFtInr(p.pitchMm, state.input.env);
      syncSuggestedRateFromServer(p.pitchMm, state.input.env).catch(() => {});
      saveState();
      renderActiveTab();
    });
  });

  document.querySelectorAll('[data-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      state.spares.preset = b.dataset.preset;
      state.spares.manual = false;
      saveState();
      renderActiveTab();
    });
  });

  const resetAuto = document.getElementById('btn-spares-auto');
  if (resetAuto) {
    resetAuto.addEventListener('click', () => {
      state.spares.manual = false;
      saveState();
      renderActiveTab();
    });
  }

  document.querySelectorAll('[data-curr]').forEach((b) => {
    b.addEventListener('click', () => {
      state.pricing.currency = b.dataset.curr;
      saveState();
      renderActiveTab();
    });
  });

  const logoInput = document.getElementById('inp-logo-file');
  if (logoInput) {
    logoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Please select a valid image file (PNG/JPG/SVG).');
        return;
      }
      if (file.size > 350 * 1024) {
        showToast('Logo must be under 350 KB for offline storage.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
          state.brand.logoDataUrl = reader.result;
          saveState();
          applyHeaderBranding();
          renderPrintQuote(calculateWall(state.input, state.spares), calculateQuote(calculateWall(state.input, state.spares), state.pricing));
          showToast('Brand logo updated!');
        }
      };
      reader.readAsDataURL(file);
    });
  }

  const clearLogo = document.getElementById('btn-clear-logo');
  if (clearLogo) {
    clearLogo.addEventListener('click', () => {
      state.brand.logoDataUrl = '';
      saveState();
      applyHeaderBranding();
      renderPrintQuote(calculateWall(state.input, state.spares), calculateQuote(calculateWall(state.input, state.spares), state.pricing));
      showToast('Reset to default icon.');
    });
  }

  document.querySelectorAll('[data-team-preset]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!getEnt().hasFullAccess) {
        openUpgradeModal('Team Rate-Card Presets (Enterprise / Admin)');
        return;
      }
      const preset = (authState.ratePresets || []).find((x) => x.id === b.dataset.teamPreset);
      if (!preset) return;
      const r = calculateWall(state.input, state.spares);
      const srv = await requestServerQuoteAndGate(r, { presetId: preset.id, requireFeature: 'rate_presets' });
      if (!srv?.ok) return;
      authState.activeTeamPreset = preset.id;
      state.pricing.marginPct = preset.marginPct;
      state.pricing.structurePerSqFtInr = preset.structurePerSqFtInr;
      state.pricing.installInr = preset.installInr;
      state.pricing.gstPct = preset.gstPct;
      saveState();
      renderActiveTab();
      showToast(`Applied ${preset.label} team rate-card (server-verified)`);
    });
  });

  document.getElementById('btn-print-quote')?.addEventListener('click', exportQuotePdf);
  document.getElementById('btn-download-quote')?.addEventListener('click', exportQuoteHtml);
  document.getElementById('btn-save-project')?.addEventListener('click', handleSaveCurrentProject);
  document.getElementById('btn-whatsapp')?.addEventListener('click', copyWhatsAppQuote);
}

// ── PIXELS TAB ──────────────────────────────────────────────────────────────
function renderPixelsTab(r) {
  const el = document.getElementById('tab-pixels');
  const filtered = PIXEL_PITCHES.filter((p) => state.pixelFilter === 'ALL' || p.env === state.pixelFilter);
  const portPct = Math.min(100, Math.round((r.ports8Bit / r.controller.ports) * 100));

  el.innerHTML = `
    <div class="card accent-cyan">
      <div class="card-header">
        <div>
          <h2 class="card-title">Live Processor &amp; Port Load</h2>
          <p class="card-sub">${esc(r.controller.brand)} ${esc(r.controller.model)} • ${r.controller.ports} ports</p>
        </div>
        <span class="badge ${r.totalPixels > 8847360 ? 'red' : 'green'}">${f1(r.totalPixels / 1e6)} MP</span>
      </div>
      <div class="metric-grid">
        <div class="metric-box">
          <div class="metric-label">Resolution</div>
          <div class="metric-value">${r.totalResW}×${r.totalResH}</div>
          <div class="metric-note">${r.densitySqM.toLocaleString('en-IN')} px/m²</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">8-Bit Ports</div>
          <div class="metric-value">${r.ports8Bit} / ${r.controller.ports}</div>
          <div class="metric-note">650k px/port limit</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">10-Bit HDR Ports</div>
          <div class="metric-value">${r.ports10Bit}</div>
          <div class="metric-note">320k px/port limit</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Viewing Dist.</div>
          <div class="metric-value">${f1(r.optViewM)} m</div>
          <div class="metric-note">Min ${f1(r.minViewM)}m • Max ${f0(r.maxViewM)}m</div>
        </div>
      </div>
      <div class="score-track"><div class="score-fill ${portPct > 90 ? 'low' : 'top'}" style="width:${portPct}%;"></div></div>
      <div class="spec-row"><span class="spec-k">Data Trunk Spec</span><span class="spec-v" style="font-size:11.5px;">${esc(r.dataCableLabel)}</span></div>
      <div class="spec-row"><span class="spec-k">Controller Inputs</span><span class="spec-v" style="font-size:11.5px;">${esc(r.controller.inputs)}</span></div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Pixel Pitch Catalog</h2>
          <p class="card-sub">Tap any row to load into the Calculator</p>
        </div>
      </div>
      <div class="segmented">
        <button type="button" data-pfilter="ALL" class="${state.pixelFilter === 'ALL' ? 'active' : ''}">All (${PIXEL_PITCHES.length})</button>
        <button type="button" data-pfilter="INDOOR" class="${state.pixelFilter === 'INDOOR' ? 'active' : ''}">Indoor</button>
        <button type="button" data-pfilter="OUTDOOR" class="${state.pixelFilter === 'OUTDOOR' ? 'active' : ''}">Outdoor</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Pitch</th><th>Env</th><th>Module</th><th>Pixels</th><th>View (m)</th><th>Nits</th></tr>
          </thead>
          <tbody>
            ${filtered.map((p) => `
              <tr class="pitch-row ${state.input.pitchId === p.id ? 'pitch-selected' : ''}" data-pick-pitch="${p.id}">
                <td><strong>${esc(p.code)}</strong><div style="font-size:10.5px;color:var(--text-muted);">${esc(p.usage)}</div></td>
                <td><span class="badge ${p.env === 'OUTDOOR' ? 'amber' : ''}">${p.env === 'OUTDOOR' ? 'OUT' : 'IN'}</span></td>
                <td class="mono">${p.modW}×${p.modH}</td>
                <td class="mono">${p.resW}×${p.resH}</td>
                <td class="mono">${p.minM}–${p.optM}</td>
                <td class="mono">${p.nits}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  el.querySelectorAll('[data-pfilter]').forEach((b) => {
    b.addEventListener('click', () => {
      state.pixelFilter = b.dataset.pfilter;
      renderPixelsTab(r);
    });
  });

  el.querySelectorAll('[data-pick-pitch]').forEach((row) => {
    row.addEventListener('click', () => {
      const p = PIXEL_PITCHES.find((x) => x.id === row.dataset.pickPitch);
      if (!p) return;
      state.input.env = p.env;
      state.input.pitchId = p.id;
      state.input.useCustomModule = false;
      state.pricing.costPerSqFtInr = suggestCostPerSqFtInr(p.pitchMm, p.env);
      saveState();
      showToast(`Loaded ${p.code} into Calculator`);
      switchTab('calc');
    });
  });
}

// ── 3D VIEW TAB (WebGL Z-Buffer + Automatic Canvas 2D Fallback) ─────────────
const CAMERA_PRESETS = [
  { id: 'iso_f', label: 'Iso Front', yaw: -32, pitch: 16, zoom: 1.0 },
  { id: 'front', label: 'Front', yaw: 0, pitch: 0, zoom: 1.05 },
  { id: 'back', label: 'Back', yaw: 180, pitch: 4, zoom: 1.05 },
  { id: 'left', label: 'Left', yaw: -90, pitch: 4, zoom: 1.0 },
  { id: 'right', label: 'Right', yaw: 90, pitch: 4, zoom: 1.0 },
  { id: 'iso_b', label: 'Iso Back', yaw: 148, pitch: 16, zoom: 1.0 },
  { id: 'top', label: 'Top', yaw: -18, pitch: 62, zoom: 0.95 },
];

const TEST_PATTERNS = [
  { id: 'SHOWREEL', label: 'Studio Wave' },
  { id: 'CYAN_GRID', label: 'Calib Grid' },
  { id: 'COLOR_BARS', label: 'Color Bars' },
  { id: 'PURE_WHITE', label: 'White Check' },
  { id: 'POWER_OFF', label: 'Off / Mask' },
];

function getFacingLabel(yaw) {
  const n = ((yaw % 360) + 360) % 360;
  if (n < 45 || n > 315) return 'Front View';
  if (n >= 45 && n < 135) return 'Right Side';
  if (n >= 135 && n <= 225) return 'Rear (SMPS/RX)';
  return 'Left Side';
}

function render3DTab(r) {
  const el = document.getElementById('tab-view3d');
  if (!el) return;
  if (unmount3D) {
    unmount3D();
    unmount3D = null;
  }

  const v = state.view3d;
  const subjectDims = v.subject === 'FULL_WALL'
    ? (r.isMagneticFrame
        ? `${f2(r.exactWft)}×${f2(r.exactHft)} ft • ${r.modCols}×${r.modRows} mag mods`
        : `${f2(r.exactWft)}×${f2(r.exactHft)} ft • ${r.cabinet.cabCols}×${r.cabinet.cabRows} cab`)
    : v.subject === 'CABINET'
      ? `${r.cabinet.spec.w}×${r.cabinet.spec.h}×${r.cabinet.spec.d} mm • ${r.cabinet.modsPerCabW}×${r.cabinet.modsPerCabH} mod`
      : `${f0(r.modW)}×${f0(r.modH)} mm • ${r.modResW}×${r.modResH} px`;

  el.innerHTML = `
    <div class="segmented" role="group" aria-label="3D Subject">
      <button type="button" data-3d-sub="FULL_WALL" class="${v.subject === 'FULL_WALL' ? 'active' : ''}">Full Wall</button>
      <button type="button" data-3d-sub="CABINET" class="${v.subject === 'CABINET' ? 'active' : ''}">Cabinet</button>
      <button type="button" data-3d-sub="MODULE" class="${v.subject === 'MODULE' ? 'active' : ''}">Module</button>
    </div>

    <div class="viewport-3d-wrap">
      <canvas id="viewport-3d-canvas" class="viewport-3d-canvas" aria-label="Interactive 3D LED wall preview"></canvas>
      <div class="viewport-hud-tl">
        <span id="hud-facing" class="hud-pill">${esc(getFacingLabel(v.yaw))}</span>
      </div>
      <div class="viewport-hud-tr">
        <span id="hud-engine" class="hud-pill engine">Initializing…</span>
      </div>
      <div class="viewport-hud-bottom">
        <span class="hud-pill">${esc(subjectDims)}</span>
        <span id="hud-angles" class="hud-pill">${Math.round(v.yaw)}° / ${Math.round(v.pitch)}°</span>
      </div>
    </div>
    <p class="viewport-hint">Drag to orbit 360° • Scroll to zoom • Double-tap to reset camera</p>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Camera Angles &amp; Zoom</h2>
          <p class="card-sub">Inspect front LED face, side latches, and rear SMPS/RX bay</p>
        </div>
        <div class="btn-row" style="flex:0;">
          <button id="btn-3d-zoom-out" class="chip" type="button" aria-label="Zoom out">−</button>
          <button id="btn-3d-zoom-in" class="chip" type="button" aria-label="Zoom in">+</button>
          <button id="btn-3d-reset" class="chip" type="button">Reset</button>
        </div>
      </div>
      <div class="preset-strip">
        ${CAMERA_PRESETS.map((p) => `<button type="button" class="chip" data-3d-preset="${p.id}">${esc(p.label)}</button>`).join('')}
      </div>
      <div class="switch-row">
        <div>
          <strong>Add 3D View Angles as Page 2 in PDF Quote</strong>
          <span>Includes Iso Front, Front, Side &amp; Rear SMPS/RX renders</span>
        </div>
        <label class="toggle">
          <input id="chk-3d-include-pdf" type="checkbox" ${state.pricing.include3dViews ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div class="btn-row">
        <button id="btn-3d-export-pdf" class="btn primary" type="button">🖨️ ${state.pricing.include3dViews ? 'Export 2-Page PDF (w/ 3D)' : 'Export PDF Quote'}</button>
        <button id="btn-3d-download-png" class="btn" type="button">⬇️ Save 3D PNG</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Display Pattern &amp; Layers</h2>
          <p class="card-sub">Toggle cabinet/tile seams or exploded hardware assembly</p>
        </div>
        <span class="badge">${esc(r.pitchLabel)}</span>
      </div>
      <div class="chip-row">
        ${TEST_PATTERNS.map((p) => `<button type="button" class="chip ${v.pattern === p.id ? 'active' : ''}" data-3d-pat="${p.id}">${esc(p.label)}</button>`).join('')}
      </div>

      <div class="switch-row">
        <div>
          <strong>Cabinet &amp; Module Tile Grid</strong>
          <span>Crisp cyan cabinet bezels + inner module seam overlay</span>
        </div>
        <label class="toggle">
          <input id="chk-3d-grid" type="checkbox" ${v.showGrid ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="switch-row">
        <div>
          <strong>Exploded Hardware View</strong>
          <span>Separates LED mask, frame, SMPS/RX cards &amp; rear truss</span>
        </div>
        <label class="toggle">
          <input id="chk-3d-exp" type="checkbox" ${v.exploded ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="switch-row">
        <div>
          <strong>Auto Turntable 360°</strong>
          <span>Continuous showroom spin for client presentations</span>
        </div>
        <label class="toggle">
          <input id="chk-3d-spin" type="checkbox" ${v.autoRotate ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>

      <div class="switch-row">
        <div>
          <strong>Force Canvas 3D Fallback</strong>
          <span>Use pure 2D perspective renderer if WebGL looks glitchy on a device</span>
        </div>
        <label class="toggle">
          <input id="chk-3d-fallback" type="checkbox" ${v.forceFallback ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Synced Wall Specs</h2>
          <p class="card-sub">Live from Calculator tab</p>
        </div>
        <button id="btn-3d-edit-calc" class="chip" type="button">Edit in Calc</button>
      </div>
      <div class="spec-list">
        <div class="spec-row"><span class="spec-k">Wall Matrix</span><span class="spec-v">${r.isMagneticFrame ? `0 cabs • ${r.modCols}×${r.modRows} magnetic mods` : `${r.cabinet.cabCols}×${r.cabinet.cabRows} cabs (${r.modCols}×${r.modRows} mods)`}</span></div>
        <div class="spec-row"><span class="spec-k">${r.isMagneticFrame ? 'Frame System' : 'Cabinet Spec'}</span><span class="spec-v">${esc(r.isMagneticFrame ? r.msFrameProfile : `${r.cabinet.spec.name} (${r.cabinet.spec.ip})`)}</span></div>
        <div class="spec-row"><span class="spec-k">Modules / Cabinet</span><span class="spec-v">${r.cabinet.modsPerCabW}×${r.cabinet.modsPerCabH} (${r.cabinet.modsPerCabW * r.cabinet.modsPerCabH} pcs)</span></div>
        <div class="spec-row"><span class="spec-k">Primary Metal</span><span class="spec-v">${esc(r.primaryMetal.shortName)} (${r.primaryMetal.score}/100)</span></div>
        <div class="spec-row"><span class="spec-k">Total Weight / Load</span><span class="spec-v">${f0(r.totalWeightKg)} kg • ${f2(r.peakKw)} kW peak</span></div>
      </div>
    </div>
  `;

  const canvas = document.getElementById('viewport-3d-canvas');
  const engineEl = document.getElementById('hud-engine');
  const facingEl = document.getElementById('hud-facing');
  const anglesEl = document.getElementById('hud-angles');

  const updateAngleHud = (yaw, pitch) => {
    const ny = Math.round(((yaw % 360) + 540) % 360 - 180);
    if (anglesEl) anglesEl.textContent = `${ny}° / ${Math.round(pitch)}°`;
    if (facingEl) facingEl.textContent = getFacingLabel(yaw);
  };

  if (canvas) {
    unmount3D = mount3DViewport(
      canvas,
      () => calculateWall(state.input, state.spares),
      () => state.view3d,
      (name) => {
        if (!engineEl) return;
        engineEl.textContent = name;
        engineEl.classList.toggle('fallback', name.includes('Fallback'));
        engineEl.classList.toggle('engine', !name.includes('Fallback'));
      },
      updateAngleHud
    );

    // Drag to orbit 360°
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let lastTap = 0;

    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      const now = Date.now();
      if (now - lastTap < 280) {
        state.view3d.yaw = -32;
        state.view3d.pitch = 16;
        state.view3d.zoom = 1.0;
        saveState();
        updateAngleHud(state.view3d.yaw, state.view3d.pitch);
      }
      lastTap = now;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      state.view3d.autoRotate = false;
      const spinChk = document.getElementById('chk-3d-spin');
      if (spinChk) spinChk.checked = false;
      state.view3d.yaw += dx * 0.55;
      state.view3d.pitch = Math.max(-75, Math.min(78, state.view3d.pitch + dy * 0.45));
      updateAngleHud(state.view3d.yaw, state.view3d.pitch);
    });
    const endDrag = () => {
      if (dragging) {
        dragging = false;
        saveState();
      }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      state.view3d.zoom = Math.max(0.55, Math.min(2.2, state.view3d.zoom - e.deltaY * 0.0012));
      saveState();
    }, { passive: false });
  }

  el.querySelectorAll('[data-3d-sub]').forEach((b) => {
    b.addEventListener('click', () => {
      state.view3d.subject = b.dataset['3dSub'];
      saveState();
      render3DTab(r);
    });
  });

  el.querySelectorAll('[data-3d-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = CAMERA_PRESETS.find((x) => x.id === b.dataset['3dPreset']);
      if (!p) return;
      state.view3d.yaw = p.yaw;
      state.view3d.pitch = p.pitch;
      state.view3d.zoom = p.zoom;
      state.view3d.autoRotate = false;
      const spinChk = document.getElementById('chk-3d-spin');
      if (spinChk) spinChk.checked = false;
      saveState();
      updateAngleHud(p.yaw, p.pitch);
    });
  });

  el.querySelectorAll('[data-3d-pat]').forEach((b) => {
    b.addEventListener('click', () => {
      state.view3d.pattern = b.dataset['3dPat'];
      saveState();
      el.querySelectorAll('[data-3d-pat]').forEach((x) => x.classList.toggle('active', x.dataset['3dPat'] === state.view3d.pattern));
    });
  });

  document.getElementById('btn-3d-zoom-in')?.addEventListener('click', () => {
    state.view3d.zoom = Math.min(2.2, state.view3d.zoom + 0.16);
    saveState();
  });
  document.getElementById('btn-3d-zoom-out')?.addEventListener('click', () => {
    state.view3d.zoom = Math.max(0.55, state.view3d.zoom - 0.16);
    saveState();
  });
  document.getElementById('btn-3d-reset')?.addEventListener('click', () => {
    state.view3d.yaw = -32;
    state.view3d.pitch = 16;
    state.view3d.zoom = 1.0;
    state.view3d.exploded = false;
    state.view3d.autoRotate = false;
    saveState();
    render3DTab(r);
  });

  const bind3dChk = (id, key, remount = false) => {
    document.getElementById(id)?.addEventListener('change', (e) => {
      state.view3d[key] = e.target.checked;
      saveState();
      if (remount) render3DTab(r);
    });
  };
  bind3dChk('chk-3d-grid', 'showGrid');
  bind3dChk('chk-3d-exp', 'exploded');
  bind3dChk('chk-3d-spin', 'autoRotate');
  bind3dChk('chk-3d-fallback', 'forceFallback', true);

  document.getElementById('chk-3d-include-pdf')?.addEventListener('change', (e) => {
    state.pricing.include3dViews = e.target.checked;
    saveState();
    syncInclude3dUI();
    renderPrintQuote(r, calculateQuote(r, state.pricing));
    showToast(e.target.checked ? 'Page 2 (3D Views) enabled for PDF quote' : 'Page 2 (3D Views) turned off');
  });
  document.getElementById('btn-3d-export-pdf')?.addEventListener('click', exportQuotePdf);
  document.getElementById('btn-3d-download-png')?.addEventListener('click', export3DSnapshotPng);

  document.getElementById('btn-3d-edit-calc')?.addEventListener('click', () => switchTab('calc'));
}

// ── DIAGNOSE TAB ────────────────────────────────────────────────────────────
function renderDiagnoseTab() {
  const el = document.getElementById('tab-diagnose');
  const allChecks = FAULT_CHECKLIST.flatMap((c) => c.checks);
  const doneCount = allChecks.filter((ch) => state.diagChecked[ch.id]).length;

  el.innerHTML = `
    <div class="card accent-amber">
      <div class="card-header">
        <div>
          <h2 class="card-title">Interactive Field Fault Checklist</h2>
          <p class="card-sub">${doneCount} / ${allChecks.length} checks verified</p>
        </div>
        <button id="btn-reset-diag" class="chip" type="button">Reset</button>
      </div>
      <div class="score-track"><div class="score-fill top" style="width:${Math.round((doneCount / Math.max(1, allChecks.length)) * 100)}%;"></div></div>
    </div>

    ${FAULT_CHECKLIST.map((cat) => `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${esc(cat.category)}</h2>
          <span class="badge ${cat.severity === 'CRITICAL' ? 'red' : cat.severity === 'HIGH' ? 'amber' : ''}">${esc(cat.severity)}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${cat.checks.map((ch) => {
            const checked = Boolean(state.diagChecked[ch.id]);
            return `
              <label class="check-item ${checked ? 'done' : ''}">
                <input type="checkbox" data-diag="${ch.id}" ${checked ? 'checked' : ''} />
                <div>
                  <div class="check-title">${esc(ch.title)}</div>
                  <div class="check-action">${esc(ch.action)}</div>
                </div>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `).join('')}

    <div class="card">
      <h2 class="card-title">Receiver Card Status LED Decoder</h2>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${RX_LED_PATTERNS.map((pt) => `
          <div class="metal-card">
            <div class="metal-top">
              <strong>${esc(pt.pattern)}</strong>
              <span class="badge ${pt.state === 'Healthy' ? 'green' : pt.state === 'Critical' ? 'red' : 'amber'}">${esc(pt.state)}</span>
            </div>
            <span style="font-size:12px;color:var(--text-muted);">${esc(pt.meaning)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  el.querySelectorAll('[data-diag]').forEach((cb) => {
    cb.addEventListener('change', () => {
      state.diagChecked[cb.dataset.diag] = cb.checked;
      saveState();
      renderDiagnoseTab();
    });
  });

  const resetBtn = document.getElementById('btn-reset-diag');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.diagChecked = {};
      saveState();
      renderDiagnoseTab();
    });
  }
}

// ── GUIDE TAB ───────────────────────────────────────────────────────────────
function renderGuideTab() {
  const el = document.getElementById('tab-guide');
  const allItems = INSTALL_GUIDE_SECTIONS.flatMap((s, si) => s.items.map((_, ii) => `${si}_${ii}`));
  const done = allItems.filter((k) => state.guideChecked[k]).length;

  el.innerHTML = `
    <div class="card accent-green">
      <div class="card-header">
        <div>
          <h2 class="card-title">Installation &amp; Commissioning Guide</h2>
          <p class="card-sub">${done} / ${allItems.length} field steps signed off</p>
        </div>
        <button id="btn-reset-guide" class="chip" type="button">Reset</button>
      </div>
      <div class="score-track"><div class="score-fill top" style="width:${Math.round((done / Math.max(1, allItems.length)) * 100)}%;"></div></div>
    </div>

    ${INSTALL_GUIDE_SECTIONS.map((sec, si) => `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${esc(sec.title)}</h2>
          <span class="badge">${esc(sec.env)}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${sec.items.map((item, ii) => {
            const key = `${si}_${ii}`;
            const checked = Boolean(state.guideChecked[key]);
            return `
              <label class="check-item ${checked ? 'done' : ''}">
                <input type="checkbox" data-guide="${key}" ${checked ? 'checked' : ''} />
                <div class="check-title" style="font-weight:500;">${esc(item)}</div>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `).join('')}

    <div class="disclaimer-banner">
      <span>⚠️</span>
      <span>Indicative engineering estimate; verify structural drawings and site load on-site.</span>
    </div>
  `;

  el.querySelectorAll('[data-guide]').forEach((cb) => {
    cb.addEventListener('change', () => {
      state.guideChecked[cb.dataset.guide] = cb.checked;
      saveState();
      renderGuideTab();
    });
  });

  const resetBtn = document.getElementById('btn-reset-guide');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.guideChecked = {};
      saveState();
      renderGuideTab();
    });
  }
}

// ── 1-PAGE PRINT / PDF QUOTATION ────────────────────────────────────────────
function renderPrintQuote(r, q) {
  const sheet = document.getElementById('print-quote-sheet');
  if (!sheet) return;
  const eff = getEffectiveBrand();
  const brandName = eff.displayName || 'Connect Media Solutions';
  const logoSrc = eff.logoSrc;
  const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const gstLine = eff.gstin ? ` • GSTIN: ${esc(eff.gstin)}` : '';
  const watermarkUrl = getLockedWatermarkPageDataUrl();
  const wmOverlayHtml = watermarkUrl
    ? `<img class="pq-watermark-overlay" src="${watermarkUrl}" alt="" aria-hidden="true" />`
    : '';
  const lockedAttributionHtml = `<div style="font-size:7.6px;color:#475569;margin-top:2px;">Generated via ${esc(LOCKED_CMS_WATERMARK.companyTitle)} • ${esc(LOCKED_CMS_WATERMARK.gstin)} • ${esc(LOCKED_CMS_WATERMARK.website)}</div>`;

  sheet.innerHTML = `
    <div class="pq-page">
    <div class="pq-header">
      <div class="pq-brand">
        <img src="${esc(logoSrc)}" alt="Logo" />
        <div>
          <h1>${esc(brandName)}</h1>
          <p>${esc(state.brand.tagline)}</p>
          <p>${esc(state.brand.phone)} • ${esc(state.brand.website)}${gstLine}</p>
          ${state.brand.address ? `<p style="font-size:8.5px;color:#94A3B8;">${esc(state.brand.address)}</p>` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <span class="pq-badge ${q.isInternalView ? 'internal' : ''}">${q.isInternalView ? 'INTERNAL ESTIMATE' : 'CLIENT QUOTATION'}</span>
        <p style="margin:6px 0 0;font-size:10px;color:#CBD5E1;">Ref: ${esc(state.pricing.quoteRef)}<br/>Date: ${esc(dateStr)}</p>
      </div>
    </div>

    <div class="pq-meta">
      <div><small style="color:#64748B;">CLIENT / SITE</small><br/><strong>${esc(state.pricing.clientName)} — ${esc(state.input.buildName)}</strong></div>
      <div style="text-align:right;"><small style="color:#64748B;">SYSTEM TYPE &amp; PITCH</small><br/><strong>${r.env} • ${esc(r.pitchLabel)} • ${esc(state.input.mounting.replace('_', ' '))}</strong></div>
    </div>

    <div class="pq-grid">
      <div class="pq-box">
        <h3>Display Matrix &amp; Cabinet</h3>
        <div class="pq-rows">
          <div class="pq-row"><span>Exact Size (ft)</span><strong>${f2(r.exactWft)} × ${f2(r.exactHft)} ft</strong></div>
          <div class="pq-row"><span>Exact Size (m)</span><strong>${f2(r.exactWm)} × ${f2(r.exactHm)} m</strong></div>
          <div class="pq-row"><span>Area / Ratio</span><strong>${f1(r.areaSqFt)} ft² (${esc(r.aspectRatioText)})</strong></div>
          <div class="pq-row"><span>Matrix (${r.isMagneticFrame ? 'Mag Grid' : 'Mod / Cab'})</span><strong>${r.isMagneticFrame ? `${r.modCols}×${r.modRows} mod (0 cab)` : `${r.modCols}×${r.modRows} • ${r.cabinet.cabCols}×${r.cabinet.cabRows}`}</strong></div>
          <div class="pq-row"><span>Resolution</span><strong>${r.totalResW}×${r.totalResH} (${f1(r.totalPixels / 1e6)} MP)</strong></div>
          <div class="pq-row"><span>Viewing Dist.</span><strong>Min ${f1(r.minViewM)}m / Opt ${f1(r.optViewM)}m</strong></div>
          <div class="pq-row"><span>${r.isMagneticFrame ? 'Magnets / Weight' : 'Cabinet / Weight'}</span><strong>${r.isMagneticFrame ? `${r.magneticPillars}× mag • ${f0(r.totalWeightKg)} kg` : `${esc(r.cabinet.spec.ip)} • ${f0(r.totalWeightKg)} kg`}</strong></div>
        </div>
      </div>
      <div class="pq-box">
        <h3>Electrical, Wiring &amp; Metal</h3>
        <div class="pq-rows">
          <div class="pq-row"><span>Peak / Avg Load</span><strong>${f2(r.peakKw)} / ${f2(r.avgKw)} kW</strong></div>
          <div class="pq-row"><span>Main / Branch MCB</span><strong>${esc(r.mainBreakerLabel)} / ${r.branchCircuits}×</strong></div>
          <div class="pq-row"><span>SMPS / DG</span><strong>${r.smpsCount}× (${r.genKva} kVA DG)</strong></div>
          <div class="pq-row"><span>Main AC Feeder</span><strong>${esc(r.mainCableLabel)}</strong></div>
          <div class="pq-row"><span>Controller / Ports</span><strong>${esc(r.controller.model)} (${r.ports8Bit}p)</strong></div>
          <div class="pq-row"><span>Structure Metal</span><strong>${esc(r.primaryMetal.shortName)}</strong></div>
          <div class="pq-row"><span>Fasteners</span><strong>${r.isMagneticFrame ? (r.env === 'OUTDOOR' ? 'Magnets + SS Tether' : 'M4/M6 Magnets') : (state.input.isCoastal ? 'SS316 Marine' : 'SS304')}</strong></div>
        </div>
      </div>
    </div>

    <div class="pq-strip">
      <div>
        <strong style="color:#B45309;font-size:9.5px;text-transform:uppercase;">${r.isMagneticFrame ? 'Magnetic MS Frame (Cabinetless) &amp; Environment' : 'Cabinet Layout &amp; Environment'}</strong><br/>
        <span style="font-size:10px;">${r.isMagneticFrame ? `${esc(r.msFrameProfile)} • ` : ''}${r.windLoadKn > 0 ? `Wind @${r.windSpeedKmh} km/h: ${f1(r.windLoadKn)} kN (${f0(r.windPressureNm2)} N/m²) • ` : 'Indoor • '}RH ${r.humidity}% • ${esc(r.perPhaseHint)}</span>
      </div>
      <div>${r.isMagneticFrame
        ? buildCabinetGridSvg(r.modCols, r.modRows, 92, 64, r.modW, r.modH, false)
        : buildCabinetGridSvg(r.cabinet.cabCols, r.cabinet.cabRows, 96, 48, r.cabinet.spec.w, r.cabinet.spec.h, false)}</div>
    </div>

    ${r.projectSolution ? (() => {
      const ps = r.projectSolution;
      const ctrlLabel = `${ps.controllerQty > 1 ? `${ps.controllerQty}× ` : ''}${ps.controller.brand} ${ps.controller.model}`;
      return `
        <div class="pq-box" style="margin-bottom:8px;">
          <h3>Project Solution &amp; BOM Details (${esc(ps.brandLabel)} • ${ps.softwareStack.map((s) => esc(s.name)).join(' / ')})</h3>
          <div class="pq-bom-top">
            <div><strong>Controller:</strong> ${esc(ctrlLabel)} <span style="color:#475569;">(Max ${f2(ps.controller.maxPx / 1e6)}M px, ${ps.controller.ports} ports)</span></div>
            <div><strong>RX Cards:</strong> ${ps.rxCardCount}× ${esc(ps.rxCard.model)} <span style="color:#475569;">(${esc(ps.rxCard.capacityLabel)})</span></div>
          </div>
          <div class="pq-bom-grid">
            ${ps.bomItems.map((it) => `
              <div class="pq-bom-item"><strong>${it.qty}×</strong> ${esc(it.label)}<br/><span style="color:#64748B;font-size:8px;">${esc(it.note)}</span></div>
            `).join('')}
          </div>
        </div>
      `;
    })() : ''}

    ${getUiPlanMode() === 'admin' && r.structuralLoad ? (() => {
      const sl = r.structuralLoad;
      const cv = sl.civilRequirement || {};
      return `
        <div class="pq-box" style="margin-bottom:8px;">
          <h3>Structural Load, Mounting &amp; Hardware (${esc(sl.categoryLabel)} • +${sl.frameAllowancePct}% Frame)</h3>
          <div class="pq-rows" style="display:grid;grid-template-columns:1fr 1fr;gap:3px 14px;font-size:9.3px;">
            <div><strong>Total Dead Load:</strong> ${f1(sl.totalDeadLoadKg)} kg (Cab ${f1(sl.cabinetWeightKg)} + MS ${f1(sl.frameWeightKg)} kg)</div>
            <div><strong>${esc(cv.primaryLabel || 'Civil Req')}:</strong> ${esc(cv.primaryValue || '')}</div>
            <div><strong>${esc(cv.secondaryLabel || 'Load Capacity')}:</strong> ${esc(cv.secondaryValue || '')}</div>
            <div><strong>MS Box Pipe:</strong> ${sl.msPipeRunningM} m (${esc(sl.pipeProfile)})</div>
            <div><strong>Anchors / Interlocks:</strong> ${sl.anchorFastenerQty}× M12×100mm • ${sl.interlockQty}× interlocks</div>
            <div><strong>Clamps / Safety Wire:</strong> ${sl.clampQty}× clamps • ${sl.safetyWireQty}× wire ropes</div>
          </div>
          <div style="margin-top:4px;font-size:8.4px;color:#334155;"><strong>Tools:</strong> ${(sl.equipmentChecklist || []).map((t) => esc(t.label)).join(' • ')}</div>
          <div style="margin-top:3px;font-size:7.8px;color:#B45309;font-weight:700;">${esc(sl.disclaimer)}</div>
        </div>
      `;
    })() : ''}

    <div class="pq-box" style="margin-bottom:10px;">
      <h3>Recommended Field Spares Kit (${esc(r.spares.scaleNote)})</h3>
      <div class="pq-rows" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 10px;font-size:10px;">
        <div>• <strong>${r.spares.modules}×</strong> LED Modules (same bin)</div>
        <div>• <strong>${r.spares.smps}×</strong> SMPS Units</div>
        <div>• <strong>${r.spares.rx}×</strong> Pre-flashed RX Cards</div>
        <div>• <strong>${r.spares.hub75}×</strong> HUB75 Ribbons</div>
        <div>• <strong>${r.spares.cat6}×</strong> Cat6 STP Cables</div>
        <div>• <strong>${r.spares.kits}×</strong> SS304 / Sealant Kits</div>
      </div>
    </div>

    <div class="pq-box">
      <h3>Commercial Summary (${q.currency} • HSN ${esc(state.brand.hsnCode)})</h3>
      <div class="pq-rows">
        ${q.isInternalView ? `
          <div class="pq-row"><span>Hardware &amp; Cabinet Base (${f1(r.areaSqFt)} ft²)</span><strong>${formatMoney(q.hw, q.currency)}</strong></div>
          <div class="pq-row"><span>Structure Fabrication (${esc(r.primaryMetal.shortName)})</span><strong>${formatMoney(q.struct, q.currency)}</strong></div>
          <div class="pq-row"><span>Controller / Processor</span><strong>${formatMoney(q.proc, q.currency)}</strong></div>
          <div class="pq-row"><span>Installation &amp; DB Cabling</span><strong>${formatMoney(q.inst, q.currency)}</strong></div>
          <div class="pq-row"><span>Spares Allowance</span><strong>${formatMoney(q.spr, q.currency)}</strong></div>
          <div class="pq-row"><span>Internal Margin (${f1(q.marginPct)}%)</span><strong style="color:#B45309;">${formatMoney(q.margin, q.currency)}</strong></div>
        ` : `
          <div class="pq-row"><span>Turnkey LED Display System (${f1(r.areaSqFt)} ft² • ${esc(r.pitchLabel)})</span><strong>${formatMoney(q.hw + q.struct + q.margin * 0.72, q.currency)}</strong></div>
          <div class="pq-row"><span>Video Processor (${esc(r.controller.brand)} ${esc(r.controller.model)})</span><strong>${formatMoney(q.proc + q.margin * 0.14, q.currency)}</strong></div>
          <div class="pq-row"><span>Installation, Mounting &amp; Commissioning</span><strong>${formatMoney(q.inst + q.margin * 0.10, q.currency)}</strong></div>
          <div class="pq-row"><span>Recommended Field Spares Kit</span><strong>${formatMoney(q.spr + q.margin * 0.04, q.currency)}</strong></div>
        `}
        <div class="pq-row" style="border-top:1px solid #CBD5E1;padding-top:4px;margin-top:3px;"><span>Subtotal (Ex-GST) • ~${formatMoney(q.ratePerSqFt, q.currency)}/ft²</span><strong>${formatMoney(q.subtotal, q.currency)}</strong></div>
        <div class="pq-row"><span>GST (${f0(q.gstPct)}% — ${esc(state.brand.gstNote)})</span><strong>${formatMoney(q.gst, q.currency)}</strong></div>
        <div class="pq-total"><span>TOTAL PAYABLE (INC. GST)</span><span>${formatMoney(q.grandTotal, q.currency)}</span></div>
      </div>
    </div>

    <div class="pq-footer">
      <div>
        <div>Quote valid ${state.pricing.validityDays} days • ${esc(state.brand.gstNote)}</div>
        <div style="font-size:8.5px;">${esc(brandName)}${gstLine} • ${esc(state.brand.phone)} • ${esc(state.brand.website)}</div>
        ${state.brand.address ? `<div style="font-size:8px;color:#64748B;">${esc(state.brand.address)}</div>` : ''}
        ${lockedAttributionHtml}
        <div class="pq-disclaimer">${esc(r.disclaimer)}</div>
        <div style="margin-top:12px;">Authorized Signatory: _______________________________</div>
      </div>
      ${state.brand.showQr ? `
        <div class="pq-qr">
          ${buildQrSvg(state.brand.website, 62)}
          <div style="font-size:7.5px;margin-top:2px;">${esc(state.brand.website)}</div>
        </div>
      ` : ''}
    </div>
    ${wmOverlayHtml}
    </div>
    ${getEnt().hasFullAccess && state.pricing.include3dViews ? buildPrint3DPageHtml(r, brandName, logoSrc, gstLine, wmOverlayHtml, lockedAttributionHtml) : ''}
    ${getEnt().hasFullAccess && state.pricing.includeStructural3d !== false ? buildPrintStructuralAppendixHtml(r, brandName, logoSrc, wmOverlayHtml, lockedAttributionHtml) : ''}
  `;
}

function buildPrintStructuralAppendixHtml(r, brandName, logoSrc, wmOverlayHtml = '', lockedAttributionHtml = '') {
  const sl = r.structuralLoad || {};
  const cv = sl.civilRequirement || {};
  const clearanceFt = Number(state.input?.groundClearanceFt) || 12;
  const isoSrc = renderStructuralSnapshotDataUrl(r, { preset: 'ISO', groundClearanceFt: clearanceFt }, 1120, 620);
  const frontSrc = renderStructuralSnapshotDataUrl(r, { preset: 'FRONT', groundClearanceFt: clearanceFt }, 640, 380);
  const sideSrc = renderStructuralSnapshotDataUrl(r, { preset: 'SIDE', groundClearanceFt: clearanceFt }, 640, 380);
  return `
    <div class="pq-page pq-page-break">
      <div class="pq-header">
        <div class="pq-brand">
          <img src="${esc(logoSrc)}" alt="Logo" />
          <div>
            <h1>Structural 3D Drawing &amp; Technical Appendix</h1>
            <p>${esc(state.pricing.clientName)} • ${esc(sl.categoryLabel || '')} • ${f2(r.exactWft)}×${f2(r.exactHft)} ft (${r.env})</p>
          </div>
        </div>
        <div style="text-align:right;">
          <span class="pq-badge">APPENDIX</span>
          <p style="margin:6px 0 0;font-size:10px;color:#CBD5E1;">Ref: ${esc(state.pricing.quoteRef)}</p>
        </div>
      </div>
      <div style="margin:10px 0;border:1px solid #38BDF8;border-radius:8px;overflow:hidden;background:#060D1A;">
        <img src="${isoSrc}" alt="Isometric Structural Drawing" style="width:100%;display:block;" />
      </div>
      <div class="pq-3d-grid">
        <div class="pq-3d-card"><img src="${frontSrc}" alt="Front Elevation" /><div class="pq-3d-meta"><strong>FRONT ELEVATION</strong><span>0° / 0°</span></div></div>
        <div class="pq-3d-card"><img src="${sideSrc}" alt="Side Profile" /><div class="pq-3d-meta"><strong>SIDE PROFILE</strong><span>-88° / 3°</span></div></div>
      </div>
      <div class="pq-box" style="margin-top:8px;">
        <h3>Structural Basis &amp; Hardware Schedule</h3>
        <div class="pq-rows" style="display:grid;grid-template-columns:1fr 1fr;gap:3px 14px;font-size:9.3px;">
          <div><strong>Total Dead Load:</strong> ${f1(sl.totalDeadLoadKg || 0)} kg (+${sl.frameAllowancePct || 30}% frame)</div>
          <div><strong>${esc(cv.primaryLabel || 'Civil Req')}:</strong> ${esc(cv.primaryValue || '—')}</div>
          <div><strong>${esc(cv.secondaryLabel || 'Load Cap')}:</strong> ${esc(cv.secondaryValue || '—')}</div>
          <div><strong>MS Pipe Frame:</strong> ${sl.msPipeRunningM || 0} m (${esc(sl.pipeProfile || '')})</div>
          <div><strong>Anchors / Interlocks:</strong> ${sl.anchorFastenerQty || 0}× M12 • ${sl.interlockQty || 0}× interlocks</div>
          <div><strong>Clamps / Safety Wire:</strong> ${sl.clampQty || 0}× clamps • ${sl.safetyWireQty || 0}× wire ropes</div>
        </div>
        <div style="margin-top:6px;font-size:8px;color:#B45309;font-weight:700;">${esc(sl.disclaimer || '')}</div>
      </div>
      <div class="pq-footer">${lockedAttributionHtml}<div>${esc(brandName)}</div></div>
      ${wmOverlayHtml}
    </div>
  `;
}

function buildPrint3DPageHtml(r, brandName, logoSrc, gstLine, wmOverlayHtml = '', lockedAttributionHtml = '') {
  const angles = [
    { title: 'ISO FRONT VIEW', sub: '3/4 Perspective • Full Wall', yaw: -32, pitch: 16, zoom: 1.0 },
    { title: 'FRONT ELEVATION', sub: 'Display Matrix & Cabinet Grid', yaw: 0, pitch: 0, zoom: 1.05 },
    { title: 'SIDE PROFILE', sub: 'Cabinet Depth & Mounting Frame', yaw: -78, pitch: 6, zoom: 1.06 },
    { title: 'REAR SERVICE VIEW', sub: 'SMPS, RX Card & Truss Rails', yaw: 156, pitch: 14, zoom: 1.02 },
  ];
  const cards = angles.map((a) => {
    const src = renderSnapshotDataUrl(r, { subject: 'FULL_WALL', pattern: 'SHOWREEL', yaw: a.yaw, pitch: a.pitch, zoom: a.zoom, showGrid: true, exploded: false }, 640, 380);
    return `
      <div class="pq-3d-card">
        <img src="${src}" alt="${esc(a.title)}" />
        <div class="pq-3d-meta"><strong>${esc(a.title)}</strong><span>${a.yaw}° / ${a.pitch}°</span></div>
        <div class="pq-3d-sub">${esc(a.sub)}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="pq-page pq-page-break">
      <div class="pq-header">
        <div class="pq-brand">
          <img src="${esc(logoSrc)}" alt="Logo" />
          <div>
            <h1>3D Visual Preview — Multi-Angle Layout</h1>
            <p>${esc(state.pricing.clientName)} • ${f2(r.exactWft)}×${f2(r.exactHft)} ft • ${r.isMagneticFrame ? `${r.totalModules} mag mods (0 cab)` : `${r.cabinet.cabCols}×${r.cabinet.cabRows} cabs`} • ${esc(r.primaryMetal.shortName)}</p>
          </div>
        </div>
        <div style="text-align:right;">
          <span class="pq-badge">PAGE 2 OF 2</span>
          <p style="margin:6px 0 0;font-size:10px;color:#CBD5E1;">Ref: ${esc(state.pricing.quoteRef)}</p>
        </div>
      </div>
      <div class="pq-3d-grid">${cards}</div>
      <div class="pq-box">
        <h3>3D Configuration &amp; BOM Notes</h3>
        <div class="pq-rows">
          <div class="pq-row"><span>Display &amp; Pitch</span><strong>${r.env} • ${esc(r.pitchLabel)} (${r.totalResW}×${r.totalResH} px)</strong></div>
          <div class="pq-row"><span>${r.isMagneticFrame ? 'Magnetic Mount' : 'Cabinet Array'}</span><strong>${r.isMagneticFrame ? `0 Cabinets • ${r.totalModules} mods (${r.magneticPillars}× magnets)` : `${r.cabinet.totalCabinets}× ${esc(r.cabinet.spec.name)} (${r.cabinet.cabCols}×${r.cabinet.cabRows})`}</strong></div>
          ${r.projectSolution ? `<div class="pq-row"><span>Controller / RX</span><strong>${r.projectSolution.controllerQty > 1 ? `${r.projectSolution.controllerQty}× ` : ''}${esc(r.projectSolution.controller.brand)} ${esc(r.projectSolution.controller.model)} • ${r.projectSolution.rxCardCount}× ${esc(r.projectSolution.rxCard.model)}</strong></div>` : ''}
          <div class="pq-row"><span>Structure Metal</span><strong>${esc(r.primaryMetal.shortName)} • ${esc(r.fastenerSpec)}</strong></div>
          <div class="pq-row"><span>Estimated Total Weight</span><strong>${f0(r.totalWeightKg)} kg</strong></div>
        </div>
      </div>
      <div class="pq-footer">
        <div>
          <div class="pq-disclaimer">${esc(r.disclaimer)}</div>
          <div>3D renders are indicative for client visualization; final bezel, cable routing &amp; brackets follow approved shop drawings.</div>
          <div style="font-size:8.5px;margin-top:4px;">${esc(brandName)}${gstLine} • ${esc(state.brand.phone)} • ${esc(state.brand.website)}</div>
          ${lockedAttributionHtml}
        </div>
      </div>
      ${wmOverlayHtml}
    </div>
  `;
}

function roundNum(n) { return Math.round(n * 100) / 100; }
function roundClean(n) { return Number.isFinite(Number(n)) ? String(roundNum(Number(n))) : ''; }

// ── EXPORT HELPERS (PDF / STANDALONE HTML / TXT / PNG / WHATSAPP) ──────────
function safeFilenamePart(str) {
  return String(str || 'LED-Quote')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'LED-Quote';
}

function triggerFileDownload(contentOrBlob, filename, mimeType = 'application/octet-stream') {
  const blob = contentOrBlob instanceof Blob
    ? contentOrBlob
    : new Blob([contentOrBlob], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

let cachedDefaultLogoDataUrl = '';
async function resolveLogoDataUrl() {
  if (state.brand.logoDataUrl && state.brand.logoDataUrl.startsWith('data:image/')) {
    return state.brand.logoDataUrl;
  }
  if (cachedDefaultLogoDataUrl) return cachedDefaultLogoDataUrl;
  try {
    const res = await fetch('./icons/cms-logo.png');
    if (!res.ok) return './icons/cms-logo.png';
    const blob = await res.blob();
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
    if (dataUrl) cachedDefaultLogoDataUrl = dataUrl;
    return dataUrl || './icons/cms-logo.png';
  } catch {
    return './icons/cms-logo.png';
  }
}

async function copyTextToClipboard(txt, successMsg) {
  try {
    await navigator.clipboard.writeText(txt);
    showToast(successMsg);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = txt;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(successMsg);
  }
}

async function copyWhatsAppQuote() {
  const r = calculateWall(state.input, state.spares);
  const srv = await requestServerQuoteAndGate(r, { actionLabel: 'White-Label Quote & WhatsApp Export' });
  if (!srv?.ok) return;
  const q = srv.quote;
  const eff = getEffectiveBrand();
  const brandPayload = { ...state.brand, companyName: eff.displayName, whiteLabelActive: false, gstin: eff.gstin };
  const txt = buildWhatsAppSummary(r, state.pricing, q, brandPayload, state.input.buildName);
  copyTextToClipboard(txt, 'WhatsApp summary copied!');
}

function syncInclude3dUI() {
  const ent = getEnt();
  const full = ent.hasFullAccess;
  const on = full && Boolean(state.pricing.include3dViews);
  const lockIcon = ent.isPro ? '🖨️' : '🔒';
  const pdfLabel = full
    ? (on ? 'Export 2-Page PDF (w/ 3D)' : 'Export 1-Page PDF')
    : 'Export PDF';

  const calcChk = document.getElementById('chk-include-3d');
  if (calcChk) calcChk.checked = on;

  const modalChk = document.getElementById('exp-chk-include-3d');
  if (modalChk) modalChk.checked = on;

  document.getElementById('exp-3d-toggle-row')?.classList.toggle('hidden', !full);
  document.getElementById('exp-download-3d')?.classList.toggle('hidden', !full);

  const tab3dChk = document.getElementById('chk-3d-include-pdf');
  if (tab3dChk) tab3dChk.checked = on;

  const quickBtn = document.getElementById('btn-quick-toggle-3d');
  if (quickBtn) {
    quickBtn.classList.toggle('hidden', !full);
    quickBtn.classList.toggle('active', on);
    quickBtn.textContent = on ? '✓ Page 2: 3D ON' : '+ Page 2: 3D OFF';
  }

  const calcPrintBtn = document.getElementById('btn-print-quote');
  if (calcPrintBtn) calcPrintBtn.textContent = `${lockIcon} ${pdfLabel}`;

  const modalPrintBtn = document.getElementById('exp-print-pdf');
  if (modalPrintBtn) {
    modalPrintBtn.textContent = full
      ? (on ? '📄 Download 2-Page PDF (w/ 3D & Watermark)' : '📄 Download 1-Page PDF (Watermarked)')
      : '📄 Download PDF (Watermarked)';
  }

  const tab3dPrintBtn = document.getElementById('btn-3d-export-pdf');
  if (tab3dPrintBtn) {
    tab3dPrintBtn.textContent = full && on ? '📄 Export 2-Page PDF (w/ 3D)' : '📄 Export PDF Quote';
  }
}

const TAB_LABELS = {
  calc: 'Calc',
  pixels: 'Pixels',
  view3d: '3D View',
  studio: 'Studio',
  diagnose: 'Diagnose',
  guide: 'Guide',
};

const STUDIO_SUB_LABELS = {
  catalog: 'Catalog',
  matrix: 'Matrix',
  curve: 'Curve',
  room: '3D Room',
};

function getActiveContextLabel() {
  const tab = state.activeTab || 'calc';
  if (tab === 'studio') {
    const rawSub = state.studio?.subTab || 'catalog';
    const effectiveSub = getUiPlanMode() !== 'admin' && rawSub === 'matrix' ? 'catalog' : rawSub;
    const sub = STUDIO_SUB_LABELS[effectiveSub] || 'Catalog';
    return `Studio • ${sub}`;
  }
  return TAB_LABELS[tab] || 'Calc';
}

function syncExportPopoverContext() {
  const ctxEl = document.getElementById('export-popover-ctx');
  const pdfSub = document.getElementById('exp-pop-pdf-sub');
  const cloudSub = document.getElementById('exp-pop-cloud-sub');
  if (ctxEl) {
    ctxEl.textContent = `Active: ${getActiveContextLabel()}`;
  }
  if (pdfSub) {
    const ent = getEnt();
    if (!ent.isPro) {
      pdfSub.textContent = 'Pro • Watermarked spec & quote PDF';
    } else if (ent.hasFullAccess && state.activeTab === 'studio') {
      pdfSub.textContent = getUiPlanMode(ent) === 'admin'
        ? 'Print Studio matrix, curve & room spec'
        : 'Print Studio curve & room spec';
    } else if (ent.hasFullAccess) {
      pdfSub.textContent = 'Flattened watermarked 2-Page PDF (w/ 3D)';
    } else {
      const used = Math.max(0, Number(authState.quota?.used ?? authState.monthlyQuota?.used ?? 0));
      pdfSub.textContent = `Standard PDF (${used}/${PRO_MONTHLY_QUOTE_LIMIT} used this month)`;
    }
  }
  if (cloudSub) {
    const savedId = state.studio?.room?.lastSavedConfigId;
    const savedVer = Number(state.studio?.room?.lastSavedVersion) || 0;
    if (!authState.user?.id) {
      cloudSub.textContent = 'Sign in to save to led_room_configs';
    } else if (savedId && savedVer > 0) {
      cloudSub.textContent = `Update saved config (v${savedVer} → v${savedVer + 1})`;
    } else {
      cloudSub.textContent = 'Save active Studio room to led_room_configs';
    }
  }
}

function closeExportPopover() {
  const pop = document.getElementById('export-popover');
  const btn = document.getElementById('export-btn');
  if (pop) pop.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleExportPopover(e) {
  e?.stopPropagation();
  const pop = document.getElementById('export-popover');
  const btn = document.getElementById('export-btn');
  if (!pop || !btn) return;
  const willOpen = pop.classList.contains('hidden');
  if (willOpen) {
    syncExportPopoverContext();
    pop.classList.remove('hidden');
    btn.setAttribute('aria-expanded', 'true');
  } else {
    closeExportPopover();
  }
}

let pdfStatusTimer = null;

function setPdfArchiveStatusBadge(mode, text) {
  const badge = document.getElementById('pdf-archive-status-badge');
  const label = document.getElementById('pdf-status-text');
  if (!badge || !label) return;
  badge.classList.remove('hidden', 'ok', 'queued');
  if (mode === 'ok') badge.classList.add('ok');
  else if (mode === 'queued') badge.classList.add('queued');
  label.textContent = text;
  if (pdfStatusTimer) {
    clearTimeout(pdfStatusTimer);
    pdfStatusTimer = null;
  }
  if (mode === 'ok' || mode === 'queued') {
    pdfStatusTimer = setTimeout(() => {
      badge.classList.add('hidden');
    }, 9000);
  }
}

function formatArchiveFailureBadge(res) {
  const detail = res?.errorMessage || res?.error?.message || '';
  if (res?.step === 'email_notify') {
    return detail ? `PDF downloaded • Email failed: ${detail.slice(0, 80)}` : 'PDF downloaded • Archived (email queued)';
  }
  if (res?.step === 'db_insert') return 'PDF downloaded • Uploaded (log queued)';
  if (res?.step === 'storage_upload') return 'PDF downloaded • Upload queued';
  return 'PDF downloaded • Queued';
}

function runBackgroundPdfArchive({
  pdfBlob,
  roomConfigId = null,
  projectName,
  clientName,
  totalCabinets,
  totalPixels,
  estimatedSubtotal,
  includes3d = false,
  includesStructural3d = false,
  sourceTab = 'calc',
}) {
  setPdfArchiveStatusBadge('working', 'PDF downloaded • Archiving…');
  return archiveAndNotifyClientPdf({
    pdfBlob,
    userId: authState.user?.id || null,
    roomConfigId,
    projectName,
    clientName,
    totalCabinets,
    totalPixels,
    estimatedSubtotal,
    includes3d,
    includesStructural3d,
    sourceTab,
  }).then((res) => {
    if (res.status === 'archived_emailed') {
      setPdfArchiveStatusBadge('ok', 'PDF downloaded • Archived & emailed');
      refreshMonthlyQuota().catch(() => {});
    } else if (res.step === 'email_notify') {
      setPdfArchiveStatusBadge('queued', formatArchiveFailureBadge(res));
      refreshMonthlyQuota().catch(() => {});
    } else {
      console.warn(`[PDF Archive] Step "${res.step}" queued:`, res.error?.message || res.error || 'offline');
      setPdfArchiveStatusBadge('queued', formatArchiveFailureBadge(res));
    }
    return res;
  }).catch((err) => {
    console.warn('[PDF Archive] Unexpected error:', err);
    setPdfArchiveStatusBadge('queued', 'PDF downloaded • Queued');
    return { status: 'queued', step: 'unexpected', error: err };
  });
}

async function handleExportPopPdf() {
  closeExportPopover();
  const ent = getEnt();
  if (!ent.isPro) {
    openUpgradeModal('Client Spec PDF / Print');
    return;
  }
  if (state.activeTab === 'studio') {
    if (!ent.hasFullAccess) {
      switchTab('calc', { silentRedirect: true });
      openUpgradeModal('LED Studio PDF (Enterprise / Admin)');
      return;
    }
    const studioCheck = await verifyFeatureAccessOnServer('studio');
    if (!studioCheck?.allowed) {
      switchTab('calc', { silentRedirect: true });
      openUpgradeModal(studioCheck?.error || 'LED Studio PDF (Enterprise / Admin)');
      return;
    }
    const snap = computeStudioSnapshot(state.studio);
    const sheet = document.getElementById('print-quote-sheet');
    if (sheet) {
      sheet.innerHTML = buildStudioPrintHtml(state.studio, snap, getEffectiveBrand(), getUiPlanMode(ent));
    }
    showToast('Generating watermarked Studio Client Spec PDF…');
    const effBrand = getEffectiveBrand();
    const room = snap.room;
    const projectName = room
      ? `${room.modeLabel} (${room.widthM}×${room.lengthM}×${room.heightM} m)`
      : (state.input.buildName || 'Studio LED Spec');
    try {
      const logoSrc = effBrand.logoSrc && effBrand.logoSrc.startsWith('data:image/')
        ? effBrand.logoSrc
        : await resolveLogoDataUrl();
      const pdfBlob = await renderFlattenedStudioPdfBlob({
        snap,
        effBrand,
        logoSrc,
        projectName,
      });
      const dateTag = new Date().toISOString().slice(0, 10);
      const fname = `${safeFilenamePart(projectName)}_Client_Spec_${dateTag}.pdf`;
      triggerFileDownload(pdfBlob, fname, 'application/pdf');
      showToast(`Downloaded ${fname}`);
      runBackgroundPdfArchive({
        pdfBlob,
        roomConfigId: state.studio?.room?.lastSavedConfigId || null,
        projectName,
        clientName: state.pricing.clientName || 'Client Proposal',
        totalCabinets: room?.totalCabinets || snap.matrix?.totalCabinets || 0,
        totalPixels: room?.totalPixels || snap.matrix?.totalPixels || 0,
        estimatedSubtotal: 0,
        includes3d: true,
        includesStructural3d: false,
        sourceTab: 'studio',
      });
    } catch (err) {
      console.warn('[Studio PDF] Falling back to browser print preview:', err);
      setPdfArchiveStatusBadge('queued', 'PDF downloaded • Queued');
      setTimeout(() => window.print(), 80);
    }
    return;
  }
  exportQuotePdf();
}

function closePdfArchiveModal() {
  document.getElementById('pdf-archive-modal')?.classList.add('hidden');
}

async function loadAndRenderPdfArchive() {
  const listEl = document.getElementById('pdf-archive-list');
  const summaryEl = document.getElementById('pdf-archive-summary');
  if (!listEl) return;
  if (!isArchiveAdmin(authState.serverEnt, authState.profile, authState.quota)) {
    listEl.innerHTML = `<div class="alert">Restricted to Connect Media Solutions owner/admin accounts.</div>`;
    summaryEl?.classList.add('hidden');
    return;
  }
  listEl.innerHTML = `<div class="card-sub">Loading archived PDFs from <code>client-spec-pdfs</code>…</div>`;
  const { data, error } = await listArchivedPdfExports(100);
  if (error) {
    summaryEl?.classList.add('hidden');
    listEl.innerHTML = `<div class="alert">Could not load PDF archive: ${esc(error.message || 'Table/policy not configured')}</div>`;
    return;
  }
  if (!data.length) {
    summaryEl?.classList.add('hidden');
    listEl.innerHTML = `<div class="card-sub">No Client Spec PDF exports archived yet.</div>`;
    return;
  }
  const emailedCount = data.filter((row) => row.email_status === 'emailed' || row.email_status === 'sent').length;
  if (summaryEl) {
    summaryEl.classList.remove('hidden');
    summaryEl.innerHTML = `<span><strong>${data.length}</strong> archived PDFs</span> • <span><strong>${emailedCount}</strong> emailed</span> • <span>Private bucket: <code>client-spec-pdfs</code></span>`;
  }
  listEl.innerHTML = data.map((row) => {
    const dt = row.created_at
      ? new Date(row.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '—';
    const mp = ((Number(row.total_pixels) || 0) / 1e6).toFixed(2);
    const subInr = Number(row.estimated_subtotal) || 0;
    const subLabel = subInr > 0 ? ` • ${formatMoney(subInr)}` : '';
    const st = String(row.email_status || 'pending').toLowerCase();
    const safeSt = ['emailed', 'sent', 'queued', 'pending', 'failed'].includes(st) ? st : 'pending';
    return `
      <div class="archive-row">
        <div class="archive-meta">
          <div class="archive-title">${esc(row.project_name || 'Client Spec PDF')}</div>
          <div class="archive-sub">
            <strong>${esc(row.client_name || 'Walk-in Client')}</strong> • ${esc(dt)}
          </div>
          <div class="archive-sub mono">
            ${f0(row.total_cabinets || 0)} cabs/mod • ${mp} MP${esc(subLabel)}
          </div>
        </div>
        <div class="archive-actions">
          <span class="archive-status-pill ${safeSt}">${esc(safeSt)}</span>
          <button class="chip" type="button" data-archive-dl="${esc(row.storage_path || '')}">⬇ Download PDF</button>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-archive-dl]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const storagePath = btn.dataset.archiveDl;
      if (!storagePath) return;
      btn.disabled = true;
      const prev = btn.textContent;
      btn.textContent = 'Signing…';
      try {
        const { signedUrl, error: signErr } = await createSignedPdfUrl(storagePath, 60);
        if (signErr || !signedUrl) {
          showToast(signErr?.message || 'Could not create signed download link');
          return;
        }
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
        showToast('Opened 60s signed PDF download link');
      } finally {
        btn.disabled = false;
        btn.textContent = prev;
      }
    });
  });
}

async function openPdfArchiveModal() {
  if (!isArchiveAdmin(authState.serverEnt, authState.profile, authState.quota)) {
    showToast('PDF Archive is restricted to Connect Media Solutions admins');
    return;
  }
  closeExportPopover();
  closeProfileModal();
  document.getElementById('pdf-archive-modal')?.classList.remove('hidden');
  await loadAndRenderPdfArchive();
}

function handleExportPopCsv() {
  closeExportPopover();
  const r = calculateWall(state.input, state.spares);
  const q = calculateQuote(r, state.pricing);
  const studioSnap = computeStudioSnapshot(state.studio);
  const csv = buildBomCsv({
    activeTab: state.activeTab,
    studioSubTab: state.studio?.subTab,
    studioSnap,
    report: r,
    quote: q,
    gstPct: state.pricing.gstPct,
  });
  const dateTag = new Date().toISOString().slice(0, 10);
  const ctxTag = safeFilenamePart(getActiveContextLabel().replace(/[^a-zA-Z0-9]+/g, '_'));
  const fname = `LED_WallPro_${ctxTag}_BOM_${dateTag}.csv`;
  triggerFileDownload(csv, fname, 'text/csv;charset=utf-8');
  showToast(`Exported Swipe CSV (HSN 85285900): ${fname}`);
}

async function handleExportPopCloudRoom() {
  closeExportPopover();
  if (!getEnt().hasFullAccess) {
    openUpgradeModal('Studio Cloud Room Configs (Enterprise / Admin)');
    return;
  }
  if (!authState.user?.id) {
    showToast('Sign in to save Room Config to cloud');
    openAuthModal('signin');
    return;
  }
  const btn = document.getElementById('exp-pop-cloud-room');
  if (btn) btn.disabled = true;
  showToast('Saving Room Config to Supabase…');
  try {
    const studioSnap = computeStudioSnapshot(state.studio);
    const result = await saveRoomConfig({
      userId: authState.user.id,
      roomResult: studioSnap.room,
      existingId: state.studio.room.lastSavedConfigId || null,
      existingVersion: state.studio.room.lastSavedVersion || 0,
      bomChecked: state.studio.room.bomChecked || {},
    });
    if (result.error) {
      const msg = result.error.message || 'Could not save room config';
      showToast(`Save failed: ${msg}`);
      return;
    }
    if (result.data?.id) {
      state.studio.room.lastSavedConfigId = result.data.id;
    }
    const ver = result.version ?? (Number(state.studio.room.lastSavedVersion) || 0) + 1;
    state.studio.room.lastSavedVersion = ver;
    saveState();
    syncExportPopoverContext();
    showToast(`Saved Room Config (${result.isUpdate ? 'updated ' : ''}v${ver})`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function handleExportPopJson() {
  closeExportPopover();
  const r = calculateWall(state.input, state.spares);
  const q = calculateQuote(r, state.pricing);
  const studioSnap = computeStudioSnapshot(state.studio);
  const roomPayload = buildRoomConfigPayload(studioSnap.room, {
    bomChecked: state.studio.room.bomChecked || {},
  });
  const effBrand = getEffectiveBrand();
  const studioJson = buildStudioExportJson({
    studioState: state.studio,
    matrixResult: studioSnap.matrix,
    curveResult: studioSnap.curve,
    roomResult: studioSnap.room,
    customCabinets: state.studio.customCabinets || [],
    unifiedResult: studioSnap.unifiedSolved || null,
    brandMeta: {
      company: effBrand.displayName,
      gstin: LOCKED_CMS_WATERMARK.gstin,
      website: LOCKED_CMS_WATERMARK.website,
    },
  });
  const backup = {
    schema: 'led-wallpro-export-v2',
    activeTab: state.activeTab,
    activeContext: getActiveContextLabel(),
    exportedAt: new Date().toISOString(),
    led_room_config: roomPayload,
    studio: studioJson,
    calcSummary: {
      input: state.input,
      dimensionsFt: { w: Number(r.exactWft.toFixed(2)), h: Number(r.exactHft.toFixed(2)), areaSqFt: Number(r.areaSqFt.toFixed(2)) },
      resolutionPx: { w: r.totalResW, h: r.totalResH, total: r.totalResW * r.totalResH },
      pitchLabel: r.pitchLabel,
      mountType: r.isMagneticFrame ? 'MAGNETIC' : 'CABINET',
      totalModules: r.totalModules,
      totalCabinets: r.cabinet?.totalCabinets ?? 0,
      maxKw: Number((r.peakKw || 0).toFixed(2)),
      avgKw: Number((r.avgKw || 0).toFixed(2)),
      structuralLoad: getUiPlanMode() === 'admin' ? (r.structuralLoad || null) : null,
      gstPct: state.pricing.gstPct,
      quoteGrandTotalInr: q?.grandTotal || 0,
      quoteRef: state.pricing.quoteRef,
    },
  };
  const dateTag = new Date().toISOString().slice(0, 10);
  const ctxTag = safeFilenamePart(getActiveContextLabel().replace(/[^a-zA-Z0-9]+/g, '_'));
  const fname = `LED_WallPro_${ctxTag}_Backup_${dateTag}.json`;
  triggerFileDownload(JSON.stringify(backup, null, 2), fname, 'application/json');
  showToast(`Downloaded JSON backup: ${fname}`);
}

function openExportModal() {
  if (!getEnt().isPro) {
    openUpgradeModal('Export Quote & PDF');
    return;
  }
  const modal = document.getElementById('export-modal');
  if (!modal) return;
  const r = calculateWall(state.input, state.spares);
  const subEl = document.getElementById('exp-modal-sub');
  if (subEl) {
    subEl.textContent = `${state.pricing.quoteRef} • ${f2(r.exactWft)}×${f2(r.exactHft)} ft • ${r.pitchLabel}`;
  }
  const badge = document.getElementById('exp-mode-badge');
  const note = document.getElementById('exp-mode-note');
  if (badge && note) {
    badge.textContent = state.pricing.isInternalView ? 'INTERNAL VIEW' : 'CLIENT VIEW';
    badge.className = `badge ${state.pricing.isInternalView ? 'amber' : 'green'}`;
    note.textContent = state.pricing.isInternalView
      ? 'Shows cost & margin • team copy'
      : 'Margins hidden • safe to share';
  }
  syncInclude3dUI();
  syncQuotaReadouts();
  setFeedback('exp-archive-status', '');
  modal.classList.remove('hidden');
  refreshMonthlyQuota().catch(() => {});
}

function closeExportModal() {
  document.getElementById('export-modal')?.classList.add('hidden');
}

async function exportQuotePdf() {
  const ent = getEnt();
  if (!ent.isPro) {
    openUpgradeModal('Export Quote & PDF');
    return;
  }
  // Local watermarked PDF download — never blocks on Edge Function calls
  const r = calculateWall(state.input, state.spares);
  const q = calculateQuote(r, state.pricing);
  closeExportModal();
  const effState = getEffectivePdfState();
  renderPrintQuote(r, q);
  showToast('Generating watermarked flattened PDF…');
  try {
    const effBrand = getEffectiveBrand();
    const logoSrc = effBrand.logoSrc && effBrand.logoSrc.startsWith('data:image/')
      ? effBrand.logoSrc
      : await resolveLogoDataUrl();
    const pdfBlob = await renderFlattenedQuotePdfBlob({
      report: r,
      quote: q,
      effBrand,
      state: effState,
      logoSrc,
      renderSnapshotFn: effState.pricing.include3dViews ? renderSnapshotDataUrl : null,
      renderStructuralSnapshotFn: effState.pricing.includeStructural3d ? renderStructuralSnapshotDataUrl : null,
    });
    const modeTag = q.isInternalView ? 'Internal' : 'Client';
    const pageCount = 1 + (effState.pricing.include3dViews ? 1 : 0) + (effState.pricing.includeStructural3d ? 1 : 0);
    const pageTag = `${pageCount}P`;
    const fname = `${safeFilenamePart(state.pricing.quoteRef)}_${modeTag}_${pageTag}_Quote.pdf`;
    triggerFileDownload(pdfBlob, fname, 'application/pdf');
    setPdfArchiveStatusBadge('ok', `PDF downloaded locally • ${fname}`);
    showToast(`Downloaded ${fname}`);
  } catch (err) {
    console.warn('[PDF Export] Falling back to browser print preview:', err);
    setPdfArchiveStatusBadge('queued', `PDF print fallback: ${err?.message || 'renderer error'}`);
    setTimeout(() => window.print(), 80);
  }
}

async function archiveAndEmailQuotePdf() {
  const ent = getEnt();
  if (!ent.isPro) {
    openUpgradeModal('Archive & Email PDF');
    return;
  }
  if (!authState.user?.id) {
    showToast('Sign in to archive & email PDFs');
    openAuthModal('signin');
    return;
  }
  const btn = document.getElementById('exp-archive-email-pdf');
  const prevLabel = btn?.textContent || '☁️ Archive & Email PDF';
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Checking quota & archiving…';
  }
  setFeedback('exp-archive-status', 'Checking quotation credit via consume_quotation_credit()…', 'info');

  try {
    // 1. Always consume/verify quotation credit FIRST before calling notify-pdf-export
    const credit = await consumeQuotationCredit();
    if (!credit.ok) {
      const errMsg = credit.error?.message || 'Quotation credit check failed.';
      if (credit.quota) {
        authState.quota = credit.quota;
        syncQuotaReadouts();
      }
      setFeedback('exp-archive-status', `Cannot archive & email: ${errMsg}`, 'error');
      setPdfArchiveStatusBadge('queued', `Quota blocked: ${errMsg}`);
      if (credit.code === 'QUOTA_EXCEEDED') {
        showToast(errMsg);
      } else {
        showToast(`Credit check failed: ${errMsg}`);
      }
      return;
    }
    if (credit.quota) {
      authState.quota = credit.quota;
      authState.monthlyQuota = {
        used: credit.quota.used,
        limit: credit.quota.unlimited ? null : PRO_MONTHLY_QUOTE_LIMIT,
        remaining: credit.quota.unlimited ? null : Math.max(0, PRO_MONTHLY_QUOTE_LIMIT - credit.quota.used),
        unlimited: credit.quota.unlimited,
        allowed: credit.quota.allowed,
        source: 'consume_quotation_credit',
        loaded: true,
      };
      syncQuotaReadouts();
    }

    // 2. Generate flattened watermarked PDF & always trigger local download first
    const r = calculateWall(state.input, state.spares);
    const q = calculateQuote(r, state.pricing);
    const effState = getEffectivePdfState();
    renderPrintQuote(r, q);
    setFeedback('exp-archive-status', 'Generating PDF, uploading to archive & invoking notify-pdf-export…', 'info');
    const effBrand = getEffectiveBrand();
    const logoSrc = effBrand.logoSrc && effBrand.logoSrc.startsWith('data:image/')
      ? effBrand.logoSrc
      : await resolveLogoDataUrl();
    const pdfBlob = await renderFlattenedQuotePdfBlob({
      report: r,
      quote: q,
      effBrand,
      state: effState,
      logoSrc,
      renderSnapshotFn: effState.pricing.include3dViews ? renderSnapshotDataUrl : null,
      renderStructuralSnapshotFn: effState.pricing.includeStructural3d ? renderStructuralSnapshotDataUrl : null,
    });
    const modeTag = q.isInternalView ? 'Internal' : 'Client';
    const pageCount = 1 + (effState.pricing.include3dViews ? 1 : 0) + (effState.pricing.includeStructural3d ? 1 : 0);
    const pageTag = `${pageCount}P`;
    const fname = `${safeFilenamePart(state.pricing.quoteRef)}_${modeTag}_${pageTag}_Quote.pdf`;
    triggerFileDownload(pdfBlob, fname, 'application/pdf');

    // 3. Upload to Storage, log export row, and invoke notify-pdf-export AFTER consume_quotation_credit() succeeded
    const totalCabinets = r.isMagneticFrame ? r.totalModules : (r.cabinet?.totalCabinets || 0);
    const totalPixels = (r.totalResW || 0) * (r.totalResH || 0);
    const res = await runBackgroundPdfArchive({
      pdfBlob,
      roomConfigId: state.activeTab === 'studio' ? (state.studio?.room?.lastSavedConfigId || null) : null,
      projectName: `${state.input.buildName || 'LED Wall'} (${state.pricing.quoteRef})`,
      clientName: state.pricing.clientName || 'Client Proposal',
      totalCabinets,
      totalPixels,
      estimatedSubtotal: q?.subtotal || q?.grandTotal || 0,
      includes3d: effState.pricing.include3dViews,
      includesStructural3d: effState.pricing.includeStructural3d,
      sourceTab: state.activeTab || 'calc',
    });

    if (res?.status === 'archived_emailed') {
      setFeedback('exp-archive-status', `PDF downloaded, archived & emailed (${fname}).`, 'success');
      showToast(`Downloaded, archived & emailed: ${fname}`);
    } else if (res?.step === 'email_notify') {
      const detail = res.errorMessage || res.error?.message || 'Edge Function "notify-pdf-export" unreachable';
      setFeedback('exp-archive-status', `PDF downloaded & archived, but email notification failed: ${detail}`, 'error');
      showToast(`Email failed: ${detail}`);
    } else if (res?.step === 'db_insert') {
      const detail = res.error?.message || 'Could not log export in client_pdf_exports';
      setFeedback('exp-archive-status', `PDF downloaded & uploaded, but DB log failed: ${detail}`, 'error');
      showToast(`DB log failed: ${detail}`);
    } else {
      const detail = res?.error?.message || 'Network or Storage error';
      setFeedback('exp-archive-status', `PDF downloaded locally, but archive failed: ${detail}`, 'error');
      showToast(`Archive failed: ${detail}`);
    }
  } catch (err) {
    const detail = err?.message || 'Unexpected error';
    console.warn('[Archive & Email PDF] Error:', err);
    setFeedback('exp-archive-status', `Archive & Email error: ${detail}`, 'error');
    setPdfArchiveStatusBadge('queued', `Error: ${detail.slice(0, 72)}`);
    showToast(`Archive & Email error: ${detail}`);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  }
}

async function openBrowserPrintPreview() {
  const r = calculateWall(state.input, state.spares);
  const srv = await requestServerQuoteAndGate(r, { forExport: true, actionLabel: 'Export Quote & PDF' });
  if (!srv?.ok) return;
  closeExportModal();
  renderPrintQuote(r, srv.quote);
  setTimeout(() => window.print(), 80);
}

async function exportQuoteHtml() {
  const r = calculateWall(state.input, state.spares);
  const srv = await requestServerQuoteAndGate(r, { forExport: true, actionLabel: 'White-Label Quote Export' });
  if (!srv?.ok) return;
  const q = srv.quote;
  renderPrintQuote(r, q);
  const sheet = document.getElementById('print-quote-sheet');
  if (!sheet) return;
  let bodyHtml = sheet.innerHTML;
  if (bodyHtml.includes('src="./icons/cms-logo.png"')) {
    const logoDataUrl = await resolveLogoDataUrl();
    if (logoDataUrl.startsWith('data:image/')) {
      bodyHtml = bodyHtml.replaceAll('src="./icons/cms-logo.png"', `src="${logoDataUrl}"`);
    }
  }
  const title = `${getEffectiveBrand().displayName} — ${state.pricing.quoteRef}`;
  const doc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #e2e8f0; color: #0f172a; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 11px; }
    .toolbar { max-width: 794px; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; }
    .toolbar button { padding: 8px 14px; border: 1px solid #0284c7; background: #0284c7; color: #fff; font-weight: 700; border-radius: 6px; cursor: pointer; }
    .sheet { max-width: 794px; margin: 0 auto; background: #ffffff; padding: 18px; border-radius: 8px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.14); }
    .pq-header { display: flex; justify-content: space-between; align-items: center; background: #0B111E; color: #fff; padding: 14px 18px; border-bottom: 4px solid #00A8CC; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pq-brand { display: flex; align-items: center; gap: 12px; }
    .pq-brand img { width: 42px; height: 42px; border-radius: 6px; object-fit: contain; background: #fff; padding: 2px; }
    .pq-brand h1 { margin: 0; font-size: 18px; }
    .pq-brand p { margin: 2px 0 0; font-size: 10px; color: #CBD5E1; }
    .pq-badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #00A8CC; color: #fff; font-size: 9px; font-weight: 700; letter-spacing: 0.05em; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pq-badge.internal { background: #D97706; }
    .pq-meta { display: flex; justify-content: space-between; background: #F1F5F9; border: 1px solid #CBD5E1; border-radius: 6px; padding: 9px 12px; margin: 10px 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pq-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
    .pq-box { border: 1px solid #CBD5E1; border-radius: 6px; overflow: hidden; }
    .pq-box h3 { margin: 0; padding: 6px 10px; background: #F1F5F9; font-size: 10px; text-transform: uppercase; border-bottom: 1px solid #CBD5E1; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pq-rows { padding: 8px 10px; }
    .pq-row { display: flex; justify-content: space-between; padding: 2.5px 0; border-bottom: 1px dotted #E2E8F0; font-size: 10px; }
    .pq-row:last-child { border-bottom: none; }
    .pq-row strong { font-family: ui-monospace, monospace; }
    .pq-strip { display: flex; justify-content: space-between; align-items: center; gap: 10px; background: #FFFBEB; border: 1px solid #F59E0B; border-radius: 6px; padding: 8px 12px; margin-bottom: 8px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pq-bom-top { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; padding: 6px 10px; border-bottom: 1px dotted #CBD5E1; font-size: 9.5px; }
    .pq-bom-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; padding: 6px 10px; }
    .pq-bom-item { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 4px; padding: 4px 6px; font-size: 8.8px; line-height: 1.25; }
    .pq-total { display: flex; justify-content: space-between; align-items: center; background: #ECFDF5; border: 1px solid #059669; color: #065F46; padding: 8px 12px; border-radius: 6px; font-size: 13px; font-weight: 800; margin-top: 6px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pq-footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 14px; padding-top: 8px; border-top: 1px solid #CBD5E1; font-size: 9.5px; color: #475569; }
    .pq-disclaimer { color: #B45309; font-weight: 700; margin: 4px 0; }
    .pq-qr { text-align: center; padding: 6px; border: 1px solid #CBD5E1; border-radius: 6px; background: #F8FAFC; }
    .pq-page { position: relative; overflow: hidden; background: #ffffff; }
    .pq-watermark-overlay { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; z-index: 50; }
    .pq-page-break { page-break-before: always; break-before: page; margin-top: 22px; padding-top: 16px; border-top: 2px dashed #CBD5E1; }
    .pq-3d-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 12px 0; }
    .pq-3d-card { border: 1px solid #CBD5E1; border-radius: 8px; overflow: hidden; background: #fff; break-inside: avoid; }
    .pq-3d-card img { display: block; width: 100%; height: auto; background: #0A0E17; }
    .pq-3d-meta { display: flex; justify-content: space-between; align-items: baseline; padding: 7px 10px; background: #F8FAFC; border-top: 1px solid #CBD5E1; }
    .pq-3d-meta strong { font-size: 10.5px; color: #0F172A; }
    .pq-3d-meta span { font-size: 9px; color: #0284C7; font-family: ui-monospace, monospace; font-weight: 700; }
    .pq-3d-sub { font-size: 9px; color: #64748B; padding: 0 10px 7px; background: #F8FAFC; }
    @media print {
      body { padding: 0; background: #fff; }
      .toolbar { display: none; }
      .sheet { box-shadow: none; padding: 0; border-radius: 0; max-width: none; }
      .pq-page-break { margin-top: 0; padding-top: 0; border-top: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar"><button type="button" onclick="window.print()">Print / Save as PDF</button></div>
  <div class="sheet">${bodyHtml}</div>
</body>
</html>`;
  const fname = `${safeFilenamePart(state.pricing.quoteRef)}_${state.pricing.isInternalView ? 'Internal' : 'Client'}_Quote.html`;
  triggerFileDownload(doc, fname, 'text/html;charset=utf-8');
  showToast(`Downloaded ${fname}`);
}

function exportSpecSheetTxt() {
  if (!getEnt().isPro) {
    openUpgradeModal('Export Spec Sheet');
    return;
  }
  const r = calculateWall(state.input, state.spares);
  const q = calculateQuote(r, state.pricing);
  const eff = getEffectiveBrand();
  const brandPayload = { ...state.brand, companyName: eff.displayName, whiteLabelActive: false, gstin: eff.gstin };
  const txt = buildWhatsAppSummary(r, state.pricing, q, brandPayload, state.input.buildName);
  const fname = `${safeFilenamePart(state.pricing.quoteRef)}_Specs.txt`;
  triggerFileDownload(txt, fname, 'text/plain;charset=utf-8');
  showToast(`Downloaded ${fname}`);
}

function export3DSnapshotPng() {
  if (!getEnt().hasFullAccess) {
    openUpgradeModal('3D Wall Image Export (Enterprise / Admin)');
    return;
  }
  const r = calculateWall(state.input, state.spares);
  const dataUrl = renderSnapshotDataUrl(r, state.view3d, 1280, 760);
  if (!dataUrl || !dataUrl.startsWith('data:image/png')) {
    showToast('Could not generate 3D snapshot on this browser.');
    return;
  }
  const base64 = dataUrl.split(',')[1];
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const fname = `${safeFilenamePart(state.pricing.quoteRef)}_3D_${safeFilenamePart(state.view3d.subject)}.png`;
  triggerFileDownload(new Blob([bytes], { type: 'image/png' }), fname, 'image/png');
  showToast(`Downloaded ${fname}`);
}

// ── SAAS MODALS: AUTH, UPGRADE, WHITE-LABEL PROFILE & SAVED PROJECTS ────────
function setFeedback(id, msg, variant = 'info') {
  const el = document.getElementById(id);
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.textContent = msg;
  el.className = `alert ${variant}`;
  el.classList.remove('hidden');
}

function setAuthMode(mode) {
  authState.authMode = mode === 'signup' ? 'signup' : 'signin';
  document.getElementById('auth-tab-signin')?.classList.toggle('active', authState.authMode === 'signin');
  document.getElementById('auth-tab-signup')?.classList.toggle('active', authState.authMode === 'signup');
  const titleEl = document.getElementById('auth-modal-title');
  const btnEl = document.getElementById('auth-submit-btn');
  const pwdEl = document.getElementById('auth-password');
  if (titleEl) titleEl.textContent = authState.authMode === 'signup' ? 'Create Your Account' : 'Sign In to LED WallPro';
  if (btnEl) btnEl.textContent = authState.authMode === 'signup' ? 'Create Account' : 'Sign In';
  if (pwdEl) pwdEl.setAttribute('autocomplete', authState.authMode === 'signup' ? 'new-password' : 'current-password');
  setFeedback('auth-feedback', '');
}

function openAuthModal(mode = 'signin') {
  setAuthMode(mode);
  document.getElementById('auth-modal')?.classList.remove('hidden');
  setTimeout(() => document.getElementById('auth-email')?.focus(), 60);
}

function closeAuthModal() {
  document.getElementById('auth-modal')?.classList.add('hidden');
}

function selectUpgradePlan(plan) {
  authState.selectedPlan = plan === 'monthly' ? 'monthly' : 'yearly';
  document.querySelectorAll('[data-plan-choice]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.planChoice === authState.selectedPlan);
  });
  const btn = document.getElementById('btn-razorpay-checkout');
  const meta = PRO_PRICING[authState.selectedPlan];
  if (btn && meta) {
    btn.textContent = `💳 Pay ₹${meta.priceInr}${meta.period} with Razorpay / UPI`;
  }
}

function openUpgradeModal(featureName = 'Pro features') {
  const ent = getEnt();
  const titleEl = document.getElementById('upgrade-modal-title');
  const sub = document.getElementById('upgrade-feature-sub');
  const isEntPrompt = ent.isPro || /enterprise|unlimited|studio|structural|monthly pro limit/i.test(String(featureName));
  if (titleEl) {
    titleEl.textContent = isEntPrompt ? 'Upgrade to Enterprise (Unlimited)' : 'Upgrade to Pro';
  }
  if (sub) {
    sub.textContent = isEntPrompt
      ? `${featureName} — Enterprise unlocks unlimited quotations, 3D View, Studio, Structural 3D & 2-Page PDF (w/ 3D).`
      : `${featureName} requires Pro (₹99/mo or ₹999/yr, 20 quotes/mo) or Enterprise (Unlimited).`;
  }
  const signInBtn = document.getElementById('btn-upgrade-signin');
  if (signInBtn) {
    signInBtn.classList.toggle('hidden', Boolean(authState.user));
  }
  setFeedback('upgrade-feedback', '');
  selectUpgradePlan(authState.selectedPlan);
  document.getElementById('upgrade-modal')?.classList.remove('hidden');
}

function closeUpgradeModal() {
  document.getElementById('upgrade-modal')?.classList.add('hidden');
}

function updateLogoPreviewUI(rawUrl) {
  const wrap = document.getElementById('prof-logo-preview-wrap');
  const img = document.getElementById('prof-logo-preview');
  const safe = sanitizeLogoUrl(rawUrl);
  if (!wrap || !img) return;
  if (!safe) {
    wrap.classList.add('hidden');
    img.removeAttribute('src');
    return;
  }
  img.src = safe;
  img.onerror = () => { wrap.classList.add('hidden'); };
  wrap.classList.remove('hidden');
}

function renderSavedProjectsList() {
  const container = document.getElementById('saved-projects-list');
  if (!container) return;
  const ent = getEnt();
  if (!ent.isPro) {
    container.innerHTML = `<div class="card-sub">Upgrade to Pro to save and sync LED wall configurations in the cloud.</div>`;
    return;
  }
  if (!authState.savedProjects.length) {
    container.innerHTML = `<div class="card-sub">No saved cloud projects yet. Click <strong>Save Current Wall</strong> to store your first project.</div>`;
    return;
  }
  container.innerHTML = authState.savedProjects.map((proj) => {
    const cfg = proj.config || {};
    const dt = proj.created_at ? new Date(proj.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '';
    const dim = cfg.input ? `${roundClean(cfg.input.width)}×${roundClean(cfg.input.height)} ${cfg.input.unit || 'ft'}` : '';
    return `
      <div class="saved-proj-item">
        <div class="saved-proj-meta">
          <div class="saved-proj-title">${esc(proj.project_name || 'Saved LED Wall')}</div>
          <div class="saved-proj-sub">${esc([dim, cfg.input?.pitchId?.toUpperCase(), dt].filter(Boolean).join(' • '))}</div>
        </div>
        <div class="saved-proj-actions">
          <button type="button" class="chip" data-load-proj="${esc(proj.id)}">Load</button>
          <button type="button" class="chip" data-del-proj="${esc(proj.id)}" aria-label="Delete project">🗑️</button>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-load-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = authState.savedProjects.find((p) => String(p.id) === String(btn.dataset.loadProj));
      if (!found?.config) return;
      const cfg = found.config;
      if (cfg.input) state.input = { ...state.input, ...cfg.input };
      if (cfg.spares) state.spares = { ...state.spares, ...cfg.spares };
      if (cfg.pricing) state.pricing = { ...state.pricing, ...cfg.pricing };
      saveState();
      closeProfileModal();
      renderActiveTab();
      showToast(`Loaded "${found.project_name}"`);
    });
  });

  container.querySelectorAll('[data-del-proj]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!authState.user) return;
      const id = btn.dataset.delProj;
      const { error } = await deleteSavedProject(authState.user.id, id);
      if (error) {
        showToast(error.message || 'Could not delete project');
        return;
      }
      authState.savedProjects = authState.savedProjects.filter((p) => String(p.id) !== String(id));
      renderSavedProjectsList();
      showToast('Project deleted');
    });
  });
}

let sessionReqSeq = 0;

function isUiDebugMode() {
  try {
    return typeof location !== 'undefined' && /[?&]debug=1\b/.test(String(location.search || ''));
  } catch {
    return false;
  }
}

function renderAuthDiagnostics() {
  syncEntitlementDebugObject();
  const box = document.getElementById('auth-debug-readout');
  if (!box) return;
  const showDebug = isUiDebugMode();
  box.classList.toggle('hidden', !showDebug);
  if (!showDebug) {
    box.innerHTML = '';
    return;
  }
  const d = getAuthDiagnostics();
  const ent = getEnt();
  const statusClass = (st) => (st === 'ok' || st === 'ok_core_only' ? 'ok' : (st === 'error' || st === 'exception' || st === 'row_missing_or_rls' || st === 'sdk_missing' ? 'err' : ''));
  const errors = [
    d.getSessionError ? `getSession: ${d.getSessionError}` : null,
    d.getUserError ? `getUser: ${d.getUserError}` : null,
    d.profileError ? `profiles: ${d.profileError}` : null,
  ].filter(Boolean);

  const timeStr = d.lastCheckedAt
    ? new Date(d.lastCheckedAt).toLocaleTimeString('en-IN', { hour12: true })
    : 'not yet';
  const uidDisplay = authState.user?.id || d.userId || 'none';

  box.innerHTML = `
    <div class="debug-line"><span>user.id</span><strong>${esc(uidDisplay)}</strong></div>
    <div class="debug-line ${statusClass(d.getSessionStatus)}"><span>auth.getSession()</span><strong>${esc(d.getSessionStatus)}</strong></div>
    <div class="debug-line ${statusClass(d.getUserStatus)}"><span>auth.getUser()</span><strong>${esc(d.getUserStatus)}</strong></div>
    <div class="debug-line ${statusClass(d.profileStatus)}"><span>profiles select</span><strong>${esc(d.profileStatus)}${d.profileRowFound ? ' (row found)' : ''}</strong></div>
    <div class="debug-line"><span>profile.plan_tier</span><strong>${esc(d.rawPlanTier ?? 'null')}</strong></div>
    <div class="debug-line"><span>profile.subscription_status</span><strong>${esc(d.rawSubscriptionStatus ?? 'null')}</strong></div>
    <div class="debug-line"><span>profile.expires_at (raw)</span><strong>${esc(d.rawExpiresAt ?? 'null')}</strong></div>
    <div class="debug-line"><span>expires_at (UTC)</span><strong>${esc(d.parsedExpiresIso ?? 'null')}</strong></div>
    <div class="debug-line ${ent.isPro ? 'ok' : ''}"><span>Entitlements</span><strong>sub=${ent.isSubscriptionActive} pro=${ent.isPro} paid=${ent.isPaid} ent=${ent.isEnterprise}</strong></div>
    <div class="debug-line"><span>Last check (${esc(d.lastEvent)})</span><strong>${esc(timeStr)}</strong></div>
    ${errors.length ? `<div class="debug-err-box">${errors.map((m) => `<div>${esc(m)}</div>`).join('')}</div>` : ''}
  `;
}

function renderProfileModalContents() {
  if (!authState.user) return;
  const ent = getEnt();
  const isEnterpriseOrAdmin = Boolean(
    ent.hasFullAccess ||
    ent.isAdmin ||
    authState.quota?.is_admin === true ||
    authState.quota?.plan === 'enterprise'
  );
  const emailSub = document.getElementById('profile-email-sub');
  const planCard = document.getElementById('profile-plan-card');
  const brandBadge = document.getElementById('profile-brand-badge');
  const brandLocked = document.getElementById('profile-brand-locked');
  const upgradeBtn = document.getElementById('btn-profile-upgrade');
  const nameInp = document.getElementById('prof-company-name');
  const gstInp = document.getElementById('prof-company-gst');
  const logoInp = document.getElementById('prof-logo-url');
  const saveBrandBtn = document.getElementById('btn-save-brand-profile');

  if (emailSub) emailSub.textContent = authState.user.email || 'Signed in';

  const statusText = authState.profile?.subscription_status || 'inactive';
  const tierLabel = isEnterpriseOrAdmin ? 'ENTERPRISE' : (ent.isPro ? 'PRO' : 'FREE');
  const expiryText = formatExpiryDate(authState.profile?.expires_at);
  const quotaLine = isEnterpriseOrAdmin
    ? 'Quotations: Unlimited'
    : (ent.isPro ? `Quotations: ${Number(authState.quota?.used ?? authState.monthlyQuota?.used ?? 0)} / ${PRO_MONTHLY_QUOTE_LIMIT} used this month` : 'Quotations: Upgrade to Pro');

  if (planCard) {
    const showDebug = isUiDebugMode();
    const diag = getAuthDiagnostics();
    const diagErr = diag.profileError || diag.getUserError || diag.getSessionError || '';
    planCard.className = `plan-status-box ${isEnterpriseOrAdmin ? 'enterprise' : ent.isPro ? 'pro' : ''}`;
    planCard.innerHTML = `
      <div style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:8px;">
          <strong>${esc(tierLabel)} Plan</strong>
          <span class="badge ${isEnterpriseOrAdmin ? 'amber' : ent.isPro ? 'green' : ''}">${esc(isEnterpriseOrAdmin ? 'ENTERPRISE' : statusText.toUpperCase())}</span>
        </div>
        <div class="card-sub" style="margin-top:3px;">${isEnterpriseOrAdmin ? 'Full Enterprise access active' : `Expires: <span class="mono">${esc(expiryText)}</span>`}</div>
        <div class="card-sub" style="margin-top:2px;"><strong>${esc(quotaLine)}</strong></div>
        ${showDebug ? `<div class="mono" style="font-size:10px;color:var(--text-muted);margin-top:4px;word-break:break-all;">id=${esc(authState.user.id)} • plan=${esc(authState.profile?.plan ?? authState.profile?.plan_tier ?? 'null')} • quotaPlan=${esc(authState.quota?.plan ?? 'null')} • admin=${ent.isAdmin}</div>` : ''}
        ${showDebug && diagErr ? `<div style="font-size:10px;color:var(--red);margin-top:2px;word-break:break-word;">err: ${esc(diagErr)}</div>` : ''}
      </div>
      <span class="badge ${isEnterpriseOrAdmin ? 'amber' : ent.isPro ? 'green' : ''}">${esc(tierLabel)}</span>
    `;
  }

  if (brandBadge) {
    brandBadge.textContent = isEnterpriseOrAdmin ? 'ENTERPRISE' : (ent.isPro ? 'PRO' : 'FREE');
    brandBadge.className = `badge ${isEnterpriseOrAdmin ? 'amber' : ent.isPro ? 'green' : ''}`;
  }
  brandLocked?.classList.toggle('hidden', isEnterpriseOrAdmin || ent.isPro);
  if (upgradeBtn) {
    upgradeBtn.classList.toggle('hidden', isEnterpriseOrAdmin);
    upgradeBtn.textContent = ent.isPro ? 'Upgrade to Enterprise (Unlimited)' : 'Upgrade to Pro';
  }

  const disableInputs = !ent.isPro;
  if (nameInp) { nameInp.value = authState.profile?.company_name || ''; nameInp.disabled = disableInputs; }
  if (gstInp) { gstInp.value = authState.profile?.company_gst || ''; gstInp.disabled = disableInputs; }
  if (logoInp) { logoInp.value = authState.profile?.logo_url || ''; logoInp.disabled = disableInputs; }
  if (saveBrandBtn) saveBrandBtn.disabled = disableInputs;
  updateLogoPreviewUI(authState.profile?.logo_url || '');

  renderSavedProjectsList();
  renderAuthDiagnostics();
}

async function openProfileModal() {
  if (!authState.user) {
    openAuthModal('signin');
    return;
  }
  setFeedback('brand-save-feedback', '');
  renderProfileModalContents();
  document.getElementById('profile-modal')?.classList.remove('hidden');

  // Re-verify session + user + profile silently when opening modal so stale state self-heals
  const seq = ++sessionReqSeq;
  const { user, profile, quota } = await refreshAuthSession();
  if (seq !== sessionReqSeq) return;
  if (user) {
    authState.user = user;
    authState.profile = profile;
    if (quota) authState.quota = quota;
    await applyServerEntitlements();
    syncEntitlementUI();
    renderActiveTab();
  }
  renderProfileModalContents();

  if (getEnt().isPro && authState.user) {
    const { projects } = await listSavedProjects(authState.user.id);
    if (seq !== sessionReqSeq) return;
    authState.savedProjects = projects;
    renderProfileModalContents();
  }
}

function closeProfileModal() {
  document.getElementById('profile-modal')?.classList.add('hidden');
}

async function handleSaveCurrentProject() {
  const gate = await verifyFeatureAccessOnServer('save_project');
  if (gate.entitlements) {
    authState.serverEnt = gate.entitlements;
    syncEntitlementUI();
  }
  if (!gate.allowed) {
    if (gate.code === 'QUOTA_EXCEEDED') {
      const qData = {
        plan: gate.entitlements?.planTier ?? authState.quota?.plan ?? getEnt().planTier,
        remaining: gate.entitlements?.monthlyQuoteRemaining ?? authState.quota?.remaining ?? null,
        reason: authState.quota?.reason || gate.error,
      };
      openUpgradeModal(formatQuotaDeniedMessage(qData, 'Upgrade to Pro to export or save quotations.'));
      return;
    }
    if (!authState.user) {
      openAuthModal('signin');
      return;
    }
    openUpgradeModal('Upgrade to Pro to export or save quotations.');
    return;
  }
  const projectName = state.input.buildName?.trim() || `${state.pricing.clientName || 'LED Wall'} (${state.input.pitchId})`;
  const snapshot = {
    input: { ...state.input },
    spares: { ...state.spares },
    pricing: { ...state.pricing },
  };
  const { project, error } = await saveProjectToCloud(authState.user.id, projectName, snapshot);
  if (error) {
    showToast(`Save failed: ${error.message || 'Check saved_projects table/RLS'}`);
    return;
  }
  if (project) {
    authState.savedProjects = [project, ...authState.savedProjects.filter((p) => p.id !== project.id)];
    renderSavedProjectsList();
  }
  showToast(`Saved "${projectName}" to cloud!`);
}

async function handleSessionChange(session) {
  const seq = ++sessionReqSeq;
  const prevUserId = authState.user?.id || null;
  const sessionUser = session?.user || null;
  authState.user = sessionUser;
  if (!sessionUser?.id) {
    clearCachedPlanState();
    authState.profile = null;
    authState.quota = null;
    authState.serverEnt = null;
    authState.ratePresets = [];
    authState.serverQuote = null;
    authState.savedProjects = [];
    authState.activeTeamPreset = '';
    authState.monthlyQuota = { used: 0, limit: 0, remaining: 0, unlimited: false, allowed: false, source: 'signed_out', loaded: true };
    syncEntitlementUI();
    renderAuthDiagnostics();
    renderActiveTab();
    return;
  }

  // Never let a previous user's cached plan state leak across account switches
  if (prevUserId && prevUserId !== sessionUser.id) {
    clearCachedPlanState();
    authState.profile = null;
    authState.quota = null;
    authState.serverEnt = null;
    authState.ratePresets = [];
    authState.serverQuote = null;
  }

  // Fetch profile (id -> email fallback) and get_quotation_quota RPC immediately after session loads
  const [{ profile }, { quota }] = await Promise.all([
    fetchUserProfile(sessionUser.id, sessionUser.email || ''),
    fetchQuotationQuota(),
    checkCurrentAuthUser(),
  ]);
  if (seq !== sessionReqSeq) return;
  authState.profile = profile;
  authState.quota = quota;

  await applyServerEntitlements();
  if (seq !== sessionReqSeq) return;

  const ent = getEnt();
  if (!authState.serverEnt && !authState.quota) {
    await refreshMonthlyQuota();
    if (seq !== sessionReqSeq) return;
  }
  if (ent.isPro && (!state.pricing.costPerSqFtInr || state.pricing.costPerSqFtInr <= 0)) {
    const activePitch = PIXEL_PITCHES.find((p) => p.id === state.input.pitchId);
    if (activePitch) {
      syncSuggestedRateFromServer(activePitch.pitchMm, state.input.env).catch(() => {});
    }
  }

  syncEntitlementUI();
  if (!document.getElementById('profile-modal')?.classList.contains('hidden')) {
    renderProfileModalContents();
  } else {
    renderAuthDiagnostics();
  }

  if (getUiPlanMode(ent) !== 'admin' && state.studio?.subTab === 'matrix') {
    state.studio.subTab = 'catalog';
    saveState();
  }
  if (ent.isStrictPro && state.activeTab === 'view3d') {
    switchTab('calc', { silentRedirect: true });
    return;
  }
  renderActiveTab();
}

// ── INIT & PWA HOOKS ────────────────────────────────────────────────────────
function init() {
  applyTheme();
  syncEntitlementUI();

  installDefaultRazorpayHook((plan, meta) => {
    setFeedback(
      'upgrade-feedback',
      `Razorpay / UPI hook triggered for ${meta.label} (₹${meta.priceInr}${meta.period}). Connect window.openRazorpayCheckout('${plan}') to your Razorpay Checkout order API to complete live payment.`,
      'info'
    );
    showToast(`Opening ${meta.label} checkout (₹${meta.priceInr}${meta.period})...`);
  });

  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  });

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
  });

  // Header Auth / Profile Button
  document.getElementById('auth-header-btn')?.addEventListener('click', () => {
    if (authState.user) openProfileModal();
    else openAuthModal('signin');
  });

  // Auth Modal Wiring
  const authModal = document.getElementById('auth-modal');
  document.getElementById('close-auth-modal')?.addEventListener('click', closeAuthModal);
  authModal?.addEventListener('click', (e) => { if (e.target === authModal) closeAuthModal(); });
  document.querySelectorAll('[data-auth-mode]').forEach((b) => {
    b.addEventListener('click', () => setAuthMode(b.dataset.authMode));
  });
  document.getElementById('auth-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('auth-email')?.value.trim() || '';
    const password = document.getElementById('auth-password')?.value || '';
    if (!email || password.length < 6) {
      setFeedback('auth-feedback', 'Enter a valid email and password (min. 6 characters).', 'danger');
      return;
    }
    const submitBtn = document.getElementById('auth-submit-btn');
    if (submitBtn) submitBtn.disabled = true;
    setFeedback('auth-feedback', '');
    try {
      const fn = authState.authMode === 'signup' ? signUpWithEmail : signInWithEmail;
      const { data, error } = await fn(email, password);
      if (error) {
        setFeedback('auth-feedback', error.message || 'Authentication failed.', 'danger');
        return;
      }
      if (authState.authMode === 'signup' && !data?.session) {
        setFeedback('auth-feedback', 'Account created! Please check your email inbox to confirm, then Sign In.', 'info');
        return;
      }
      closeAuthModal();
      showToast(authState.authMode === 'signup' ? 'Welcome to LED WallPro!' : 'Signed in successfully!');
      if (data?.session) {
        await handleSessionChange(data.session);
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Upgrade Modal Wiring
  const upgradeModal = document.getElementById('upgrade-modal');
  document.getElementById('close-upgrade-modal')?.addEventListener('click', closeUpgradeModal);
  upgradeModal?.addEventListener('click', (e) => { if (e.target === upgradeModal) closeUpgradeModal(); });
  document.querySelectorAll('[data-plan-choice]').forEach((b) => {
    b.addEventListener('click', () => selectUpgradePlan(b.dataset.planChoice));
  });
  document.getElementById('btn-razorpay-checkout')?.addEventListener('click', () => {
    const plan = authState.selectedPlan === 'monthly' ? 'monthly' : 'yearly';
    if (typeof window.openRazorpayCheckout === 'function') {
      window.openRazorpayCheckout(plan);
    }
  });
  document.getElementById('btn-upgrade-signin')?.addEventListener('click', () => {
    closeUpgradeModal();
    openAuthModal('signin');
  });

  // Profile / My Brand / Plan Modal Wiring
  const profileModal = document.getElementById('profile-modal');
  document.getElementById('close-profile-modal')?.addEventListener('click', closeProfileModal);
  profileModal?.addEventListener('click', (e) => { if (e.target === profileModal) closeProfileModal(); });
  document.getElementById('prof-logo-url')?.addEventListener('input', (e) => updateLogoPreviewUI(e.target.value));
  document.getElementById('brand-profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!authState.user || !getEnt().isPro) {
      openUpgradeModal('White-Label Company Branding');
      return;
    }
    const company_name = document.getElementById('prof-company-name')?.value || '';
    const company_gst = document.getElementById('prof-company-gst')?.value || '';
    const logo_url = document.getElementById('prof-logo-url')?.value || '';
    const btn = document.getElementById('btn-save-brand-profile');
    if (btn) btn.disabled = true;
    setFeedback('brand-save-feedback', '');
    try {
      const { profile, error } = await updateWhiteLabelProfile(authState.user.id, { company_name, company_gst, logo_url });
      if (error) {
        setFeedback('brand-save-feedback', error.message || 'Could not save branding.', 'danger');
        return;
      }
      if (profile) {
        authState.profile = profile;
        syncEntitlementUI();
        renderActiveTab();
      }
      setFeedback('brand-save-feedback', 'Saved! Exported PDF quotes will now use this branding.', 'info');
      showToast('White-label branding saved');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
  document.getElementById('btn-modal-save-project')?.addEventListener('click', handleSaveCurrentProject);
  document.getElementById('btn-refresh-plan')?.addEventListener('click', async () => {
    const btn = document.getElementById('btn-refresh-plan');
    if (btn) btn.disabled = true;
    try {
      const seq = ++sessionReqSeq;
      const { user, profile } = await refreshAuthSession();
      if (seq !== sessionReqSeq) return;
      if (user) {
        authState.user = user;
        authState.profile = profile;
      }
      syncEntitlementUI();
      renderActiveTab();
      renderProfileModalContents();
      const ent = getEnt();
      showToast(ent.isPro ? `${ent.isEnterprise ? 'Enterprise' : 'Pro'} plan active!` : 'Plan status refreshed');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
  document.getElementById('btn-profile-upgrade')?.addEventListener('click', () => {
    closeProfileModal();
    openUpgradeModal('Pro Plan Features');
  });
  document.getElementById('btn-signout')?.addEventListener('click', async () => {
    clearCachedPlanState();
    authState.user = null;
    authState.profile = null;
    authState.quota = null;
    authState.serverEnt = null;
    authState.ratePresets = [];
    authState.serverQuote = null;
    authState.savedProjects = [];
    authState.activeTeamPreset = '';
    authState.monthlyQuota = { used: 0, limit: 0, remaining: 0, unlimited: false, allowed: false, source: 'signed_out', loaded: true };
    syncEntitlementUI();
    await signOutUser();
    closeProfileModal();
    renderActiveTab();
    showToast('Signed out');
  });

  // Export Popover & Modal Wiring
  const exportModal = document.getElementById('export-modal');
  document.getElementById('export-btn')?.addEventListener('click', toggleExportPopover);
  document.getElementById('exp-pop-pdf')?.addEventListener('click', handleExportPopPdf);
  document.getElementById('exp-pop-csv')?.addEventListener('click', handleExportPopCsv);
  document.getElementById('exp-pop-cloud-room')?.addEventListener('click', handleExportPopCloudRoom);
  document.getElementById('exp-pop-json')?.addEventListener('click', handleExportPopJson);
  document.getElementById('exp-pop-more')?.addEventListener('click', () => {
    closeExportPopover();
    openExportModal();
  });
  document.getElementById('exp-pop-archive')?.addEventListener('click', openPdfArchiveModal);
  document.getElementById('btn-open-pdf-archive')?.addEventListener('click', openPdfArchiveModal);
  document.getElementById('btn-refresh-pdf-archive')?.addEventListener('click', loadAndRenderPdfArchive);
  document.getElementById('close-pdf-archive-modal')?.addEventListener('click', closePdfArchiveModal);
  document.getElementById('done-pdf-archive-modal')?.addEventListener('click', closePdfArchiveModal);
  document.getElementById('pdf-archive-modal')?.addEventListener('click', (e) => {
    if (e.target === document.getElementById('pdf-archive-modal')) closePdfArchiveModal();
  });
  document.getElementById('pdf-status-close')?.addEventListener('click', () => {
    document.getElementById('pdf-archive-status-badge')?.classList.add('hidden');
    if (pdfStatusTimer) {
      clearTimeout(pdfStatusTimer);
      pdfStatusTimer = null;
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target?.closest?.('.export-anchor')) {
      closeExportPopover();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeExportPopover();
    }
  });
  document.getElementById('close-export-modal')?.addEventListener('click', closeExportModal);
  document.getElementById('done-export-modal')?.addEventListener('click', closeExportModal);
  exportModal?.addEventListener('click', (e) => { if (e.target === exportModal) closeExportModal(); });
  document.getElementById('exp-chk-include-3d')?.addEventListener('change', (e) => {
    if (!getEnt().hasFullAccess) {
      e.target.checked = false;
      openUpgradeModal('3D Views in PDF Quote (Enterprise / Admin)');
      return;
    }
    state.pricing.include3dViews = e.target.checked;
    saveState();
    syncInclude3dUI();
    const r = calculateWall(state.input, state.spares);
    renderPrintQuote(r, calculateQuote(r, state.pricing));
    showToast(e.target.checked ? 'Page 2 (3D Views) enabled for PDF quote' : 'Page 2 (3D Views) turned off');
  });
  document.getElementById('exp-print-pdf')?.addEventListener('click', exportQuotePdf);
  document.getElementById('exp-archive-email-pdf')?.addEventListener('click', archiveAndEmailQuotePdf);
  document.getElementById('exp-browser-print')?.addEventListener('click', openBrowserPrintPreview);
  document.getElementById('exp-download-html')?.addEventListener('click', exportQuoteHtml);
  document.getElementById('exp-copy-wa')?.addEventListener('click', () => { copyWhatsAppQuote(); closeExportModal(); });
  document.getElementById('exp-download-txt')?.addEventListener('click', () => { exportSpecSheetTxt(); closeExportModal(); });
  document.getElementById('exp-download-3d')?.addEventListener('click', () => { export3DSnapshotPng(); closeExportModal(); });

  const studioFsModal = document.getElementById('studio-matrix-modal');
  document.getElementById('close-studio-fs-modal')?.addEventListener('click', closeStudioMatrixModal);
  studioFsModal?.addEventListener('click', (e) => { if (e.target === studioFsModal) closeStudioMatrixModal(); });

  const modal = document.getElementById('install-modal');
  const openModal = () => modal?.classList.remove('hidden');
  const closeModal = () => modal?.classList.add('hidden');

  document.getElementById('install-btn')?.addEventListener('click', openModal);
  document.getElementById('close-install-modal')?.addEventListener('click', closeModal);
  document.getElementById('done-install-modal')?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  const nativeBtn = document.getElementById('native-install-trigger');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    nativeBtn?.classList.remove('hidden');
  });
  nativeBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    nativeBtn.classList.add('hidden');
    closeModal();
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    });
  }

  // Always start safely on Calc if 3D tab was cached without Enterprise/Admin access; keep Studio reachable
  if (getUiPlanMode() !== 'admin' && state.studio?.subTab === 'matrix') {
    state.studio.subTab = 'catalog';
  }
  const initialTab = state.activeTab === 'view3d' && !getEnt().hasFullAccess
    ? 'calc'
    : (state.activeTab || 'calc');
  switchTab(initialTab, { silentRedirect: true });

  // Restore session & subscribe to Supabase auth changes (async, non-blocking)
  initAuthListener(handleSessionChange);
}

init();
