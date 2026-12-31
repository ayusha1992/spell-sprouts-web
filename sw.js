/* Offline cache for the web/PWA build (the Android app bundles everything locally). */
const CACHE = 'spell-sprouts-v10';
// Character voice clips: precache every clip listed in the manifest so the game talks offline.
self.window = self; importScripts('js/voice-manifest.js');
const VOICE = Object.keys(self.SS_VOICE || {}).map(k => `assets/voice/${k}.mp3`);
const WORDS = ['apple','pear','kiwi','lemon','mango','grape','peach','cherry','banana','melon','orange','coconut','pineapple','strawberry','blueberry','watermelon','avocado','olive','tomato','corn','carrot','potato','onion','garlic','pepper','peas','ginger','broccoli','cucumber','eggplant','lettuce','mushroom','beans','seedling','star','trophy','basket'];
const FILES = ['./', 'index.html', 'css/app.css', 'js/data.js', 'js/characters.js', 'js/voice-manifest.js', 'js/audio.js', 'js/store.js', 'js/config.js', 'js/track.js', 'js/art.js', 'js/ads.js', 'js/app.js',
  'manifest.webmanifest', 'assets/icon.svg', 'assets/fonts/baloo2-latin.woff2', ...WORDS.map(w => `assets/produce/${w}.svg`), ...VOICE, 'assets/sfx/cheer.mp3', 'assets/sfx/laugh.mp3', 'assets/sfx/chatter.mp3'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Third-party requests (Google AdSense) are never cached by the app.
  if (new URL(e.request.url).origin !== self.location.origin) return;
  // Live settings and the owner admin page always come from the network (config.js keeps its own offline copy).
  if (/\/(?:config\.json|admin\.html|js\/admin\.js)$/.test(new URL(e.request.url).pathname)) return;
  // Network-first for the app shell (html/js/css/manifest) so updates reach returning players; cache-first for art/fonts.
  const shell = e.request.mode === 'navigate' || /\.(?:html|js|css|webmanifest)$/.test(new URL(e.request.url).pathname);
  const save = (res) => { if (res && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; };
  // A 5xx/4xx (flaky server, captive portal) must not replace the cached shell: prefer the cache then.
  if (shell) e.respondWith(fetch(e.request).then(res => res.ok ? save(res) : caches.match(e.request).then(r => r || res)).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
  else e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(save)));
});
