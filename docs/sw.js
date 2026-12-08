/* AXENDIA IA START — service worker (v1)
 * Rôle : installation sur l'écran d'accueil et fonctionnement hors ligne.
 * L'app est un seul fichier HTML ; toutes les routes (#/accueil, #shop=…) sont
 * des fragments, donc le navigateur ne demande jamais que "./" ou "index.html".
 * Stratégie : réseau d'abord pour la page (pour recevoir les correctifs dès qu'il
 * y a du réseau), cache en secours ; cache d'abord pour icônes et manifest.
 * Changer VERSION à chaque mise en ligne pour purger l'ancien cache.
 */
const VERSION = 'axendia-v1.2.0';
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Ne jamais intercepter les liens externes (wa.me, api.whatsapp.com, etc.).
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // Réseau d'abord, avec délai court pour les connexions lentes.
    event.respondWith(
      Promise.race([
        fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put('./index.html', copy));
          }
          return res;
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
      ]).catch(() =>
        caches.match('./index.html').then((r) => r || caches.match('./'))
      )
    );
    return;
  }

  // Ressources statiques : cache d'abord, puis réseau (et mise en cache).
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
    )
  );
});
