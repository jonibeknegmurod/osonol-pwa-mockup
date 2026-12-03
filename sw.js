/* Osonbor service worker: hamma fayl oldindan keshlanadi, ilova internetsiz ham ochiladi. */
const VERSION = 'osb-0b28b7bdf9';
const PRECACHE = ["./", "app.css", "app.js", "fonts/onest-latin-400-normal.woff2", "fonts/onest-latin-500-normal.woff2", "fonts/onest-latin-600-normal.woff2", "fonts/onest-latin-700-normal.woff2", "fonts/onest-latin-800-normal.woff2", "fonts/onest-latin-ext-400-normal.woff2", "fonts/onest-latin-ext-500-normal.woff2", "fonts/onest-latin-ext-600-normal.woff2", "fonts/onest-latin-ext-700-normal.woff2", "fonts/onest-latin-ext-800-normal.woff2", "fonts/onest.css", "icons/apple-touch-icon.png", "icons/favicon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/sc-avia.png", "icons/sc-dost.png", "icons/sc-food.png", "icons/sc-taxi.png", "kit/icons/alert.svg", "kit/icons/arrow-left.svg", "kit/icons/arrow-right.svg", "kit/icons/arrow-up-right.svg", "kit/icons/bag.svg", "kit/icons/ban.svg", "kit/icons/bell.svg", "kit/icons/bolt.svg", "kit/icons/box.svg", "kit/icons/briefcase.svg", "kit/icons/bus.svg", "kit/icons/calendar.svg", "kit/icons/camera.svg", "kit/icons/car.svg", "kit/icons/card.svg", "kit/icons/chat.svg", "kit/icons/check.svg", "kit/icons/chevron-down.svg", "kit/icons/chevron-right.svg", "kit/icons/clock.svg", "kit/icons/close.svg", "kit/icons/copy.svg", "kit/icons/doc.svg", "kit/icons/download.svg", "kit/icons/edit.svg", "kit/icons/eye.svg", "kit/icons/filter.svg", "kit/icons/flame.svg", "kit/icons/gift.svg", "kit/icons/globe.svg", "kit/icons/grid.svg", "kit/icons/help.svg", "kit/icons/home.svg", "kit/icons/info.svg", "kit/icons/key.svg", "kit/icons/link.svg", "kit/icons/locate.svg", "kit/icons/lock.svg", "kit/icons/logout.svg", "kit/icons/luggage.svg", "kit/icons/map.svg", "kit/icons/minus.svg", "kit/icons/moon.svg", "kit/icons/more.svg", "kit/icons/navigation.svg", "kit/icons/parking.svg", "kit/icons/percent.svg", "kit/icons/phone.svg", "kit/icons/pin.svg", "kit/icons/plane.svg", "kit/icons/plus.svg", "kit/icons/receipt.svg", "kit/icons/refresh.svg", "kit/icons/route.svg", "kit/icons/scooter.svg", "kit/icons/search.svg", "kit/icons/send.svg", "kit/icons/share.svg", "kit/icons/shield.svg", "kit/icons/shuffle.svg", "kit/icons/sliders.svg", "kit/icons/sort.svg", "kit/icons/sparkle.svg", "kit/icons/star.svg", "kit/icons/store.svg", "kit/icons/swap.svg", "kit/icons/tag.svg", "kit/icons/takeoff.svg", "kit/icons/ticket.svg", "kit/icons/trash.svg", "kit/icons/trend-down.svg", "kit/icons/user.svg", "kit/icons/utensils.svg", "kit/icons/wallet.svg", "kit/icons/weight.svg", "kit/icons/wifi-off.svg", "kit/map-dark.svg", "kit/map-light.svg", "kit/osonbor.css", "manifest.webmanifest", "screens.json", "index.html"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('osb-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // sahifa: keshdagi index.html darhol, fonda yangilanadi
    e.respondWith(caches.match('index.html').then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
