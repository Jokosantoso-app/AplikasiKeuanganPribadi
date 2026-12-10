/* Service worker sederhana: network-first untuk file situs sendiri.
 * - Halaman selalu diambil terbaru dari GitHub; cache hanya cadangan saat offline.
 * - Panggilan ke Apps Script (data keuangan) TIDAK pernah di-cache.
 * Naikkan nomor CACHE jika ingin memaksa pembersihan cache lama. */
const CACHE = 'keuangan-v1';
const ASSETS = ['./', './index.html', './input.html', './database.html', './laporan.html',
  './api.js', './config.js', './manifest.json', './icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;                       // POST (API) lewat langsung
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;        // Apps Script, Tailwind, font: tidak disentuh
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (m) { return m || caches.match('./index.html'); });
    })
  );
});
