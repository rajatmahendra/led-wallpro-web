// LED WallPro — Private PDF Archive Upload, Metadata Logging, Signed URLs & Email Notification
// Uses private Supabase Storage bucket `client-spec-pdfs`, table `public.client_pdf_exports`,
// and Edge Function `notify-pdf-export`. Gracefully degrades to "queued" status when offline
// or when cloud resources are unavailable — never blocks local PDF downloads.

import { getSupabaseClient } from './auth.js';

export const PDF_ARCHIVE_BUCKET = 'client-spec-pdfs';
export const PDF_EXPORTS_TABLE = 'client_pdf_exports';
export const NOTIFY_FUNCTION_NAME = 'notify-pdf-export';

/**
 * Checks whether the signed-in user should see the Connect Media Solutions PDF Archive UI.
 * NOTE: Hardcoded owner emails are intentionally omitted from frontend code.
 * Real access control is enforced server-side via `get_my_entitlements()` RPC, Postgres RLS & Storage policies.
 */
export function isArchiveAdmin(serverEntOrUser, profile, quota = null) {
  if (serverEntOrUser?.canViewPdfArchive === true || serverEntOrUser?.isAdmin === true || serverEntOrUser?.is_admin === true) return true;
  if (quota?.is_admin === true || quota?.isAdmin === true) return true;
  if (profile?.is_admin === true) return true;
  const profileRole = String(profile?.role || '').trim().toLowerCase();
  return profileRole === 'admin' || profileRole === 'owner';
}

/**
 * Converts arbitrary project/file names into a safe lowercase path segment.
 */
export function slugifyPdfSegment(raw, fallback = 'client-spec') {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

/**
 * Builds the exact private Storage object path:
 * `<auth.uid()>/<room_config_id_or_draft>/<timestamp>-<slug>.pdf`
 */
export function buildPdfStoragePath({ userId, roomConfigId = null, projectName = 'client-spec', timestamp = Date.now() }) {
  const uid = String(userId || '').trim();
  if (!uid || uid.includes('..') || uid.includes('/') || uid.includes('\\')) {
    throw new Error('Valid authenticated user ID is required for storage path.');
  }
  const folderRaw = roomConfigId ? String(roomConfigId).trim() : 'draft';
  const safeFolder = folderRaw && !folderRaw.includes('..')
    ? folderRaw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'draft'
    : 'draft';
  const ts = Number.isFinite(Number(timestamp)) ? Math.floor(Number(timestamp)) : Date.now();
  const slug = slugifyPdfSegment(projectName, 'client-spec');
  return `${uid}/${safeFolder}/${ts}-${slug}.pdf`;
}

/**
 * Non-blocking archive & notify pipeline executed right after the local PDF download starts.
 * Each cloud step (Storage upload, DB insert, Edge Function invoke) runs in its own
 * independent try/catch block so any network/email failure never blocks local downloads.
 */
export async function archiveAndNotifyClientPdf({
  pdfBlob,
  userId,
  roomConfigId = null,
  projectName = 'LED Wall Spec',
  clientName = '',
  totalCabinets = 0,
  totalPixels = 0,
  estimatedSubtotal = 0,
  includes3d = false,
  includesStructural3d = false,
  sourceTab = 'calc',
}) {
  if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
    return {
      status: 'queued',
      emailStatus: 'queued',
      step: 'validate',
      storageOk: false,
      dbOk: false,
      emailOk: false,
      exportId: null,
      storagePath: null,
      error: new Error('PDF blob missing'),
    };
  }
  const client = getSupabaseClient();
  if (!client || !userId || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return {
      status: 'queued',
      emailStatus: 'queued',
      step: 'precheck',
      storageOk: false,
      dbOk: false,
      emailOk: false,
      exportId: null,
      storagePath: null,
      error: new Error(!userId ? 'Sign in required for cloud archive' : 'Offline or Supabase unavailable'),
    };
  }

  let storagePath = null;
  let exportId = null;
  const safeProject = String(projectName || 'LED Wall Spec').trim().slice(0, 140);
  const safeClient = String(clientName || '').trim().slice(0, 140) || 'Walk-in Client';
  const totals = {
    totalCabinets: Math.max(0, Math.round(Number(totalCabinets) || 0)),
    totalPixels: Math.max(0, Math.round(Number(totalPixels) || 0)),
    estimatedSubtotal: Math.max(0, Number(Number(estimatedSubtotal || 0).toFixed(2))),
  };

  // 1. Independent try/catch: Storage upload to private bucket `client-spec-pdfs`
  try {
    storagePath = buildPdfStoragePath({ userId, roomConfigId, projectName: safeProject });
    const { error: uploadError } = await client.storage
      .from(PDF_ARCHIVE_BUCKET)
      .upload(storagePath, pdfBlob, {
        contentType: 'application/pdf',
        cacheControl: '3600',
        upsert: false,
      });
    if (uploadError) {
      return {
        status: 'queued',
        emailStatus: 'queued',
        step: 'storage_upload',
        storageOk: false,
        dbOk: false,
        emailOk: false,
        exportId: null,
        storagePath,
        error: uploadError,
      };
    }
  } catch (err) {
    return {
      status: 'queued',
      emailStatus: 'queued',
      step: 'storage_upload',
      storageOk: false,
      dbOk: false,
      emailOk: false,
      exportId: null,
      storagePath,
      error: err,
    };
  }

  // 2. Independent try/catch: Insert metadata row into `public.client_pdf_exports`
  try {
    const { data: inserted, error: insertError } = await client
      .from(PDF_EXPORTS_TABLE)
      .insert({
        user_id: userId,
        room_config_id: roomConfigId || null,
        storage_path: storagePath,
        project_name: safeProject,
        client_name: safeClient,
        email_status: 'pending',
      })
      .select('id')
      .single();

    if (insertError || !inserted?.id) {
      return {
        status: 'queued',
        emailStatus: 'queued',
        step: 'db_insert',
        storageOk: true,
        dbOk: false,
        emailOk: false,
        exportId: null,
        storagePath,
        error: insertError || new Error('Insert succeeded without returning id'),
      };
    }
    exportId = inserted.id;
  } catch (err) {
    return {
      status: 'queued',
      emailStatus: 'queued',
      step: 'db_insert',
      storageOk: true,
      dbOk: false,
      emailOk: false,
      exportId: null,
      storagePath,
      error: err,
    };
  }

  // 3. Independent try/catch: Invoke Edge Function `notify-pdf-export`
  try {
    const { data: fnData, error: fnError } = await client.functions.invoke(NOTIFY_FUNCTION_NAME, {
      body: {
        exportId,
        storagePath,
        projectName: safeProject,
        clientName: safeClient,
        includes3d: Boolean(includes3d),
        includesStructural3d: Boolean(includesStructural3d),
        sourceTab: String(sourceTab || 'calc'),
        totals,
      },
    });

    if (fnError || fnData?.ok === false) {
      const errorMessage = await describeEdgeInvokeError(fnError, fnData);
      return {
        status: 'queued',
        emailStatus: fnData?.emailStatus || 'queued',
        step: 'email_notify',
        storageOk: true,
        dbOk: true,
        emailOk: false,
        exportId,
        storagePath,
        errorMessage,
        error: fnError || new Error(errorMessage),
      };
    }

    return {
      status: 'archived_emailed',
      emailStatus: fnData?.emailStatus || 'emailed',
      step: 'done',
      storageOk: true,
      dbOk: true,
      emailOk: true,
      exportId,
      storagePath,
      errorMessage: '',
      error: null,
    };
  } catch (err) {
    const errorMessage = await describeEdgeInvokeError(err, null);
    return {
      status: 'queued',
      emailStatus: 'queued',
      step: 'email_notify',
      storageOk: true,
      dbOk: true,
      emailOk: false,
      exportId,
      storagePath,
      errorMessage,
      error: err,
    };
  }
}

