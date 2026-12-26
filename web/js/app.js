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
  checkCurrentAuthUser,
  deleteSavedProject,
  fetchUserProfile,
  formatExpiryDate,
  getAuthDiagnostics,
  getEntitlements,
  initAuthListener,
  installDefaultRazorpayHook,
  listSavedProjects,
  PRO_PRICING,
  refreshAuthSession,
  sanitizeLogoUrl,
  saveProjectToCloud,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  updateWhiteLabelProfile,
} from './auth.js';
import {
  getLockedWatermarkPageDataUrl,
  LOCKED_CMS_WATERMARK,
  renderFlattenedQuotePdfBlob,
  renderFlattenedStudioPdfBlob,
} from './pdf-export.js';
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
import {
  buildBomCsv,
  buildRoomConfigPayload,
  saveRoomConfig,
} from './room-configs.js';

const STORAGE_KEY = 'led_wallpro_pwa_v1';

const ENTERPRISE_RATE_PRESETS = [
  { id: 'retail', label: 'Retail Std', marginPct: 22, structurePerSqFtInr: 650, installInr: 25000, gstPct: 18 },
  { id: 'govt', label: 'Corp / Govt', marginPct: 16, structurePerSqFtInr: 780, installInr: 35000, gstPct: 18 },
  { id: 'partner', label: 'Channel Partner', marginPct: 12, structurePerSqFtInr: 580, installInr: 20000, gstPct: 18 },
  { id: 'rental', label: 'Rental / Event', marginPct: 28, structurePerSqFtInr: 450, installInr: 30000, gstPct: 18 },
];

// Runtime-only auth & subscription state (never cached in localStorage so Pro cannot be spoofed)
const authState = {
  user: null,
  profile: null,
  savedProjects: [],
  authMode: 'signin',
  selectedPlan: 'yearly',
  activeTeamPreset: '',
};

function getEnt() {
  return getEntitlements(authState.profile);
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
    costPerSqFtInr: 5200,
    structurePerSqFtInr: 650,
    processorInr: 55000,
    installInr: 25000,
    sparesInr: 18000,
    marginPct: 22,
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
    if (mergedBrand.website === 'calc.connectmediasolutions.in
