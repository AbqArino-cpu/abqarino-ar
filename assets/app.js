/* ============ عبقرينو — الموقع بيقرأ بيانات القناة من data/channel.json ============ */
(function () {
  "use strict";

  var DATA_URL = "data/channel.json";
  var WATCH = "https://www.youtube.com/watch?v=";
  var state = { videos: [], cat: "all", q: "", sort: "new" };
  var STORY_IDS = [];
  var SCHEDULED_IDS = [];

  var ICONS = {
    yt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 12s0-3.9-.5-5.8a3 3 0 0 0-2.1-2.1C18.5 3.6 12 3.6 12 3.6s-6.5 0-8.4.5A3 3 0 0 0 1.5 6.2C1 8.1 1 12 1 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 8.4.5 8.4.5s6.5 0 8.4-.5a3 3 0 0 0 2.1-2.1C23 15.9 23 12 23 12ZM9.8 15.6V8.4l6.2 3.6-6.2 3.6Z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8M10 8h6v6"/></svg>'
  };

  var CATS = [
    { id: "mobile", name: "موبايلات", desc: "بطارية، شحن، أداء، وإعدادات الموبايل اليومية.", keys: ["موبايل", "هاتف", "ايفون", "آيفون", "بطارية", "شاحن", "شحن", "شاشة", "اندرويد", "أندرويد", "سامسونج", "ريلمي", "انفينكس", "اوبو", "اوبو", "مستعمل", "شراء", "مراجعة", "سعر", "أفضل", "افضل", "مقارنة", "تشتري"],
      icon: '<svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><circle cx="12" cy="9.5" r="2.5"/><path d="M9.5 16h5"/></svg>' },
    { id: "apps", name: "تطبيقات", desc: "أحسن التطبيقات، ومميزاتها المخفية، وإزاي تستغلها.", keys: ["تطبيق", "تطبيقات", "app", "واتساب", "انستقرام", "تيك توك", "يوتيوب", "جوجل"],
      icon: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>' },
    { id: "privacy", name: "أمان وخصوصية", desc: "الصلاحيات، حماية بياناتك، وإزاي تعرف مين بيراقبك.", keys: ["صلاحيات", "خصوصية", "أمان", "امان", "حماية", "بياناتك", "بيانات", "اختراق", "هاكر", "فيروس", "مراقبة"],
      icon: '<svg viewBox="0 0 24 24"><path d="M12 2.8 4.5 6v6c0 4.6 3.1 7.6 7.5 9.2 4.4-1.6 7.5-4.6 7.5-9.2V6L12 2.8Z"/><path d="M9 12.2l2.2 2.2L15.4 10"/></svg>' },
    { id: "ai", name: "ذكاء اصطناعي", desc: "أدوات الذكاء الاصطناعي اللي بتوفر وقت ومجهود.", keys: ["ذكاء", "ai", "موديل", "شات", "chatgpt"],
      icon: '<svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M4.5 12h3M16.5 12h3M6.7 6.7l2.1 2.1M15.2 15.2l2.1 2.1M17.3 6.7l-2.1 2.1M8.8 15.2l-2.1 2.1"/><circle cx="12" cy="12" r="3.4"/></svg>' },
    { id: "code", name: "برمجة", desc: "برمجة من الموبايل، ومشاريع صغيرة تبدأ بيها.", keys: ["برمجة", "كود", "acode", "كودينج", "بايثون", "بروجرام"],
      icon: '<svg viewBox="0 0 24 24"><path d="M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4M13.5 5l-3 14"/></svg>' },
    { id: "net", name: "إنترنت و VPN", desc: "السرعة، الباقات، والخصوصية على الشبكة.", keys: ["vpn", "بروكسي", "انترنت", "إنترنت", "واي فاي", "wifi", "باقة", "شبكة", "راوتر"],
      icon: '<svg viewBox="0 0 24 24"><path d="M3.5 9a13 13 0 0 1 17 0"/><path d="M6.5 12.5a9 9 0 0 1 11 0"/><path d="M9.5 16a5 5 0 0 1 5 0"/><circle cx="12" cy="19.5" r="1"/></svg>' },
    { id: "stories", name: "حكايات مصرية", desc: "حكايات من كل محافظة: معالم، وناس، وأحداث غيّرت مصر.", keys: [],
      icon: '<svg viewBox="0 0 24 24"><path d="M12 3.5 2.6 20.5h18.8L12 3.5Z"/><path d="M12 9.2l4.9 9.1H7.1L12 9.2Z"/></svg>' },
    { id: "techstories", name: "حكايات التكنولوجيا", desc: "حكايات ورا الأجهزة والتطبيقات: من أول فيروس لأول مكالمة موبايل.", keys: ["حكايات التكنولوجيا", "حكاية نوكيا", "حكاية مارتن", "حكاية مارك", "أول فيروس كمبيوتر", "سامسونج نوت", "أول مكالمة موبايل", "أول باج في التاريخ", "أيقونة الحفظ", "الواي فاي مالهاش معنى"],
      icon: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2.4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg>' },
  ];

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
    try { return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(d); }
    catch (e) { return d.toISOString().slice(0, 10); }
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
    } catch (e) { return fmtDate(iso); }
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // صيغ الجمع العربي: 0 / 1 / 2 / 3-10 / 11+
  function arPlural(n, forms) {
    var v = Number(n) || 0;
    if (v === 0) return forms[0];
    if (v === 1) return forms[1];
    if (v === 2) return forms[2];
    if (v >= 3 && v <= 10) return nf.format(v) + " " + forms[3];
    return nf.format(v) + " " + forms[4];
  }
  function videosText(n) { return arPlural(n, ["مفيش فيديو", "فيديو واحد", "فيديوهان", "فيديوهات", "فيديو"]); }
  function viewsText(n) { return arPlural(n, ["مفيش مشاهدات", "مشاهدة واحدة", "مشاهدتين", "مشاهدات", "مشاهدة"]); }

  // لو نفس الفيديو اترفع مرتين بنفس العنوان (مع اختلاف الإيموجي/المسافات) نعرض الأكثر مشاهدة بس
  function titleKey(t) {
    return String(t || "")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[\s\-–—|،,.!؟?…:؛;"'()\[\]]+/g, " ")
      .trim();
  }
  function dedupe(list) {
    var best = {};
    var order = [];
    list.forEach(function (v) {
      var k = titleKey(v.title);
      if (!k) { order.push(v); return; }
      var prev = best[k];
      if (!prev) { best[k] = v; order.push(k); return; }
      if ((v.views || 0) > (prev.views || 0)) { best[k] = v; }
    });
    return order.map(function (x) { return typeof x === "string" ? best[x] : x; });
  }

  // كروت الفيديوهات: hqdefault أخف بكتير من maxresdefault (٢٠–٧٠ كيلو بدل ٣٨٠) وباينة كويس في مقاس الكارت
  function thumb(id) { return "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"; }
  // الكارت الكبير (حكاية النهارده) بجودة أعلى
  function thumbHQ(id) { return "https://i.ytimg.com/vi/" + id + "/maxresdefault.jpg"; }

  // يوتيوب بيرجع مربع رمادي ١٢٠×٩٠ (بحجم ١ كيلو تقريبًا) لو الفيديو مالوش صورة حقيقية،
  // واللينك بيرجع 200 OK مش خطأ — فالمعيار بتاعنا هو مقاس الصورة نفسه مش إنها حمّلت.
  var THUMB_LEVELS = ["maxresdefault", "hqdefault", "mqdefault", "default"];
  var MIN_REAL_THUMB = 200; // أي صورة عرضها ١٢٠ بكسل أو أقل = المربع الرمادي
  var PLACEHOLDER_IMG = "assets/thumb-placeholder.svg";

  function thumbLevelOf(url) {
    var m = /\/vi\/[^/]+\/([a-z0-9]+)\.(?:jpg|jpeg|webp)/i.exec(url || "");
    return m ? THUMB_LEVELS.indexOf(m[1]) : -1;
  }

  function fixImg(img) {
    if (!img.dataset.id || img.dataset.fixdone) return;
    img.dataset.fixdone = "1";
    var id = img.dataset.id;
    var level = thumbLevelOf(img.currentSrc || img.src);
    if (level < 0) level = THUMB_LEVELS.indexOf(img.dataset.fb || "");
    if (level < 0) level = 1; // hqdefault هو الافتراضي في الكروت
    var done = false;

    function ok() {
      done = true;
      img.classList.remove("is-placeholder");
      img.classList.add("is-loaded");
    }

    function placeholder() {
      done = true;
      img.classList.add("is-placeholder");
      img.removeAttribute("width");
      img.removeAttribute("height");
      img.src = PLACEHOLDER_IMG;
      img.classList.add("is-loaded");
    }

    function next() {
      if (done) return;
      level += 1;
      if (level >= THUMB_LEVELS.length) { placeholder(); return; }
      img.dataset.fb = THUMB_LEVELS[level];
      img.src = "https://i.ytimg.com/vi/" + id + "/" + THUMB_LEVELS[level] + ".jpg";
      if (img.complete) check();
    }

    function check() {
      if (done || !img.complete) return;
      if (img.naturalWidth > MIN_REAL_THUMB) { ok(); return; }
      next();
    }

    img.addEventListener("load", check);
    img.addEventListener("error", next);
    if (img.complete) check();
  }

  function catsOf(v) {
    var t = (v.title || "").toLowerCase();
    var out = CATS.filter(function (c) {
      return c.keys.some(function (k) { return t.indexOf(k) !== -1; });
    }).map(function (c) { return c.id; });
    if (isStory(v) && out.indexOf("stories") === -1) out.push("stories");
    return out;
  }

  function countTo(el, value) {
    if (!el) return;
    if (value === null || value === undefined) { el.textContent = "—"; return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fmtNum(value); return; }
    var t0 = null;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / 850, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtNum(Math.round(value * eased));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- كارت فيديو ---------- */
  function cardHTML(v) {
    return '<a class="video-card" href="' + WATCH + v.id + '" target="_blank" rel="noopener" aria-label="' + esc(v.title) + '">' +
      '<span class="thumb"><span class="platform-badge">' + ICONS.yt + '</span>' +
      '<img data-id="' + v.id + '" src="' + thumb(v.id) + '" alt="' + esc(v.title) + '" loading="lazy"></span>' +
      '<div class="video-copy"><h3>' + esc(v.title) + '</h3>' +
      '<p>' + viewsText(v.views) + ' · ' + fmtAgo(v.published) + '</p>' +
      '<span class="video-status">شاهد الفيديو ↗</span></div></a>';
  }

  /* ---------- حكاية النهارده ---------- */
  // تاريخ القاهرة بشكل YYYY-MM-DD عشان الحكاية تفضل ثابتة طول اليوم
  function cairoToday() {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    }
  }

  function dayNumber(key) {
    var p = String(key).split("-");
    return Math.floor(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])) / 86400000);
  }

  // الحكايات: فيديو من سلسلة «حكايات مصرية» (لينك من data/stories.json أو عنوانه فيه اسم السلسلة)
  function isStory(v) {
    if (!v) return false;
    if (STORY_IDS.indexOf(v.id) !== -1) return true;
    return (v.title || "").indexOf("حكايات مصرية") !== -1;
  }

  // الحلقات المجدولة (لسه مش منشورة) مش بنعرضها في المكتبة
  function loadScheduled() {
    return fetch("data/scheduled.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.ids) SCHEDULED_IDS = d.ids; })
      .catch(function () {});
  }

  function loadStories() {
    return fetch("data/stories.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.ids) STORY_IDS = d.ids; })
      .catch(function () {});
  }

  // كاش في الذاكرة + في المتصفح: الفيديو ده ليه صورة حقيقية على يوتيوب ولا لأ
  // (عشان الزائر اللي بيرجع تاني ما ينزّلش صور زيادة كل مرة)
  var thumbKnown = {};
  var THUMB_CACHE_KEY = "abqarino-thumb-known-v1";

  function loadThumbCache() {
    try {
      var raw = window.localStorage.getItem(THUMB_CACHE_KEY);
      if (!raw) return;
      var obj = JSON.parse(raw);
      if (obj && typeof obj === "object") {
        Object.keys(obj).forEach(function (k) {
          if (obj[k] === true || obj[k] === false) thumbKnown[k] = obj[k];
        });
      }
    } catch (e) {}
  }

  function saveThumbCache() {
    try {
      var keys = Object.keys(thumbKnown);
      if (keys.length > 400) keys.slice(0, keys.length - 400).forEach(function (k) { delete thumbKnown[k]; });
      window.localStorage.setItem(THUMB_CACHE_KEY, JSON.stringify(thumbKnown));
    } catch (e) {}
  }

  loadThumbCache();

  function probeThumb(id) {
    if (Object.prototype.hasOwnProperty.call(thumbKnown, id)) return Promise.resolve(thumbKnown[id]);
    return new Promise(function (resolve) {
      var im = new Image();
      var settled = false;
      function finish(ok) {
        if (settled) return;
        settled = true;
        thumbKnown[id] = ok;
        saveThumbCache();
        resolve(ok);
      }
      im.onload = function () { finish(im.naturalWidth > MIN_REAL_THUMB); };
      im.onerror = function () { finish(false); };
      // mqdefault خفيفة (١٠–١٥ كيلو) وبكفاية نعرف بيها إذا كانت الصورة حقيقية
      im.src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
      setTimeout(function () { finish(false); }, 8000);
    });
  }

  // بنلف على الحكايات بداية من حكاية اليوم لحد ما نلاقي واحدة صورتها حقيقية
  function pickDailyIndex(list, start) {
    var tries = Math.min(list.length, 6);
    var jobs = [];
    for (var k = 0; k < tries; k++) jobs.push(probeThumb(list[(start + k) % list.length].id));
    return Promise.all(jobs).then(function (res) {
      for (var k = 0; k < res.length; k++) if (res[k]) return (start + k) % list.length;
      return -1;
    });
  }

  var dailyBusy = false;

  function renderDaily() {
    var box = document.getElementById("dailyCard");
    var sec = document.getElementById("daily");
    if (!box || !sec) return;
    // الأقدم أول عشان الترتيب يفضل ثابت مع الوقت — ومن الحكايات بس
    var list = state.videos.filter(isStory).sort(function (a, b) { return new Date(a.published || 0) - new Date(b.published || 0); });
    if (!list.length) list = state.videos.slice().sort(function (a, b) { return new Date(a.published || 0) - new Date(b.published || 0); });
    if (!list.length) return;
    var idx = ((dayNumber(cairoToday()) % list.length) + list.length) % list.length;
    if (box.dataset.vid === list[idx].id || dailyBusy) return;
    dailyBusy = true;
    pickDailyIndex(list, idx).then(function (found) {
      dailyBusy = false;
      paintDaily(box, sec, found >= 0 ? list[found] : list[idx]);
    });
  }

  function paintDaily(box, sec, v) {
    if (box.dataset.vid === v.id) return;
    box.dataset.vid = v.id;
    box.innerHTML =
      '<div class="daily-thumb">' +
        '<img data-id="' + v.id + '" data-hq="1" src="' + thumbHQ(v.id) + '" alt="' + esc(v.title) + '" width="1280" height="720" fetchpriority="high">' +
        '<span class="daily-badge">حكاية النهارده</span>' +
      '</div>' +
      '<div class="daily-copy">' +
        '<h2>' + esc(v.title) + '</h2>' +
        '<p class="daily-meta">' + viewsText(v.views) + ' \u00b7 ' + fmtAgo(v.published) + '</p>' +
        '<div class="daily-actions">' +
          '<a class="btn btn-primary" href="' + WATCH + v.id + '" target="_blank" rel="noopener">اتفرج على الحلقة \u2197</a>' +
          '<a class="btn btn-ghost btn-sm" href="#library">كل فيديوهات القناة</a>' +
        '</div>' +
        '<p class="daily-note">حكاية واحدة كل يوم من القناة — بتتغير مع نص الليل وبتفضل هي هي طول اليوم.</p>' +
      '</div>';
    sec.hidden = false;
    box.querySelectorAll("img").forEach(fixImg);
  }

  function renderChannel(ch) {
    if (!ch) return;
    countTo(document.getElementById("statSubs"), ch.subscribers);
    countTo(document.getElementById("statVideos"), ch.videoCount);
    countTo(document.getElementById("statViews"), ch.views);
    countTo(document.getElementById("reachSubs"), ch.subscribers);
    countTo(document.getElementById("reachVideos"), ch.videoCount);
    countTo(document.getElementById("reachViews"), ch.views);

    var since = document.getElementById("reachSince");
    if (since) {
      var joined = ch.joined || "";
      var m = /(\d{4})/.exec(joined);
      var months = { Jan: "يناير", Feb: "فبراير", Mar: "مارس", Apr: "أبريل", May: "مايو", Jun: "يونيو", Jul: "يوليو", Aug: "أغسطس", Sep: "سبتمبر", Oct: "أكتوبر", Nov: "نوفمبر", Dec: "ديسمبر" };
      var mm = /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.exec(joined);
      since.textContent = (mm && months[mm[1]] ? months[mm[1]] + " " : "") + (m ? m[1] : "—");
    }

    var upd = document.getElementById("updated");
    if (upd && ch.updatedAt) upd.textContent = "آخر تحديث للبيانات: " + fmtDate(ch.updatedAt) + " — " + fmtAgo(ch.updatedAt);
  }

  /* ---------- المواضيع ---------- */
  function renderTopics() {
    var box = document.getElementById("topicsGrid");
    if (!box) return;
    box.innerHTML = CATS.map(function (c) {
      var n = state.videos.filter(function (v) { return catsOf(v).indexOf(c.id) !== -1; }).length;
      return '<button class="topic reveal" type="button" data-topic="' + c.id + '">' +
        '<span class="pl-ico">' + ICONS.arrow + '</span>' +
        '<span class="method-icon">' + c.icon + '</span>' +
        '<h3>' + c.name + '</h3><p>' + c.desc + '</p>' +
        '<span class="count">' + (n ? videosText(n) : "قريبًا") + '</span>' +
        '</button>';
    }).join("");
    box.querySelectorAll(".reveal").forEach(function (el) { observe(el); });
  }

  function renderChips() {
    var box = document.getElementById("chips");
    if (!box) return;
    var html = '<button class="chip on" type="button" data-cat="all">الكل</button>';
    CATS.forEach(function (c) {
      var n = state.videos.filter(function (v) { return catsOf(v).indexOf(c.id) !== -1; }).length;
      if (!n) return;
      html += '<button class="chip" type="button" data-cat="' + c.id + '">' + c.name + '</button>';
    });
    box.innerHTML = html;
  }

  function filtered() {
    var list = state.videos.slice();
    if (state.cat !== "all") list = list.filter(function (v) { return catsOf(v).indexOf(state.cat) !== -1; });
    if (state.q) {
      var q = state.q.trim().toLowerCase();
      list = list.filter(function (v) { return (v.title || "").toLowerCase().indexOf(q) !== -1; });
    }
    if (state.sort === "views") list.sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
    else list.sort(function (a, b) { return new Date(b.published || 0) - new Date(a.published || 0); });
    return list;
  }

  function paint(container, html) {
    if (!container) return;
    container.innerHTML = html;
    container.querySelectorAll("img").forEach(fixImg);
  }

  function renderAll() {
    paint(document.getElementById("featuredGrid"), state.videos.slice(0, 6).map(cardHTML).join(""));
    var list = filtered();
    paint(document.getElementById("grid"), list.map(cardHTML).join(""));
    var empty = document.getElementById("empty");
    if (empty) empty.hidden = list.length > 0;
    paint(document.getElementById("topGrid"), state.videos.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).slice(0, 6).map(function (v, i) {
      return '<a class="top-card" href="' + WATCH + v.id + '" target="_blank" rel="noopener">' +
        '<span class="t-thumb"><img data-id="' + v.id + '" src="' + thumb(v.id) + '" alt="' + esc(v.title) + '" loading="lazy"><span class="rank">' + (i + 1) + '</span></span>' +
        '<span><h3>' + esc(v.title) + '</h3><small>' + viewsText(v.views) + '</small></span></a>';
    }).join(""));
  }

  function selectCat(id, scroll) {
    state.cat = id;
    document.querySelectorAll("#chips .chip").forEach(function (c) { c.classList.toggle("on", c.dataset.cat === id); });
    renderAll();
    if (scroll) {
      var el = document.getElementById("library");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener("click", function (e) {
    var topic = e.target.closest("[data-topic]");
    if (topic) { selectCat(topic.dataset.topic, true); return; }
    var chip = e.target.closest("[data-cat]");
    if (chip) { selectCat(chip.dataset.cat, false); return; }
    var sortBtn = e.target.closest("[data-sort]");
    if (sortBtn) {
      state.sort = sortBtn.dataset.sort;
      document.querySelectorAll(".sort button").forEach(function (b) { b.classList.toggle("on", b === sortBtn); });
      renderAll();
    }
  });

  var searchInput = document.getElementById("search");
  if (searchInput) searchInput.addEventListener("input", function () { state.q = searchInput.value; renderAll(); });

  /* ---------- الثيم ---------- */
  var themeBtn = document.getElementById("themeBtn");
  var themeIcon = document.getElementById("themeIcon");
  var MOON = '<path d="M12.3 3a9 9 0 1 0 8.7 11.4 7.2 7.2 0 0 1-8.7-11.4Z"/>';
  var SUN = '<circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.3 4.3l1.6 1.6M18.1 18.1l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.3 19.7l1.6-1.6M18.1 5.9l1.6-1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
  function paintTheme() {
    var dark = document.documentElement.dataset.theme !== "light";
    if (themeIcon) themeIcon.innerHTML = dark ? MOON : SUN;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#050912" : "#f4f7fc");
  }
  paintTheme();
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var light = document.documentElement.dataset.theme === "light";
    document.documentElement.dataset.theme = light ? "dark" : "light";
    try { localStorage.setItem("theme", document.documentElement.dataset.theme); } catch (e) {}
    paintTheme();
  });

  /* ---------- المشاركة + PWA ---------- */
  function share() {
    var url = location.href;
    if (navigator.share) { navigator.share({ title: "موقع عبقرينو", url: url }).catch(function () {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast("تم نسخ اللينك"); }, function () { window.open("https://wa.me/?text=" + encodeURIComponent(url), "_blank"); });
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(url), "_blank");
  }

  function toast(msg) {
    var t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "position:fixed;inset-inline:0;bottom:26px;margin:auto;width:max-content;max-width:90%;padding:10px 20px;border-radius:999px;background:var(--panel);border:1px solid var(--line);color:var(--text);font:700 14px Cairo,sans-serif;z-index:99;box-shadow:0 14px 40px rgba(0,0,0,.35)";
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  var shareSite = document.getElementById("shareSite");
  if (shareSite) shareSite.addEventListener("click", share);

  var deferredPrompt = null;
  var installBtn = document.getElementById("installBtn");
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredPrompt = e; });
  if (installBtn) installBtn.addEventListener("click", function () {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; }
    else toast("من قائمة المتصفح اختار: إضافة إلى الشاشة الرئيسية");
  });
  if ("serviceWorker" in navigator) window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });

  /* ---------- الظهور + الناف بار ---------- */
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { threshold: 0.1 }) : null;
  function observe(el) { if (io) io.observe(el); else el.classList.add("in"); }
  var revealEls = document.querySelectorAll(".reveal");
  revealEls.forEach(observe);
  setTimeout(function () { revealEls.forEach(function (el) { el.classList.add("in"); }); }, 1600);

  var ids = ["home", "approach", "topics", "videos", "library", "top", "reach", "subscribe"];
  if ("IntersectionObserver" in window) {
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var map = { library: "videos" };
        var target = map[en.target.id] || en.target.id;
        document.querySelectorAll(".navlinks a").forEach(function (a) {
          a.classList.toggle("active", a.getAttribute("href") === "#" + target);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ids.forEach(function (id) { var el = document.getElementById(id); if (el) navIO.observe(el); });
  }

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var PF_ICONS = {
    youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ff3b3b" d="M23 12s0-3.9-.5-5.8a3 3 0 0 0-2.1-2.1C18.5 3.6 12 3.6 12 3.6s-6.5 0-8.4.5A3 3 0 0 0 1.5 6.2C1 8.1 1 12 1 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 8.4.5 8.4.5s6.5 0 8.4-.5a3 3 0 0 0 2.1-2.1C23 15.9 23 12 23 12ZM9.8 15.6V8.4l6.2 3.6-6.2 3.6Z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 2h-3v13.1a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.5a5.8 5.8 0 1 0 4.8 5.7V8.6a6.2 6.2 0 0 0 3.6 1.2V6.7a3.4 3.4 0 0 1-3.6-3.4V2Z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877f2" d="M22 12a10 10 0 1 0-11.6 9.9v-7h-2.5V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.8-1.6 1.6V12h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z"/></svg>',
  };
  var PF_COLORS = { youtube: "#ff3b3b", tiktok: "#25f4ee", facebook: "#1877f2" };


  // تاريخ آخر قراءة بشكل مقروء: ١٥ ديسمبر ٢٠٢٦، ٢:٤٠ ص
  function fmtReadAt(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("ar-EG", {
        day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit"
      }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function renderFollowers(data) {
    var box = document.getElementById("followersGrid");
    var sec = document.getElementById("followers");
    if (!box) return;
    var list = (data && data.platforms) || [];
    if (!list.length) { if (sec) sec.hidden = true; return; }
    box.innerHTML = list.map(function (p) {
      var kind = p.id.indexOf("facebook") === 0 ? "facebook" : p.id;
      var color = PF_COLORS[kind] || "var(--blue)";
      var readAt = (p.auto === false || p.stale === true) && p.followers != null ? fmtReadAt(p.updated) : "";
      var note = p.label + (readAt ? " \u00b7 \u0622\u062e\u0631 \u0642\u0631\u0627\u0621\u0629 " + readAt : "");
      return '<a class="follower reveal" href="' + p.url + '" target="_blank" rel="noopener" ' +
        'data-pf-id="' + p.id + '" style="--pf:' + color + '" aria-label="' + p.name + ' ' + p.handle + '">' +
        '<span class="follower-top"><span class="follower-ico">' + (PF_ICONS[p.id] || "") + '</span>' +
        '<span class="follower-handle">' + p.handle + '</span></span>' +
        '<b data-count="' + (p.followers == null ? "" : p.followers) + '">' + (p.followers == null ? "\u2014" : fmtNum(p.followers)) + '</b>' +
        '<small>' + note + '</small></a>';
    }).join("");
    box.querySelectorAll("b[data-count]").forEach(function (el) {
      var v = el.dataset.count;
      if (v !== "") countTo(el, Number(v));
    });
    box.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
  }


  // تحديث الأرقام كل دقيقة من غير ما الصفحة تتعمل reload
  function refreshFollowers() {
    fetch("data/followers.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        var box = document.getElementById("followersGrid");
        if (!box || !box.children.length) { renderFollowers(data); return; }
        (data.platforms || []).forEach(function (p) {
          var card = box.querySelector('[data-pf-id="' + p.id + '"]');
          if (!card) return;
          var num = card.querySelector("b[data-count]");
          var next = p.followers == null ? "" : String(p.followers);
          if (num && num.dataset.count !== next) {
            num.dataset.count = next;
            num.textContent = p.followers == null ? "\u2014" : fmtNum(p.followers);
          }
          card.dataset.stale = (p.auto === false || p.stale === true) ? "1" : "0";
        });
      })
      .catch(function () {});
  }
  setInterval(refreshFollowers, 60000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) refreshFollowers();
  });

  /* ---------- التحميل ---------- */
  function loadFollowers() {
    fetch("data/followers.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(renderFollowers)
      .catch(function () { var sec = document.getElementById("followers"); if (sec) sec.hidden = true; });
  }

  function load() {
    loadFollowers();
    // بنستنى قايمة الحكايات تخلص الأول عشان عدّ المواضيع يطلع صح
    loadStories().then(loadScheduled).then(loadChannelData).catch(loadChannelData);
  }

  function loadChannelData() {
    fetch(DATA_URL + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var ch = data.channel || {};
        ch.updatedAt = data.updated || null;
        renderChannel(ch);
        state.videos = dedupe((data.videos || []).filter(function (v) {
          return v && v.id && v.title && SCHEDULED_IDS.indexOf(v.id) === -1;
        }));
        renderTopics();
        renderChips();
        renderAll();
        renderDaily();
      })
      .catch(function () {
        var grid = document.getElementById("grid");
        if (grid && !grid.innerHTML) grid.innerHTML = '<p class="empty">مقدرتش أجيب بيانات القناة دلوقتي. جرّب تحديث الصفحة بعد شوية.</p>';
      });
  }

  load();
  setInterval(load, 120000);
})();
