/* NAVI service worker
   Strategy:
   · the app shell (index.html) is NETWORK-FIRST: online users always get the
     newest version the moment it's deployed, offline users get the cached app
   · static assets (icons, manifest, coach art) are CACHE-FIRST: they only change with VERSION
   · the shell is precached atomically; the coach art is precached best-effort so a
     fresh install works fully offline, but one failed image can never block the install
   · one versioned cache; old versions are swept on activate */
const VERSION = 'navi-v215';
const SHELL = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-180.png', './navi-icon.png'];
/* precached at install: the logo, 10 dialogue portraits, 40 coach views.
   NOT precached: the animation strips (art/shake, art/cook — about 4 MB for all ten coaches). The page requests the
   current coach's two strips on launch and the cache-first handler below keeps them, so they work offline after that. */
const ART = [
  './art/navi-logo.png',
  './art/portraits/bodybuilder-f.png',
  './art/portraits/bodybuilder-m.png',
  './art/portraits/encouraging-f.png',
  './art/portraits/encouraging-m.png',
  './art/portraits/military-f.png',
  './art/portraits/military-m.png',
  './art/portraits/scientific-f.png',
  './art/portraits/scientific-m.png',
  './art/portraits/tough-f.png',
  './art/portraits/tough-m.png',
  './art/sprites/bodybuilder-f-back.png',
  './art/sprites/bodybuilder-f-front.png',
  './art/sprites/bodybuilder-f-side.png',
  './art/sprites/bodybuilder-f-side2.png',
  './art/sprites/bodybuilder-m-back.png',
  './art/sprites/bodybuilder-m-front.png',
  './art/sprites/bodybuilder-m-side.png',
  './art/sprites/bodybuilder-m-side2.png',
  './art/sprites/encouraging-f-back.png',
  './art/sprites/encouraging-f-front.png',
  './art/sprites/encouraging-f-side.png',
  './art/sprites/encouraging-f-side2.png',
  './art/sprites/encouraging-m-back.png',
  './art/sprites/encouraging-m-front.png',
  './art/sprites/encouraging-m-side.png',
  './art/sprites/encouraging-m-side2.png',
  './art/sprites/military-f-back.png',
  './art/sprites/military-f-front.png',
  './art/sprites/military-f-side.png',
  './art/sprites/military-f-side2.png',
  './art/sprites/military-m-back.png',
  './art/sprites/military-m-front.png',
  './art/sprites/military-m-side.png',
  './art/sprites/military-m-side2.png',
  './art/sprites/scientific-f-back.png',
  './art/sprites/scientific-f-front.png',
  './art/sprites/scientific-f-side.png',
  './art/sprites/scientific-f-side2.png',
  './art/sprites/scientific-m-back.png',
  './art/sprites/scientific-m-front.png',
  './art/sprites/scientific-m-side.png',
  './art/sprites/scientific-m-side2.png',
  './art/sprites/tough-f-back.png',
  './art/sprites/tough-f-front.png',
  './art/sprites/tough-f-side.png',
  './art/sprites/tough-f-side2.png',
  './art/sprites/tough-m-back.png',
  './art/sprites/tough-m-front.png',
  './art/sprites/tough-m-side.png',
  './art/sprites/tough-m-side2.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => c.addAll(SHELL).then(() => Promise.allSettled(ART.map(u => c.add(u)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   /* API calls etc. pass straight through */

  /* the app itself: freshest wins, cache is the offline safety net */
  if (e.request.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    e.respondWith(
      fetch(e.request)
        .then(r => {
          const copy = r.clone();
          caches.open(VERSION).then(c => c.put('./index.html', copy)).catch(() => {});
          return r;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  /* everything else: cache-first with background fill */
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy)).catch(() => {});
      return r;
    }))
  );
});
