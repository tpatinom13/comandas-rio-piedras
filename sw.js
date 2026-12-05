const CACHE_NAME = 'rio-piedras-shell-v4';
const ICONS = ['./assets/icons/adicion-carne.svg', './assets/icons/adicion-huevos.svg', './assets/icons/adicion-papas.svg', './assets/icons/adicion-queso.svg', './assets/icons/adicion-salchicha.svg', './assets/icons/adicion-tocineta.svg', './assets/icons/arepa-combo.svg', './assets/icons/arepa-papas.svg', './assets/icons/arepa.svg', './assets/icons/chuzo-pollo.svg', './assets/icons/hamburguesa-combo.svg', './assets/icons/hamburguesa-papas.svg', './assets/icons/hamburguesa.svg', './assets/icons/otro-producto.svg', './assets/icons/salchilonganiza.svg', './assets/icons/salchipapa-especial.svg', './assets/icons/salchipapa-sencilla.svg', './assets/icons/tocipapa.svg'];
const SHELL = ['./', './index.html', './logic.js', './manifest.webmanifest', './mascota-rio-piedras.jpg', ...ICONS];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match('./index.html'))));
});
