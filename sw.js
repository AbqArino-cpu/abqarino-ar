/* عامل الخدمة: بيخلي الموقع يفتح من غير نت ويعرض آخر بيانات محفوظة */

const CACHE_NAME = "abqarino-ar-v21";

/* بيانات الموقع (الخريطة والقناة والعدادات) بتتجاب من النت الأول بمهلة قصيرة،
   ولو النت وقع أو اتأخر بترجع لآخر نسخة محفوظة. عشان الزائر الراجع يشوف
   أي تحديث في الحلقات والدبابيس من غير ما يمسح الكاش. */
const DATA_TIMEOUT_MS = 4000;
const NAV_TIMEOUT_MS = 8000;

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
  "assets/map.css?v=8",
  "assets/map.js?v=10",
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

function fetchWithTimeout(request, ms) {
  if (typeof AbortController === "undefined") return fetch(request);
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, ms);
  return fetch(request, { signal: controller.signal }).then(function (response) {
    clearTimeout(timer);
    return response;
  }, function (err) {
    clearTimeout(timer);
    throw err;
  });
}

async function cachedCopy(request, cacheKeyPath) {
  const cached = (await caches.match(request, { ignoreSearch: true })) ||
    (cacheKeyPath ? await caches.match(shellUrl(cacheKeyPath)) : null);
  return cached || null;
}

async function networkFirst(request, cacheKeyPath, timeoutMs) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetchWithTimeout(request, timeoutMs);
    if (response && response.ok) {
      cache.put(shellUrl(cacheKeyPath), response.clone());
      return response;
    }
    const stale = await cachedCopy(request, cacheKeyPath);
    if (stale) return stale;
    return response;
  } catch (e) {
    const stale = await cachedCopy(request, cacheKeyPath);
    if (stale) return stale;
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
    event.respondWith(networkFirst(request, "index.html", NAV_TIMEOUT_MS));
    return;
  }
  /* كل ملفات data/*.json: نت الأول، والكاش بس لو النت وقع */
  const dataAt = url.pathname.indexOf("/data/");
  if (dataAt !== -1 && url.pathname.endsWith(".json")) {
    event.respondWith(networkFirst(request, url.pathname.slice(dataAt + 1), DATA_TIMEOUT_MS));
    return;
  }
  event.respondWith(cacheFirst(request));
});
