/* ============================================================
   La Hemeroteca Blaugrana — Lógica
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.BARCA_CONFIG || {};
  const SOURCES = CFG.sources || [];
  const SECTIONS = CFG.sections || [];
  const RADIO = CFG.radio || [];
  const VOICES = CFG.voices || [];
  const CACHE_MS = (CFG.cacheMinutes || 15) * 60 * 1000;

  const LS_FAVS = "barca_favoritos";
  const LS_AUTH = "barca_auth_ok";
  const LS_THEME = "barca_theme";

  /* ---- Estado ---- */
  let view = "portada";          // id de sección | __favs | __radio | __voces | __chiri
  let searchTerm = "";
  let sourceFilter = "";         // filtro por diario en la vista de noticias
  let pool = null;               // artículos de los diarios (master)
  let poolTime = 0;
  let poolPromise = null;
  const sectionExtra = {};       // cache de extras (Google + feeds) por sección
  let favs = safeParse(localStorage.getItem(LS_FAVS)) || [];

  const $ = (id) => document.getElementById(id);

  /* ============================================================
     ACCESO
     ============================================================ */
  function initLogin() {
    applyTheme(localStorage.getItem(LS_THEME) || "light");
    if (CFG.siteTitle) {
      const lt = $("login-title"); if (lt) lt.textContent = CFG.siteTitle;
      document.title = CFG.siteTitle;
    }
    if (!CFG.requireLogin || sessionStorage.getItem(LS_AUTH) === "1") {
      startApp();
      return;
    }
    $("login-screen").hidden = false;
    const input = $("login-input");
    input.focus();
    $("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (input.value === CFG.password) {
        sessionStorage.setItem(LS_AUTH, "1");
        $("login-screen").hidden = true;
        startApp();
      } else {
        $("login-error").hidden = false;
        input.value = "";
        input.focus();
      }
    });
  }

  /* ============================================================
     ARRANQUE
     ============================================================ */
  function startApp() {
    $("app").hidden = false;
    if (CFG.siteTitle) $("brand-title").textContent = CFG.siteTitle;
    if (CFG.siteSubtitle) $("brand-sub").textContent = CFG.siteSubtitle;
    buildNav();
    bindUI();
    showWelcome();
    startAutoRefresh();
    loadMatchWidget();
    setInterval(() => {
      const el = document.querySelector(".mw-count[data-ts]");
      if (el) el.textContent = countdownText(+el.dataset.ts);
    }, 60000);
    selectView(initialView());
    window.addEventListener("hashchange", () => selectView(initialView()));
  }

  function initialView() {
    const h = (location.hash || "").replace(/^#/, "").toLowerCase();
    if (!h) return firstSectionId();
    const alias = { voces: "__voces", veus: "__voces", radio: "__radio", radio2: "__radio", chiri: "__chiri", chiringuito: "__chiri", favs: "__favs", desades: "__favs" };
    if (alias[h]) return alias[h];
    if (SECTIONS.some((s) => s.id === h)) return h;
    return firstSectionId();
  }

  function firstSectionId() {
    const s = SECTIONS.find((x) => !x.divider);
    return s ? s.id : "portada";
  }

  /* ---- Actualización automática ---- */
  function startAutoRefresh() {
    const mins = CFG.autoRefreshMinutes || 5;
    setInterval(() => refreshData(true), mins * 60000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && (Date.now() - poolTime) > (mins * 60000) / 2) refreshData(true);
    });
    window.addEventListener("online", () => refreshData(true));
  }

  // silent=true: refresca sin parpadeo (esqueletos). false: con esqueletos.
  function refreshData(silent) {
    pool = null; poolTime = 0;
    Object.keys(sectionExtra).forEach((k) => delete sectionExtra[k]);
    try { localStorage.removeItem("barca_pool"); } catch (e) {}
    if (view === "__radio" || view === "__voces" || view === "__chiri") return;
    if (view === "__favs") { renderNews(favsSorted()); return; }
    const sec = SECTIONS.find((s) => s.id === view);
    if (!silent) { showSkeletons(); setStatus("Actualitzant…"); }
    const reqView = view;
    loadSection(sec).then((items) => { if (view === reqView) renderNews(items); }).catch(() => {});
  }

  function showWelcome() {
    if (!CFG.greetingEnabled) return;
    const t = $("welcome-toast");
    if (!t) return;
    const h = new Date().getHours();
    const greet = h < 6 ? "Bona nit" : h < 13 ? "Bon dia" : h < 20 ? "Bona tarda" : "Bona nit";
    const name = CFG.greetingName ? ", " + CFG.greetingName : "";
    $("welcome-line1").textContent = greet + name + "!";
    $("welcome-line2").textContent = CFG.greetingMotto || "Visca el Barça!";
    t.hidden = false;
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => {
      t.classList.remove("show");
      setTimeout(() => { t.hidden = true; }, 500);
    }, 4500);
  }

  function bindUI() {
    $("brand-home").addEventListener("click", () => selectView(SECTIONS[0] ? SECTIONS[0].id : "portada"));
    $("refresh-btn").addEventListener("click", () => refreshData(false));
    $("theme-btn").addEventListener("click", () => {
      applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });
    $("logout-btn").hidden = !CFG.requireLogin;
    $("logout-btn").addEventListener("click", () => {
      sessionStorage.removeItem(LS_AUTH); location.reload();
    });

    let st;
    $("search-input").addEventListener("input", (e) => {
      clearTimeout(st);
      st = setTimeout(() => { searchTerm = e.target.value.trim().toLowerCase(); renderCurrent(); }, 160);
    });
    $("empty-retry").addEventListener("click", () => selectView(view));
    $("load-more").addEventListener("click", () => appendNewsPage());
  }

  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    localStorage.setItem(LS_THEME, t);
    const btn = $("theme-btn");
    if (btn) btn.textContent = t === "dark" ? "☀" : "☾";
  }

  /* ============================================================
     ICONOS (set SVG uniforme, mismo trazo)
     ============================================================ */
  const ICONS = {
    home:        '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
    institution: '<path d="M3.5 20.5h17"/><path d="M5 20.5V10m4 10.5V10m6 10.5V10m4 10.5V10"/><path d="M3.5 10 12 4.5 20.5 10z"/>',
    swap:        '<path d="M4 8h13l-3.2-3.2"/><path d="M20 16H7l3.2 3.2"/>',
    trophy:      '<path d="M7 4.5h10v3a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 3 3.8M17 6h2.5a2.5 2.5 0 0 1-3 3.8"/><path d="M12 12.5v3"/><path d="M8.5 19.5h7M9.5 16.5h5v3h-5z"/>',
    star:        '<path d="M12 3.5l2.6 5.5 6 .7-4.4 4.1 1.1 5.9L12 16.8 6.7 19.7l1.1-5.9L3.4 9.7l6-.7z"/>',
    shirt:       '<path d="M9 4.5 6 6 3.5 9l2.5 1.6L7 9.5v10h10v-10l1 1.1L20.5 9 18 6l-3-1.5a3 3 0 0 1-6 0z"/>',
    clipboard:   '<rect x="6" y="4.5" width="12" height="16" rx="2"/><rect x="9" y="3" width="6" height="3.2" rx="1"/><path d="M9 11h6M9 14.5h4"/>',
    medal:       '<circle cx="12" cy="14.5" r="5"/><path d="M9 10 6.5 3.5M15 10l2.5-6.5"/><path d="M12 12.7v3.6M10.4 14.5h3.2"/>',
    venus:       '<circle cx="12" cy="8.5" r="5"/><path d="M12 13.5v7M9 18h6"/>',
    ball:        '<circle cx="12" cy="12" r="8.5"/><path d="M3.6 12h16.8M12 3.5v17"/><path d="M5.5 6c3.5 2.6 9.5 2.6 13 0M5.5 18c3.5-2.6 9.5-2.6 13 0"/>',
    rings:       '<circle cx="7.5" cy="9" r="3.3"/><circle cx="16.5" cy="9" r="3.3"/><circle cx="12" cy="15.5" r="3.3"/>',
    house:       '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10.5v9h12v-9"/><path d="M10 19.5v-5h4v5"/>',
    video:       '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 9.2 15 12l-4.5 2.8z"/>',
    radio:       '<rect x="3" y="8.5" width="18" height="11.5" rx="2.5"/><circle cx="8" cy="14.5" r="3"/><path d="M16 4.5 9 8"/><circle cx="16.5" cy="12.5" r="1"/>',
    chat:        '<path d="M4 5.5h16v9.5H9.5L5 19v-3.5H4z"/><path d="M8 9h8M8 12h5"/>',
    heart:       '<path d="M12 20.5S3.8 14.5 3.8 9A4 4 0 0 1 12 7a4 4 0 0 1 8.2 2c0 5.5-8.2 11.5-8.2 11.5z"/>',
    globe:       '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.3 2.4 14.7 0 17M12 3.5c-2.4 2.3-2.4 14.7 0 17"/>',
    dot:         '<circle cx="12" cy="12" r="3.5"/>'
  };
  function icon(name) {
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || ICONS.dot) + "</svg>";
  }

  /* ============================================================
     NAVEGACIÓN
     ============================================================ */
  function buildNav() {
    const nav = $("shelves-nav");
    nav.innerHTML = "";
    SECTIONS.forEach((s) => {
      if (s.divider) nav.appendChild(divider(s.label));
      else nav.appendChild(chip(s.id, s.icon || "dot", s.name));
    });
    nav.appendChild(divider("Més"));
    nav.appendChild(chip("__chiri", "video", "El Chiringuito"));
    nav.appendChild(chip("__radio", "radio", "Ràdio"));
    nav.appendChild(chip("__voces", "chat", "Veus"));
    nav.appendChild(chip("__favs", "heart", "Desades"));
  }

  function divider(label) {
    const d = document.createElement("span");
    d.className = "nav-divider";
    d.textContent = label || "";
    return d;
  }

  function chip(id, iconName, name) {
    const b = document.createElement("button");
    b.className = "shelf-chip";
    b.dataset.id = id;
    b.innerHTML = `${icon(iconName)}<span>${esc(name)}</span>`;
    b.addEventListener("click", () => selectView(id));
    return b;
  }

  function selectView(id) {
    view = id;
    sourceFilter = "";
    document.querySelectorAll(".shelf-chip").forEach((c) => c.classList.toggle("active", c.dataset.id === id));
    window.scrollTo({ top: 0, behavior: "smooth" });

    const titles = { __radio: "Ràdio culer", __voces: "Veus fiables", __favs: "Desades", __chiri: "El Chiringuito" };
    const sec = SECTIONS.find((s) => s.id === id);
    $("section-title").textContent = titles[id] || (sec ? sec.name : "Noticias");

    showView(id);

    if (id === "__chiri") { renderChiri(); return; }
    if (id === "__radio") { renderRadio(); return; }
    if (id === "__voces") { renderVoices(); return; }
    if (id === "__favs") { renderNews(favsSorted()); return; }

    // Secció de notícies
    showSkeletons();
    setStatus("Carregant les últimes notícies…");
    loadSection(sec).then((items) => {
      if (view !== id) return;
      renderNews(items);
    }).catch((err) => {
      console.error(err);
      if (view !== id) return;
      showEmpty("No s'ha pogut connectar per descarregar les notícies. Prem per tornar-ho a provar.");
    });
  }

  function showView(id) {
    const special = (id === "__radio" || id === "__voces" || id === "__chiri");
    $("news-view").hidden = special;
    $("radio-view").hidden = (id !== "__radio");
    $("voces-view").hidden = (id !== "__voces");
    $("chiri-view").hidden = (id !== "__chiri");
    $("empty").hidden = true;
  }

  /* ============================================================
     DATOS — diarios (pool) + Google por sección
     ============================================================ */
  function loadPool() {
    if (pool && (Date.now() - poolTime) < CACHE_MS) return Promise.resolve(pool);
    if (poolPromise) return poolPromise;

    // Caché en disco
    const cached = safeParse(localStorage.getItem("barca_pool"));
    if (cached && (Date.now() - cached.time) < CACHE_MS && cached.items && cached.items.length) {
      pool = cached.items; poolTime = cached.time;
      buildTicker(pool);
      return Promise.resolve(pool);
    }

    poolPromise = Promise.all(SOURCES.map((src) =>
      fetchFeed(src.url ? { url: src.url } : { q: src.q }, src.name)
        .then((items) => filterItems(items, src.filter))
        .catch(() => [])
    )).then((lists) => {
      let merged = dedupe([].concat.apply([], lists));
      merged = filterRecent(merged);
      merged.sort((a, b) => b.date - a.date);
      pool = merged; poolTime = Date.now();
      try { localStorage.setItem("barca_pool", JSON.stringify({ time: poolTime, items: pool.slice(0, 120) })); } catch (e) {}
      buildTicker(pool);
      poolPromise = null;
      return pool;
    }).catch((e) => { poolPromise = null; throw e; });

    return poolPromise;
  }

  function loadSection(sec) {
    if (!sec) return loadPool();
    return loadPool().then((all) => {
      // Base: si filtra por palabras, parte de los diarios; si tiene feeds/query
      // propios (ramas como bàsquet), parte de vacío; si no, toda la portada.
      let base = sec.match ? all.filter((it) => matchesAny(it, sec.match))
        : ((sec.feeds || sec.query) ? [] : all.slice());
      return loadExtra(sec).then((extra) => {
        let items = filterRecent(dedupe(base.concat(extra)));
        items.sort((a, b) => b.date - a.date);
        if (sec.boost) items = boostItems(items, sec.boost);
        return items;
      }).catch(() => { base.sort((a, b) => b.date - a.date); return base; });
    });
  }

  // Extras de una sección: Google Noticias + feeds propios (con caché).
  function loadExtra(sec) {
    if (!sec.query && !(sec.feeds && sec.feeds.length)) return Promise.resolve([]);
    const c = sectionExtra[sec.id];
    if (c && (Date.now() - c.time) < CACHE_MS) return Promise.resolve(c.items);
    const jobs = [];
    if (sec.query) jobs.push(fetchFeed({ q: sec.query }, null).catch(() => []));
    (sec.feeds || []).forEach((f) => jobs.push(
      fetchFeed({ url: f.url }, f.name)
        .then((items) => filterItems(items, f.filter))
        .catch(() => [])
    ));
    return Promise.all(jobs).then((lists) => {
      const merged = dedupe([].concat.apply([], lists));
      sectionExtra[sec.id] = { time: Date.now(), items: merged };
      return merged;
    });
  }

  /* ---- Filtros (para diarios generalistas) ---- */
  const BARCA_RE = /(bar[çc]a|barcelona|blaugrana|cul[eé]|camp nou|lewandowski|yamal|pedri|raphinha|flick|laporta|ter stegen|cubars|gavi|de jong|kound|olmo|balde|ara[uú]jo|spotify camp)/i;
  const OTHER_SPORTS_RE = /(b[àa]squet|baloncesto|handbol|balonmano|futsal|f[uú]tbol sala|hoquei|hockey|waterpolo|water.?polo|nataci[oó]|tennis|tenis|atletisme|atletismo|voleibol|v[oó]lei|ciclisme|ciclismo|motogp|f[oó]rmula 1)/i;
  function isBarcaItem(it) { return BARCA_RE.test(it.title + " " + (it.snippet || "")); }
  function filterRecent(items) {
    const days = CFG.maxAgeDays || 0;
    if (!days) return items;
    const max = days * 86400000, now = Date.now();
    return items.filter((it) => it.date && (now - it.date) <= max);
  }
  function isFootballItem(it) { return isBarcaItem(it) && !OTHER_SPORTS_RE.test(it.title + " " + (it.snippet || "")); }
  // mode: false=sin filtro · "barca"/true=Barça (cualquier deporte) · "futbol"=Barça y fútbol
  function filterItems(items, mode) {
    if (!mode) return items;
    if (mode === "futbol") return items.filter(isFootballItem);
    return items.filter(isBarcaItem);
  }
  function matchesAny(it, words) {
    const hay = (it.title + " " + (it.snippet || "")).toLowerCase();
    return words.some((w) => hay.indexOf(w) !== -1);
  }

  // Sube al principio las noticias que contienen ciertas palabras
  // (p. ej. España en el Mundial), conservando el orden por fecha.
  function boostItems(items, words) {
    const hit = [], rest = [];
    items.forEach((it) => { (matchesAny(it, words) ? hit : rest).push(it); });
    return hit.concat(rest);
  }

  // Reparte la lista (ya ordenada por fecha) evitando rachas largas del
  // mismo diario, para que ninguno inunde la portada. Mantiene el orden
  // casi cronológico pero da variedad de fuentes arriba.
  function spreadSources(items, maxRun) {
    maxRun = maxRun || 2;
    const queue = items.slice(), out = [];
    let lastSrc = null, run = 0;
    while (queue.length) {
      let idx = 0;
      for (let i = 0; i < queue.length; i++) {
        const s = queue[i].source || "";
        if (!(s === lastSrc && run >= maxRun)) { idx = i; break; }
      }
      const it = queue.splice(idx, 1)[0];
      if ((it.source || "") === lastSrc) run++; else { lastSrc = it.source || ""; run = 1; }
      out.push(it);
    }
    return out;
  }

  /* ============================================================
     FETCH (servidor local -> proxies)
     ============================================================ */
  const PROXIES = [
    (u) => ({ url: "https://api.allorigins.win/get?url=" + encodeURIComponent(u), type: "json" }),
    (u) => ({ url: "https://api.allorigins.win/raw?url=" + encodeURIComponent(u), type: "text" }),
    (u) => ({ url: "https://api.codetabs.com/v1/proxy/?quest=" + encodeURIComponent(u), type: "text" }),
    (u) => ({ url: "https://corsproxy.io/?url=" + encodeURIComponent(u), type: "text" })
  ];

  // Construye la lista de orígenes a probar (servidor local + proxies).
  function feedTries(spec) {
    const targetUrl = spec.url || googleNewsUrl(spec.q);
    const tries = [];
    if (location.protocol === "http:" || location.protocol === "https:") {
      const api = spec.url
        ? "/api/feed?url=" + encodeURIComponent(spec.url)
        : "/api/feed?q=" + encodeURIComponent(spec.q) + "&lang=" + (CFG.lang || "es") + "&region=" + (CFG.region || "ES");
      tries.push({ url: api, type: "text" });
    }
    PROXIES.forEach((m) => tries.push(m(targetUrl)));
    return tries;
  }

  // spec = { url } (feed directo) o { q } (Google Noticias)
  function fetchFeed(spec, defaultSource) {
    const attempts = feedTries(spec).map(({ url, type }) =>
      fetchText(url, type, 15000).then((xml) => {
        const items = parseRss(xml, defaultSource);
        if (!items.length) throw new Error("sin noticias");
        return items;
      })
    );
    return firstSuccess(attempts);
  }

  // Vídeos del canal de YouTube (RSS Atom con <entry><yt:videoId>).
  function fetchYouTube(channelId) {
    const url = "https://www.youtube.com/feeds/videos.xml?channel_id=" + channelId;
    const attempts = feedTries({ url }).map(({ url, type }) =>
      fetchText(url, type, 15000).then((xml) => {
        const vids = parseYouTube(xml);
        if (!vids.length) throw new Error("sin vídeos");
        return vids;
      })
    );
    return firstSuccess(attempts);
  }

  function parseYouTube(xml) {
    const out = [];
    if (!xml) return out;
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    const entries = doc.getElementsByTagName("entry");
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      let id = childText(e, "yt:videoId");
      if (!id) { const t = e.getElementsByTagName("yt:videoId")[0]; id = t ? t.textContent.trim() : ""; }
      if (!id) continue;
      const title = childText(e, "title");
      const pub = childText(e, "published") || childText(e, "updated");
      out.push({
        id: id,
        title: (title || "").replace(/\s+/g, " ").trim(),
        date: parseDate(pub),
        thumb: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"
      });
    }
    return out;
  }

  function firstSuccess(promises) {
    return new Promise((resolve, reject) => {
      let pending = promises.length, lastErr;
      if (!pending) { reject(new Error("vacío")); return; }
      promises.forEach((p) => Promise.resolve(p).then(resolve, (e) => {
        lastErr = e; if (--pending === 0) reject(lastErr);
      }));
    });
  }

  function fetchText(url, type, ms) {
    return new Promise((resolve, reject) => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), ms);
      fetch(url, { signal: ctrl.signal }).then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      }).then((txt) => {
        clearTimeout(t);
        if (type === "json") { try { resolve(JSON.parse(txt).contents || ""); } catch (e) { reject(e); } }
        else resolve(txt);
      }).catch((e) => { clearTimeout(t); reject(e); });
    });
  }

  function googleNewsUrl(q) {
    const lang = CFG.lang || "es", region = CFG.region || "ES";
    return "https://news.google.com/rss/search?q=" + encodeURIComponent(q) +
      "&hl=" + lang + "&gl=" + region + "&ceid=" + encodeURIComponent(region + ":" + lang);
  }

  /* ============================================================
     PARSEO RSS (con imágenes)
     ============================================================ */
  function parseRss(xmlText, defaultSource) {
    const out = [];
    if (!xmlText) return out;
    const doc = new DOMParser().parseFromString(xmlText, "text/xml");
    const items = doc.getElementsByTagName("item");

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let title = childText(it, "title");
      let link = childText(it, "link") || childText(it, "guid");
      if (!title || !link) continue;

      // Fuente: <source> (Google) o el nombre del diario
      let source = childText(it, "source") || defaultSource || "";
      if (childText(it, "source")) {
        // En Google el título acaba en " - Medio"
        const idx = title.lastIndexOf(" - ");
        if (idx > 25) title = title.slice(0, idx).trim();
      }

      const pub = childText(it, "pubDate") || childText(it, "dc:date") || childText(it, "published");
      let snippet = stripHtml(childText(it, "description") || childTextNS(it, "content:encoded"));
      if (snippet) {
        const lc = snippet.toLowerCase();
        if (lc.startsWith(title.toLowerCase().slice(0, 28)) || snippet.length < 45) snippet = "";
        else if (snippet.length > 240) snippet = snippet.slice(0, 237).trim() + "…";
      }

      out.push({
        title: title.replace(/\s+/g, " ").trim(),
        link,
        source: source || "Fuente",
        image: extractImage(it),
        date: parseDate(pub),
        snippet
      });
    }
    return dedupe(out);
  }

  function extractImage(item) {
    let best = "", bestW = -1;
    for (let i = 0; i < item.children.length; i++) {
      const c = item.children[i];
      const n = c.nodeName;
      if (n === "media:content" || n === "media:thumbnail") {
        const u = c.getAttribute("url"); if (!u) continue;
        const med = c.getAttribute("medium") || "";
        const type = c.getAttribute("type") || "";
        const w = parseInt(c.getAttribute("width") || "0", 10);
        if (med === "image" || /image/.test(type) || /\.(jpe?g|png|webp|avif)/i.test(u)) {
          if (w > bestW) { bestW = w; best = u; }
        }
      } else if (n === "enclosure") {
        const u = c.getAttribute("url"); const t = c.getAttribute("type") || "";
        if (u && (/image/.test(t) || /\.(jpe?g|png|webp|avif)/i.test(u)) && bestW < 0) best = u;
      }
    }
    if (best) return best;
    const html = (childText(item, "description") || "") + " " + childTextNS(item, "content:encoded");
    const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (m && !/imrworldwide|cgi-bin|doubleclick|pixel|\/1x1|\.gif(\?|$)/i.test(m[1])) return m[1];
    return "";
  }

  /* ============================================================
     CINTA D'ÚLTIMA HORA (ticker)
     ============================================================ */
  function buildTicker(items) {
    if (!CFG.tickerEnabled) return;
    const t = $("ticker"), track = $("ticker-track");
    if (!t || !track) return;
    const list = (items || []).slice(0, 14);
    if (!list.length) { t.hidden = true; return; }
    const make = () => list.map((it) =>
      `<a class="ticker-item" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer"><span class="ticker-dot">●</span>${esc(it.title)}</a>`
    ).join("");
    track.innerHTML = make() + make();
    track.style.animationDuration = Math.max(36, list.length * 5) + "s";
    t.hidden = false;
  }

  /* ============================================================
     WIDGET DE PARTITS (TheSportsDB)
     ============================================================ */
  function loadMatchWidget() {
    const cfg = CFG.matchWidget || {};
    const box = $("match-widget");
    if (!box || !cfg.enabled || !cfg.teamId) return;
    const base = "https://www.thesportsdb.com/api/v1/json/3/";
    Promise.all([
      fetchJson(base + "eventsnext.php?id=" + cfg.teamId, 9000).catch(() => null),
      fetchJson(base + "eventslast.php?id=" + cfg.teamId, 9000).catch(() => null)
    ]).then(([nx, ls]) => {
      const next = (nx && nx.events) ? nx.events[0] : null;
      const lastArr = ls && (ls.results || ls.events);
      const last = lastArr ? lastArr[0] : null;
      if (!next && !last) { box.hidden = true; return; }
      box.innerHTML = matchWidgetHtml(next, last);
      box.hidden = false;
    }).catch(() => { box.hidden = true; });
  }

  function matchWidgetHtml(next, last) {
    let h = '<div class="mw-head"><span class="mw-icon">⚽</span>Partits</div>';
    if (next) {
      const ts = matchTs(next);
      h += `<div class="mw-sec">
        <span class="mw-tag">Pròxim partit</span>
        <div class="mw-teams">${esc(shortTeam(next.strHomeTeam))} <span class="mw-vs">–</span> ${esc(shortTeam(next.strAwayTeam))}</div>
        <div class="mw-meta">${esc(next.strLeague || "")}</div>
        ${ts ? `<div class="mw-meta">${fmtMatchDate(ts)}</div>` : ""}
        ${ts ? `<div class="mw-count" data-ts="${ts}">${countdownText(ts)}</div>` : ""}
      </div>`;
    }
    if (last) {
      const hs = last.intHomeScore, as = last.intAwayScore;
      const score = (hs != null && hs !== "") ? `${hs}<span class="mw-vs"> – </span>${as}` : "–";
      h += `<div class="mw-sec mw-last">
        <span class="mw-tag">Últim resultat</span>
        <div class="mw-teams">${esc(shortTeam(last.strHomeTeam))} <strong class="mw-score">${score}</strong> ${esc(shortTeam(last.strAwayTeam))}</div>
        <div class="mw-meta">${esc(last.strLeague || "")}${last.dateEvent ? " · " + fmtDay(last.dateEvent) : ""}</div>
      </div>`;
    }
    if (!next) h += `<div class="mw-note">Sense partits programats · pretemporada</div>`;
    return h;
  }

  function shortTeam(n) { return (n || "").replace(/^FC\s+/i, "").replace(/Barcelona/i, "Barça"); }
  function matchTs(ev) {
    let s = ev.strTimestamp || ((ev.dateEvent || "") + "T" + (ev.strTime || "00:00:00"));
    if (!s || s.indexOf("T") === -1) return 0;
    s = s.replace(" ", "T");
    if (!/[Zz]|[+\-]\d\d:?\d\d$/.test(s)) s += "Z";
    const t = Date.parse(s);
    return isNaN(t) ? 0 : t;
  }
  function countdownText(ts) {
    const d = ts - Date.now();
    if (d <= 0) return "En joc o finalitzat";
    const mins = Math.floor(d / 60000), days = Math.floor(mins / 1440),
      hrs = Math.floor((mins % 1440) / 60), m = mins % 60;
    if (days > 0) return "Falten " + days + "d " + hrs + "h";
    if (hrs > 0) return "Falten " + hrs + "h " + m + "min";
    return "Falten " + m + " min";
  }
  function fmtMatchDate(ts) {
    return new Date(ts).toLocaleString("ca-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  function fmtDay(d) {
    const t = Date.parse(d);
    return isNaN(t) ? d : new Date(t).toLocaleDateString("ca-ES", { day: "numeric", month: "short" });
  }
  function fetchJson(url, ms) {
    return new Promise((res, rej) => {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), ms || 9000);
      fetch(url, { signal: c.signal }).then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then((j) => { clearTimeout(t); res(j); }).catch((e) => { clearTimeout(t); rej(e); });
    });
  }

  /* ============================================================
     RENDER — Noticias
     ============================================================ */
  function renderCurrent() {
    if (view === "__radio" || view === "__voces" || view === "__chiri") return;
    if (view === "__favs") { renderNews(favsSorted()); return; }
    const sec = SECTIONS.find((s) => s.id === view);
    loadSection(sec).then((items) => renderNews(items)).catch(() => {});
  }

  let currentItems = [];
  let newsRest = [];          // notícies pendents de mostrar (sense el hero)
  let newsShown = 0;          // quantes se n'han pintat ja
  let newsTotal = 0;          // total (amb hero) per a l'estat
  const PAGE = CFG.pageSize || 21;

  function renderNews(items) {
    showView(view);
    currentItems = items;
    let list = items.slice();
    if (searchTerm) {
      list = list.filter((it) => (it.title + " " + it.source + " " + (it.snippet || "")).toLowerCase().includes(searchTerm));
    }
    buildSourceFilter(list);
    if (sourceFilter) list = list.filter((it) => (it.source || "Altres") === sourceFilter);
    else list = spreadSources(list, CFG.maxRunPerSource || 2);

    const hero = $("hero"), grid = $("grid");
    hero.hidden = true; hero.innerHTML = "";
    grid.innerHTML = "";
    setLoadMore(false);

    if (!list.length) {
      if (view === "__favs") showEmpty("Encara no has desat cap notícia. Prem l'estrella ☆ a qualsevol notícia.");
      else if (searchTerm) showEmpty("No hi ha notícies que coincideixin amb la cerca.");
      else showEmpty("No hi ha notícies per mostrar ara mateix.");
      return;
    }
    $("empty").hidden = true;
    newsTotal = list.length;

    // Hero solo en Portada/Mundial sin búsqueda ni filtro y con imagen
    let rest = list;
    const heroable = (view === "portada" || view === "ultima" || view === "mundial") && !searchTerm && !sourceFilter;
    if (heroable) {
      const fi = list.findIndex((x) => x.image);
      if (fi !== -1) { hero.appendChild(heroCard(list[fi])); hero.hidden = false; rest = list.slice(); rest.splice(fi, 1); }
    }

    newsRest = rest;
    newsShown = 0;
    appendNewsPage();
    updateStatus();
  }

  function appendNewsPage() {
    const grid = $("grid");
    const next = newsRest.slice(newsShown, newsShown + PAGE);
    const frag = document.createDocumentFragment();
    next.forEach((it, i) => frag.appendChild(card(it, i)));
    grid.appendChild(frag);
    newsShown += next.length;
    setLoadMore(newsShown < newsRest.length);
  }

  function updateStatus() {
    if (view === "__favs") setStatus(newsTotal + (newsTotal === 1 ? " notícia desada" : " notícies desades"));
    else setStatus(newsTotal + " notícies · actualitzat " + timeAgo(poolTime || Date.now()));
  }

  let moreObserver = null;
  function setLoadMore(show) {
    const wrap = $("load-more-wrap"), btn = $("load-more");
    if (!wrap || !btn) return;
    wrap.hidden = !show;
    if (show) {
      const remaining = newsRest.length - newsShown;
      btn.textContent = "Veure més notícies (" + remaining + ")";
      if (!moreObserver && "IntersectionObserver" in window) {
        moreObserver = new IntersectionObserver((entries) => {
          if (entries[0].isIntersecting && !$("load-more-wrap").hidden) appendNewsPage();
        }, { rootMargin: "300px" });
        moreObserver.observe(wrap);
      }
    }
  }

  function buildSourceFilter(list) {
    const box = $("source-filter");
    if (!box) return;
    const counts = {};
    list.forEach((it) => { const s = it.source || "Altres"; counts[s] = (counts[s] || 0) + 1; });
    const names = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    if (names.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
    if (sourceFilter && counts[sourceFilter] == null) sourceFilter = "";
    let opts = `<option value="">Tots els diaris · ${list.length}</option>`;
    names.forEach((s) => {
      opts += `<option value="${esc(s)}"${s === sourceFilter ? " selected" : ""}>${esc(s)} · ${counts[s]}</option>`;
    });
    box.innerHTML = `
      <span class="src-filter-ic">${icon("institution")}</span>
      <span class="src-select-wrap">
        <select id="src-select" class="src-select" aria-label="Filtra per diari">${opts}</select>
        <span class="src-caret" aria-hidden="true">▾</span>
      </span>`;
    box.hidden = false;
    $("src-select").addEventListener("change", (e) => {
      sourceFilter = e.target.value;
      renderNews(currentItems);
    });
  }

  const MEDIA_BOX = "position:relative;width:100%;height:0;padding-top:56.25%;overflow:hidden";
  const MEDIA_IMG = "position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;object-position:center";

  function mediaHtml(it, big) {
    const chip = `<span class="src-chip"><img class="src-favi" src="${favicon(it)}" alt="" onerror="this.style.display='none'">${esc(it.source)}</span>`;
    const fill = `<div class="noimg-fill"><img class="ni-crest" src="crest.svg" alt=""><span class="ni-source">${esc(it.source)}</span></div>`;
    const cls = "card-media" + (big ? " big" : "");
    if (it.image) {
      return `<div class="${cls}" style="${MEDIA_BOX}"><img class="card-photo" style="${MEDIA_IMG}" src="${esc(it.image)}" alt="" loading="lazy" decoding="async" onerror="this.closest('.card-media').classList.add('noimg');this.remove();">${fill}${chip}</div>`;
    }
    return `<div class="${cls} noimg" style="${MEDIA_BOX}">${fill}${chip}</div>`;
  }

  function card(it, i) {
    const el = document.createElement("article");
    el.className = "card";
    el.style.animationDelay = Math.min(i * 18, 360) + "ms";
    el.innerHTML = `
      <a class="card-link" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">
        ${mediaHtml(it, false)}
        <div class="card-body">
          <h3 class="card-title">${esc(it.title)}</h3>
          ${it.snippet ? `<p class="card-snippet">${esc(it.snippet)}</p>` : ""}
          <div class="card-meta">
            <span class="time">${it.date ? timeAgo(it.date) : ""}</span>
            <span class="read">Llegeix <span aria-hidden="true">→</span></span>
          </div>
        </div>
      </a>
      ${favButton(it)}`;
    wireFav(el, it);
    return el;
  }

  function heroCard(it) {
    const el = document.createElement("article");
    el.className = "card hero-card";
    el.innerHTML = `
      <a class="card-link" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">
        ${mediaHtml(it, true)}
        <div class="card-body">
          <span class="hero-tag">Destacat</span>
          <h3 class="card-title">${esc(it.title)}</h3>
          ${it.snippet ? `<p class="card-snippet">${esc(it.snippet)}</p>` : ""}
          <div class="card-meta">
            <span class="time">${it.date ? timeAgo(it.date) : ""}</span>
            <span class="read">Llegeix la notícia <span aria-hidden="true">→</span></span>
          </div>
        </div>
      </a>
      ${favButton(it)}`;
    wireFav(el, it);
    return el;
  }

  function favButton(it) {
    const s = isFav(it);
    return `<button class="fav-btn ${s ? "saved" : ""}" title="Desa" aria-label="Desa">${s ? "★" : "☆"}</button>`;
  }
  function wireFav(el, it) {
    const b = el.querySelector(".fav-btn");
    b.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      toggleFav(it);
      const s = isFav(it);
      b.classList.toggle("saved", s); b.textContent = s ? "★" : "☆";
      if (view === "__favs" && !s) renderNews(favsSorted());
    });
  }

  /* ============================================================
     RENDER — Radio
     ============================================================ */
  function renderRadio() {
    const g = $("radio-grid"); g.innerHTML = ""; setStatus(RADIO.length + " programes");
    RADIO.forEach((r) => {
      const el = document.createElement("div");
      el.className = "radio-card";
      const favi = "https://www.google.com/s2/favicons?sz=64&domain=" + encodeURIComponent(r.site || "");
      el.innerHTML = `
        <div class="radio-head">
          <img class="radio-logo" src="${favi}" alt="" onerror="this.style.visibility='hidden'">
          <div>
            <h3 class="radio-name">${esc(r.name)}</h3>
            <span class="radio-station">${esc(r.station || "")}</span>
          </div>
          ${r.schedule ? `<span class="radio-when">${esc(r.schedule)}</span>` : ""}
        </div>
        <p class="radio-desc">${esc(r.desc || "")}</p>
        <div class="radio-actions"></div>`;
      const actions = el.querySelector(".radio-actions");
      if (r.stream) {
        const playBtn = document.createElement("button");
        playBtn.className = "radio-btn primary";
        playBtn.innerHTML = "▶ Escolta en directe";
        let audio = null;
        playBtn.addEventListener("click", () => {
          if (!audio) {
            audio = new Audio(r.stream);
            audio.play().then(() => { playBtn.innerHTML = "⏸ Pausa"; })
              .catch(() => { window.open(r.link, "_blank"); });
            audio.addEventListener("error", () => window.open(r.link, "_blank"));
          } else if (audio.paused) { audio.play(); playBtn.innerHTML = "⏸ Pausa"; }
          else { audio.pause(); playBtn.innerHTML = "▶ Escolta en directe"; }
        });
        actions.appendChild(playBtn);
      }
      const link = document.createElement("a");
      link.className = "radio-btn" + (r.stream ? "" : " primary");
      link.href = r.link; link.target = "_blank"; link.rel = "noopener noreferrer";
      link.textContent = r.stream ? "Vés al programa →" : "Escolta / vés al programa →";
      actions.appendChild(link);
      g.appendChild(el);
    });
  }

  /* ============================================================
     RENDER — Voces (X / Twitter)
     ============================================================ */
  function renderVoices() {
    const list = $("voces-list"); list.innerHTML = ""; setStatus(VOICES.length + " veus");
    VOICES.forEach((v, i) => {
      const b = document.createElement("button");
      b.className = "voice-row" + (i === 0 ? " active" : "");
      b.innerHTML = `
        <img class="voice-row-av" src="https://unavatar.io/twitter/${esc(v.user)}" alt="" onerror="this.style.visibility='hidden'">
        <span class="voice-row-id"><strong>${esc(v.name)}</strong><span>@${esc(v.user)}</span></span>`;
      b.addEventListener("click", () => {
        document.querySelectorAll(".voice-row").forEach((c) => c.classList.remove("active"));
        b.classList.add("active");
        showTimeline(v);
      });
      list.appendChild(b);
    });
    if (VOICES[0]) showTimeline(VOICES[0]);
  }

  function showTimeline(v) {
    $("voces-embed").innerHTML = xCardHtml(v.user, v.name);
  }

  // Tarjeta de X con el timeline incrustado (iframe directo de X, sin widget).
  function xCardHtml(user, name) {
    const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const avatar = "https://unavatar.io/twitter/" + encodeURIComponent(user);
    const src = "https://syndication.twitter.com/srv/timeline-profile/screen-name/" +
      encodeURIComponent(user) + "?theme=" + theme + "&dnt=true&hideHeader=true&hideBorder=true&showReplies=false";
    return `
      <div class="tl-wrap">
        <div class="voice-head">
          <img class="voice-avatar" src="${avatar}" alt="" onerror="this.style.visibility='hidden'">
          <div class="voice-id"><strong>${esc(name)}</strong><span>@${esc(user)}</span></div>
          <a class="voice-open" href="https://twitter.com/${esc(user)}" target="_blank" rel="noopener noreferrer">Veure a X →</a>
        </div>
        <iframe class="x-frame" src="${src}" loading="lazy" title="Piulades de @${esc(user)}"></iframe>
      </div>`;
  }

  /* ============================================================
     RENDER — El Chiringuito (vídeos de YouTube + piulades de X)
     ============================================================ */
  let chiriCache = null, chiriTime = 0;
  function renderChiri() {
    const cfg = CFG.chiringuito || {};
    const wrap = $("chiri-view");
    const xUser = cfg.xUser || "elchiringuitotv";
    wrap.innerHTML = `
      <div class="chiri-banner">
        <span class="chiri-orb"></span>
        <div class="chiri-banner-txt">
          <span class="chiri-kicker">Vídeos i última hora</span>
          <h3 class="chiri-banner-title">El Chiringuito de Jugones</h3>
          <p class="chiri-banner-sub">Els últims talls del programa, per veure aquí mateix. Per riure una estona, com sempre.</p>
        </div>
      </div>
      <div class="chiri-cols">
        <section class="chiri-main">
          <div id="chiri-videos" class="chiri-videos"></div>
        </section>
        <aside class="chiri-side">
          <h4 class="chiri-side-h">A X</h4>
          ${xCardHtml(xUser, "El Chiringuito")}
        </aside>
      </div>`;

    const grid = $("chiri-videos");
    if (!cfg.enabled || !cfg.channelId) {
      grid.innerHTML = `<p class="chiri-empty">Secció desactivada.</p>`;
      setStatus("");
      return;
    }
    if (chiriCache && (Date.now() - chiriTime) < CACHE_MS) {
      paintChiriVideos(chiriCache); return;
    }
    grid.innerHTML = chiriSkeleton();
    setStatus("Carregant vídeos…");
    fetchYouTube(cfg.channelId).then((vids) => {
      if (view !== "__chiri") return;
      chiriCache = vids; chiriTime = Date.now();
      paintChiriVideos(vids);
    }).catch(() => {
      if (view !== "__chiri") return;
      grid.innerHTML = `<p class="chiri-empty">No s'han pogut carregar els vídeos ara mateix. Torna-ho a provar més tard.</p>`;
      setStatus("");
    });
  }

  function paintChiriVideos(vids) {
    const grid = $("chiri-videos");
    if (!grid) return;
    grid.innerHTML = "";
    setStatus(vids.length + " vídeos");
    vids.forEach((v) => {
      const el = document.createElement("article");
      el.className = "chiri-card";
      el.innerHTML = `
        <button class="chiri-thumb" aria-label="Reprodueix">
          <img src="${esc(v.thumb)}" alt="" loading="lazy" onerror="this.src='https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg'">
          <span class="chiri-scrim"></span>
          <span class="chiri-play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></span>
          ${v.date ? `<span class="chiri-time">${timeAgo(v.date)}</span>` : ""}
        </button>
        <p class="chiri-title">${esc(v.title)}</p>`;
      el.querySelector(".chiri-thumb").addEventListener("click", function () {
        const f = document.createElement("div");
        f.className = "chiri-frame";
        f.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(v.id)}?autoplay=1&rel=0"
          title="${esc(v.title)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
        this.replaceWith(f);
      });
      grid.appendChild(el);
    });
  }

  function chiriSkeleton() {
    let h = "";
    for (let i = 0; i < 6; i++) h += `<div class="chiri-card sk"><div class="chiri-thumb sk-box"></div><div class="chiri-info"><div class="sk-line w90"></div><div class="sk-line w50"></div></div></div>`;
    return h;
  }

  /* ============================================================
     FAVORITOS
     ============================================================ */
  function favsSorted() { return favs.slice().sort((a, b) => b.date - a.date); }
  function isFav(it) { return favs.some((f) => f.link === it.link); }
  function toggleFav(it) {
    if (isFav(it)) favs = favs.filter((f) => f.link !== it.link);
    else favs.unshift({ title: it.title, link: it.link, source: it.source, image: it.image, date: it.date, snippet: it.snippet });
    try { localStorage.setItem(LS_FAVS, JSON.stringify(favs)); } catch (e) {}
  }

  /* ============================================================
     ESTADOS UI
     ============================================================ */
  function showSkeletons() {
    showView(view);
    $("hero").hidden = true; $("hero").innerHTML = "";
    const grid = $("grid"); grid.innerHTML = "";
    const n = window.matchMedia("(max-width: 640px)").matches ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const d = document.createElement("div");
      d.className = "skeleton";
      d.innerHTML = `<div class="sk-img"></div><div class="sk-pad"><div class="sk-line tall w90"></div><div class="sk-line w70"></div><div class="sk-line w50"></div></div>`;
      grid.appendChild(d);
    }
  }
  function showEmpty(msg) {
    $("grid").innerHTML = ""; $("hero").hidden = true;
    $("empty-text").textContent = msg; $("empty").hidden = false; setStatus("");
  }
  function setStatus(t) { $("status-line").textContent = t; }

  /* ============================================================
     UTILIDADES
     ============================================================ */
  function child(item, name) {
    for (let i = 0; i < item.children.length; i++) if (item.children[i].nodeName === name) return item.children[i];
    return null;
  }
  function childText(item, name) { const c = child(item, name); return c ? c.textContent.trim() : ""; }
  function childTextNS(item, name) { const c = child(item, name); return c ? c.textContent : ""; }

  function dedupe(list) {
    const seen = {}; const out = [];
    list.forEach((it) => {
      const k = (it.title || "").toLowerCase().replace(/[^a-z0-9áéíóúñç ]/gi, "").trim().slice(0, 70);
      if (!k) return;
      if (seen[k] != null) {
        const ex = out[seen[k]];
        if (!ex.image && it.image) ex.image = it.image;     // conserva la imagen
        if (!ex.snippet && it.snippet) ex.snippet = it.snippet;
        return;
      }
      seen[k] = out.length; out.push(it);
    });
    return out;
  }

  function stripHtml(html) {
    if (!html) return "";
    const d = document.createElement("div"); d.innerHTML = html;
    return (d.textContent || "").replace(/\s+/g, " ").trim();
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function favicon(it) {
    let d = "";
    try { d = new URL(it.sourceUrl || it.link).hostname.replace(/^www\./, ""); } catch (e) {}
    return "https://www.google.com/s2/favicons?sz=64&domain=" + encodeURIComponent(d);
  }
  function safeParse(s) { try { return JSON.parse(s); } catch (e) { return null; } }

  const MONTHS = { jan:0,gen:0,ene:0,feb:1,mar:2,apr:3,abr:4,may:4,mai:4,jun:5,jul:6,aug:7,ago:7,sep:8,set:8,oct:9,nov:10,dec:11,dic:11,des:11 };
  function parseDate(s) {
    if (!s) return 0;
    let t = Date.parse(s);
    if (!isNaN(t)) return t;
    // Respaldo: "26 Jun 2026 11:15:54 +0200" / "Dj, 26 Jun 2026 ..."
    const m = s.match(/(\d{1,2})\s+([A-Za-zàáéíóúç]{3,})\.?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
      if (mo != null) {
        return Date.UTC(+m[3], mo, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      }
    }
    return 0;
  }

  function timeAgo(ts) {
    if (!ts) return "";
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return "ara mateix";
    if (m < 60) return "fa " + m + " min";
    const h = Math.round(m / 60);
    if (h < 24) return "fa " + h + " h";
    const d = Math.round(h / 24);
    if (d < 7) return "fa " + d + (d === 1 ? " dia" : " dies");
    return new Date(ts).toLocaleDateString("ca-ES", { day: "numeric", month: "short" });
  }

  document.addEventListener("DOMContentLoaded", initLogin);
})();
