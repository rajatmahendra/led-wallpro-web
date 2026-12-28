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

const CMS_OWNER_EMAILS = new Set([
  'info@connectmediasolutions.in',
  'rajat.mahendra4u@gmail.com',
]);

const PROFILE_COLUMNS = 'plan_tier, subscription_status, expires_at, company_name, company_gst, logo_url';
const PROFILE_ADMIN_COLUMNS = `${PROFILE_COLUMNS}, role, is_admin`;
const PROFILE_ROLE_ONLY_COLUMNS = `${PROFILE_COLUMNS}, role`;
const PROFILE_CORE_COLUMNS = 'plan_tier, subscription_status, expires_at';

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
  rawPlanTier: null,
  rawSubscriptionStatus: null,
  rawExpiresAt: null,
  parsedExpiresIso: null,
  expiresMs: null,
  nowMs: null,
  isSubscriptionActive: false,
  isPro: false,
  isEnterprise: false,
  isAdmin: false,
  hasFullAccess: false,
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
 * Strictly computes Pro entitlement (`pro` or `enterprise` tier with active unexpired subscription).
 */
export function isPro(profile) {
  const tier = String(profile?.plan_tier || '').trim().toLowerCase();
  return isSubscriptionActive(profile) && ['pro', 'enterprise'].includes(tier);
}

/**
 * Strictly computes Enterprise entitlement (`enterprise` tier with active unexpired subscription).
 */
