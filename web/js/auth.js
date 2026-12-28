// LED WallPro — Supabase Auth, Subscription Gating & Cloud Storage (ES Module)
// Uses @supabase/supabase-js v2 loaded via CDN (window.supabase).
// Gracefully falls back to Free/logged-out state if offline, CDN blocked,
// profile row missing, or RLS restricts access.

export const SUPABASE_URL = 'https://tzttvdxcjaqzeuxudfba.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_ApInDWZrQWy9P6EQXoEWwg_dr_Wzwkh';

export const PRO_PRICING = {
  monthly: { id: 'monthly', label: 'Monthly', priceInr: 99, period: '/mo', subtitle: 'Flexible monthly billing' },
  yearly: { id: 'yearly', label: 'Yearly', priceInr: 999, period: '/yr', subtitle: 'Save ₹189 (~2 months free)', badge: 'BEST VALUE' },
};

export const PRO_MONTHLY_QUOTE_LIMIT = 20;
export const CALCULATE_FUNCTION_NAME = 'calculate-quote';

const PROFILE_COLUMNS = 'plan_tier, subscription_status, expires_at, company_name, company_gst, logo_url';
const PROFILE_FULL_COLUMNS = `plan, ${PROFILE_COLUMNS}, is_admin, email`;
const PROFILE_ADMIN_PLAN_COLUMNS = `plan, ${PROFILE_COLUMNS}, is_admin`;
const PROFILE_ADMIN_COLUMNS = `${PROFILE_COLUMNS}, is_admin`;
const PROFILE_PLAN_ONLY_ADMIN_COLUMNS = `plan, subscription_status, expires_at, company_name, company_gst, logo_url, is_admin`;
const PROFILE_CORE_COLUMNS = 'plan_tier, subscription_status, expires_at';
const PROFILE_MIN_PLAN_COLUMNS = 'plan, is_admin';
const PROFILE_SELECT_VARIANTS = [
  PROFILE_ADMIN_PLAN_COLUMNS,
  PROFILE_ADMIN_COLUMNS,
  PROFILE_FULL_COLUMNS,
  PROFILE_PLAN_ONLY_ADMIN_COLUMNS,
  PROFILE_COLUMNS,
  PROFILE_CORE_COLUMNS,
  PROFILE_MIN_PLAN_COLUMNS,
];

let supabaseClient = null;
let authSubscription = null;

/**
 * Non-sensitive diagnostic snapshot shown inside the Profile/Account modal
 * and mirrored to window.__LED_ENTITLEMENT__.
 * Never stores access tokens, refresh tokens, passwords, or API keys.
 */
export const authDiagnostics = {
  sdkLoaded: false,
  lastEvent: 'init',
  lastCheckedAt: null,
  userId: null,
  maskedUserId: 'none',
  getSessionStatus: 'pending',
  getSessionError: null,
  getUserStatus: 'pending',
  getUserError: null,
  profileStatus: 'pending',
  profileError: null,
  profileRowFound: false,
  rawPlan: null,
  rawPlanTier: null,
  rawSubscriptionStatus: null,
  rawExpiresAt: null,
  parsedExpiresIso: null,
  expiresMs: null,
  nowMs: null,
  quotaStatus: 'pending',
  quotaPlan: null,
  quotaIsAdmin: false,
  isSubscriptionActive: false,
  isPro: false,
  isEnterprise: false,
  isAdmin: false,
  hasFullAccess: false,
  isStrictPro: false,
};

function maskUserId(id) {
  const s = String(id || '').trim();
  if (!s) return 'none';
  if (s.length <= 10) return `${s.slice(0, 2)}***${s.slice(-2)}`;
  return `${s.slice(0, 6)}...${s.slice(-4)}`;
}

function summarizeError(err) {
  if (!err) return null;
  const parts = [];
  if (err.code) parts.push(`code=${String(err.code)}`);
  if (err.status) parts.push(`http=${String(err.status)}`);
  if (err.message) parts.push(String(err.message));
  else parts.push(String(err));
  if (err.hint) parts.push(`hint=${String(err.hint)}`);
  return parts.join(' | ').slice(0, 260);
}

export function getAuthDiagnostics() {
  return { ...authDiagnostics };
}

/**
 * Lazily initialize the Supabase client using the root project URL (no /rest/v1/).
 * Returns null safely if the CDN script failed to load (e.g., offline mode).
 */
export function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  const factory = globalThis?.supabase?.createClient;
  authDiagnostics.sdkLoaded = typeof factory === 'function';
  if (typeof factory !== 'function') return null;
  try {
    supabaseClient = factory(SUPABASE_URL, SUPABASE_ANON_KEY);
    return supabaseClient;
  } catch (err) {
    console.warn('[LED WallPro Auth] Could not initialize Supabase client:', err);
    authDiagnostics.getSessionError = summarizeError(err);
    return null;
  }
}

/**
 * Parses Postgres timestamptz / ISO-8601 strings reliably across Chrome, Firefox, and Safari/WebKit.
 * Handles space separators ('2027-12-31 00:00:00+00'), short offsets ('+00', '-05', '+0000'),
 * fractional seconds, and standard ISO 'T'/'Z' formats.
 */
export function parseSupabaseTimestamp(raw) {
  if (raw == null || raw === '') return NaN;
  if (raw instanceof Date) return raw.getTime();
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;

  let s = String(raw).trim();
  if (!s) return NaN;

  // Replace space between date and time with 'T' (Safari rejects space separator)
  s = s.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/, '$1T$2');
  // Trim microseconds (>3 fractional digits) to milliseconds for Safari compatibility
  s = s.replace(/(\.\d{3})\d+/, '$1');
  // Normalize +00 / -05 -> +00:00 / -05:00
  s = s.replace(/([+-]\d{2})$/, '$1:00');
  // Normalize +0000 / +0530 -> +00:00 / +05:30
  s = s.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
  // If no timezone indicator is present, treat Postgres timestamp as UTC
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) {
    s += 'Z';
  }

  const ms = new Date(s).getTime();
  return Number.isFinite(ms) ? ms : NaN;
}

/**
 * Strictly computes active subscription status from `public.profiles`.
 */
export function isSubscriptionActive(profile) {
  const expiryMs = parseSupabaseTimestamp(profile?.expires_at);
  return (
    String(profile?.subscription_status || '').trim().toLowerCase() === 'active' &&
    Boolean(profile?.expires_at) &&
    Number.isFinite(expiryMs) &&
    expiryMs > Date.now()
  );
}

