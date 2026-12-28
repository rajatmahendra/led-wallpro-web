// Supabase Edge Function: notify-pdf-export
// Verifies the caller's JWT, confirms ownership of the client_pdf_exports row & storage path,
// attaches/links the PDF from private Storage bucket `client-spec-pdfs` using the service role,
// sends an email notification to info@connectmediasolutions.in via Resend, and updates
// `public.client_pdf_exports.email_status`.
//
// Required Edge Function secrets (set in Supabase Dashboard -> Edge Functions -> Secrets):
//   - SUPABASE_URL (auto-injected by Supabase)
//   - SUPABASE_ANON_KEY (auto-injected by Supabase)
//   - SUPABASE_SERVICE_ROLE_KEY (auto-injected by Supabase)
//   - RESEND_API_KEY (your Resend API key)
// Optional secrets:
//   - RESEND_FROM_EMAIL (e.g. "LED WallPro <noreply@connectmediasolutions.in>")
//   - CMS_NOTIFY_EMAIL (defaults to "info@connectmediasolutions.in")

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

const ARCHIVE_BUCKET = 'client-spec-pdfs';
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB safe email attachment limit
const PRO_MONTHLY_QUOTE_LIMIT = 20;
const CMS_OWNER_EMAILS = new Set([
  'info@connectmediasolutions.in',
  'rajat.mahendra4u@gmail.com',
]);

function getUtcMonthBounds(now = new Date()): { startIso: string; endIso: string } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { startIso: start.toISOString(), endIso: end.toISOString() };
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
  const isSubActive = status === 'active' && Number.isFinite(expiresMs) && expiresMs > Date.now();
  const isAdmin = profile?.is_admin === true || role === 'admin' || role === 'owner' || CMS_OWNER_EMAILS.has(email);
  const isEnterprise = isSubActive && tier === 'enterprise';
  const isUnlimited = isAdmin || isEnterprise;
  const isProActive = isSubActive && (tier === 'pro' || tier === 'enterprise');
  return { isAdmin, isEnterprise, isUnlimited, isProActive, tier };
}

