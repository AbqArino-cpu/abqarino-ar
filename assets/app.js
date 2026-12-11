/* ============ عبقرينو — الموقع بيقرأ بيانات القناة من data/channel.json ============ */
(function () {
  "use strict";

  var DATA_URL = "data/channel.json";
  var WATCH = "https://www.youtube.com/watch?v=";
  var CHANNEL = "https://www.youtube.com/@abqarino_ar";

  var state = { videos: [], cat: "all", q: "", sort: "new" };

  var CATS = [
    { id: "mobile", name: "موبايلات", keys: ["موبايل", "هاتف", "ايفون", "آيفون", "بطارية", "شاحن", "شحن", "شاشة", "اندرويد", "أندرويد", "سامسونج", "ريلمي", "انفينكس", "اوبو"] },
    { id: "apps", name: "تطبيقات", keys: ["تطبيق", "تطبيقات", "app", "واتساب", "انستقرام", "تيك توك", "يوتيوب", "جوجل"] },
    { id: "privacy", name: "أمان وخصوصية", keys: ["صلاحيات", "خصوصية", "أمان", "امان", "حماية", "بياناتك", "بيانات", "اختراق", "هاكر", "فيروس", "مراقبة"] },
    { id: "ai", name: "ذكاء اصطناعي", keys: ["ذكاء", "ai", "موديل", "شات", "chatgpt"] },
    { id: "code", name: "برمجة", keys: ["برمجة", "كود", "acode", "كودينج", "بايثون", "بروجرام"] },
    { id: "net", name: "إنترنت و VPN", keys: ["vpn", "بروكسي", "انترنت", "إنترنت", "واي فاي", "wifi", "باقة", "شبكة", "راوتر"] },
    { id: "buy", name: "شراء ومراجعات", keys: ["مستعمل", "شراء", "مراجعة", "سعر", "أفضل", "افضل", "مقارنة", "تشتري"] }
  ];

  var ICONS = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.1a3 3 0 0 0-2.1.9l-7-4.1a3.3 3.3 0 0 0 0-1.8l7-4.1a3 3 0 1 0-1-2.2c0 .3 0 .6.1.9l-7 4.1a3 3 0 1 0 0 4.4l7 4.1c-.1.3-.1.6-.1.9a3 3 0 1 0 3-3Z"/></svg>',
    yt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 12s0-3.9-.5-5.8a3 3 0 0 0-2.1-2.1C18.5 3.6 12 3.6 12 3.6s-6.5 0-8.4.5A3 3 0 0 0 1.5 6.2C1 8.1 1 12 1 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 8.4.5 8.4.5s6.5 0 8.4-.5a3 3 0 0 0 2.1-2.1C23 15.9 23 12 23 12ZM9.8 15.6V8.4l6.2 3.6-6.2 3.6Z"/></svg>'
  };

  /* ---------- أدوات مساعدة ---------- */
  var nf = new Intl.NumberFormat("ar-EG");

  function fmtNum(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    if (n < 10000) return nf.format(n);
    if (n < 1000000) return nf.format(Math.round(n / 100) / 10) + " ألف";
    return nf.format(Math.round(n / 100000) / 10) + " مليون";
  }

  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    try {
      return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function fmtAgo(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    var days = Math.floor((Date.now() - d.getTime()) / 86400000);
    try {
      var rtf = new Intl.RelativeTimeFormat("ar-EG", { numeric: "auto" });
      if (days < 1) return "النهاردة";
      if (days < 30) return rtf.format(-days, "day");
      if (days < 365) return rtf.format(-Math.round(days / 30), "month");
      return rtf.format(-Math.round(days / 365), "year");
    } catch (e) {
      return fmtDate(iso);
    }
  }

  function thumb(id, big) {
    return "https://i.ytimg.com/vi/" + id + "/" + (big ? "hq720" : "mqdefault") + ".jpg";
  }

  function fallback(img) {
    img.addEventListener("error", function () {
      if (img.dataset.fb) return;
      img.dataset.fb = "1";
      img.src = "https://i.ytimg.com/vi/" + img.dataset.id + "/hqdefault.jpg";
    });
  }

  function catsOf(video) {
    var t = (video.title || "").toLowerCase();
    return CATS.filter(function (c) {
      return c.keys.some(function (k) { return t.indexOf(k) !== -1; });
    }).map(function (c) { return c.id; });
  }

  /* ---------- عدّاد متحرك ---------- */
  function countTo(el, value) {
    if (!el) return;
    if (value === null || value === undefined) { el.textContent = "—"; return; }
    var start = 0, end = value, dur = 900, t0 = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fmtNum(end); return; }
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtNum(Math.round(start + (end - start) * eased));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- الهيرو ---------- */
  function renderChannel(ch) {
    if (!ch) return;
    countTo(document.getElementById("statSubs"), ch.subscribers);
    countTo(document.getElementById("statVideos"), ch.videoCount);
    countTo(document.getElementById("statViews"), ch.views);
    var chip = document.getElementById("chipSubs");
    if (chip) chip.textContent = fmtNum(ch.subscribers);
    var upd = document.getElementById("updated");
    if (upd && ch.updatedAt) upd.textContent = "آخر تحديث للبيانات: " + fmtDate(ch.updatedAt) + " — " + fmtAgo(ch.updatedAt);
  }

  /* ---------- أحدث فيديو ---------- */
  function renderFeatured(video) {
    var box = document.getElementById("featured");
    if (!box) return;
    if (!video) { box.innerHTML = '<p class="empty">مفيش فيديوهات لسه.</p>'; return; }
    box.innerHTML =
      '<article class="featured">' +
        '<a class="featured-thumb" href="' + WATCH + video.id + '" target="_blank" rel="noopener">' +
          '<img data-id="' + video.id + '" src="' + thumb(video.id, true) + '" alt="' + esc(video.title) + '">' +
          '<span class="play-badge"><span>' + ICONS.play + '</span></span>' +
        '</a>' +
        '<div class="featured-body">' +
          '<span class="tag">جديد</span>' +
          '<h3>' + esc(video.title) + '</h3>' +
          '<div class="meta">' +
            '<span>' + fmtNum(video.views) + ' مشاهدة</span>' +
            '<span>' + fmtDate(video.published) + '</span>' +
            '<span>' + fmtAgo(video.published) + '</span>' +
          '</div>' +
          '<div class="hero-actions">' +
            '<a class="btn btn-primary" href="' + WATCH + video.id + '" target="_blank" rel="noopener">شاهد على يوتيوب</a>' +
            '<button class="btn btn-ghost" type="button" data-share="' + video.id + '">شارك الفيديو</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    var img = box.querySelector("img");
    if (img) fallback(img);
  }

  /* ---------- الفيديوهات ---------- */
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function filtered() {
    var list = state.videos.slice();
    if (state.cat !== "all") {
      list = list.filter(function (v) { return catsOf(v).indexOf(state.cat) !== -1; });
    }
    if (state.q) {
      var q = state.q.trim().toLowerCase();
      list = list.filter(function (v) { return (v.title || "").toLowerCase().indexOf(q) !== -1; });
    }
    if (state.sort === "views") {
      list.sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
    } else {
      list.sort(function (a, b) { return new Date(b.published || 0) - new Date(a.published || 0); });
    }
    return list;
  }

  function renderGrid() {
    var grid = document.getElementById("grid");
    var empty = document.getElementById("empty");
    if (!grid) return;
    var list = filtered();
    if (!list.length) {
      grid.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    grid.innerHTML = list.map(function (v) {
      return '<article class="vcard">' +
        '<a class="thumb" href="' + WATCH + v.id + '" target="_blank" rel="noopener" aria-label="' + esc(v.title) + '">' +
          '<img data-id="' + v.id + '" src="' + thumb(v.id) + '" alt="' + esc(v.title) + '" loading="lazy">' +
          '<span class="yt-badge">' + ICONS.yt + '</span>' +
        '</a>' +
        '<div class="vcard-body">' +
          '<h3><a href="' + WATCH + v.id + '" target="_blank" rel="noopener">' + esc(v.title) + '</a></h3>' +
          '<div class="meta"><span>' + fmtNum(v.views) + ' مشاهدة</span><span>' + fmtAgo(v.published) + '</span></div>' +
          '<div class="vcard-foot">' +
            '<a class="watch" href="' + WATCH + v.id + '" target="_blank" rel="noopener">شاهد الفيديو</a>' +
            '<button class="icon-btn" type="button" data-share="' + v.id + '" aria-label="شارك الفيديو" title="شارك الفيديو">' + ICONS.share + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join("");
    grid.querySelectorAll("img").forEach(fallback);
  }

  function renderTop() {
    var box = document.getElementById("topGrid");
    if (!box) return;
    var list = state.videos.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).slice(0, 6);
    box.innerHTML = list.map(function (v, i) {
      return '<a class="top-card" href="' + WATCH + v.id + '" target="_blank" rel="noopener">' +
        '<span class="t-thumb"><img data-id="' + v.id + '" src="' + thumb(v.id) + '" alt="' + esc(v.title) + '" loading="lazy"><span class="rank">' + (i + 1) + '</span></span>' +
        '<span><h3>' + esc(v.title) + '</h3><small>' + fmtNum(v.views) + ' مشاهدة</small></span>' +
      '</a>';
    }).join("");
    box.querySelectorAll("img").forEach(fallback);
  }

  function renderChips() {
    var box = document.getElementById("chips");
    if (!box) return;
    var html = '<button class="chip on" type="button" data-cat="all">الكل</button>';
    CATS.forEach(function (c) {
      var has = state.videos.some(function (v) { return catsOf(v).indexOf(c.id) !== -1; });
      if (!has) return;
      html += '<button class="chip" type="button" data-cat="' + c.id + '">' + c.name + '</button>';
    });
    box.innerHTML = html;
  }

  /* ---------- المشاركة ---------- */
  function share(id) {
    var url = id ? WATCH + id : location.href;
    var title = id ? (document.querySelector('[data-share="' + id + '"]') ? "فيديو من قناة عبقرينو" : "") : "موقع عبقرينو";
    if (navigator.share) {
      navigator.share({ title: title || "عبقرينو", url: url }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast("تم نسخ اللينك"); }, function () { window.open("https://wa.me/?text=" + encodeURIComponent(url), "_blank"); });
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(url), "_blank");
  }

  function toast(msg) {
    var t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "position:fixed;inset-inline:0;bottom:26px;margin:auto;width:max-content;max-width:90%;padding:10px 20px;border-radius:999px;background:#101d37;border:1px solid rgba(122,170,255,.35);color:#edf3ff;font:700 14px Cairo,sans-serif;z-index:99;box-shadow:0 14px 40px rgba(0,0,0,.5)";
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-cat]");
    if (chip) {
      state.cat = chip.dataset.cat;
      document.querySelectorAll("#chips .chip").forEach(function (c) { c.classList.toggle("on", c === chip); });
      renderGrid();
      return;
    }
    var sortBtn = e.target.closest("[data-sort]");
    if (sortBtn) {
      state.sort = sortBtn.dataset.sort;
      document.querySelectorAll(".sort button").forEach(function (b) { b.classList.toggle("on", b === sortBtn); });
      renderGrid();
      return;
    }
    var shareBtn = e.target.closest("[data-share]");
    if (shareBtn) {
      e.preventDefault();
      share(shareBtn.dataset.share);
    }
  });

  var searchInput = document.getElementById("search");
  if (searchInput) {
    searchInput.addEventListener("input", function () {
      state.q = searchInput.value;
      renderGrid();
    });
  }

  var shareSite = document.getElementById("shareSite");
  if (shareSite) shareSite.addEventListener("click", function () { share(null); });

  /* ---------- PWA ---------- */
  var deferredPrompt = null;
  var installBtn = document.getElementById("installBtn");
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.disabled = false;
  });
  if (installBtn) {
    installBtn.addEventListener("click", function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt = null;
      } else {
        toast("من قائمة المتصفح اختار: إضافة إلى الشاشة الرئيسية");
      }
    });
  }
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  /* ---------- ظهور العناصر + تفعيل اللينكات ---------- */
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { threshold: 0.12 }) : null;
  var revealEls = document.querySelectorAll(".reveal");
  function revealAll() { revealEls.forEach(function (el) { el.classList.add("in"); }); }
  revealEls.forEach(function (el) { if (io) io.observe(el); else el.classList.add("in"); });
  setTimeout(revealAll, 1600);

  var sections = ["home", "latest", "videos", "top", "about"];
  if ("IntersectionObserver" in window) {
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        document.querySelectorAll(".nav-links a").forEach(function (a) {
          a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) navIO.observe(el);
    });
  }

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- تحميل البيانات ---------- */
  function load() {
    fetch(DATA_URL + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var ch = data.channel || {};
        ch.updatedAt = data.updated || null;
        renderChannel(ch);
        state.videos = (data.videos || []).filter(function (v) { return v && v.id && v.title; });
        renderChips();
        renderFeatured(state.videos[0]);
        renderGrid();
        renderTop();
      })
      .catch(function () {
        var grid = document.getElementById("grid");
        if (grid && !grid.innerHTML) {
          grid.innerHTML = '<p class="empty">مقدرتش أجيب بيانات القناة دلوقتي. جرّب تحديث الصفحة بعد شوية.</p>';
        }
      });
  }

  load();
  setInterval(load, 120000);
})();
