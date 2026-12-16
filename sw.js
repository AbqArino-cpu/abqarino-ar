/* عامل الخدمة: بيخلي الموقع يفتح من غير نت ويعرض آخر بيانات محفوظة */

const CACHE_NAME = "abqarino-ar-v16";

const SHELL = [
  "./",
  "index.html",
  "assets/style.css",
  "assets/app.js",
  "assets/avatar.webp",
  "assets/thumb-placeholder.svg",
  "manifest.webmanifest",
  "favicon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png",
  "data/channel.json",
  "data/stories.json",
  "data/scheduled.json",
  "map.html",
  "assets/map.css",
  "assets/map.js",
  "data/episodes.json",
  "data/followers.json"
];

function shellUrl(path) {
  return new URL(path, self.registration.scope).href;
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(SHELL.map(function (path) {
        return cache.add(new Request(shellUrl(path), { cache: "reload" })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    return new Response("", { status: 504, statusText: "offline" });
  }
}

async function networkFirst(request, cacheKeyPath) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(shellUrl(cacheKeyPath), response.clone());
    return response;
  } catch (e) {
    const cached = (await caches.match(request, { ignoreSearch: true })) ||
      (cacheKeyPath ? await caches.match(shellUrl(cacheKeyPath)) : null);
    if (cached) return cached;
    if (request.mode === "navigate") {
      return new Response(
        '<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>مفيش نت</title>' +
        '<body style="font-family:Cairo,Tahoma,sans-serif;background:#050912;color:#edf3ff;text-align:center;padding:60px 20px">' +
        '<h1>مفيش نت دلوقتي</h1><p>افتح الموقع تاني لما النت يرجع.</p></body></html>',
        { headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
    return new Response("", { status: 504, statusText: "offline" });
  }
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  /* الصور المصغرة جايه من يوتيوب والخطوط من جوجل: بنسيبها للمتصفح */
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, "index.html"));
    return;
  }
  if (url.pathname.endsWith("/data/channel.json")) {
    event.respondWith(networkFirst(request, "data/channel.json"));
    return;
  }
  if (url.pathname.endsWith("/data/followers.json")) {
    event.respondWith(networkFirst(request, "data/followers.json"));
    return;
  }
  event.respondWith(cacheFirst(request));
});
