const CACHE_VERSION   = 'v1';
const SHELL_CACHE     = `shell-${CACHE_VERSION}`;
const DYNAMIC_CACHE   = `dynamic-${CACHE_VERSION}`;

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/tokens.css',
  '/css/reset.css',
  '/css/base.css',
  '/css/layout.css',
  '/css/components.css',
  '/css/utilities.css',
  '/js/app.js',
  '/js/supabase/client.js',
  '/js/state/appState.js',
  '/js/state/stateEvents.js',
  '/js/state/permissions.js',
  '/js/auth/auth.service.js',
  '/js/auth/auth.state.js',
  '/js/router/routes.js',
  '/js/router/guards.js',
  '/js/router/router.js',
  '/js/components/toast.js',
  '/js/components/modal.js',
  '/js/components/sidebar.js',
  '/js/components/topbar.js',
  '/js/components/loader.js',
];

const NEVER_CACHE = [
  'supabase.co',
  'googleapis.com',
  'chrome-extension',
];

const NETWORK_ONLY = [
  '/auth/',
  'supabase.co/auth',
  'supabase.co/realtime',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.addAll(SHELL_ASSETS).catch(() => {})
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(k => k !== SHELL_CACHE && k !== DYNAMIC_CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (NEVER_CACHE.some(p => request.url.includes(p))) return;
  if (NETWORK_ONLY.some(p => request.url.includes(p))) return;

  if (isShellAsset(url)) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
    event.respondWith(cacheFirst(request, DYNAMIC_CACHE));
    return;
  }

  if (url.includes('supabase.co')) {
    event.respondWith(networkFirst(request, DYNAMIC_CACHE));
    return;
  }

  if (url.includes('cdn.jsdelivr.net')) {
    event.respondWith(cacheFirst(request, DYNAMIC_CACHE));
    return;
  }

  event.respondWith(networkFirst(request, DYNAMIC_CACHE));
});

function isShellAsset(url) {
  return SHELL_ASSETS.some(path => {
    if (path === '/') return url.pathname === '/';
    return url.pathname === path || url.pathname.startsWith(path);
  });
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
  }
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: 'Offline', offline: true }), {
      status:  503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