/**
 * Strictly computes Pro entitlement (`pro` or `enterprise` tier with active unexpired subscription,
 * or explicit `plan === 'enterprise'` / `plan_tier === 'enterprise'`).
 */
export function isPro(profile) {
  const tier = String(profile?.plan || profile?.plan_tier || '').trim().toLowerCase();
  if (tier === 'enterprise') return true;
  return isSubscriptionActive(profile) && tier === 'pro';
}

/**
 * Computes Enterprise entitlement (`plan === 'enterprise'` or `plan_tier === 'enterprise'`).
 */
export function isEnterprise(profile) {
  const tier = String(profile?.plan || profile?.plan_tier || '').trim().toLowerCase();
  return tier === 'enterprise';
}

/**
 * Alias kept for convenience — matches isPro(profile).
 */
export function isProActive(profile) {
  return isPro(profile);
}

/**
 * Legacy alias kept for consistency — matches isPro(profile).
 */
export function isPaid(profile) {
  return isPro(profile);
}

/**
 * Reads DB/server-verified admin flag from profile, quota RPC, or server entitlements.
 * No hardcoded admin emails exist in frontend code.
 */
export function isAdminUser(profile, serverEntOrQuota = null, quota = null) {
  const q = quota || ((serverEntOrQuota && serverEntOrQuota.serverVerified !== true) ? serverEntOrQuota : null);
  const s = (serverEntOrQuota && serverEntOrQuota.serverVerified === true) ? serverEntOrQuota : null;
  if (profile?.is_admin === true) return true;
  if (q?.is_admin === true || q?.isAdmin === true) return true;
  if (s?.isAdmin === true || s?.is_admin === true) return true;
  const role = String(profile?.role || '').trim().toLowerCase();
  if (role === 'admin' || role === 'owner') return true;
  return false;
}

/**
 * Normalizes a response from `supabase.rpc('get_quotation_quota')`.
 * Handles both JSON object and single-row array RPC return shapes.
 */
function normalizeQuotaResponse(raw) {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row || typeof row !== 'object') return null;
  const rawPlan = String(row.plan ?? row.plan_tier ?? row.tier ?? '').trim().toLowerCase();
  const isAdmin = row.is_admin === true || row.isAdmin === true;
  const isEnterprisePlan = rawPlan === 'enterprise' || row.is_enterprise === true || row.isEnterprise === true;
  const unlimited = Boolean(row.unlimited === true || isAdmin || isEnterprisePlan);
  const limitRaw = row.limit ?? row.monthly_limit ?? row.monthly_quote_limit;
  const used = Math.max(0, Number(row.used ?? row.monthly_quote_used ?? row.count ?? 0));
  const rawLimitNum = limitRaw == null ? PRO_MONTHLY_QUOTE_LIMIT : Number(limitRaw);
  const limit = unlimited
    ? null
    : ((Number.isFinite(rawLimitNum) && rawLimitNum > 0) ? Math.min(PRO_MONTHLY_QUOTE_LIMIT, rawLimitNum) : (rawPlan === 'free' ? 0 : PRO_MONTHLY_QUOTE_LIMIT));
  const remaining = unlimited ? null : Math.max(0, (limit || 0) - used);
  return {
    plan: rawPlan || (isEnterprisePlan ? 'enterprise' : ''),
    plan_tier: String(row.plan_tier ?? row.plan ?? '').trim().toLowerCase(),
    is_admin: isAdmin,
    is_enterprise: isEnterprisePlan,
    used,
    limit,
    remaining,
    unlimited,
    allowed: unlimited ? true : Boolean((limit || 0) > 0 && used < (limit || 0) && row.allowed !== false),
    reason: typeof row.reason === 'string' && row.reason.trim() ? row.reason.trim() : '',
    source: 'get_quotation_quota',
    raw: row,
  };
}

/**
 * Formats quota/export denial text safely:
 * - Only returns "Monthly Pro limit reached (20/20)" when `data?.plan === 'pro'` AND `data?.remaining === 0`.
 * - For `free` users (`data?.plan === 'free'`), returns `data?.reason` ("Upgrade to Pro to export or save quotations.").
 */
export function formatQuotaDeniedMessage(data, fallback = 'Upgrade to Pro to export or save quotations.') {
  const plan = String(data?.plan ?? data?.plan_tier ?? '').trim().toLowerCase();
  const remRaw = data?.remaining ?? data?.monthly_quote_remaining ?? data?.monthlyQuoteRemaining;
  const remaining = remRaw == null ? null : Number(remRaw);
  if (plan === 'pro' && remaining === 0) {
    return 'Monthly Pro limit reached (20/20)';
  }
  if (plan === 'free') {
    return String(data?.reason || data?.error || data?.message || 'Upgrade to Pro to export or save quotations.');
  }
  return String(data?.reason || data?.error || data?.message || fallback);
}

/**
 * Normalizes server-verified entitlements returned by `get_my_entitlements()` RPC or `calculate-quote` Edge Function.
 */
function normalizeServerEntitlements(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawPlan = String(raw.plan ?? raw.plan_tier ?? raw.planTier ?? '').trim().toLowerCase();
  const isAdmin = Boolean(raw.is_admin ?? raw.isAdmin);
  const isEnterpriseFlag = Boolean(raw.is_enterprise ?? raw.isEnterprise ?? rawPlan === 'enterprise');
  const hasFullAccess = Boolean(raw.has_full_access ?? raw.hasFullAccess ?? (isEnterpriseFlag || isAdmin));
  const isProFlag = Boolean(raw.is_pro ?? raw.isPro ?? hasFullAccess ?? rawPlan === 'pro');
  const isSubscriptionActiveFlag = Boolean(raw.is_subscription_active ?? raw.isSubscriptionActive);
  const limitRaw = raw.monthly_quote_limit ?? raw.monthlyQuoteLimit;
  const limit = hasFullAccess ? null : (limitRaw == null ? (isProFlag ? PRO_MONTHLY_QUOTE_LIMIT : 0) : Number(limitRaw));
  const used = Math.max(0, Number(raw.monthly_quote_used ?? raw.monthlyQuoteUsed ?? 0));
  const remRaw = raw.monthly_quote_remaining ?? raw.monthlyQuoteRemaining;
  const remaining = hasFullAccess ? null : Math.max(0, Number(remRaw ?? Math.max(0, (limit || 0) - used)));
  const isStrictPro = !hasFullAccess && !isAdmin && isProFlag;
  return {
    isSubscriptionActive: isSubscriptionActiveFlag,
    isPro: isProFlag,
    isPaid: isProFlag,
    isEnterprise: isEnterpriseFlag || hasFullAccess,
    isAdmin,
    hasFullAccess,
    isUnlimited: hasFullAccess,
    isStrictPro,
    canAccess3D: !isStrictPro,
    canAccessStudio: !isStrictPro,
    canAccessStructural3D: !isStrictPro,
    canViewPdfArchive: Boolean(raw.can_view_pdf_archive ?? raw.canViewPdfArchive ?? isAdmin),
    monthlyQuoteLimit: limit,
    monthlyQuoteUsed: used,
    monthlyQuoteRemaining: remaining,
    quotaAllowed: hasFullAccess ? true : Boolean(raw.quota_allowed ?? raw.quotaAllowed ?? (isProFlag && used < (limit || 0))),
    plan: hasFullAccess ? 'enterprise' : (rawPlan || (isProFlag ? 'pro' : 'free')),
    planTier: hasFullAccess ? 'enterprise' : (rawPlan || (isProFlag ? 'pro' : 'free')),
    serverVerified: true,
  };
}

