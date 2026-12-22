/* Community Task Hub — Service Worker (PWA & Web Push Notifications) */
const CACHE_NAME = 'cth-shell-v1';
const OFFLINE_ASSETS = ['/icons/icon.svg'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(OFFLINE_ASSETS))
      .catch(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      ),
    ])
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Community Task Hub',
    body: 'Bạn có thông báo nhiệm vụ mới.',
    url: '/notifications',
    tag: 'cth-notification',
    icon: '/api/pwa-icon?size=192',
    badge: '/api/pwa-icon?size=192',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/api/pwa-icon?size=192',
      badge: payload.badge || '/api/pwa-icon?size=192',
      tag: payload.tag || 'cth-notification',
      renotify: false,
      data: {
        url: payload.url || '/dashboard',
      },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const relativeOrFullUrl =
    (event.notification.data && event.notification.data.url) || '/dashboard';
  const targetUrl = new URL(relativeOrFullUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ('focus' in client && client.url.startsWith(self.location.origin)) {
            return client.navigate(targetUrl).then((c) => (c ? c.focus() : undefined));
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
