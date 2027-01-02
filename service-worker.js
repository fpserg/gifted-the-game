const CACHE_NAME = 'game-of-gifts-v24-difficulty';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css?v=lg-12',
  './game.js?v=lg-12',
  './manifest.json',
  './tutorial.js?v=l10n-2',
  './locales/en.js?v=lg-12',
  './assets/ui/splash-poster-v2.webp',
  './assets/ui/menu-game-l1b.webp?v=l1b-1',
  './assets/ui/menu-tutorial-l1b.webp?v=l1b-1',
  './assets/bg/draw.webp',
  './assets/bg/victory.webp',
  './assets/bg/defeat.webp',
  './assets/bg/hall.webp',
  './assets/lg/ui/frame.webp',
  './assets/lg/ui/b-menu.webp',
  './assets/lg/ui/b-star.webp',
  './assets/lg/ui/b-help.webp',
  './assets/lg/fonts/RussoOne-Regular.ttf',
  './assets/ui/card-back.webp',
  './assets/ui/table.webp',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  ...Array.from({ length: 12 }, (_, i) => `./assets/cards/e${i + 1}.webp`),
  ...Array.from({ length: 12 }, (_, i) => `./assets/cards/a${i + 1}.webp`),
  ...Array.from({ length: 12 }, (_, i) => `./assets/cards/k${i + 1}.webp`),
  ...['arena','fog','forge','library','observatory','tower','treasury','waste','well'].map(name => `./assets/locations/loc_${name}.webp`)
];

// Shared validation for both navigation fallback and the exact entries installed offline.
const isHtml = response => response.ok && response.headers.get('content-type')?.toLowerCase().includes('text/html');
// A 200 HTML response may still be a captive portal or a branded error page.
// Validate the small application entry against its actual, stable markup.
const isAppShell = async response => {
  if (!response || !isHtml(response)) return false;
  try {
    const html = await response.clone().text();
    return html.includes('id="app"') && html.includes('tutorial.js') && html.includes('game.js');
  } catch { return false; }
};

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      // Bypass the HTTP cache: the offline shell must be exactly this version (an index.html or a stylesheet
      // still fresh in the HTTP cache would mix generations offline, #77 L1b).
      await cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' })));
      // Validate the *stored* responses: never fetch a second copy after validation.
      // Both entry URLs must be good before skipWaiting can replace the active worker.
      for (const entry of ['./', './index.html']) {
        if (!await isAppShell(await cache.match(entry))) {
          throw new Error('Invalid application shell during PWA install: ' + entry);
        }
      }
      await self.skipWaiting();
    } catch (error) {
      // A rejected install preserves the old active worker and its independent cache.
      // Remove any partially installed new cache so it cannot be reused as a valid v10.
      try { await caches.delete(CACHE_NAME); } catch {}
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  if (request.mode === 'navigate') {
    const scopePath = new URL(self.registration.scope).pathname;
    const isEntry = url.pathname === scopePath || url.pathname === scopePath + 'index.html';
    const cachedEntry = async () => {
      const cached = await caches.match('./index.html', { cacheName: CACHE_NAME });
      return cached && await isAppShell(cached) ? cached : null;
    };
    event.respondWith(fetch(request).then(async response => {
      // Only the validated application entry point may replace the offline shell.
      if (isEntry && await isAppShell(response)) {
        // Clone before handing the original response to the browser.
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME)
          .then(cache => cache.put('./index.html', copy))
          .catch(() => {}));
      }
      if (response.ok || !isEntry) return response;
      return cachedEntry().then(cached => cached || response);
    }).catch(async () => {
      if (isEntry) {
        const cached = await cachedEntry().catch(() => null);
        if (cached) return cached;
      }
      // A rejected fetch without an offline shell is an ordinary network failure.
      return Response.error();
    }));
    return;
  }

  // UI medallions are network-first so a stale PWA cache cannot hide both main actions.
  if (url.pathname.includes('/assets/ui/menu-')) {
    event.respondWith(fetch(request,{cache:'reload'}).then(response => {if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));return response;}return caches.match(request).then(cached=>cached||response);}).catch(()=>caches.match(request)));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  })));
});