/**
 * Resolves effective entitlement flags from profile, `get_quotation_quota()` RPC, and optional server entitlements.
 * Grants full Enterprise/Admin access whenever ANY of:
 *   profile.is_admin === true
 *   profile.plan === 'enterprise' (or plan_tier === 'enterprise')
 *   quota.is_admin === true
 *   quota.plan === 'enterprise'
 * Only marks `isStrictPro = true` (hiding 3D tab, Studio tab, and Structural 3D section)
 * when the resolved user is strictly 'pro' with is_admin === false.
 */
export function resolveEntitlements(profile, quota = null, serverEnt = null) {
  const profilePlan = String(profile?.plan || profile?.plan_tier || '').trim().toLowerCase();
  const quotaPlan = String(quota?.plan || quota?.plan_tier || '').trim().toLowerCase();
  const serverPlan = String(serverEnt?.plan || serverEnt?.planTier || serverEnt?.plan_tier || '').trim().toLowerCase();

  const activeSub = isSubscriptionActive(profile) || Boolean(serverEnt?.isSubscriptionActive);
  const role = String(profile?.role || '').trim().toLowerCase();

  const admin = Boolean(
    profile?.is_admin === true ||
    quota?.is_admin === true ||
    serverEnt?.isAdmin === true ||
    serverEnt?.is_admin === true ||
    role === 'admin' ||
    role === 'owner'
  );
  const enterprise = Boolean(
    profilePlan === 'enterprise' ||
    quotaPlan === 'enterprise' ||
    serverPlan === 'enterprise' ||
    quota?.is_enterprise === true ||
    serverEnt?.isEnterprise === true ||
    serverEnt?.is_enterprise === true
  );
  const fullAccess = Boolean(
    admin ||
    enterprise ||
    quota?.unlimited === true ||
    serverEnt?.hasFullAccess === true ||
    serverEnt?.isUnlimited === true
  );

  // Determine whether resolved plan is strictly 'pro'
  const rawResolvedPlan = fullAccess
    ? 'enterprise'
    : (quotaPlan === 'pro' || profilePlan === 'pro' || serverPlan === 'pro' || serverEnt?.isPro === true)
      ? 'pro'
      : (quotaPlan || profilePlan || serverPlan || 'free');

  const pro = fullAccess || (rawResolvedPlan === 'pro' && (activeSub || quotaPlan === 'pro' || serverEnt?.isPro === true || profile?.plan === 'pro'));
  const isStrictPro = Boolean(!fullAccess && !admin && pro && rawResolvedPlan === 'pro');

  const rawLimit = quota?.limit != null
    ? Number(quota.limit)
    : (serverEnt?.monthlyQuoteLimit != null ? Number(serverEnt.monthlyQuoteLimit) : (pro ? PRO_MONTHLY_QUOTE_LIMIT : 0));
  const limit = fullAccess
    ? null
    : (pro ? Math.min(PRO_MONTHLY_QUOTE_LIMIT, (Number.isFinite(rawLimit) && rawLimit > 0) ? rawLimit : PRO_MONTHLY_QUOTE_LIMIT) : 0);
  const used = Math.max(0, Number(quota?.used ?? serverEnt?.monthlyQuoteUsed ?? 0));
  const remaining = fullAccess ? null : Math.max(0, (limit || 0) - used);

  return {
    isSubscriptionActive: activeSub || fullAccess,
    isPro: pro,
    isPaid: pro,
    isEnterprise: enterprise || fullAccess,
    isAdmin: admin,
    hasFullAccess: fullAccess,
    isUnlimited: fullAccess,
    isStrictPro,
    canAccess3D: !isStrictPro,
    canAccessStudio: !isStrictPro,
    canAccessStructural3D: !isStrictPro,
    canViewPdfArchive: Boolean(admin || serverEnt?.canViewPdfArchive === true),
    monthlyQuoteLimit: limit,
    monthlyQuoteUsed: used,
    monthlyQuoteRemaining: remaining,
    quotaAllowed: fullAccess ? true : Boolean(quota?.allowed ?? serverEnt?.quotaAllowed ?? (pro && used < (limit || 0))),
    plan: fullAccess ? 'enterprise' : (pro ? 'pro' : 'free'),
    planTier: fullAccess ? 'enterprise' : (pro ? 'pro' : 'free'),
    serverVerified: Boolean(serverEnt?.serverVerified === true || quota?.source === 'get_quotation_quota'),
  };
}

/**
 * Returns derived entitlement flags, merging profile, server entitlements, and optional quota RPC result.
 */
export function getEntitlements(profile, serverEntOrQuota = null, quota = null) {
  const isServerEntObj = Boolean(serverEntOrQuota && serverEntOrQuota.serverVerified === true);
  const sEnt = isServerEntObj ? serverEntOrQuota : null;
  const qObj = quota || (!isServerEntObj && serverEntOrQuota?.source === 'get_quotation_quota' ? serverEntOrQuota : null);
  return resolveEntitlements(profile, qObj, sEnt);
}

