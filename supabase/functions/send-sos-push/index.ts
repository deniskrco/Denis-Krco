// Self-contained Supabase Edge Function: send-sos-push
// Ready to paste directly into Supabase Dashboard -> Edge Functions -> Via Editor.
// Uses Supabase Secret Key (with fallback to legacy SUPABASE_SERVICE_ROLE_KEY) via @supabase/supabase-js.
// Implements RFC 8292 (VAPID ES256 JWT) and RFC 8291 (aes128gcm Web Push encryption) using Web Crypto.

import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const textEncoder = new TextEncoder();

type SupabaseKeyEnvSource =
  | 'SUPABASE_SECRET_KEY'
  | 'SUPABASE_SECRET_KEYS'
  | 'SUPABASE_SERVICE_ROLE_KEY';

interface ResolvedSupabaseKey {
  key: string;
  envVar: SupabaseKeyEnvSource;
  keyFormat: 'sb_secret' | 'legacy_jwt' | 'other';
}

interface SendSosPushBody {
  plate_hash?: string;
  alert_id?: string;
  message?: string;
  title?: string;
  url?: string;
  plate?: string;
  dry_run?: boolean;
}

interface PushSubscriptionRow {
  endpoint?: unknown;
  p256dh?: unknown;
  auth?: unknown;
  platform?: unknown;
}

interface ValidatedSubscription {
  endpoint: string;
  endpointHost: string;
  p256dh: string;
  auth: string;
  platform: string | null;
}

interface PushItemError {
  endpoint_host: string;
  step: string;
  status: number | null;
  error: string;
}

interface PushSubscriptionResult {
  endpoint_host: string;
  platform: string | null;
  ok: boolean;
  step: string;
  status: number | null;
  response_text: string | null;
  deleted: boolean;
  error: string | null;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function cleanSecret(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/^["']|["']$/g, '').trim();
}

function cleanBase64Secret(raw: string | undefined): string {
  return cleanSecret(raw).replace(/\s+/g, '');
}

function detectKeyFormat(key: string): 'sb_secret' | 'legacy_jwt' | 'other' {
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  if (key.startsWith('eyJ') && key.split('.').length === 3) return 'legacy_jwt';
  return 'other';
}

function extractKeyFromEntry(entry: unknown): string {
  if (typeof entry === 'string') {
    return cleanSecret(entry);
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return '';
  }

  const record = entry as Record<string, unknown>;
  if (
    record.active === false ||
    record.enabled === false ||
    record.revoked === true ||
    record.disabled === true
  ) {
    return '';
  }
  if (typeof record.status === 'string') {
    const status = record.status.trim().toLowerCase();
    if (status === 'inactive' || status === 'revoked' || status === 'disabled' || status === 'expired') {
      return '';
    }
  }

  for (const field of ['key', 'secret', 'api_key', 'value', 'token'] as const) {
    const candidate = record[field];
    if (typeof candidate === 'string') {
      const cleaned = cleanSecret(candidate);
      if (cleaned) return cleaned;
    }
  }

  return '';
}

function extractFirstActiveSecretKey(raw: string): string {
  const cleaned = cleanSecret(raw);
  if (!cleaned) return '';

  if (cleaned.startsWith('{') || cleaned.startsWith('[')) {
    try {
      const parsed = JSON.parse(cleaned) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const candidate = extractKeyFromEntry(item);
          if (candidate) return candidate;
        }
        return '';
      }
      if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        if ('default' in record) {
          const defaultCandidate = extractKeyFromEntry(record.default);
          if (defaultCandidate) return defaultCandidate;
        }
        for (const val of Object.values(record)) {
          const candidate = extractKeyFromEntry(val);
          if (candidate) return candidate;
        }
        return '';
      }
      return '';
    } catch {
      // Fall through to comma-separated parsing if value is not valid JSON
    }
  }

  for (const part of cleaned.split(',')) {
    const candidate = cleanSecret(part);
    if (candidate) return candidate;
  }
  return '';
}

function resolveSupabaseAdminKey(): ResolvedSupabaseKey | null {
  const directSecret = cleanSecret(Deno.env.get('SUPABASE_SECRET_KEY'));
  if (directSecret) {
    return {
      key: directSecret,
      envVar: 'SUPABASE_SECRET_KEY',
      keyFormat: detectKeyFormat(directSecret),
    };
  }

  const secretKeysRaw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretKeysRaw) {
    const parsedSecret = extractFirstActiveSecretKey(secretKeysRaw);
    if (parsedSecret) {
      return {
        key: parsedSecret,
        envVar: 'SUPABASE_SECRET_KEYS',
        keyFormat: detectKeyFormat(parsedSecret),
      };
    }
  }

  const legacyServiceRole = cleanSecret(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
  if (legacyServiceRole) {
    return {
      key: legacyServiceRole,
      envVar: 'SUPABASE_SERVICE_ROLE_KEY',
      keyFormat: detectKeyFormat(legacyServiceRole),
    };
  }

  return null;
}

function sanitizeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed) return '/';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return '/';
}

function getEndpointHost(endpoint: string): string {
  try {
    return new URL(endpoint).host;
  } catch {
    return 'invalid-endpoint';
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const cleaned = input.trim().replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('Empty base64url string.');
  }
  const padding = '='.repeat((4 - (cleaned.length % 4)) % 4);
  const base64 = (cleaned + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const arr of arrays) total += arr.length;
  const buffer = new ArrayBuffer(total);
  const out = new Uint8Array(buffer);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function hmacSha256(
  key: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>
): Promise<Uint8Array<ArrayBuffer>> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, data);
  return new Uint8Array(sig);
}

async function hkdfSha256(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number
): Promise<Uint8Array<ArrayBuffer>> {
  const prk = await hmacSha256(salt, ikm);
  const infoWithCounter = concatBytes(info, new Uint8Array([1]));
  const okm = await hmacSha256(prk, infoWithCounter);
  return okm.slice(0, length);
}

function validateSubscriptionRow(
  row: PushSubscriptionRow
): { valid: ValidatedSubscription } | { error: PushItemError } {
  const rawEndpoint = typeof row.endpoint === 'string' ? row.endpoint.trim() : '';
  if (!rawEndpoint) {
    return {
      error: {
        endpoint_host: 'missing-endpoint',
        step: 'validate_row',
        status: null,
        error: 'Subscription row missing endpoint string.',
      },
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawEndpoint);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      throw new Error(`Unsupported endpoint protocol: ${parsedUrl.protocol}`);
    }
  } catch (err) {
    return {
      error: {
        endpoint_host: 'invalid-endpoint',
        step: 'validate_row',
        status: null,
        error: `Invalid endpoint URL: ${err instanceof Error ? err.message : String(err)}`,
      },
    };
  }

  const endpointHost = parsedUrl.host;
  const rawP256dh = typeof row.p256dh === 'string' ? row.p256dh.trim() : '';
  const rawAuth = typeof row.auth === 'string' ? row.auth.trim() : '';

  if (!rawP256dh) {
    return {
      error: {
        endpoint_host: endpointHost,
        step: 'validate_row',
        status: null,
        error: 'Subscription row missing p256dh key.',
      },
    };
  }

  if (!rawAuth) {
    return {
      error: {
        endpoint_host: endpointHost,
        step: 'validate_row',
        status: null,
        error: 'Subscription row missing auth secret.',
      },
    };
  }

  try {
    const p256dhBytes = base64UrlToBytes(rawP256dh);
    if (p256dhBytes.length !== 65 || p256dhBytes[0] !== 0x04) {
      return {
        error: {
          endpoint_host: endpointHost,
          step: 'validate_row',
          status: null,
          error: `Invalid p256dh key (decoded ${p256dhBytes.length} bytes, expected 65 uncompressed P-256 bytes starting with 0x04).`,
        },
      };
    }
  } catch (err) {
    return {
      error: {
        endpoint_host: endpointHost,
        step: 'validate_row',
        status: null,
        error: `Invalid p256dh base64url: ${err instanceof Error ? err.message : String(err)}`,
      },
    };
  }

  try {
    const authBytes = base64UrlToBytes(rawAuth);
    if (authBytes.length !== 16) {
      return {
        error: {
          endpoint_host: endpointHost,
          step: 'validate_row',
          status: null,
          error: `Invalid auth secret (decoded ${authBytes.length} bytes, expected 16).`,
        },
      };
    }
  } catch (err) {
    return {
      error: {
        endpoint_host: endpointHost,
        step: 'validate_row',
        status: null,
        error: `Invalid auth base64url: ${err instanceof Error ? err.message : String(err)}`,
      },
    };
  }

  return {
    valid: {
      endpoint: rawEndpoint,
      endpointHost,
      p256dh: rawP256dh,
      auth: rawAuth,
      platform: typeof row.platform === 'string' ? row.platform.trim() || null : null,
    },
  };
}

