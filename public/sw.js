const CACHE_NAME = 'parkingsabac-shell-v1';
const APP_SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isBypassedRequest(url) {
  const href = url.href.toLowerCase();
  if (url.origin !== self.location.origin) {
    return true;
  }
  if (
    href.includes('supabase.co') ||
    url.pathname.startsWith('/rest/v1/') ||
    url.pathname.startsWith('/realtime/') ||
    url.pathname.startsWith('/auth/v1/') ||
    url.pathname.startsWith('/api/')
  ) {
    return true;
  }
  return false;
}

// Network-first for same-origin app shell/assets; never cache Supabase or API calls
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (isBypassedRequest(url)) return;

  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === 'basic'
        ) {
          const responseClone = networkResponse.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, responseClone))
            .catch(() => undefined);
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return caches.match('/');
          }
          return Response.error();
        })
      )
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  let rawFormat = 'empty';
  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = parsed && typeof parsed === 'object' ? parsed : { body: String(parsed) };
      rawFormat = 'json';
    } catch {
      try {
        payload = { body: event.data.text() };
        rawFormat = 'text';
      } catch {
        payload = {};
        rawFormat = 'unreadable';
      }
    }
  }

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim()
      : 'SOS upozorenje — Parkingsabac';
  const rawBody =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body.trim()
      : typeof payload.message === 'string' && payload.message.trim()
        ? payload.message.trim()
        : 'Neko vas je kontaktirao u vezi sa parkiranim vozilom.';
  const plate =
    typeof payload.plate === 'string' && payload.plate.trim() ? payload.plate.trim() : null;
  const body =
    plate && !rawBody.toUpperCase().includes(plate.toUpperCase())
      ? `[${plate}] ${rawBody}`
      : rawBody;
  const targetUrl =
    typeof payload.url === 'string' && payload.url.trim() ? payload.url.trim() : '/';
  const tag =
    typeof payload.alert_id === 'string' && payload.alert_id.trim()
      ? `sos-push-${payload.alert_id.trim()}`
      : plate
        ? `sos-push-${plate}`
        : `sos-push-${Date.now()}`;

  const notifyClients = (info) =>
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          try {
            client.postMessage({ type: 'SW_PUSH_RECEIVED', ...info });
          } catch {
            // Ignore postMessage issues
          }
        }
      })
      .catch(() => undefined);

  const showPromise = self.registration
    .showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag,
      requireInteraction: true,
      data: {
        url: targetUrl,
        plate,
      },
    })
    .then(() =>
      notifyClients({
        timestamp: Date.now(),
        rawFormat,
        title,
        plate,
        shown: true,
        error: null,
      })
    )
    .catch((primaryErr) =>
      // Minimal fallback in case Samsung/Android browser rejects an optional field
      self.registration
        .showNotification(title, { body })
        .then(() =>
          notifyClients({
            timestamp: Date.now(),
            rawFormat,
            title,
            plate,
            shown: true,
            error: `fallback used: ${primaryErr instanceof Error ? primaryErr.message : String(primaryErr)}`,
          })
        )
        .catch((fallbackErr) =>
          notifyClients({
            timestamp: Date.now(),
            rawFormat,
            title,
            plate,
            shown: false,
            error: fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
          })
        )
    );

  event.waitUntil(showPromise);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ('focus' in client) {
            if ('navigate' in client && typeof client.navigate === 'function' && targetUrl) {
              return client
                .navigate(targetUrl)
                .catch(() => undefined)
                .then(() => client.focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
      .catch(() => undefined)
  );
});