function recordEntitlementDiagnostics(profile, serverEnt = null, quota = null) {
  const nowMs = Date.now();
  const expiryMs = parseSupabaseTimestamp(profile?.expires_at);
  const ent = getEntitlements(profile, serverEnt, quota);
  authDiagnostics.rawPlan = profile?.plan ?? null;
  authDiagnostics.rawPlanTier = profile?.plan_tier ?? null;
  authDiagnostics.rawSubscriptionStatus = profile?.subscription_status ?? null;
  authDiagnostics.rawExpiresAt = profile?.expires_at ?? null;
  authDiagnostics.parsedExpiresIso = Number.isFinite(expiryMs) ? new Date(expiryMs).toISOString() : (profile?.expires_at ? 'INVALID_DATE' : null);
  authDiagnostics.nowMs = nowMs;
  if (quota) {
    authDiagnostics.quotaStatus = 'ok';
    authDiagnostics.quotaPlan = quota.plan || quota.plan_tier || null;
    authDiagnostics.quotaIsAdmin = quota.is_admin === true;
  }
  authDiagnostics.isSubscriptionActive = ent.isSubscriptionActive;
  authDiagnostics.isPro = ent.isPro;
  authDiagnostics.isEnterprise = ent.isEnterprise;
  authDiagnostics.isAdmin = ent.isAdmin;
  authDiagnostics.hasFullAccess = ent.hasFullAccess;
  authDiagnostics.isStrictPro = ent.isStrictPro;
  authDiagnostics.lastCheckedAt = new Date(nowMs).toISOString();
}

/**
 * Clears all cached plan/quota/profile diagnostics and any browser-stored plan keys on sign-out.
 */
export function clearCachedPlanState() {
  authDiagnostics.userId = null;
  authDiagnostics.maskedUserId = 'none';
  authDiagnostics.profileStatus = 'signed_out';
  authDiagnostics.profileError = null;
  authDiagnostics.profileRowFound = false;
  authDiagnostics.rawPlan = null;
  authDiagnostics.rawPlanTier = null;
  authDiagnostics.rawSubscriptionStatus = null;
  authDiagnostics.rawExpiresAt = null;
  authDiagnostics.parsedExpiresIso = null;
  authDiagnostics.expiresMs = null;
  authDiagnostics.quotaStatus = 'signed_out';
  authDiagnostics.quotaPlan = null;
  authDiagnostics.quotaIsAdmin = false;
  authDiagnostics.isSubscriptionActive = false;
  authDiagnostics.isPro = false;
  authDiagnostics.isEnterprise = false;
  authDiagnostics.isAdmin = false;
  authDiagnostics.hasFullAccess = false;
  authDiagnostics.isStrictPro = false;
  authDiagnostics.lastCheckedAt = new Date().toISOString();

  // Remove any legacy cached plan/entitlement keys without disturbing user calculator dimensions
  const matchRe = /(^|_|-)(plan|entitle|quota|profile|wallpro_tier|cms_plan)/i;
  for (const store of [globalThis?.localStorage, globalThis?.sessionStorage]) {
    if (!store) continue;
    try {
      const toRemove = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && matchRe.test(key)) toRemove.push(key);
      }
      toRemove.forEach((k) => store.removeItem(k));
    } catch {
      // Ignore storage restrictions
    }
  }
}

/**
 * Allows only http:// and https:// URLs for remote brand logos (blocks javascript:, data:, etc.).
 */
export function sanitizeLogoUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Formats an ISO or Postgres timestamptz expires_at value for display in Indian locale.
 */
