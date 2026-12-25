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

const PROFILE_COLUMNS = 'plan_tier, subscription_status, expires_at, company_name, company_gst, logo_url';

let supabaseClient = null;
let authSubscription = null;

/**
 * Lazily initialize the Supabase client using the root project URL (no /rest/v1/).
 * Returns null safely if the CDN script failed to load (e.g., offline mode).
 */
export function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  const factory = globalThis?.supabase?.createClient;
  if (typeof factory !== 'function') return null;
  try {
    supabaseClient = factory(SUPABASE_URL, SUPABASE_ANON_KEY);
    return supabaseClient;
  } catch (err) {
    console.warn('[LED WallPro Auth] Could not initialize Supabase client:', err);
    return null;
  }
}

/**
 * Strictly computes active subscription status from `public.profiles`.
 */
export function isSubscriptionActive(profile) {
  return (
    profile?.subscription_status === 'active' &&
    Boolean(profile?.expires_at) &&
    new Date(profile.expires_at).getTime() > Date.now()
  );
}

/**
 * Strictly computes Pro entitlement (`pro` or `enterprise` tier with active unexpired subscription).
 */
export function isPro(profile) {
  const tier = String(profile?.plan_tier || '').toLowerCase();
  return isSubscriptionActive(profile) && ['pro', 'enterprise'].includes(tier);
}

/**
 * Strictly computes Enterprise entitlement (`enterprise` tier with active unexpired subscription).
 */
export function isEnterprise(profile) {
  const tier = String(profile?.plan_tier || '').toLowerCase();
  return isSubscriptionActive(profile) && tier === 'enterprise';
}

/**
 * Alias kept for convenience — matches isPro(profile).
 */
export function isProActive(profile) {
  return isPro(profile);
}

/**
 * Returns full derived entitlement flags for a profile row.
 */
export function getEntitlements(profile) {
  const active = isSubscriptionActive(profile);
  const tier = active ? String(profile?.plan_tier || 'free').toLowerCase() : 'free';
  return {
    isSubscriptionActive: active,
    isPro: active && ['pro', 'enterprise'].includes(tier),
    isEnterprise: active && tier === 'enterprise',
    planTier: tier,
  };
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
 * Formats an ISO expires_at timestamp for display in Indian locale.
 */
export function formatExpiryDate(expiresAt) {
  if (!expiresAt) return 'Not active';
  const dt = new Date(expiresAt);
  if (Number.isNaN(dt.getTime())) return 'Not active';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Normalizes a profile row returned by Supabase into a predictable shape.
 */
function normalizeProfile(row) {
  if (!row || typeof row !== 'object') return null;
  return {
    plan_tier: typeof row.plan_tier === 'string' && row.plan_tier.trim() ? row.plan_tier.trim().toLowerCase() : 'free',
    subscription_status: typeof row.subscription_status === 'string' ? row.subscription_status.trim().toLowerCase() : 'inactive',
    expires_at: row.expires_at || null,
    company_name: typeof row.company_name === 'string' ? row.company_name.trim() : '',
    company_gst: typeof row.company_gst === 'string' ? row.company_gst.trim() : '',
    logo_url: sanitizeLogoUrl(row.logo_url || ''),
  };
}

/**
 * Fetches the signed-in user's row from `public.profiles`.
 * Falls back cleanly to null (Free/inactive) on missing row, network error, or RLS rejection.
 */
export async function fetchUserProfile(userId) {
  const client = getSupabaseClient();
  if (!client || !userId) return { profile: null, error: null };
  try {
    const { data, error } = await client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.warn('[LED WallPro Auth] Profile fetch fallback to Free:', error.message || error);
      return { profile: null, error };
    }
    return { profile: normalizeProfile(data), error: null };
  } catch (err) {
    console.warn('[LED WallPro Auth] Profile request failed, falling back to Free:', err);
    return { profile: null, error: err };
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
 * Subscribes to Supabase auth session changes and restores any persisted session.
 * Never performs DB queries inside the callback directly (avoids v2 auth lock deadlocks).
 */
export function initAuthListener(onSessionChange) {
  const client = getSupabaseClient();
  if (!client) {
    onSessionChange(null);
    return;
  }

  if (authSubscription) {
    authSubscription.unsubscribe();
    authSubscription = null;
  }

  const { data } = client.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => {
      onSessionChange(session || null);
    }, 0);
  });
  authSubscription = data?.subscription || null;

  client.auth.getSession()
    .then(({ data: sessionData }) => {
      onSessionChange(sessionData?.session || null);
    })
    .catch((err) => {
      console.warn('[LED WallPro Auth] getSession fallback:', err);
      onSessionChange(null);
    });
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