/**
 * Extracts a real, user-facing status/error message when `supabase.functions.invoke` fails
 * (including unreachable Edge Function, CORS/network errors, or non-2xx JSON payloads).
 */
export async function describeEdgeInvokeError(fnError, fnData) {
  if (fnData?.error) return String(fnData.error);
  const status = fnError?.context?.status;
  if (fnError?.context && typeof fnError.context.clone === 'function') {
    try {
      const body = await fnError.context.clone().json();
      if (body?.error) {
        return status ? `Edge Function HTTP ${status}: ${body.error}` : String(body.error);
      }
    } catch {
      try {
        const text = (await fnError.context.clone().text()).trim().slice(0, 180);
        if (text) return status ? `Edge Function HTTP ${status}: ${text}` : text;
      } catch {
        // ignore body read errors
      }
    }
  } else if (fnError?.context && typeof fnError.context.json === 'function') {
    try {
      const body = await fnError.context.json();
      if (body?.error) {
        return status ? `Edge Function HTTP ${status}: ${body.error}` : String(body.error);
      }
    } catch {
      // ignore non-JSON body
    }
  }
  const rawMsg = String(fnError?.message || fnError || '').trim();
  if (/failed to send a request|failed to fetch|networkerror/i.test(rawMsg)) {
    return `Edge Function "notify-pdf-export" unreachable (${rawMsg})`;
  }
  if (status && rawMsg) return `Edge Function HTTP ${status}: ${rawMsg}`;
  return rawMsg || 'Edge Function "notify-pdf-export" could not be reached';
}

/**
 * Lists archived Client Spec PDF exports from `public.client_pdf_exports` (most recent first).
 * Server-side RLS enforces that only owner/admin accounts can view all users' exports.
 */
export async function listArchivedPdfExports(limit = 100) {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: new Error('Supabase client unavailable (check connection).') };
  }
  try {
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
    const { data, error } = await client
      .from(PDF_EXPORTS_TABLE)
      .select('id, user_id, room_config_id, project_name, client_name, storage_path, total_cabinets, total_pixels, estimated_subtotal, email_status, created_at')
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (error) return { data: [], error };
    return { data: Array.isArray(data) ? data : [], error: null };
  } catch (err) {
    return { data: [], error: err };
  }
}

/**
 * Creates a short-lived signed download URL (default 60s) from private bucket `client-spec-pdfs`.
 */
export async function createSignedPdfUrl(storagePath, expiresInSec = 60) {
  const client = getSupabaseClient();
  if (!client) {
    return { signedUrl: null, error: new Error('Supabase client unavailable.') };
  }
  const cleanPath = String(storagePath || '').trim();
  if (!cleanPath || cleanPath.includes('..') || cleanPath.startsWith('/')) {
    return { signedUrl: null, error: new Error('Invalid archive file path.') };
  }
  try {
    const ttl = Math.min(300, Math.max(30, Math.round(Number(expiresInSec) || 60)));
    const { data, error } = await client.storage
      .from(PDF_ARCHIVE_BUCKET)
      .createSignedUrl(cleanPath, ttl);

    if (error) return { signedUrl: null, error };
    const url = data?.signedUrl || '';
    if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) {
      return { signedUrl: null, error: new Error('Received unsafe or empty signed URL.') };
    }
    return { signedUrl: url, error: null };
  } catch (err) {
    return { signedUrl: null, error: err };
  }
}