export function formatExpiryDate(expiresAt) {
  const ms = parseSupabaseTimestamp(expiresAt);
  if (!Number.isFinite(ms)) return 'Not active';
  return new Date(ms).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Normalizes a profile row returned by Supabase into a predictable shape.
 */
function normalizeProfile(row) {
  if (!row || typeof row !== 'object') return null;
  const expiryMs = parseSupabaseTimestamp(row.expires_at);
  const rawPlan = typeof row.plan === 'string' && row.plan.trim() ? row.plan.trim().toLowerCase() : '';
  const rawPlanTier = typeof row.plan_tier === 'string' && row.plan_tier.trim() ? row.plan_tier.trim().toLowerCase() : '';
  const effectivePlan = rawPlan || rawPlanTier || 'free';
  return {
    plan: effectivePlan,
    plan_tier: rawPlanTier || effectivePlan,
    subscription_status: typeof row.subscription_status === 'string' ? row.subscription_status.trim().toLowerCase() : 'inactive',
    expires_at: Number.isFinite(expiryMs) ? new Date(expiryMs).toISOString() : (row.expires_at || null),
    raw_expires_at: row.expires_at || null,
    company_name: typeof row.company_name === 'string' ? row.company_name.trim() : '',
    company_gst: typeof row.company_gst === 'string' ? row.company_gst.trim() : '',
    logo_url: sanitizeLogoUrl(row.logo_url || ''),
    role: typeof row.role === 'string' ? row.role.trim().toLowerCase() : '',
    is_admin: row.is_admin === true,
    email: typeof row.email === 'string' ? row.email.trim().toLowerCase() : '',
  };
}

/**
 * Calls `auth.getUser()` to verify the active JWT and record any auth errors in diagnostics.
 */
export async function checkCurrentAuthUser() {
  const client = getSupabaseClient();
  if (!client) {
    authDiagnostics.getUserStatus = 'sdk_missing';
    authDiagnostics.getUserError = 'Supabase CDN client not loaded (offline?)';
    return { user: null, error: new Error(authDiagnostics.getUserError) };
  }
  try {
    const { data, error } = await client.auth.getUser();
    if (error) {
      authDiagnostics.getUserStatus = 'error';
      authDiagnostics.getUserError = summarizeError(error);
      console.warn('[LED WallPro Auth] getUser error:', authDiagnostics.getUserError);
      return { user: null, error };
    }
    const user = data?.user || null;
    authDiagnostics.getUserStatus = user ? 'ok' : 'no_user';
    authDiagnostics.getUserError = null;
    if (user?.id) {
      authDiagnostics.userId = user.id;
      authDiagnostics.maskedUserId = maskUserId(user.id);
    }
    return { user, error: null };
  } catch (err) {
    authDiagnostics.getUserStatus = 'exception';
    authDiagnostics.getUserError = summarizeError(err);
    console.warn('[LED WallPro Auth] getUser exception:', authDiagnostics.getUserError);
    return { user: null, error: err };
  }
}

/**
 * Helper to query `public.profiles` by a single column filter, stepping down through
 * schema variants when optional columns are missing (42703 / PGRST204).
 */
async function queryProfileWithColumnFallback(client, filterCol, filterVal) {
  const isMissingCol = (err) => Boolean(err && (err.code === '42703' || err.code === 'PGRST204' || /column .* does not exist/i.test(String(err.message || ''))));
  let data = null;
  let error = null;
  let usedFallback = false;
  let fallbackReason = null;

  for (let i = 0; i < PROFILE_SELECT_VARIANTS.length; i++) {
    const cols = PROFILE_SELECT_VARIANTS[i];
    const res = await client
      .from('profiles')
      .select(cols)
      .eq(filterCol, filterVal)
      .maybeSingle();
    data = res.data;
    error = res.error;
    if (!isMissingCol(error)) break;
    usedFallback = true;
    fallbackReason = `Optional column missing (${summarizeError(error)}) — retried fallback columns.`;
  }

  return { data, error, usedFallback, fallbackReason };
}

/**
 * Fetches the signed-in user's row from `public.profiles` using `.eq('id', userId)`,
 * falling back to `.eq('email', userEmail)` only if no row is returned by `id`.
 */
export async function fetchUserProfile(userId, userEmail = '') {
  const client = getSupabaseClient();
  authDiagnostics.userId = userId || null;
  authDiagnostics.maskedUserId = maskUserId(userId);
  if (!client || (!userId && !userEmail)) {
    authDiagnostics.profileStatus = !client ? 'sdk_missing' : 'no_user';
    authDiagnostics.profileError = !client ? 'Supabase CDN client not loaded (offline?)' : null;
    authDiagnostics.profileRowFound = false;
    recordEntitlementDiagnostics(null);
    return { profile: null, error: null };
  }
  try {
    let result = { data: null, error: null, usedFallback: false, fallbackReason: null };
    if (userId) {
      result = await queryProfileWithColumnFallback(client, 'id', userId);
    }

    // Fallback to .eq('email', userEmail) ONLY if id lookup returned no row (missing row or RLS mismatch)
    const cleanEmail = String(userEmail || '').trim();
    if (!result.data && cleanEmail) {
      const byEmail = await queryProfileWithColumnFallback(client, 'email', cleanEmail);
      if (byEmail.data) {
        result = {
          ...byEmail,
          fallbackReason: byEmail.fallbackReason || 'Matched public.profiles by email fallback.',
        };
      } else if (!result.error && byEmail.error) {
        result = byEmail;
      }
    }

    if (result.error) {
      authDiagnostics.profileStatus = 'error';
      authDiagnostics.profileError = summarizeError(result.error);
      authDiagnostics.profileRowFound = false;
      recordEntitlementDiagnostics(null);
      console.warn('[LED WallPro Auth] Profile fetch fallback:', authDiagnostics.profileError);
      return { profile: null, error: result.error };
    }

    if (!result.data) {
      authDiagnostics.profileStatus = 'row_missing_or_rls';
      authDiagnostics.profileError = 'Query succeeded but returned 0 rows (checked id and email fallback).';
      authDiagnostics.profileRowFound = false;
      recordEntitlementDiagnostics(null);
      return { profile: null, error: null };
    }

    const normalized = normalizeProfile(result.data);
    authDiagnostics.profileStatus = result.usedFallback ? 'ok_core_only' : 'ok';
    authDiagnostics.profileError = null;
    authDiagnostics.profileRowFound = true;
    recordEntitlementDiagnostics(normalized);
    return { profile: normalized, error: null };
  } catch (err) {
    authDiagnostics.profileStatus = 'exception';
    authDiagnostics.profileError = summarizeError(err);
    authDiagnostics.profileRowFound = false;
    recordEntitlementDiagnostics(null);
    console.warn('[LED WallPro Auth] Profile request failed:', authDiagnostics.profileError);
    return { profile: null, error: err };
  }
}

/**
 * Calls `supabase.rpc('get_quotation_quota')` directly and normalizes the result.
 */
export async function fetchQuotationQuota() {
  const client = getSupabaseClient();
  if (!client) {
    authDiagnostics.quotaStatus = 'sdk_missing';
    return { quota: null, error: new Error('Supabase client unavailable') };
  }
  try {
    const { data, error } = await client.rpc('get_quotation_quota');
    if (error) {
      authDiagnostics.quotaStatus = 'error';
      console.warn('[LED WallPro Auth] get_quotation_quota error:', summarizeError(error));
      return { quota: null, error };
    }
    const normalized = normalizeQuotaResponse(data);
    if (!normalized) {
      authDiagnostics.quotaStatus = 'empty';
      return { quota: null, error: null };
    }
    authDiagnostics.quotaStatus = 'ok';
    authDiagnostics.quotaPlan = normalized.plan || normalized.plan_tier || null;
    authDiagnostics.quotaIsAdmin = normalized.is_admin === true;
    return { quota: normalized, error: null };
  } catch (err) {
    authDiagnostics.quotaStatus = 'exception';
    console.warn('[LED WallPro Auth] get_quotation_quota exception:', summarizeError(err));
    return { quota: null, error: err };
  }
}

/**
 * Calls `supabase.rpc('consume_quotation_credit')` before invoking `notify-pdf-export`.
 * Enforces the 20/month Pro quota server-side and returns normalized quota state + real errors.
 */
export async function consumeQuotationCredit() {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, code: 'OFFLINE', quota: null, error: new Error('Supabase client unavailable (check connection).') };
  }
  try {
    const { data, error } = await client.rpc('consume_quotation_credit');
    if (error) {
      const msg = String(error.message || 'Quota check failed');
      const code = /QUOTA_EXCEEDED|limit reached/i.test(msg)
        ? 'QUOTA_EXCEEDED'
        : /PLAN_REQUIRED/i.test(msg)
          ? 'PLAN_REQUIRED'
          : (error.code || 'RPC_ERROR');
      return { ok: false, code, quota: null, error };
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row && typeof row === 'object' && row.allowed === false) {
      const plan = String(row.plan ?? row.plan_tier ?? '').trim().toLowerCase();
      const remRaw = row.remaining ?? row.monthly_quote_remaining;
      const remaining = remRaw == null ? null : Number(remRaw);
      const isProExhausted = (plan === 'pro' && remaining === 0);
      const msg = formatQuotaDeniedMessage(row, 'Upgrade to Pro to export or save quotations.');
      const code = isProExhausted ? 'QUOTA_EXCEEDED' : (plan === 'free' ? 'PLAN_REQUIRED' : 'DENIED');
      return { ok: false, code, quota: normalizeQuotaResponse(row), raw: row, error: new Error(msg) };
    }
    const normalized = normalizeQuotaResponse(row);
    if (normalized) {
      authDiagnostics.quotaStatus = 'ok';
      authDiagnostics.quotaPlan = normalized.plan || normalized.plan_tier || null;
      authDiagnostics.quotaIsAdmin = normalized.is_admin === true;
    }
    return { ok: true, code: null, quota: normalized, error: null };
  } catch (err) {
    return { ok: false, code: 'EXCEPTION', quota: null, error: err };
  }
}