function jsonResponse(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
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
  const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const notifyTo = Deno.env.get('CMS_NOTIFY_EMAIL') || 'info@connectmediasolutions.in';
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') || 'LED WallPro <onboarding@resend.dev>';

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse(req, { ok: false, error: 'Server configuration incomplete' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse(req, { ok: false, error: 'Missing Authorization bearer token' }, 401);
  }

  // 1. Verify caller JWT using user-scoped client
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResponse(req, { ok: false, error: 'Invalid or expired JWT' }, 401);
  }
  const caller = userData.user;

  let body: {
    exportId?: string;
    storagePath?: string;
    projectName?: string;
    clientName?: string;
    includes3d?: boolean;
    includesStructural3d?: boolean;
    sourceTab?: string;
    totals?: {
      totalCabinets?: number;
      totalPixels?: number;
      estimatedSubtotal?: number;
    };
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, { ok: false, error: 'Invalid JSON payload' }, 400);
  }

  const exportId = String(body.exportId || '').trim();
  const storagePath = String(body.storagePath || '').trim();
  const projectName = String(body.projectName || 'LED Wall Spec').trim().slice(0, 140);
  const clientName = String(body.clientName || 'Walk-in Client').trim().slice(0, 140);
  const totalCabinets = Math.max(0, Math.round(Number(body.totals?.totalCabinets) || 0));
  const totalPixels = Math.max(0, Math.round(Number(body.totals?.totalPixels) || 0));
  const estimatedSubtotal = Math.max(0, Number(body.totals?.estimatedSubtotal) || 0);

  if (!exportId || !storagePath) {
    return jsonResponse(req, { ok: false, error: 'exportId and storagePath are required' }, 400);
  }
  // Prevent path traversal and enforce caller owns this storage prefix
  if (
    storagePath.includes('..') ||
    storagePath.startsWith('/') ||
    !storagePath.startsWith(`${caller.id}/`) ||
    !storagePath.endsWith('.pdf')
  ) {
    return jsonResponse(req, { ok: false, error: 'Forbidden storagePath' }, 403);
  }

  // 2. Service-role client — only used after caller JWT & path prefix verification
  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  // Confirm caller plan & server-side monthly quotation quota
  const { data: profileRow } = await adminClient
    .from('profiles')
    .select('plan_tier, subscription_status, expires_at, role, is_admin')
    .eq('id', caller.id)
    .maybeSingle();

  const access = evaluateProfileAccess(profileRow, caller.email);
  if (!access.isUnlimited && !access.isProActive) {
    return jsonResponse(
      req,
      { ok: false, code: 'PLAN_REQUIRED', error: 'Active Pro or Enterprise plan required to export quotations.' },
      403,
    );
  }

  let quotaMeta: { used: number; limit: number | null; remaining: number | null; unlimited: boolean } = {
    used: 0,
    limit: null,
    remaining: null,
    unlimited: access.isUnlimited,
  };

  if (!access.isUnlimited) {
    const { startIso, endIso } = getUtcMonthBounds();
    const { data: monthRows, error: countErr } = await adminClient
      .from('client_pdf_exports')
      .select('id, created_at')
      .eq('user_id', caller.id)
      .gte('created_at', startIso)
      .lt('created_at', endIso)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });

    if (countErr) {
      return jsonResponse(req, { ok: false, error: 'Could not verify monthly quotation quota' }, 500);
    }

    const rows = Array.isArray(monthRows) ? monthRows : [];
    const used = rows.length;
    const targetRank = rows.findIndex((row) => row.id === exportId);
    const overLimit = (targetRank >= PRO_MONTHLY_QUOTE_LIMIT) || (targetRank === -1 && used >= PRO_MONTHLY_QUOTE_LIMIT);

    quotaMeta = {
      used,
      limit: PRO_MONTHLY_QUOTE_LIMIT,
      remaining: Math.max(0, PRO_MONTHLY_QUOTE_LIMIT - used),
      unlimited: false,
    };

    if (overLimit) {
      return jsonResponse(
        req,
        {
          ok: false,
          code: 'QUOTA_EXCEEDED',
          used,
          limit: PRO_MONTHLY_QUOTE_LIMIT,
          remaining: 0,
          error: `Monthly Pro limit reached (${PRO_MONTHLY_QUOTE_LIMIT}/${PRO_MONTHLY_QUOTE_LIMIT} quotations). Upgrade to Enterprise for unlimited access.`,
        },
        429,
      );
    }
  }

  const includes3d = Boolean(body.includes3d);
  const includesStructural3d = Boolean(body.includesStructural3d);
  const sourceTab = String(body.sourceTab || 'calc').trim().toLowerCase();

  if (!access.isUnlimited && (includes3d || includesStructural3d || sourceTab === 'studio' || sourceTab === 'view3d')) {
    return jsonResponse(
      req,
      {
        ok: false,
        code: 'ENTERPRISE_REQUIRED',
        error: '3D View, Studio, Structural 3D & 2-Page PDF (w/ 3D) require Enterprise or Admin access.',
      },
      403,
    );
  }

  // Confirm DB record exists, belongs to caller, and matches storagePath
  const { data: exportRow, error: rowErr } = await adminClient
    .from('client_pdf_exports')
    .select('id, user_id, room_config_id, storage_path, project_name, client_name')
    .eq('id', exportId)
    .maybeSingle();

  if (rowErr || !exportRow) {
    return jsonResponse(req, { ok: false, error: 'Export record not found' }, 404);
  }
  if (exportRow.user_id !== caller.id || exportRow.storage_path !== storagePath) {
    return jsonResponse(req, { ok: false, error: 'Export ownership mismatch' }, 403);
  }
  if (!access.isUnlimited && exportRow.room_config_id) {
    return jsonResponse(
      req,
      { ok: false, code: 'ENTERPRISE_REQUIRED', error: 'Studio room configuration exports require Enterprise or Admin access.' },
      403,
    );
  }

  if (!resendApiKey) {
    await adminClient
      .from('client_pdf_exports')
      .update({ email_status: 'queued' })
      .eq('id', exportId);
    return jsonResponse(req, { ok: false, emailStatus: 'queued', error: 'RESEND_API_KEY not configured' }, 503);
  }

  // 3. Create 24-hour signed link & optionally attach PDF if within 8 MB
  const { data: signedData } = await adminClient.storage
    .from(ARCHIVE_BUCKET)
    .createSignedUrl(storagePath, 60 * 60 * 24);
  const signedLink = signedData?.signedUrl || '';

  const attachments: Array<{ filename: string; content: string }> = [];
  try {
    const { data: fileBlob, error: dlErr } = await adminClient.storage
      .from(ARCHIVE_BUCKET)
      .download(storagePath);
    if (!dlErr && fileBlob && fileBlob.size > 0 && fileBlob.size <= MAX_ATTACHMENT_BYTES) {
      const buf = new Uint8Array(await fileBlob.arrayBuffer());
      const safeFile = storagePath.split('/').pop() || 'client-spec.pdf';
      attachments.push({
        filename: safeFile,
        content: bytesToBase64(buf),
      });
    }
  } catch {
    // Signed link still included in email body if attachment read fails
  }

  const mpText = (totalPixels / 1_000_000).toFixed(2);
  const subtotalText = estimatedSubtotal > 0
    ? `₹${estimatedSubtotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    : 'Not priced / Spec only';
  const subject = `[LED WallPro PDF] ${projectName} — ${clientName}`;
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;color:#0f172a;line-height:1.5;">
      <div style="background:#0b111e;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;">
        <h2 style="margin:0;font-size:18px;">New Client Spec PDF Exported</h2>
        <p style="margin:4px 0 0;font-size:12px;color:#94a3b8;">Connect Media Solutions • LED WallPro Archive</p>
      </div>
      <div style="border:1px solid #cbd5e1;border-top:none;padding:18px 20px;border-radius:0 0 8px 8px;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tr><td style="padding:6px 0;color:#64748b;">Project</td><td style="padding:6px 0;font-weight:700;text-align:right;">${escapeHtml(projectName)}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Client</td><td style="padding:6px 0;font-weight:700;text-align:right;">${escapeHtml(clientName)}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Exported By</td><td style="padding:6px 0;font-weight:600;text-align:right;">${escapeHtml(caller.email || caller.id)}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Cabinets / Modules</td><td style="padding:6px 0;font-weight:700;text-align:right;">${escapeHtml(totalCabinets)}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Total Pixels</td><td style="padding:6px 0;font-weight:700;text-align:right;">${escapeHtml(totalPixels.toLocaleString('en-IN'))} px (${escapeHtml(mpText)} MP)</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Estimated Subtotal</td><td style="padding:6px 0;font-weight:700;text-align:right;">${escapeHtml(subtotalText)}</td></tr>
        </table>
        ${signedLink ? `<p style="margin:18px 0 8px;"><a href="${escapeHtml(signedLink)}" style="display:inline-block;background:#0284c7;color:#fff;text-decoration:none;font-weight:700;padding:10px 16px;border-radius:6px;">Download PDF (24h Signed Link)</a></p>` : ''}
        <p style="margin:14px 0 0;font-size:11px;color:#64748b;">
          Archived path: <code>${escapeHtml(storagePath)}</code><br/>
          Connect Media Solutions • CK 15/13, Bulanala, Varanasi 221001 • +91-8299883006 • connectmediasolutions.in
        </p>
      </div>
    </div>
  `;

  // 4. Send email via Resend API
  try {
    const emailResp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [notifyTo],
        subject,
        html,
        ...(attachments.length > 0 ? { attachments } : {}),
      }),
    });

    if (!emailResp.ok) {
      const errText = (await emailResp.text()).slice(0, 240);
      await adminClient
        .from('client_pdf_exports')
        .update({ email_status: 'failed' })
        .eq('id', exportId);
      return jsonResponse(req, { ok: false, emailStatus: 'failed', error: `Email provider error: ${errText}` }, 502);
    }

    await adminClient
      .from('client_pdf_exports')
      .update({ email_status: 'emailed' })
      .eq('id', exportId);

    return jsonResponse(req, {
      ok: true,
      emailStatus: 'emailed',
      attached: attachments.length > 0,
      quota: quotaMeta,
    });
  } catch (err) {
    await adminClient
      .from('client_pdf_exports')
      .update({ email_status: 'failed' })
      .eq('id', exportId);
    return jsonResponse(req, { ok: false, emailStatus: 'failed', error: String(err).slice(0, 200) }, 502);
  }
});
