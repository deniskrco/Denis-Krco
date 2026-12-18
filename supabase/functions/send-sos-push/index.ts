// Self-contained Supabase Edge Function: send-sos-push
// Zero external imports — ready to paste directly into the Supabase Dashboard Edge Functions Editor.
// Implements RFC 8292 (VAPID ES256 JWT) and RFC 8291 (aes128gcm Web Push encryption) using Web Crypto.

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const textEncoder = new TextEncoder();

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
  endpoint: string;
  p256dh: string;
  auth: string;
  platform?: string | null;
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

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const cleaned = input.trim();
  const padding = '='.repeat((4 - (cleaned.length % 4)) % 4);
  const base64 = (cleaned + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const arr of arrays) total += arr.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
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
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm);
  const infoWithCounter = concatBytes(info, new Uint8Array([1]));
  const okm = await hmacSha256(prk, infoWithCounter);
  return okm.slice(0, length);
}

async function importVapidPrivateKey(
  vapidPublicKey: string,
  vapidPrivateKey: string
): Promise<CryptoKey> {
  const pubBytes = base64UrlToBytes(vapidPublicKey);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY must be a 65-byte uncompressed P-256 point (base64url).');
  }
  const privBytes = base64UrlToBytes(vapidPrivateKey);
  if (privBytes.length !== 32) {
    throw new Error('VAPID_PRIVATE_KEY must be a 32-byte raw P-256 scalar (base64url).');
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
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlToBytes(p256dhBase64Url);
  const authSecret = base64UrlToBytes(authBase64Url);

  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error('Invalid subscription p256dh key.');
  }
  if (authSecret.length !== 16) {
    throw new Error('Invalid subscription auth secret.');
  }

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
  subscription: PushSubscriptionRow;
  payloadJson: string;
  vapidPublicKey: string;
  vapidSubject: string;
  vapidSigningKey: CryptoKey;
}): Promise<{ ok: boolean; status: number; error?: string }> {
  const endpointUrl = new URL(params.subscription.endpoint);
  const audience = endpointUrl.origin;

  const [jwt, encryptedBody] = await Promise.all([
    createVapidJwt({
      audience,
      subject: params.vapidSubject,
      signingKey: params.vapidSigningKey,
    }),
    encryptWebPushPayload(
      params.payloadJson,
      params.subscription.p256dh,
      params.subscription.auth
    ),
  ]);

  const response = await fetch(params.subscription.endpoint, {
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

  if (response.ok) {
    return { ok: true, status: response.status };
  }

  let bodyText = '';
  try {
    bodyText = (await response.text()).trim().slice(0, 200);
  } catch {
    bodyText = '';
  }

  return {
    ok: false,
    status: response.status,
    error: bodyText || response.statusText || `HTTP ${response.status}`,
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }

  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')?.trim() ?? '';
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')?.trim() ?? '';
  const vapidSubject = Deno.env.get('VAPID_SUBJECT')?.trim() ?? '';
  const supabaseUrl = (Deno.env.get('SUPABASE_URL')?.trim() ?? '').replace(/\/+$/, '');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? '';

  const missingEnv: string[] = [];
  if (!vapidPublicKey) missingEnv.push('VAPID_PUBLIC_KEY');
  if (!vapidPrivateKey) missingEnv.push('VAPID_PRIVATE_KEY');
  if (!vapidSubject) missingEnv.push('VAPID_SUBJECT');
  if (!supabaseUrl) missingEnv.push('SUPABASE_URL');
  if (!serviceRoleKey) missingEnv.push('SUPABASE_SERVICE_ROLE_KEY');

  if (missingEnv.length > 0) {
    return jsonResponse(
      {
        error: `Missing required environment variable(s): ${missingEnv.join(', ')}`,
        sent: 0,
        failed: 0,
        removed: 0,
      },
      500
    );
  }

  let body: SendSosPushBody;
  try {
    body = (await req.json()) as SendSosPushBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const plateHash = String(body.plate_hash ?? '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(plateHash)) {
    return jsonResponse(
      { error: 'Invalid or missing plate_hash (expected 64-char lowercase hex SHA-256).' },
      400
    );
  }

  let vapidSigningKey: CryptoKey;
  try {
    vapidSigningKey = await importVapidPrivateKey(vapidPublicKey, vapidPrivateKey);
  } catch (err) {
    return jsonResponse(
      {
        error: `Invalid VAPID key configuration: ${err instanceof Error ? err.message : String(err)}`,
        sent: 0,
        failed: 0,
        removed: 0,
      },
      500
    );
  }

  const dbHeaders: Record<string, string> = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    Accept: 'application/json',
  };

  const queryUrl = `${supabaseUrl}/rest/v1/push_subscriptions?select=endpoint,p256dh,auth,platform&plate_hash=eq.${encodeURIComponent(plateHash)}`;
  const queryRes = await fetch(queryUrl, { method: 'GET', headers: dbHeaders });

  if (!queryRes.ok) {
    const errText = (await queryRes.text().catch(() => '')).trim().slice(0, 300);
    return jsonResponse(
      {
        error: `Failed to query push_subscriptions (HTTP ${queryRes.status}): ${errText || queryRes.statusText}`,
        sent: 0,
        failed: 0,
        removed: 0,
      },
      500
    );
  }

  const subscriptions = ((await queryRes.json()) ?? []) as PushSubscriptionRow[];

  if (body.dry_run === true) {
    return jsonResponse({
      ok: true,
      dry_run: true,
      plate_hash: plateHash,
      matched_subscriptions: subscriptions.length,
      vapid_configured: true,
      sent: 0,
      failed: 0,
      removed: 0,
    });
  }

  if (subscriptions.length === 0) {
    return jsonResponse({ sent: 0, failed: 0, removed: 0 });
  }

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

  let sent = 0;
  let failed = 0;
  let removed = 0;

  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      sendWebPush({
        subscription: sub,
        payloadJson,
        vapidPublicKey,
        vapidSubject,
        vapidSigningKey,
      })
    )
  );

  for (let i = 0; i < results.length; i += 1) {
    const result = results[i];
    const sub = subscriptions[i];

    if (result.status === 'fulfilled' && result.value.ok) {
      sent += 1;
      continue;
    }

    const status = result.status === 'fulfilled' ? result.value.status : 0;

    if (status === 410 || status === 404) {
      const deleteUrl = `${supabaseUrl}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}&plate_hash=eq.${encodeURIComponent(plateHash)}`;
      const deleteRes = await fetch(deleteUrl, { method: 'DELETE', headers: dbHeaders }).catch(
        () => null
      );
      if (deleteRes?.ok) {
        removed += 1;
      } else {
        failed += 1;
      }
      continue;
    }

    failed += 1;
  }

  return jsonResponse({ sent, failed, removed });
});