/**
 * Computes current UTC calendar-month boundaries as ISO strings.
 */
function getCurrentUtcMonthBounds(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

/**
 * Queries monthly quotation usage from Supabase (`get_monthly_quote_usage` RPC) with
 * automatic fallback to counting `public.client_pdf_exports` rows for the current UTC month
 * if the migration RPC has not been deployed yet.
 */
export async function fetchMonthlyQuoteUsage(userId, entitlements = null) {
  if (entitlements?.hasFullAccess) {
    return {
      used: 0,
      limit: null,
      remaining: null,
      unlimited: true,
      allowed: true,
      source: 'entitlement',
      error: null,
    };
  }
  const client = getSupabaseClient();
  if (!client || !userId) {
    return {
      used: 0,
      limit: entitlements?.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0,
      remaining: entitlements?.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0,
      unlimited: false,
      allowed: Boolean(entitlements?.isPro),
      source: 'offline',
      error: null,
    };
  }

  // Primary: server-side RPC (authoritative UTC calendar month & admin/enterprise check)
  try {
    const { data, error } = await client.rpc('get_monthly_quote_usage');
    if (!error && data && typeof data === 'object') {
      const unlimited = Boolean(data.unlimited);
      const limit = unlimited ? null : Number(data.limit ?? PRO_MONTHLY_QUOTE_LIMIT);
      const used = Math.max(0, Number(data.used ?? 0));
      const remaining = unlimited ? null : Math.max(0, Number(data.remaining ?? Math.max(0, (limit || 0) - used)));
      return {
        used,
        limit,
        remaining,
        unlimited,
        allowed: unlimited ? true : Boolean(data.allowed ?? (limit > 0 && used < limit)),
        source: 'rpc',
        error: null,
      };
    }
  } catch {
    // Fall through to direct table count below if RPC is missing or blocked
  }

  // Fallback: direct count of current UTC month rows in `public.client_pdf_exports`
  try {
    const { startIso, endIso } = getCurrentUtcMonthBounds();
    const { count, error } = await client
      .from('client_pdf_exports')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', startIso)
      .lt('created_at', endIso);

    if (error) {
      return {
        used: 0,
        limit: entitlements?.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0,
        remaining: entitlements?.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0,
        unlimited: false,
        allowed: Boolean(entitlements?.isPro),
        source: 'count_error',
        error,
      };
    }
    const used = Math.max(0, Number(count || 0));
    const limit = entitlements?.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0;
    const remaining = Math.max(0, limit - used);
    return {
      used,
      limit,
      remaining,
      unlimited: false,
      allowed: Boolean(entitlements?.isPro && used < limit),
      source: 'table_count',
      error: null,
    };
  } catch (err) {
    return {
      used: 0,
      limit: entitlements?.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0,
      remaining: entitlements?.isPro ? PRO_MONTHLY_QUOTE_LIMIT : 0,
      unlimited: false,
      allowed: Boolean(entitlements?.isPro),
      source: 'exception',
      error: err,
    };
  }
}

/**
 * Helper: extract structured HTTP status/error body from supabase.functions.invoke failures.
 */
async function parseEdgeError(fnError, fnData) {
  let status = fnError?.context?.status || 0;
  let code = fnData?.code || '';
  let message = fnData?.error || fnError?.message || 'Server request failed';
  if (fnError?.context && typeof fnError.context.json === 'function') {
    try {
      const errBody = await fnError.context.json();
      if (errBody?.code) code = String(errBody.code);
      if (errBody?.error) message = String(errBody.error);
      return { status, code, message, body: errBody };
    } catch {
      // ignore non-JSON body
    }
  }
  return { status, code, message, body: fnData || null };
}

/**
 * Authoritative server-side entitlement & monthly quota fetch via `get_my_entitlements` RPC
 * (with Edge Function fallback to `calculate-quote` action=`entitlements`).
 */
export async function fetchServerEntitlements(userId) {
  const client = getSupabaseClient();
  if (!client || !userId) {
    return { entitlements: null, source: 'unauth', error: null };
  }
  try {
    const { data, error } = await client.rpc('get_my_entitlements');
    if (!error && data && typeof data === 'object') {
      const norm = normalizeServerEntitlements(data);
      if (norm) return { entitlements: norm, source: 'rpc', error: null };
    }
  } catch {
    // Fall through to Edge Function below
  }
  try {
    const { data, error } = await client.functions.invoke(CALCULATE_FUNCTION_NAME, {
      body: { action: 'entitlements' },
    });
    if (!error && data?.ok && data?.entitlements) {
      const norm = normalizeServerEntitlements(data.entitlements);
      if (norm) return { entitlements: norm, source: 'edge', error: null };
    }
    return { entitlements: null, source: 'error', error: error || new Error(data?.error || 'Entitlement check failed') };
  } catch (err) {
    return { entitlements: null, source: 'exception', error: err };
  }
}

/**
 * Fetches protected Enterprise team rate-card presets strictly from Supabase.
 * Rejected server-side for non-Enterprise / non-Admin accounts.
 */
export async function fetchEnterpriseRatePresets() {
  const client = getSupabaseClient();
  if (!client) return { presets: [], error: new Error('Offline') };
  try {
    const { data, error } = await client.functions.invoke(CALCULATE_FUNCTION_NAME, {
      body: { action: 'rate_presets' },
    });
    if (!error && data?.ok && Array.isArray(data.presets)) {
      return { presets: data.presets, error: null };
    }
  } catch {
    // Fall through to RPC
  }
  try {
    const { data, error } = await client.rpc('get_enterprise_rate_presets');
    if (error) return { presets: [], error };
    return { presets: Array.isArray(data) ? data : [], error: null };
  } catch (err) {
    return { presets: [], error: err };
  }
}

/**
 * Requests authoritative server-side quote pricing, margin enforcement, BOM summary,
 * 20/month Pro quota validation, and 3D/Studio authorization via Edge Function `calculate-quote`.
 */
export async function calculateQuoteOnServer(payload = {}) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, status: 0, code: 'OFFLINE', error: 'Supabase unavailable (check connection).' };
  }
  try {
    const { data, error } = await client.functions.invoke(CALCULATE_FUNCTION_NAME, {
      body: { action: 'calculate', ...payload },
    });
    if (error || data?.ok === false) {
      const parsed = await parseEdgeError(error, data);
      return {
        ok: false,
        status: parsed.status,
        code: parsed.code || (parsed.status === 429 ? 'QUOTA_EXCEEDED' : parsed.status === 403 ? 'FORBIDDEN' : 'ERROR'),
        error: parsed.message,
        entitlements: parsed.body?.entitlements ? normalizeServerEntitlements(parsed.body.entitlements) : null,
        quota: parsed.body?.used !== undefined
          ? { used: parsed.body.used, limit: parsed.body.limit, remaining: parsed.body.remaining ?? 0, unlimited: false, allowed: false }
          : null,
      };
    }
    return {
      ok: true,
      quote: data.quote,
      bom: data.bom,
      entitlements: data.entitlements ? normalizeServerEntitlements(data.entitlements) : null,
      quota: data.quota || null,
    };
  } catch (err) {
    return { ok: false, status: 0, code: 'EXCEPTION', error: err?.message || 'Could not reach pricing server.' };
  }
}

