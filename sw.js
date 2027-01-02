/* Offline copy for presentations: always tries the network first and falls back to the last copy seen. */
const NAME = "kep-city-5.0", CORE = ["./", "index.html", "style.css", "config.js", "demos.js", "app.js", "campus.js", "city.js", "logo.png", "rakesh.jpg", "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"];
addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => Promise.allSettled(CORE.map(u => c.add(u)))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("kep-city-") && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || !(u.origin === location.origin || /(^|\.)(jsdelivr\.net|gstatic\.com|googleapis\.com)$/.test(u.hostname))) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(NAME).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