export function isEnterprise(profile) {
  const tier = String(profile?.plan_tier || '').trim().toLowerCase();
  return isSubscriptionActive(profile) && tier === 'enterprise';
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
 * Determines whether a user/profile has admin/owner privileges.
 */
export function isAdminUser(profile, user = null) {
  if (profile?.is_admin === true) return true;
  const role = String(profile?.role || '').trim().toLowerCase();
  if (role === 'admin' || role === 'owner') return true;
  const appRole = String(user?.app_metadata?.role || '').trim().toLowerCase();
  if (appRole === 'admin' || appRole === 'owner') return true;
  const email = String(user?.email || '').trim().toLowerCase();
  if (email && CMS_OWNER_EMAILS.has(email)) return true;
  return false;
}

/**
 * Returns full derived entitlement flags for a profile row (and optional auth user).
 * - Enterprise (active unexpired) OR Admin (`is_admin === true`, owner/admin role) => unlimited full access
 * - Pro (active unexpired, non-admin) => limited to 20 quotations / calendar month; no 3D/Studio/Structural 3D
 */
export function getEntitlements(profile, user = null) {
  const active = isSubscriptionActive(profile);
  const rawTier = String(profile?.plan_tier || 'free').trim().toLowerCase();
  const tier = active ? rawTier : 'free';
  const admin = isAdminUser(profile, user);
  const enterprise = active && tier === 'enterprise';
  const fullAccess = enterprise || admin;
  const pro = fullAccess || (active && tier === 'pro');
  return {
    isSubscriptionActive: active,
    isPro: pro,
    isPaid: pro,
    isEnterprise: enterprise,
    isAdmin: admin,
    hasFullAccess: fullAccess,
    isUnlimited: fullAccess,
    canAccess3D: fullAccess,
    canAccessStudio: fullAccess,
    canAccessStructural3D: fullAccess,
    monthlyQuoteLimit: fullAccess ? null : (pro ? PRO_MONTHLY_QUOTE_LIMIT : 0),
    planTier: enterprise ? 'enterprise' : (admin ? 'admin' : tier),
  };
}

function recordEntitlementDiagnostics(profile, user = null) {
  const nowMs = Date.now();
  const expiryMs = parseSupabaseTimestamp(profile?.expires_at);
  const ent = getEntitlements(profile, user);
  authDiagnostics.rawPlanTier = profile?.plan_tier ?? null;
  authDiagnostics.rawSubscriptionStatus = profile?.subscription_status ?? null;
  authDiagnostics.rawExpiresAt = profile?.expires_at ?? null;
  authDiagnostics.expiresMs = Number.isFinite(expiryMs) ? expiryMs : null;
  authDiagnostics.parsedExpiresIso = Number.isFinite(expiryMs) ? new Date(expiryMs).toISOString() : (profile?.expires_at ? 'INVALID_DATE' : null);
  authDiagnostics.nowMs = nowMs;
  authDiagnostics.isSubscriptionActive = ent.isSubscriptionActive;
  authDiagnostics.isPro = ent.isPro;
  authDiagnostics.isEnterprise = ent.isEnterprise;
  authDiagnostics.isAdmin = ent.isAdmin;
  authDiagnostics.hasFullAccess = ent.hasFullAccess;
  authDiagnostics.lastCheckedAt = new Date(nowMs).toISOString();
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
  return {
    plan_tier: typeof row.plan_tier === 'string' && row.plan_tier.trim() ? row.plan_tier.trim().toLowerCase() : 'free',
    subscription_status: typeof row.subscription_status === 'string' ? row.subscription_status.trim().toLowerCase() : 'inactive',
    expires_at: Number.isFinite(expiryMs) ? new Date(expiryMs).toISOString() : (row.expires_at || null),
    raw_expires_at: row.expires_at || null,
    company_name: typeof row.company_name === 'string' ? row.company_name.trim() : '',
    company_gst: typeof row.company_gst === 'string' ? row.company_gst.trim() : '',
    logo_url: sanitizeLogoUrl(row.logo_url || ''),
    role: typeof row.role === 'string' ? row.role.trim().toLowerCase() : '',
    is_admin: row.is_admin === true,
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
 * Fetches the signed-in user's row from `public.profiles` strictly via `.eq('id', userId).maybeSingle()`.
 * If optional white-label columns are missing on an older schema (42703 / PGRST204), automatically
 * retries with core entitlement columns so Pro unlocking still works.
 */
export async function fetchUserProfile(userId) {
  const client = getSupabaseClient();
  authDiagnostics.userId = userId || null;
  authDiagnostics.maskedUserId = maskUserId(userId);
  if (!client || !userId) {
    authDiagnostics.profileStatus = !client ? 'sdk_missing' : 'no_user';
    authDiagnostics.profileError = !client ? 'Supabase CDN client not loaded (offline?)' : null;
    authDiagnostics.profileRowFound = false;
    recordEntitlementDiagnostics(null);
    return { profile: null, error: null };
  }
  try {
    let { data, error } = await client
      .from('profiles')
      .select(PROFILE_ADMIN_COLUMNS)
      .eq('id', userId)
      .maybeSingle();

    let columnFallbackNote = null;
    const isMissingCol = (err) => Boolean(err && (err.code === '42703' || err.code === 'PGRST204' || /column .* does not exist/i.test(String(err.message || ''))));
    if (isMissingCol(error)) {
      const retryRoleOnly = await client
        .from('profiles')
        .select(PROFILE_ROLE_ONLY_COLUMNS)
        .eq('id', userId)
        .maybeSingle();
      data = retryRoleOnly.data;
      error = retryRoleOnly.error;
    }
    if (isMissingCol(error)) {
      const retryBrand = await client
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', userId)
        .maybeSingle();
      data = retryBrand.data;
      error = retryBrand.error;
    }
    if (isMissingCol(error)) {
      columnFallbackNote = `Optional branding column missing (${summarizeError(error)}) — retried core columns.`;
      const retry = await client
        .from('profiles')
        .select(PROFILE_CORE_COLUMNS)
        .eq('id', userId)
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      authDiagnostics.profileStatus = 'error';
      authDiagnostics.profileError = summarizeError(error);
      authDiagnostics.profileRowFound = false;
      recordEntitlementDiagnostics(null);
      console.warn('[LED WallPro Auth] Profile fetch fallback to Free:', authDiagnostics.profileError);
      return { profile: null, error };
    }

    if (!data) {
      authDiagnostics.profileStatus = 'row_missing_or_rls';
      authDiagnostics.profileError = 'Query succeeded but returned 0 rows (check profiles.id === auth.uid() & SELECT RLS policy).';
      authDiagnostics.profileRowFound = false;
      recordEntitlementDiagnostics(null);
      return { profile: null, error: null };
    }

    const normalized = normalizeProfile(data);
    authDiagnostics.profileStatus = columnFallbackNote ? 'ok_core_only' : 'ok';
    authDiagnostics.profileError = columnFallbackNote;
    authDiagnostics.profileRowFound = true;
    recordEntitlementDiagnostics(data);
    return { profile: normalized, error: null };
  } catch (err) {
    authDiagnostics.profileStatus = 'exception';
    authDiagnostics.profileError = summarizeError(err);
    authDiagnostics.profileRowFound = false;
    recordEntitlementDiagnostics(null);
    console.warn('[LED WallPro Auth] Profile request failed, falling back to Free:', authDiagnostics.profileError);
    return { profile: null, error: err };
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

  const { profile, error } = await fetchUserProfile(activeUser.id);
  return { session, user: activeUser, profile, error };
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