/**
 * Requests server-side default hardware cost/sq.ft from protected `wallpro_pitch_rates`.
 */
export async function suggestRateOnServer(pitchMm, env) {
  const client = getSupabaseClient();
  if (!client) return { costPerSqFtInr: null, error: new Error('Offline') };
  try {
    const { data, error } = await client.functions.invoke(CALCULATE_FUNCTION_NAME, {
      body: { action: 'suggest_rate', pitchMm, env },
    });
    if (error || !data?.ok) return { costPerSqFtInr: null, error: error || new Error(data?.error || 'Rate lookup failed') };
    return { costPerSqFtInr: Number(data.costPerSqFtInr) || null, error: null };
  } catch (err) {
    return { costPerSqFtInr: null, error: err };
  }
}

/**
 * Verifies a gated feature server-side via `check_and_enforce_feature_access` RPC.
 */
export async function verifyFeatureAccessOnServer(feature) {
  const client = getSupabaseClient();
  if (!client) return { allowed: false, code: 'OFFLINE', error: 'Offline' };
  try {
    const { data, error } = await client.rpc('check_and_enforce_feature_access', { p_feature: String(feature || '') });
    if (error) {
      const msg = String(error.message || 'Access denied');
      const code = msg.includes('PRO_MONTHLY_QUOTA_EXCEEDED')
        ? 'QUOTA_EXCEEDED'
        : msg.includes('ENTERPRISE_REQUIRED')
          ? 'ENTERPRISE_REQUIRED'
          : msg.includes('ADMIN_REQUIRED')
            ? 'ADMIN_REQUIRED'
            : 'PLAN_REQUIRED';
      return { allowed: false, code, error: msg };
    }
    return {
      allowed: Boolean(data?.allowed),
      entitlements: data?.entitlements ? normalizeServerEntitlements(data.entitlements) : null,
      error: null,
    };
  } catch (err) {
    return { allowed: false, code: 'EXCEPTION', error: err?.message || 'Verification failed' };
  }
}

/**
 * Saves white-label branding fields (`company_name`, `company_gst`, `logo_url`) back to `public.profiles`.
 */
export async function updateWhiteLabelProfile(userId, { company_name, company_gst, logo_url }) {
  const client = getSupabaseClient();
  if (!client) return { profile: null, error: new Error('Supabase client is unavailable (offline?).') };
  if (!userId) return { profile: null, error: new Error('Please sign in to save branding.') };

  const rawLogo = String(logo_url || '').trim();
  const safeLogo = rawLogo ? sanitizeLogoUrl(rawLogo) : '';
  if (rawLogo && !safeLogo) {
    return { profile: null, error: new Error('Logo URL must start with https:// or http://') };
  }

  const payload = {
    company_name: String(company_name || '').trim().slice(0, 120),
    company_gst: String(company_gst || '').trim().toUpperCase().slice(0, 32),
    logo_url: safeLogo,
  };

  try {
    const { data, error } = await client
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .maybeSingle();

    if (error) return { profile: null, error };
    if (!data) {
      return {
        profile: null,
        error: new Error('No profile row found for your account. Contact support or check profiles RLS policy.'),
      };
    }
    return { profile: normalizeProfile(data), error: null };
  } catch (err) {
    return { profile: null, error: err };
  }
}

/**
 * Saves the current wall calculation snapshot to `public.saved_projects` with `user_id`.
 */
export async function saveProjectToCloud(userId, projectName, configSnapshot) {
  const client = getSupabaseClient();
  if (!client) return { project: null, error: new Error('Supabase client is unavailable (offline?).') };
  if (!userId) return { project: null, error: new Error('Please sign in to save projects.') };

  const cleanName = String(projectName || 'Untitled LED Wall').trim().slice(0, 120) || 'Untitled LED Wall';

  try {
    const { data, error } = await client
      .from('saved_projects')
      .insert({
        user_id: userId,
        project_name: cleanName,
        config: configSnapshot,
      })
      .select('id, project_name, config, created_at')
      .maybeSingle();

    if (error) return { project: null, error };
    return { project: data || { project_name: cleanName, config: configSnapshot, created_at: new Date().toISOString() }, error: null };
  } catch (err) {
    return { project: null, error: err };
  }
}

/**
 * Lists the signed-in user's saved projects from `public.saved_projects`.
 */
export async function listSavedProjects(userId) {
  const client = getSupabaseClient();
  if (!client || !userId) return { projects: [], error: null };
  try {
    const { data, error } = await client
      .from('saved_projects')
      .select('id, project_name, config, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) return { projects: [], error };
    return { projects: Array.isArray(data) ? data : [], error: null };
  } catch (err) {
    return { projects: [], error: err };
  }
}

/**
 * Deletes a user-owned saved project row from `public.saved_projects`.
 */
export async function deleteSavedProject(userId, projectId) {
  const client = getSupabaseClient();
  if (!client || !userId || !projectId) return { error: new Error('Missing project or session.') };
  try {
    const { error } = await client
      .from('saved_projects')
      .delete()
      .eq('id', projectId)
      .eq('user_id', userId);
    return { error: error || null };
  } catch (err) {
    return { error: err };
  }
}

/**
 * Email/Password Sign In via Supabase Auth.
 */
export async function signInWithEmail(email, password) {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: new Error('Auth service unavailable. Check internet connection.') };
  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email || '').trim(),
      password: String(password || ''),
    });
    return { data, error: error || null };
  } catch (err) {
    return { data: null, error: err };
  }
}

/**
 * Email/Password Sign Up via Supabase Auth.
 */