async function importVapidPrivateKey(
  vapidPublicKey: string,
  vapidPrivateKey: string
): Promise<CryptoKey> {
  const pubBytes = base64UrlToBytes(vapidPublicKey);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error(
      `VAPID_PUBLIC_KEY decoded to ${pubBytes.length} bytes (expected 65-byte uncompressed P-256 point starting with 0x04).`
    );
  }
  const privBytes = base64UrlToBytes(vapidPrivateKey);
  if (privBytes.length !== 32) {
    throw new Error(
      `VAPID_PRIVATE_KEY decoded to ${privBytes.length} bytes (expected 32-byte raw P-256 scalar).`
    );
  }

  const jwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x: bytesToBase64Url(pubBytes.slice(1, 33)),
    y: bytesToBase64Url(pubBytes.slice(33, 65)),
    d: bytesToBase64Url(privBytes),
    ext: true,
    key_ops: ['sign'],
  };

  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
}

async function createVapidJwt(params: {
  audience: string;
  subject: string;
  signingKey: CryptoKey;
}): Promise<string> {
  const header = bytesToBase64Url(textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const payload = bytesToBase64Url(
    textEncoder.encode(
      JSON.stringify({
        aud: params.audience,
        exp,
        sub: params.subject,
      })
    )
  );
  const unsigned = `${header}.${payload}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      params.signingKey,
      textEncoder.encode(unsigned)
    )
  );
  return `${unsigned}.${bytesToBase64Url(signature)}`;
}

async function encryptWebPushPayload(
  payloadJson: string,
  p256dhBase64Url: string,
  authBase64Url: string
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublicBytes = base64UrlToBytes(p256dhBase64Url);
  const authSecret = base64UrlToBytes(authBase64Url);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey));

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      asKeyPair.privateKey,
      256
    )
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));

  // RFC 8291 section 3.3
  const keyInfo = concatBytes(textEncoder.encode('WebPush: info\0'), uaPublicBytes, asPublicBytes);
  const ikm = await hkdfSha256(authSecret, ecdhSecret, keyInfo, 32);

  // RFC 8188 section 2.2-2.3
  const cek = await hkdfSha256(
    salt,
    ikm,
    textEncoder.encode('Content-Encoding: aes128gcm\0'),
    16
  );
  const nonce = await hkdfSha256(
    salt,
    ikm,
    textEncoder.encode('Content-Encoding: nonce\0'),
    12
  );

  // RFC 8188 single-record delimiter 0x02
  const paddedPlaintext = concatBytes(textEncoder.encode(payloadJson), new Uint8Array([0x02]));

  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce, tagLength: 128 },
      aesKey,
      paddedPlaintext
    )
  );

  // RFC 8188 header: salt(16) || rs(4 BE=4096) || idlen(1=65) || keyid(65)
  const recordSize = new Uint8Array([0x00, 0x00, 0x10, 0x00]);
  const keyIdLength = new Uint8Array([asPublicBytes.length]);

  return concatBytes(salt, recordSize, keyIdLength, asPublicBytes, ciphertext);
}

async function sendWebPush(params: {
  subscription: ValidatedSubscription;
  payloadJson: string;
  vapidPublicKey: string;
  vapidSubject: string;
  vapidSigningKey: CryptoKey;
}): Promise<{ ok: boolean; step: string; status: number | null; error?: string }> {
  let audience: string;
  try {
    audience = new URL(params.subscription.endpoint).origin;
  } catch (err) {
    return {
      ok: false,
      step: 'parse_endpoint',
      status: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  let jwt: string;
  try {
    jwt = await createVapidJwt({
      audience,
      subject: params.vapidSubject,
      signingKey: params.vapidSigningKey,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[send-sos-push] VAPID sign failed:', params.subscription.endpointHost, msg);
    return {
      ok: false,
      step: 'vapid_sign',
      status: null,
      error: msg,
    };
  }

  let encryptedBody: Uint8Array<ArrayBuffer>;
  try {
    encryptedBody = await encryptWebPushPayload(
      params.payloadJson,
      params.subscription.p256dh,
      params.subscription.auth
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[send-sos-push] Payload encryption failed:', params.subscription.endpointHost, msg);
    return {
      ok: false,
      step: 'encrypt_payload',
      status: null,
      error: msg,
    };
  }

  let response: Response;
  try {
    response = await fetch(params.subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${params.vapidPublicKey}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '3600',
        Urgency: 'high',
        'Content-Length': String(encryptedBody.byteLength),
      },
      body: encryptedBody,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[send-sos-push] Push fetch failed:', params.subscription.endpointHost, msg);
    return {
      ok: false,
      step: 'push_fetch',
      status: null,
      error: msg,
    };
  }

  let bodyText = '';
  try {
    bodyText = (await response.text()).trim().slice(0, 300);
  } catch {
    bodyText = '';
  }

  if (response.ok) {
    return {
      ok: true,
      step: 'sent',
      status: response.status,
      error: bodyText || undefined,
    };
  }

  console.error(
    `[send-sos-push] Push endpoint rejected (${response.status}):`,
    params.subscription.endpointHost,
    bodyText || response.statusText
  );
  return {
    ok: false,
    step: 'push_response',
    status: response.status,
    error: bodyText || response.statusText || `HTTP ${response.status}`,
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  let step = 'init';
  let dbKeyEnv: SupabaseKeyEnvSource | null = null;
  try {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (req.method !== 'POST') {
      return jsonResponse({ ok: false, step: 'method_check', error: 'Method not allowed. Use POST.' }, 405);
    }

    step = 'env_check';
    const vapidPublicKey = cleanBase64Secret(Deno.env.get('VAPID_PUBLIC_KEY'));
    const vapidPrivateKey = cleanBase64Secret(Deno.env.get('VAPID_PRIVATE_KEY'));
    let vapidSubject = cleanSecret(Deno.env.get('VAPID_SUBJECT'));
    const supabaseUrl = cleanSecret(Deno.env.get('SUPABASE_URL')).replace(/\/+$/, '');
    const resolvedSupabaseKey = resolveSupabaseAdminKey();
    dbKeyEnv = resolvedSupabaseKey?.envVar ?? null;

    const missingEnv: string[] = [];
    if (!vapidPublicKey) missingEnv.push('VAPID_PUBLIC_KEY');
    if (!vapidPrivateKey) missingEnv.push('VAPID_PRIVATE_KEY');
    if (!vapidSubject) missingEnv.push('VAPID_SUBJECT');
    if (!supabaseUrl) missingEnv.push('SUPABASE_URL');
    if (!resolvedSupabaseKey) {
      missingEnv.push('SUPABASE_SECRET_KEY (or SUPABASE_SECRET_KEYS / SUPABASE_SERVICE_ROLE_KEY)');
    }

    if (missingEnv.length > 0 || !resolvedSupabaseKey) {
      console.error('[send-sos-push] Missing required env keys:', missingEnv);
      return jsonResponse(
        {
          ok: false,
          step: 'env_check',
          db_key_env: dbKeyEnv,
          error: `Missing required environment variable(s): ${missingEnv.join(', ')}`,
          missing_env: missingEnv,
          sent: 0,
          failed: 0,
          removed: 0,
        },
        500
      );
    }

    // Ensure VAPID_SUBJECT complies with RFC 8292 (mailto: or https://)
    if (!vapidSubject.startsWith('mailto:') && !vapidSubject.startsWith('https://') && !vapidSubject.startsWith('http://')) {
      if (vapidSubject.includes('@')) {
        vapidSubject = `mailto:${vapidSubject}`;
      } else {
        return jsonResponse(
          {
            ok: false,
            step: 'env_check',
            error: 'VAPID_SUBJECT must start with "mailto:" or "https://".',
            sent: 0,
            failed: 0,
            removed: 0,
          },
          500
        );
      }
    }

    step = 'parse_body';
    let body: SendSosPushBody;
    try {
      body = (await req.json()) as SendSosPushBody;
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          step: 'parse_body',
          error: `Invalid JSON request body: ${err instanceof Error ? err.message : String(err)}`,
        },
        400
      );
    }

    step = 'validate_input';
    const plateHash = String(body.plate_hash ?? '').trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(plateHash)) {
      return jsonResponse(
        {
          ok: false,
          step: 'validate_input',
          error: 'Invalid or missing plate_hash (expected 64-char lowercase hex SHA-256).',
        },
        400
      );
    }

    step = 'vapid_import';
    let vapidSigningKey: CryptoKey;
    try {
      vapidSigningKey = await importVapidPrivateKey(vapidPublicKey, vapidPrivateKey);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[send-sos-push] VAPID import failed:', msg);
      return jsonResponse(
        {
          ok: false,
          step: 'vapid_import',
          error: `Invalid VAPID key configuration: ${msg}`,
          sent: 0,
          failed: 0,
          removed: 0,
        },
        500
      );
    }

    step = 'db_init';
    // Strictly initialize the admin client with the resolved server-side key.
    // Never forward the incoming request's Authorization header to the DB client.
    const supabaseAdmin = createClient(supabaseUrl, resolvedSupabaseKey.key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    step = 'db_query';
    const {
      data: rawRows,
      error: queryError,
      status: queryStatus,
    } = await supabaseAdmin
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth, platform')
      .eq('plate_hash', plateHash);

    if (queryError) {
      console.error(
        `[send-sos-push] DB query failed (env=${resolvedSupabaseKey.envVar}, format=${resolvedSupabaseKey.keyFormat}, status=${queryStatus}):`,
        queryError.code,
        queryError.message
      );
      return jsonResponse(
        {
          ok: false,
          step: 'db_query',
          db_key_env: resolvedSupabaseKey.envVar,
          db_key_format: resolvedSupabaseKey.keyFormat,
          db_status: queryStatus,
          db_error_code: queryError.code ?? null,
          db_error_details: queryError.details ?? null,
          db_error_hint: queryError.hint ?? null,
          error: `Failed to query push_subscriptions using ${resolvedSupabaseKey.envVar} (HTTP ${queryStatus}): ${queryError.message}`,
          sent: 0,
          failed: 0,
          removed: 0,
        },
        500
      );
    }

    step = 'db_parse';
    const rows: PushSubscriptionRow[] = Array.isArray(rawRows) ? (rawRows as PushSubscriptionRow[]) : [];

    const validSubscriptions: ValidatedSubscription[] = [];
    const errors: PushItemError[] = [];

    step = 'validate_rows';
    for (const row of rows) {
      const check = validateSubscriptionRow(row ?? {});
      if ('valid' in check) {
        validSubscriptions.push(check.valid);
      } else {
        errors.push(check.error);
      }
    }

    if (body.dry_run === true) {
      const dryRunResults: PushSubscriptionResult[] = [
        ...validSubscriptions.map((sub) => ({
          endpoint_host: sub.endpointHost,
          platform: sub.platform,
          ok: true,
          step: 'dry_run_ready',
          status: null,
          response_text: null,
          deleted: false,
          error: null,
        })),
        ...errors.map((e) => ({
          endpoint_host: e.endpoint_host,
          platform: null,
          ok: false,
          step: e.step,
          status: e.status,
          response_text: null,
          deleted: false,
          error: e.error,
        })),
      ];
      return jsonResponse({
        ok: true,
        dry_run: true,
        db_key_env: resolvedSupabaseKey.envVar,
        plate_hash: plateHash,
        matched_subscriptions: rows.length,
        valid_subscriptions: validSubscriptions.length,
        invalid_subscriptions: errors.length,
        vapid_configured: true,
        sent: 0,
        failed: 0,
        removed: 0,
        results: dryRunResults,
        ...(errors.length > 0 ? { errors: errors.slice(0, 10) } : {}),
      });
    }

    if (validSubscriptions.length === 0) {
      const invalidResults: PushSubscriptionResult[] = errors.map((e) => ({
        endpoint_host: e.endpoint_host,
        platform: null,
        ok: false,
        step: e.step,
        status: e.status,
        response_text: null,
        deleted: false,
        error: e.error,
      }));
      return jsonResponse({
        ok: errors.length === 0,
        dry_run: false,
        db_key_env: resolvedSupabaseKey.envVar,
        plate_hash: plateHash,
        matched_subscriptions: rows.length,
        sent: 0,
        failed: errors.length,
        removed: 0,
        results: invalidResults,
        ...(errors.length > 0 ? { errors: errors.slice(0, 10) } : {}),
      });
    }

    step = 'build_payload';
    const alertId =
      typeof body.alert_id === 'string' && body.alert_id.trim()
        ? body.alert_id.trim().slice(0, 128)
        : undefined;
    const messageText =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 200)
        : 'Neko je poslao SOS obaveštenje za vaše parkirano vozilo.';
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 100)
        : 'SOS upozorenje — Parkingsabac';
    const url = sanitizeUrl(body.url);
    const plate =
      typeof body.plate === 'string' && body.plate.trim()
        ? body.plate.trim().slice(0, 32)
        : undefined;

    const payloadJson = JSON.stringify({
      title,
      body: messageText,
      url,
      ...(plate ? { plate } : {}),
      ...(alertId ? { alert_id: alertId } : {}),
    });

    step = 'send_batch';
    let sent = 0;
    let failed = errors.length;
    let removed = 0;
    const detailedResults: PushSubscriptionResult[] = errors.map((e) => ({
      endpoint_host: e.endpoint_host,
      platform: null,
      ok: false,
      step: e.step,
      status: e.status,
      response_text: null,
      deleted: false,
      error: e.error,
    }));

    const settled = await Promise.allSettled(
      validSubscriptions.map((sub) =>
        sendWebPush({
          subscription: sub,
          payloadJson,
          vapidPublicKey,
          vapidSubject,
          vapidSigningKey,
        })
      )
    );

    for (let i = 0; i < settled.length; i += 1) {
      const result = settled[i];
      const sub = validSubscriptions[i];

      if (result.status === 'fulfilled' && result.value.ok) {
        sent += 1;
        detailedResults.push({
          endpoint_host: sub.endpointHost,
          platform: sub.platform,
          ok: true,
          step: 'sent',
          status: result.value.status,
          response_text: result.value.error ?? null,
          deleted: false,
          error: null,
        });
        continue;
      }

      if (result.status === 'rejected') {
        const errMsg = result.reason instanceof Error ? result.reason.message : String(result.reason);
        failed += 1;
        errors.push({
          endpoint_host: sub.endpointHost,
          step: 'send_rejected',
          status: null,
          error: errMsg,
        });
        detailedResults.push({
          endpoint_host: sub.endpointHost,
          platform: sub.platform,
          ok: false,
          step: 'send_rejected',
          status: null,
          response_text: null,
          deleted: false,
          error: errMsg,
        });
        continue;
      }

      const fail = result.value;
      if (fail.status === 410 || fail.status === 404) {
        let deleted = false;
        let delError: string | null = null;
        try {
          const { error: deleteError, status: deleteStatus } = await supabaseAdmin
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', sub.endpoint)
            .eq('plate_hash', plateHash);
          if (!deleteError) {
            removed += 1;
            deleted = true;
          } else {
            failed += 1;
            delError = `Failed to delete ${fail.status} subscription using ${resolvedSupabaseKey.envVar} (HTTP ${deleteStatus}): ${deleteError.message}`;
            console.error(
              `[send-sos-push] DB delete failed (env=${resolvedSupabaseKey.envVar}, format=${resolvedSupabaseKey.keyFormat}, status=${deleteStatus}):`,
              deleteError.code,
              deleteError.message
            );
            errors.push({
              endpoint_host: sub.endpointHost,
              step: 'delete_stale',
              status: deleteStatus,
              error: delError,
            });
          }
        } catch (err) {
          failed += 1;
          delError = `Delete error using ${resolvedSupabaseKey.envVar}: ${err instanceof Error ? err.message : String(err)}`;
          errors.push({
            endpoint_host: sub.endpointHost,
            step: 'delete_stale',
            status: fail.status,
            error: delError,
          });
        }
        detailedResults.push({
          endpoint_host: sub.endpointHost,
          platform: sub.platform,
          ok: false,
          step: deleted ? 'deleted_stale' : 'delete_stale',
          status: fail.status,
          response_text: fail.error ?? null,
          deleted,
          error: delError ?? fail.error ?? `HTTP ${fail.status}`,
        });
        continue;
      }

      failed += 1;
      const errMsg = fail.error || 'Unknown push error';
      errors.push({
        endpoint_host: sub.endpointHost,
        step: fail.step,
        status: fail.status,
        error: errMsg,
      });
      detailedResults.push({
        endpoint_host: sub.endpointHost,
        platform: sub.platform,
        ok: false,
        step: fail.step,
        status: fail.status,
        response_text: fail.error ?? null,
        deleted: false,
        error: errMsg,
      });
    }

    if (errors.length > 0) {
      console.error('[send-sos-push] Delivery errors:', errors.slice(0, 10));
    }

    console.log('push_result', JSON.stringify({ plateHash, matched: rows.length, sent, failed, removed, errors }));

    return jsonResponse({
      ok: true,
      dry_run: false,
      db_key_env: resolvedSupabaseKey.envVar,
      plate_hash: plateHash,
      matched_subscriptions: rows.length,
      sent,
      failed,
      removed,
      results: detailedResults,
      ...(errors.length > 0 ? { errors: errors.slice(0, 10) } : {}),
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    console.error(`[send-sos-push] Unhandled error at step="${step}" (db_key_env=${dbKeyEnv ?? 'none'}):`, errorMessage);
    return jsonResponse(
      {
        ok: false,
        step,
        db_key_env: dbKeyEnv,
        error: errorMessage,
        sent: 0,
        failed: 0,
        removed: 0,
      },
      500
    );
  }
});
