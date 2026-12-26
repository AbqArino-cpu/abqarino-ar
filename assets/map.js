/* خريطة حكايات مصر: نقط لكل حكاية على مكانها */
(function () {
  "use strict";

  /* نفس عامل الخدمة اللي في الصفحة الرئيسية: عشان اللي يدخل الخريطة على طول يبقى عنده كاش وأوفلاين */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  var DATA_URL = "data/episodes.json";
  var TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  var ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  var YT_THUMB = "https://i.ytimg.com/vi/";
  var YT_WATCH = "https://www.youtube.com/watch?v=";
  var PLACEHOLDER = "assets/thumb-placeholder.svg";

  var state = { batch: "all", topic: "all", q: "" };
  var episodes = [];
  var scheduled = {};   // أكواد فيديوهات مجدولة على يوتيوب (لسه مش منشورة)
  var shorts = {};      // أكواد شورتات على القناة: مش بتتحسب حكايات لوحدها، بتفضل جوه كارت الحلقة
  var map = null;
  var tiles = null;
  var layer = null;
  var liveLayer = null;
  var markerIndex = {};

  function fmtNum(n) {
    try { return Number(n).toLocaleString("ar-EG"); } catch (e) { return String(n); }
  }
  function isLive(e) {
    return !!e.y && !scheduled[e.y];
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s || "")
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .toLowerCase().trim();
  }

  function batchLabel(b) {
    if (b === "1-100") return "١ – ١٠٠";
    if (b === "101-200") return "١٠١ – ٢٠٠";
    if (b === "201-250") return "٢٠١ – ٢٥٠";
    if (b === "published") return "حكايات نزلت";
    return "الكل";
  }

  function matches(e) {
    if (state.batch !== "all" && e.batch !== state.batch) return false;
    if (state.topic !== "all" && e.topic !== state.topic) return false;
    if (state.q && norm(e.t).indexOf(norm(state.q)) === -1) return false;
    return true;
  }

  function topicsOf() {
    var seen = {}, out = [];
    episodes.forEach(function (e) { if (!seen[e.topic]) { seen[e.topic] = 1; out.push(e.topic); } });
    return out;
  }

  function syncChips(box, attr, value) {
    Array.prototype.forEach.call(box.children, function (el) {
      el.classList.toggle("on", el.getAttribute(attr) === value);
    });
  }

  function buildChips() {
    var batchBox = document.getElementById("batchChips");
    var topicBox = document.getElementById("topicChips");
    var batches = ["all", "1-100", "101-200", "201-250"];
    if (episodes.some(function (e) { return e.batch === "published"; })) batches.push("published");
    batchBox.innerHTML = batches.map(function (b) {
      return '<button type="button" class="chip' + (b === state.batch ? " on" : "") + '" data-batch="' + b + '">' + batchLabel(b) + "</button>";
    }).join("");
    batchBox.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-batch]");
      if (!btn) return;
      state.batch = btn.getAttribute("data-batch");
      syncChips(batchBox, "data-batch", state.batch);
      render();
    });

    var topics = ["all"].concat(topicsOf());
    topicBox.innerHTML = topics.map(function (t) {
      return '<button type="button" class="chip' + (t === state.topic ? " on" : "") + '" data-topic="' + esc(t) + '">' + (t === "all" ? "الكل" : esc(t)) + "</button>";
    }).join("");
    topicBox.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-topic]");
      if (!btn) return;
      state.topic = btn.getAttribute("data-topic");
      syncChips(topicBox, "data-topic", state.topic);
      render();
    });
  }

  function initMap() {
    var small = window.innerWidth < 680;
    map = L.map("map", {
      minZoom: 4.5,
      maxZoom: 16,
      zoomSnap: 0.5,
      /* على الموبايل أزرار الزوم تحت-يمين عشان كارت الحلقة بيطلع فوق-شمال */
      zoomControl: !small,
      scrollWheelZoom: false
    });
    if (small) L.control.zoom({ position: "bottomright" }).addTo(map);
    tiles = L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIB }).addTo(map);
    if (small) {
      map.setView([26.85, 30.5], 5.5);
    } else {
      map.fitBounds([[21.9, 24.6], [31.75, 36.2]], { padding: [18, 18] });
    }
    /* دبابيس الحلقات اللي نزلت: بتفضل ظاهرة لوحدها، وبتتجمع في دايرة ذهبية
       بس لو بقيت فوق بعضها في نفس المكان على الزوم الحالي */
    liveLayer = (L.markerClusterGroup ? L.markerClusterGroup({
      maxClusterRadius: 22,
      disableClusteringAtZoom: 9,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: false,
      iconCreateFunction: function (cluster) {
        var n = cluster.getChildCount();
        return L.divIcon({
          html: '<div class="map-cluster live"><span>' + fmtNum(n) + "</span></div>",
          className: "map-cluster-wrap",
          iconSize: L.point(n < 10 ? 36 : 42, n < 10 ? 36 : 42)
        });
      }
    }) : L.layerGroup()).addTo(map);
    layer = (L.markerClusterGroup ? L.markerClusterGroup({
      maxClusterRadius: 38,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      disableClusteringAtZoom: 13,
      iconCreateFunction: function (cluster) {
        var n = cluster.getChildCount();
        var size = n < 10 ? 34 : (n < 100 ? 40 : 46);
        return L.divIcon({
          html: '<div class="map-cluster"><span>' + fmtNum(n) + "</span></div>",
          className: "map-cluster-wrap",
          iconSize: L.point(size, size)
        });
      }
    }) : L.layerGroup()).addTo(map);
  }

  function epLabel(e) {
    if (e.n) return "الحلقة " + fmtNum(e.n);
    return isLive(e) ? "حكاية منشورة" : "حكاية جديدة";
  }

  /* صورة الحلقة: صورتها المحفوظة، وإلا صورة يوتيوب، وإلا صورة بديلة برقم الحلقة */
  function thumbHtml(e) {
    var src = e.th || (isLive(e) ? YT_THUMB + e.y + "/mqdefault.jpg" : "");
    if (src) {
      return '<span class="map-ep-thumb"><img src="' + src + '" alt="" loading="lazy" width="112" height="63"' +
        ' onerror="this.onerror=null;this.src=\'' + PLACEHOLDER + '\';this.classList.add(\'ph\')"></span>';
    }
    return '<span class="map-ep-thumb soon"><img src="' + PLACEHOLDER + '" alt="" loading="lazy" width="112" height="63"></span>';
  }

  /* كارت الحلقة: صورة + اسم + رقم، و«هتنزل قريب» وزرار مقفول لحد ما الحلقة تنزل */
  function epRow(e) {
    var live = isLive(e);
    var action = live
      ? '<a class="map-ep-btn" href="' + YT_WATCH + e.y + '" target="_blank" rel="noopener">شوف الحلقة</a>'
      : '<button type="button" class="map-ep-btn off" disabled aria-disabled="true" title="الحلقة لسه ما نزلتش">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v2H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-1V7a5 5 0 0 0-5-5Zm0 2a3 3 0 0 1 3 3v2H9V7a3 3 0 0 1 3-3Zm0 9a1.6 1.6 0 0 1 .8 3v2h-1.6v-2a1.6 1.6 0 0 1 .8-3Z"/></svg>' +
        "شوف الحلقة</button>";
    return '<article class="map-ep' + (live ? " live" : "") + '">' +
      thumbHtml(e) +
      '<div class="map-ep-txt">' +
        '<span class="map-ep-num">' + epLabel(e) + "</span>" +
        '<span class="map-ep-title">' + esc(e.t) + "</span>" +
        (live ? "" : '<span class="map-ep-soon">هتنزل قريب</span>') +
        action +
      "</div></article>";
  }

  /* أقصى طول لكارت الحلقة على قد طول الخريطة، عشان ما يتقطعش من تحت */
  function cardMaxH(extra) {
    var h = map && map.getSize ? map.getSize().y : 500;
    return Math.max(150, h - (extra || 190));
  }

  function popupHtml(place) {
    return '<div class="map-card"><p class="map-card-place">' + esc(place.name) + '</p>' +
      '<div class="map-card-eps" style="max-height:' + cardMaxH(190) + 'px">' + place.eps.map(epRow).join("") + "</div></div>";
  }

  /* كل مكان عليه حكاية نزلت بياخد دبوس لوحده (مش بيتلم في مجموعة) عشان يبان
     على الخريطة أول ما تفتح، والباقي بيتلم في مجموعات عادي */
  /* كارت مجموعة: لما أكتر من مكان نزلت حكاياته يبقوا فوق بعض، الدوسة على
     الدايرة الذهبية بتفتح كارت فيه كل حكايات الأماكن دي */
  function clusterPopupHtml(places) {
    places.sort(function (a, b) { return a.eps[0].n && b.eps[0].n ? a.eps[0].n - b.eps[0].n : 0; });
    return '<div class="map-card"><div class="map-card-scroll" style="max-height:' + cardMaxH(150) + 'px">' + places.map(function (pl) {
      return '<div class="map-card-group"><p class="map-card-place">' + esc(pl.name) + "</p>" +
        '<div class="map-card-eps">' + pl.eps.map(epRow).join("") + "</div></div>";
    }).join("") + "</div></div>";
  }

  /* كارت الحلقة لازم يفضل جوه الخريطة: بنحدد أقصى طول للسكرول على قد طول الخريطة */
  function fitPopupCards() {
    if (!map) return;
    map.on("popupopen", function (event) {
      var el = event.popup.getElement();
      if (!el) return;
      var h = map.getSize().y;
      var scroll = el.querySelector(".map-card-scroll");
      if (scroll) scroll.style.maxHeight = Math.max(170, h - 150) + "px";
      var eps = el.querySelector(".map-card-eps");
      if (eps && !scroll) eps.style.maxHeight = Math.max(150, h - 190) + "px";
    });
  }

  function initLiveClusters() {
    if (!liveLayer || !liveLayer.on) return;
    liveLayer.on("clusterclick", function (event) {
      var places = (event.layer.getAllChildMarkers ? event.layer.getAllChildMarkers() : [])
        .map(function (m) { return m._place; })
        .filter(function (pl) { return !!pl; });
      if (!places.length) return;
      if (tour.on) stopTour(null);
      L.popup({ maxWidth: 340, minWidth: 250, autoPanPadding: [20, 20] })
        .setLatLng(event.latlng)
        .setContent(clusterPopupHtml(places))
        .openOn(map);
    });
  }

  function drawMarkers(list) {
    if (!layer) return 0;
    layer.clearLayers();
    liveLayer.clearLayers();
    markerIndex = {};
    var byPlace = {};
    list.forEach(function (e) {
      if (!e.p) return;
      var key = e.p.name;
      if (!byPlace[key]) byPlace[key] = { name: e.p.name, lat: e.p.lat, lng: e.p.lng, eps: [] };
      byPlace[key].eps.push(e);
    });
    var shown = 0;
    Object.keys(byPlace).forEach(function (k) {
      var pl = byPlace[k];
      pl.eps.sort(function (a, b) { return (a.n || 9999) - (b.n || 9999); });
      var multi = pl.eps.length > 1;
      var live = pl.eps.some(isLive);
      var inner = multi ? fmtNum(pl.eps.length)
        : (live ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7-11-7Z"/></svg>' : "");
      var icon = L.divIcon({
        className: "map-pin",
        html: '<span class="pin-dot' + (multi ? " multi" : "") + (live ? " live" : "") + '">' + inner + "</span>",
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        popupAnchor: [0, -14]
      });
      var marker = L.marker([pl.lat, pl.lng], { icon: icon, title: pl.name, riseOnHover: true, zIndexOffset: live ? 600 : 0 });
      marker._place = pl;
      marker.bindPopup(popupHtml(pl), { maxWidth: 340, minWidth: 250, autoPanPadding: [20, 20] });
      marker.addTo(live ? liveLayer : layer);
      markerIndex[k] = marker;
      shown++;
    });
    return shown;
  }

  function drawList(list) {
    var box = document.getElementById("mapList");
    var loose = list.filter(function (e) { return !e.p; }).sort(function (a, b) { return (a.n || 9999) - (b.n || 9999); });
    if (!loose.length) {
      box.innerHTML = '<p class="map-empty">مفيش حكايات مطابقة للفلتر ده.</p>';
      return 0;
    }
    box.innerHTML = loose.map(epRow).join("");
    return loose.length;
  }

  function render() {
    if (tour.on) stopTour(null);
    var list = episodes.filter(matches);
    var markerCount = drawMarkers(list);
    var looseCount = drawList(list);
    var stats = document.getElementById("mapStats");
    var placedTotal = episodes.filter(function (e) { return e.p; }).length;
    var seen = {};
    episodes.forEach(function (e) { if (e.p) seen[e.p.name] = 1; });
    var placesTotal = Object.keys(seen).length;
    if (state.batch === "all" && state.topic === "all" && !state.q) {
      var liveTotal = episodes.filter(function (e) { return isLive(e) && e.p; }).length;
      stats.innerHTML = "<span><b>" + fmtNum(episodes.length) + "</b> حلقة</span>" +
        "<span><b>" + fmtNum(placesTotal) + "</b> مكان على الخريطة</span>" +
        "<span><b>" + fmtNum(liveTotal) + "</b> حلقة نزلت</span>" +
        "<span><b>" + fmtNum(episodes.length - placedTotal) + "</b> حكاية في القائمة</span>";
    } else {
      stats.innerHTML = "<span>ظاهر دلوقتي: <b>" + fmtNum(list.length) + "</b> حلقة</span>" +
        "<span><b>" + fmtNum(markerCount) + "</b> مكان</span>" +
        "<span><b>" + fmtNum(looseCount) + "</b> في القائمة</span>";
    }
    var hint = document.getElementById("mapHint");
    if (!list.length) {
      hint.textContent = "مفيش نتايج للفلتر ده. جرّب تدوّر بكلمة تانية أو ترجّع الكل.";
    } else if (!markerCount) {
      hint.textContent = "الحكايات اللي ظاهرة مالهاش مكان على الخريطة، لقيتها في القائمة تحت.";
    } else {
      hint.textContent = "دوس على أي نقطة يفتح كارت الحلقة.";
    }
  }

  /* ---------- «خدني في رحلة» ---------- */
  var tour = { on: false, i: 0, stops: [], timers: [], popup: null, btn: null, txt: null };

  function clearTourTimers() {
    tour.timers.forEach(function (t) { window.clearTimeout(t); });
    tour.timers = [];
  }

  function tourStops() {
    var byPlace = {}, order = [];
    episodes.forEach(function (e) {
      if (!e.p) return;
      if (!byPlace[e.p.name]) {
        byPlace[e.p.name] = { name: e.p.name, lat: e.p.lat, lng: e.p.lng, eps: [] };
        order.push(e.p.name);
      }
      byPlace[e.p.name].eps.push(e);
    });
    var stops = order.map(function (k) { return byPlace[k]; });
    stops.forEach(function (s) { s.eps.sort(function (a, b) { return a.n - b.n; }); });
    stops.sort(function (a, b) { return (a.eps[0].n || 9999) - (b.eps[0].n || 9999); });
    var MAX = 30;
    if (stops.length > MAX) {
      var picked = [], step = (stops.length - 1) / (MAX - 1);
      for (var i = 0; i < MAX; i++) {
        var s = stops[Math.round(i * step)];
        if (picked.indexOf(s) === -1) picked.push(s);
      }
      stops = picked;
    }
    return stops;
  }

  function setTourButton(on) {
    if (!tour.btn) return;
    tour.btn.classList.toggle("on", !!on);
    tour.btn.setAttribute("aria-pressed", on ? "true" : "false");
    if (tour.txt) tour.txt.textContent = on ? "إيقاف الرحلة" : "خدني في رحلة";
  }

  function stopTour(message) {
    if (!tour.on) return;
    tour.on = false;
    clearTourTimers();
    setTourButton(false);
    if (map) map.closePopup();
    if (message) document.getElementById("mapHint").textContent = message;
  }

  function tourStep() {
    if (!tour.on) return;
    if (tour.i >= tour.stops.length) {
      tour.on = false;
      clearTourTimers();
      setTourButton(false);
      document.getElementById("mapHint").textContent = "خلصت الرحلة — دوس على أي نقطة تشوف حكايتها.";
      return;
    }
    var s = tour.stops[tour.i];
    map.flyTo([s.lat, s.lng], 11, { duration: 0.9 });
    tour.timers.push(window.setTimeout(function () {
      if (!tour.on) return;
      tour.popup.setLatLng([s.lat, s.lng]).setContent(popupHtml(s)).openOn(map);
      document.getElementById("mapHint").textContent =
        "رحلة: " + fmtNum(tour.i + 1) + " من " + fmtNum(tour.stops.length) + " — " + s.name;
      tour.timers.push(window.setTimeout(function () { tour.i++; tourStep(); }, 2000));
    }, 950));
  }

  function startTour() {
    if (tour.on) { stopTour("وقفت الرحلة. دوس على أي نقطة تشوف حكايتها."); return; }
    tour.stops = tourStops();
    if (!tour.stops.length) return;
    map.closePopup();
    tour.on = true;
    tour.i = 0;
    setTourButton(true);
    tourStep();
  }

  function initTour() {
    tour.btn = document.getElementById("tourBtn");
    tour.txt = document.getElementById("tourBtnTxt");
    if (!tour.btn || !map) return;
    tour.popup = L.popup({ maxWidth: 340, minWidth: 240, autoPanPadding: [24, 24] });
    tour.btn.addEventListener("click", startTour);
    map.on("dragstart", function () { stopTour("وقفت الرحلة لأنك لمست الخريطة. دوس على أي نقطة تشوف حكايتها."); });
    map.on("click", function () { stopTour("وقفت الرحلة. دوس على أي نقطة تشوف حكايتها."); });
    map.on("popupclose", function () { stopTour(null); });
  }

  function initSearch() {
    var input = document.getElementById("mapSearch");
    var clear = document.getElementById("mapSearchClear");
    var t = null;
    input.addEventListener("input", function () {
      clear.hidden = !input.value;
      window.clearTimeout(t);
      t = window.setTimeout(function () { state.q = input.value.trim(); render(); }, 160);
    });
    clear.addEventListener("click", function () {
      input.value = ""; state.q = ""; clear.hidden = true; input.focus(); render();
    });
  }

  function initTheme() {
    var btn = document.getElementById("themeBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  function openFromUrl() {
    var m = /[?&]ep=(\d+)/.exec(location.search);
    if (!m) return;
    var n = Number(m[1]);
    var ep = null;
    for (var i = 0; i < episodes.length; i++) { if (episodes[i].n === n) { ep = episodes[i]; break; } }
    if (!ep || !ep.p) return;
    var mk = markerIndex[ep.p.name];
    if (!mk) return;
    if (liveLayer && liveLayer.hasLayer(mk)) {
      map.setView([ep.p.lat, ep.p.lng], 11);
      mk.openPopup();
    } else if (layer.zoomToShowLayer) {
      layer.zoomToShowLayer(mk, function () { mk.openPopup(); });
    } else {
      map.setView([ep.p.lat, ep.p.lng], 11);
      mk.openPopup();
    }
  }

  // أي حلقة جديدة على القناة (عنوانها فيه «حكايات مصرية») ومش موجودة في بيانات الخريطة،
  // بتظهر تلقائي في «حكايات من غير مكان على الخريطة» لحد ما يتحدد مكانها.
  function loadNewStories() {
    return Promise.all([
      fetch("data/channel.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("data/stories.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var ch = res[0], st = res[1];
      if (!ch || !ch.videos) return;
      var known = {};
      (st && st.ids ? st.ids : []).forEach(function (id) { known[id] = 1; });
      episodes.forEach(function (e) { if (e.y) known[e.y] = 1; });
      var added = 0;
      ch.videos.forEach(function (v) {
        if (!v || !v.id || !v.title) return;
        if (known[v.id]) return;
        /* الشورت مش حكاية لوحده: بيفضل جوه كارت الحلقة الطويلة */
        if (shorts[v.id]) return;
        if (/#shorts/i.test(v.title)) return;
        if (String(v.title).indexOf("حكايات مصرية") === -1) return;
        episodes.push({ n: null, t: v.title, topic: "حكايات مصرية", batch: "new", y: v.id });
        known[v.id] = 1;
        added++;
      });
      if (added) {
        var total = document.getElementById("epTotal");
        if (total) total.textContent = fmtNum(episodes.length);
        render();
      }
    });
  }

  function boot(data, sch, sh) {
    episodes = (data.episodes || []).slice();
    if (sch && sch.ids) sch.ids.forEach(function (id) { scheduled[id] = 1; });
    if (sh && sh.ids) sh.ids.forEach(function (id) { shorts[id] = 1; });
    buildChips();
    initMap();
    fitPopupCards();
    initLiveClusters();
    initSearch();
    initTheme();
    render();
    initTour();
    openFromUrl();
    loadNewStories();
  }

  function fail() {
    document.getElementById("mapStats").textContent = "مش قادر أحمّل بيانات الخريطة دلوقتي. جرّب تحدّث الصفحة.";
    document.getElementById("mapHint").textContent = "";
  }

  Promise.all([
    fetch(DATA_URL, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
    fetch("data/scheduled.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    fetch("data/shorts.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (res) { boot(res[0], res[1], res[2]); }).catch(fail);
})();