export async function signUpWithEmail(email, password) {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: new Error('Auth service unavailable. Check internet connection.') };
  try {
    const { data, error } = await client.auth.signUp({
      email: String(email || '').trim(),
      password: String(password || ''),
    });
    return { data, error: error || null };
  } catch (err) {
    return { data: null, error: err };
  }
}

/**
 * Sign Out via Supabase Auth.
 */
export async function signOutUser() {
  clearCachedPlanState();
  const client = getSupabaseClient();
  if (!client) return { error: null };
  try {
    const { error } = await client.auth.signOut();
    return { error: error || null };
  } catch (err) {
    return { error: err };
  }
}

/**
 * Performs a full live session + JWT + profile check and updates masked diagnostics.
 */
export async function refreshAuthSession() {
  const client = getSupabaseClient();
  if (!client) {
    authDiagnostics.getSessionStatus = 'sdk_missing';
    authDiagnostics.getSessionError = 'Supabase CDN client not loaded (offline?)';
    authDiagnostics.getUserStatus = 'sdk_missing';
    authDiagnostics.getUserError = 'Supabase CDN client not loaded (offline?)';
    authDiagnostics.profileStatus = 'sdk_missing';
    authDiagnostics.profileError = 'Supabase CDN client not loaded (offline?)';
    recordEntitlementDiagnostics(null);
    return { session: null, user: null, profile: null, error: new Error(authDiagnostics.getSessionError) };
  }

  let session = null;
  try {
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    if (sessionErr) {
      authDiagnostics.getSessionStatus = 'error';
      authDiagnostics.getSessionError = summarizeError(sessionErr);
      console.warn('[LED WallPro Auth] getSession error:', authDiagnostics.getSessionError);
    } else {
      session = sessionData?.session || null;
      authDiagnostics.getSessionStatus = session ? 'ok' : 'no_session';
      authDiagnostics.getSessionError = null;
    }
  } catch (err) {
    authDiagnostics.getSessionStatus = 'exception';
    authDiagnostics.getSessionError = summarizeError(err);
    console.warn('[LED WallPro Auth] getSession exception:', authDiagnostics.getSessionError);
  }

  const { user: verifiedUser } = await checkCurrentAuthUser();
  const activeUser = verifiedUser || session?.user || null;
  if (!activeUser?.id) {
    authDiagnostics.maskedUserId = 'none';
    authDiagnostics.profileStatus = 'no_user';
    authDiagnostics.profileError = null;
    authDiagnostics.profileRowFound = false;
    recordEntitlementDiagnostics(null);
    return { session: null, user: null, profile: null, error: null };
  }

  const [{ profile, error }, { quota }] = await Promise.all([
    fetchUserProfile(activeUser.id, activeUser.email || session?.user?.email || ''),
    fetchQuotationQuota(),
  ]);
  recordEntitlementDiagnostics(profile, null, quota);
  return { session, user: activeUser, profile, quota, error };
}

/**
 * Subscribes to Supabase auth session changes and restores any persisted session.
 * Awaits getSession() once cleanly and skips duplicate INITIAL_SESSION callbacks
 * so a transient null initial event never overrides a restored session.
 * Never performs DB queries inside the onAuthStateChange callback directly.
 */
export async function initAuthListener(onSessionChange) {
  const client = getSupabaseClient();
  if (!client) {
    authDiagnostics.getSessionStatus = 'sdk_missing';
    authDiagnostics.getSessionError = 'Supabase CDN client not loaded (offline?)';
    authDiagnostics.lastEvent = 'sdk_missing';
    await onSessionChange(null, 'sdk_missing');
    return;
  }

  if (authSubscription) {
    authSubscription.unsubscribe();
    authSubscription = null;
  }

  let initialHandled = false;
  let initialUserId = null;

  const { data } = client.auth.onAuthStateChange((event, session) => {
    // Avoid racing INITIAL_SESSION against our explicit awaited getSession() call below
    if (event === 'INITIAL_SESSION' && initialHandled) {
      const nextId = session?.user?.id || null;
      if (nextId === initialUserId) return;
    }
    authDiagnostics.lastEvent = String(event || 'state_change');
    setTimeout(() => {
      onSessionChange(session || null, event || 'state_change');
    }, 0);
  });
  authSubscription = data?.subscription || null;

  try {
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    if (sessionErr) {
      authDiagnostics.getSessionStatus = 'error';
      authDiagnostics.getSessionError = summarizeError(sessionErr);
      console.warn('[LED WallPro Auth] getSession error:', authDiagnostics.getSessionError);
    } else {
      authDiagnostics.getSessionStatus = sessionData?.session ? 'ok' : 'no_session';
      authDiagnostics.getSessionError = null;
    }
    initialHandled = true;
    initialUserId = sessionData?.session?.user?.id || null;
    authDiagnostics.lastEvent = 'getSession';
    await onSessionChange(sessionData?.session || null, 'getSession');
  } catch (err) {
    initialHandled = true;
    authDiagnostics.getSessionStatus = 'exception';
    authDiagnostics.getSessionError = summarizeError(err);
    authDiagnostics.lastEvent = 'getSession_exception';
    console.warn('[LED WallPro Auth] getSession fallback:', authDiagnostics.getSessionError);
    await onSessionChange(null, 'getSession_exception');
  }
}

/**
 * Registers the documented Razorpay / UPI checkout integration hook if not already provided.
 * Replace this implementation with your Razorpay Checkout.js + backend order creation endpoint:
 *   window.openRazorpayCheckout = async (plan) => { // plan: 'monthly' | 'yearly'
 *     const res = await fetch('/api/create-razorpay-order', { method: 'POST', body: JSON.stringify({ plan }) });
 *     const order = await res.json();
 *     new Razorpay({ key: 'rzp_live_...', order_id: order.id, ... }).open();
 *   };
 */
export function installDefaultRazorpayHook(onFeedback) {
  if (typeof window === 'undefined') return;
  if (typeof window.openRazorpayCheckout === 'function') return;

  window.openRazorpayCheckout = function openRazorpayCheckout(plan) {
    const validPlan = plan === 'yearly' ? 'yearly' : 'monthly';
    const meta = PRO_PRICING[validPlan];
    if (typeof onFeedback === 'function') {
      onFeedback(validPlan, meta);
    }
    console.info(
      `[LED WallPro Billing] window.openRazorpayCheckout('${validPlan}') triggered — connect Razorpay Checkout.js + server webhook to activate public.profiles.subscription_status = 'active'.`
    );
  };
}
