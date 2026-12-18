/* Saturday — app logic. Content lives in data.js. Nothing is ever uploaded. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reducedMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ================= state (localStorage) ================= */
  const KEY = "saturday-v1";
  const defaults = () => ({ welcomed: false, picks: {}, surpriseUnlocked: false, walls: [], currentWall: null, sound: false });
  let state = load();
  function load() {
    try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch (e) { return defaults(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
  }

  /* ================= photos (IndexedDB) ================= */
  const DB_NAME = "saturday-photos";
  const STORE = "photos";
  let dbPromise = null;
  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  async function tx(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  const photoPut = (k, blob) => tx("readwrite", (s) => s.put(blob, k));
  const photoGet = (k) => tx("readonly", (s) => s.get(k));
  const photoKeys = () => tx("readonly", (s) => s.getAllKeys());
  const photoClearAll = () => tx("readwrite", (s) => s.clear());
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ================= decorations ================= */
  const BULB_COLOURS = ["#c8302b", "#d9a21b", "#c46a2c"]; // Christmas red, dark yellow, burnt orange
  const SVGNS = "http://www.w3.org/2000/svg";

  function lightsSVG(width, height = 54) {
    const W = Math.max(240, Math.round(width));
    const n = Math.max(3, Math.round(W / 92));
    const seg = W / n;
    const top = 4, sag = 16;
    let d = `M0,${top} `;
    const bulbs = [];
    let k = 0;
    for (let i = 0; i < n; i++) {
      const x0 = i * seg, xc = x0 + seg / 2, x1 = x0 + seg;
      d += `Q${xc.toFixed(1)},${top + sag * 2} ${x1.toFixed(1)},${top} `;
      [0.22, 0.5, 0.78].forEach((t) => {
        const x = x0 + seg * t;
        const y = top + 2 * (1 - t) * t * sag * 2;
        const slope = (1 - 2 * t) * sag * 4 / seg; // dy/dx of the wire
        const tilt = Math.atan(slope) * 57.3 * 0.6;
        bulbs.push({ x, y, tilt, c: BULB_COLOURS[k % 3], i: k });
        k++;
      });
    }
    let g = "";
    bulbs.forEach((b) => {
      const dur = (2.2 + ((b.i * 37) % 17) / 10).toFixed(2);
      const delay = (-((b.i * 53) % 29) / 10).toFixed(2);
      g += `<g transform="translate(${b.x.toFixed(1)},${b.y.toFixed(1)}) rotate(${b.tilt.toFixed(1)})" style="--dur:${dur}s;--delay:${delay}s">` +
        `<circle class="bulb-halo" cx="0" cy="13" r="11" fill="${b.c}" opacity="0.4"/>` +
        `<rect x="-3.2" y="0" width="6.4" height="5.5" rx="1.2" fill="#5a4030"/>` +
        `<path class="bulb-glass" d="M0,4.5 C5.6,4.5 6.4,12 5,16 C4,19 1.6,21 0,21 C-1.6,21 -4,19 -5,16 C-6.4,12 -5.6,4.5 0,4.5 Z" fill="${b.c}"/>` +
        `<ellipse cx="-1.8" cy="10" rx="1.3" ry="2.8" fill="#fff" opacity="0.55"/>` +
        `</g>`;
    });
    return `<svg xmlns="${SVGNS}" viewBox="0 0 ${W} ${height}" preserveAspectRatio="xMidYMin meet">` +
      `<path d="${d}" fill="none" stroke="#5a4030" stroke-width="1.6" stroke-linecap="round"/>${g}</svg>`;
  }

  function sparkleSVG() {
    return `<svg xmlns="${SVGNS}" viewBox="0 0 24 24"><path fill="currentColor" d="M12 0 C13 7 17 11 24 12 C17 13 13 17 12 24 C11 17 7 13 0 12 C7 11 11 7 12 0 Z"/></svg>`;
  }

  function renderTopLights() {
    $("#lights").innerHTML = lightsSVG(window.innerWidth, 58);
  }

  function renderBgSparkles() {
    const spots = [[6, 16, 12], [90, 22, 10], [94, 48, 14], [4, 58, 9], [88, 78, 11], [10, 88, 13], [50, 96, 8], [70, 9, 8]];
    $("#bg-sparkles").innerHTML = spots.map(([x, y, s], i) =>
      `<span class="spark" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;--dur:${2.6 + (i % 3) * 0.7}s;--delay:${-i * 0.6}s">${sparkleSVG()}</span>`
    ).join("");
  }

  /* ================= modal ================= */
  let currentModal = null;
  function openModal(html, { dismissable = true } = {}) {
    closeModal(true);
    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    if (dismissable) back.addEventListener("click", (e) => { if (e.target === back) closeModal(); });
    $("#modal-root").appendChild(back);
    currentModal = back;
    return back.firstElementChild;
  }
  function closeModal(instant) {
    const m = currentModal;
    if (!m) return;
    currentModal = null;
    if (instant) { m.remove(); return; }
    m.classList.add("closing");
    setTimeout(() => m.remove(), 200);
  }
  function confirmBox(title, text, yes = "Yes", no = "Cancel") {
    return new Promise((resolve) => {
      const el = openModal(
        `<h2>${esc(title)}</h2><p>${esc(text)}</p>` +
        `<button class="btn btn-primary" data-yes type="button">${esc(yes)}</button>` +
        `<button class="btn btn-ghost" data-no type="button">${esc(no)}</button>`
      );
      el.querySelector("[data-yes]").onclick = () => { closeModal(); resolve(true); };
      el.querySelector("[data-no]").onclick = () => { closeModal(); resolve(false); };
      el.parentElement.addEventListener("click", (e) => { if (e.target === el.parentElement) resolve(false); });
    });
  }

  /* ================= helpers ================= */
  function mapUrl(q) {
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }
  function optionMapQuery(o) {
    if (o.map) return o.map;
    const street = String(o.address || "").replace(/,?\s*\d+(st|nd|rd|th)(\/\d+(st|nd|rd|th))?\s*$/i, "").trim();
    return [o.name, street, "Paris"].filter(Boolean).join(", ");
  }
  function findOption(cat, id) {
    const c = CATEGORIES[cat];
    return c && c.options.find((o) => o.id === id);
  }
  function colourHex(name) {
    const c = COLOURS.find((x) => x.name === name);
    return c ? c.hex : "#3a2a2a";
  }
  const isLight = (name) => name === "White" || name === "Yellow";

  /* ================= router ================= */
  const screens = ["welcome", "timeline", "category", "pictures"];
  function show(name) {
    screens.forEach((s) => $("#screen-" + s).classList.toggle("active", s === name));
    window.scrollTo(0, 0);
  }
  let flashNext = null;
  function route() {
    closeModal(true);
    if (!state.welcomed) { show("welcome"); startWelcome(); return; }
    const h = location.hash.replace(/^#/, "") || "/";
    const m = h.match(/^\/cat\/([\w-]+)$/);
    if (m && CATEGORIES[m[1]]) { renderCategory(m[1]); show("category"); return; }
    if (h === "/pictures") { renderPictures(); show("pictures"); return; }
    renderTimeline(); show("timeline");
  }
  function go(hash) {
    if (location.hash === hash) route(); else location.hash = hash;
  }

  /* ================= 1. welcome ================= */
  let welcomeStarted = false;
  function startWelcome() {
    const box = $("#welcome-lines");
    const btn = $("#welcome-go");
    if (welcomeStarted) return;
    welcomeStarted = true;
    box.innerHTML = WELCOME_LINES.map((l, i) =>
      `<p class="${i === WELCOME_LINES.length - 1 ? "last" : ""}">${esc(l)}</p>`).join("");
    const ps = $$("p", box);
    const step = reducedMotion ? 80 : 1100;
    ps.forEach((p, i) => setTimeout(() => p.classList.add("in"), 500 + i * step));
    setTimeout(() => btn.classList.add("in"), 500 + ps.length * step + 200);
  }
  $("#welcome-go").addEventListener("click", () => {
    const btn = $("#welcome-go");
    btn.disabled = true;
    state.welcomed = true; save();
    // the bouquet plays on top, then fades to reveal "Our day"
    if (typeof playBloom === "function") playBloom(() => go("#/"));
    else go("#/");
  });

  /* ================= 2. timeline ================= */
  function renderTimeline() {
    $("#date-label").textContent = DATE_LABEL;
    const grid = $("#timeline");
    const tile = (cls, key, inner, tag = "a", href = "") =>
      `<li class="tile ${cls}" data-key="${key}">` +
      (tag === "a" ? `<a class="tile-card" href="${href}">${inner}</a>` : `<button class="tile-card" type="button">${inner}</button>`) +
      `</li>`;
    const head = (emoji, time, title) =>
      `<span class="tile-emoji">${emoji}</span><span class="tl-time">${esc(time)}</span><span class="tl-title">${esc(title)}</span>`;

    grid.innerHTML = TIMELINE.map((item) => {
      if (item.type === "pick") {
        const c = CATEGORIES[item.category];
        const pick = findOption(item.category, state.picks[item.category]);
        const body = pick
          ? `<span class="tl-pick">${esc(pick.name)}</span><small class="tl-small">tap to change</small>` +
            (pick.status === "avoid" ? `<span class="tl-warn">Not today, choose again?</span>` : "")
          : `<span class="tl-choose">Choose →</span>`;
        return tile(pick ? "filled" : "", item.category, head(c.emoji, c.time, c.title) + body, "a", `#/cat/${item.category}`);
      }
      if (item.type === "louvre") {
        const body = item.hint ? `<span class="tl-choose">${esc(item.hint)}</span>` : "";
        return tile("louvre", "louvre", head(item.emoji, item.time, item.title) + body, "button");
      }
      if (item.type === "fixed" || item.type === "done") {
        return `<li class="tile static"><div class="tile-card">${head(item.emoji, item.time, item.title)}` +
          (item.badge ? `<span class="badge">${esc(item.badge)}</span>` : "") + `</div></li>`;
      }
      if (item.type === "pictures") {
        const wall = state.walls.find((w) => w.id === state.currentWall) || state.walls[state.walls.length - 1];
        const body = wall
          ? `<span class="tl-pick"><span class="swatch" style="background:${colourHex(wall.colour)}"></span>${esc(wall.colour)}</span><small class="tl-small">open our wall</small>`
          : `<span class="tl-choose">Choose →</span>`;
        return tile(wall ? "filled" : "", "pictures", head(item.emoji, item.time, item.title) + body, "a", "#/pictures");
      }
      if (item.type === "surprise") {
        if (state.surpriseUnlocked) {
          return `<li class="tile surprise unlocked filled" id="tl-surprise"><div class="tile-card">
            <span class="tile-emoji">🎷</span><span class="tl-time">${esc(item.time)} · Surprise</span>
            <span class="reveal-name">${esc(SURPRISE.name)}</span>
            <span class="reveal-text">${esc(SURPRISE.text)}</span>
            <span class="reveal-addr">📍 ${esc(SURPRISE.address)}</span>
            <a class="map-link" href="${mapUrl(SURPRISE.map || SURPRISE.name + ", " + SURPRISE.address)}" target="_blank" rel="noopener">Map ↗</a></div></li>`;
        }
        return `<li class="tile surprise" id="tl-surprise"><button class="tile-card" type="button" id="surprise-btn">
          <span class="padlock">🔒</span><span class="tl-time">${esc(item.time)}</span><span class="tl-title">Surprise</span>
          <span class="lock-text">locked until later… got the code?</span></button></li>`;
      }
      return "";
    }).join("");

    const sb = $("#surprise-btn");
    if (sb) sb.addEventListener("click", openSurprise);
    const lv = grid.querySelector('.louvre .tile-card');
    if (lv) lv.addEventListener("click", () => {
      showBooked(TIMELINE.find((t) => t.type === "louvre"));
    });

    if (flashNext) {
      const el = grid.querySelector(`[data-key="${flashNext}"]`);
      if (el) { el.classList.add("flash"); setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 80); }
      flashNext = null;
    }
  }

  /* Louvre tap: a little card pops up in the middle of the screen */
  function showBooked(item) {
    const el = openModal(
      `<div class="booked-pop"><div class="booked-emoji">🖼️</div>
        <h2>${esc((item && item.popup) || "Booked already")} ✓</h2>
        <p class="hand" style="font-size:22px;margin:0">${esc((item && item.title) || "Louvre")} · ${esc((item && item.time) || "")}</p></div>`
    );
    el.classList.add("booked-modal");
    el.addEventListener("click", () => closeModal());
    if (navigator.vibrate) navigator.vibrate(20);
    clearTimeout(showBooked.t);
    showBooked.t = setTimeout(() => { if (currentModal && currentModal.contains(el)) closeModal(); }, 2600);
  }

  /* hidden reset: long-press the title for 3s */
  (function setupReset() {
    const t = $("#tl-title");
    let timer = null;
    const cancel = () => { clearTimeout(timer); timer = null; t.classList.remove("pressing"); };
    t.addEventListener("pointerdown", () => {
      cancel();
      t.classList.add("pressing");
      timer = setTimeout(async () => {
        cancel();
        if (navigator.vibrate) navigator.vibrate(30);
        const ok = await confirmBox("Reset everything?", "This wipes all picks, photos, walls and the unlocked surprise on this phone.", "Wipe it all", "Keep everything");
        if (!ok) return;
        try { await photoClearAll(); } catch (e) {}
        localStorage.removeItem(KEY);
        location.hash = "";
        location.reload();
      }, 3000);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => t.addEventListener(ev, cancel));
    t.addEventListener("contextmenu", (e) => e.preventDefault());
  })();

  /* ================= surprise ================= */
  function openSurprise() {
    const el = openModal(
      `<div class="modal-lock">🔒</div><h2>The surprise</h2>
       <p class="hand" style="font-size:22px;margin-bottom:14px">I'll give you the code when it's time.</p>
       <form id="code-form" autocomplete="off">
         <input id="code-input" class="code-input" type="text" inputmode="${/^\d+$/.test(String(SURPRISE.code)) ? "numeric" : "text"}" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="code" aria-label="Code">
         <p class="code-err" id="code-err"></p>
         <button class="btn btn-primary" type="submit">Unlock</button>
       </form>`
    );
    const input = $("#code-input", el);
    setTimeout(() => input.focus(), 250);
    $("#code-form", el).addEventListener("submit", (e) => {
      e.preventDefault();
      const guess = input.value.trim().toLowerCase();
      if (guess && guess === String(SURPRISE.code).trim().toLowerCase()) {
        input.blur();
        closeModal();
        unlockSurprise();
      } else {
        $("#code-err", el).textContent = "Not yet 😉";
        el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake");
        if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
        input.select();
      }
    });
  }
  async function unlockSurprise() {
    state.surpriseUnlocked = true; save();
    const li = $("#tl-surprise");
    const pad = li && li.querySelector(".padlock");
    if (pad) {
      pad.textContent = "🔓";
      pad.style.transition = "transform .5s cubic-bezier(.2,1.6,.4,1)";
      pad.style.transform = "scale(1.5) rotate(-12deg)";
    }
    document.body.classList.add("party");
    confetti();
    await sleep(700);
    renderTimeline();
    const fresh = $("#tl-surprise");
    if (fresh) { fresh.classList.add("just-unlocked"); fresh.scrollIntoView({ block: "center", behavior: "smooth" }); }
    setTimeout(() => document.body.classList.remove("party"), 3200);
  }

  /* simple confetti */
  function confetti() {
    if (reducedMotion) return;
    const cv = $("#confetti");
    const ctx = cv.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = ["#c8302b", "#d9a21b", "#c46a2c", "#8b5a3c", "#fff4dc", "#e2b866"];
    const parts = Array.from({ length: 160 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * 60,
      y: H * 0.55,
      vx: (Math.random() - 0.5) * 13,
      vy: -Math.random() * 15 - 6,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 6,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      c: cols[(Math.random() * cols.length) | 0],
      star: Math.random() < 0.25,
    }));
    const start = performance.now();
    (function frame(now) {
      const t = now - start;
      ctx.clearRect(0, 0, W, H);
      parts.forEach((p) => {
        p.vy += 0.38; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t / 3200);
        ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        if (p.star) { ctx.font = "14px serif"; ctx.fillText("✦", -6, 6); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (t < 3300) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    })(start);
  }

  /* ================= 3. category ================= */
  let currentCat = null;
  function renderCategory(key) {
    currentCat = key;
    const c = CATEGORIES[key];
    $("#cat-time").textContent = c.time;
    $("#cat-title").textContent = c.title;
    $("#cat-intro").textContent = c.intro || "";
    const chosen = state.picks[key];
    if (key !== lastCatKey) { currentStyle = "all"; lastCatKey = key; }

    // sub-categories (e.g. lunch by food style)
    const tabs = $("#cat-tabs");
    const styles = (c.styles || []).filter((s) => c.options.some((o) => o.style === s));
    if (styles.length) {
      tabs.hidden = false;
      tabs.innerHTML = ["all"].concat(styles).map((s) =>
        `<button type="button" class="style-tab ${s === currentStyle ? "on" : ""}" data-style="${esc(s)}">${s === "all" ? "All" : esc(cap(s))}</button>`).join("");
    } else {
      tabs.hidden = true; tabs.innerHTML = "";
    }

    const card = (o, i) => {
      const avoid = o.status === "avoid";
      const isChosen = chosen === o.id;
      return `<article class="card ${avoid ? "avoid" : ""} ${isChosen ? "chosen" : ""}" style="animation-delay:${i * 50}ms">
        <div class="card-top"><h3>${esc(o.name)}</h3><span class="tag tag-${esc(o.mood)}">${esc(o.mood)}</span></div>
        <p class="desc">${esc(o.desc)}</p>
        <p class="area">📍 ${esc(o.address)}${o.price ? ` <span class="price">${esc(o.price)}</span>` : ""}</p>
        ${o.backup ? `<p class="planb">Plan B: ${esc(o.backup)}</p>` : ""}
        ${avoid ? `<p class="avoid-note">Not today (protests nearby)</p>` : ""}
        <div class="card-actions">
          <a class="map-link" href="${mapUrl(optionMapQuery(o))}" target="_blank" rel="noopener">Map ↗</a>
          <button class="btn btn-primary choose-btn" type="button" data-id="${esc(o.id)}" ${avoid ? "disabled" : ""}>
            ${avoid ? "Unavailable" : isChosen ? "Chosen ✓" : "Choose this"}</button>
        </div></article>`;
    };

    let html;
    if (styles.length && currentStyle === "all") {
      let i = 0;
      html = styles.map((s) =>
        `<h2 class="style-head">${esc(cap(s))}</h2>` +
        c.options.filter((o) => o.style === s).map((o) => card(o, i++)).join("")).join("");
      const rest = c.options.filter((o) => !styles.includes(o.style));
      if (rest.length) html += rest.map((o) => card(o, i++)).join("");
    } else if (styles.length) {
      html = c.options.filter((o) => o.style === currentStyle).map(card).join("");
    } else {
      html = c.options.map(card).join("");
    }
    $("#cat-list").innerHTML = html;
    $("#cat-clear").hidden = !chosen;
  }
  let currentStyle = "all";
  let lastCatKey = null;
  const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  $("#cat-tabs").addEventListener("click", (e) => {
    const b = e.target.closest(".style-tab");
    if (!b) return;
    currentStyle = b.dataset.style;
    const x = window.scrollY;
    renderCategory(currentCat);
    const on = $("#cat-tabs .on");
    if (on) $("#cat-tabs").scrollTo({ left: on.offsetLeft - 40, behavior: "smooth" });
    window.scrollTo(0, Math.min(x, $("#cat-tabs").offsetTop - 80));
  });
  $("#cat-list").addEventListener("click", (e) => {
    const b = e.target.closest(".choose-btn");
    if (!b || b.disabled) return;
    const o = findOption(currentCat, b.dataset.id);
    if (!o || o.status === "avoid") return;
    state.picks[currentCat] = o.id; save();
    b.textContent = "Chosen ✓";
    b.closest(".card").classList.add("chosen");
    flashNext = currentCat;
    setTimeout(() => go("#/"), 380);
  });
  $("#cat-clear").addEventListener("click", () => {
    delete state.picks[currentCat]; save();
    renderCategory(currentCat);
  });

  /* ================= 4. pictures ================= */
  const SEG = 360 / COLOURS.length;
  let wheelAngle = 0;
  let spinning = false;

  function buildWheel() {
    const svg = $("#wheel");
    const R = 96;
    const pt = (a, r) => [Math.sin(a * Math.PI / 180) * r, -Math.cos(a * Math.PI / 180) * r];
    let html = `<circle r="99" fill="#fff"/>`;
    COLOURS.forEach((c, i) => {
      const a0 = i * SEG, a1 = (i + 1) * SEG;
      const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R);
      html += `<path d="M0,0 L${x0.toFixed(2)},${y0.toFixed(2)} A${R},${R} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z" fill="${c.hex}" stroke="#fffaf0" stroke-width="1.4"/>`;
      const mid = a0 + SEG / 2;
      const [tx, ty] = pt(mid, 66);
      const txtCol = isLight(c.name) || c.name === "Orange" || c.name === "Pink" || c.name === "Gold" ? "#3a2a2a" : "#fffaf0";
      html += `<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" fill="${txtCol}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${mid > 180 ? mid + 90 : mid - 90} ${tx.toFixed(2)} ${ty.toFixed(2)})">${c.name}</text>`;
    });
    html += `<circle r="${R}" fill="none" stroke="#c69a2b" stroke-width="3.5"/>`;
    for (let i = 0; i < 30; i++) {
      const [x, y] = pt(i * 12 + 6, R + 0.3);
      html += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.6" fill="${i % 2 ? "#fff6d8" : "#f2b632"}"/>`;
    }
    svg.innerHTML = html;
    svg.style.transform = `rotate(${wheelAngle}deg)`;
  }

  let audioCtx = null;
  function tick() {
    if (!state.sound || !audioCtx) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "triangle"; o.frequency.value = 1400;
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.04);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.05);
  }
  function renderSoundToggle() {
    $("#sound-toggle").textContent = state.sound ? "🔊 Sound on" : "🔇 Sound off";
  }
  $("#sound-toggle").addEventListener("click", () => {
    state.sound = !state.sound; save();
    if (state.sound && !audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    renderSoundToggle();
  });

  function spin() {
    if (spinning) return;
    spinning = true;
    $("#wheel-hint").textContent = "spinning…";
    const idx = Math.floor(Math.random() * COLOURS.length);
    const jitter = (Math.random() - 0.5) * SEG * 0.7;
    const targetMod = (360 - (idx * SEG + SEG / 2 + jitter) + 360) % 360;
    const start = wheelAngle;
    const base = start - (start % 360);
    const end = base + 360 * 6 + targetMod;
    const dur = reducedMotion ? 300 : 4200;
    const t0 = performance.now();
    let lastSeg = Math.floor(start / SEG);
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    const wheel = $("#wheel");
    function frame(now) {
      const t = Math.min(1, (now - t0) / dur);
      wheelAngle = start + (end - start) * ease(t);
      wheel.style.transform = `rotate(${wheelAngle}deg)`;
      const s = Math.floor(wheelAngle / SEG);
      if (s !== lastSeg) { lastSeg = s; tick(); }
      if (t < 1) requestAnimationFrame(frame);
      else landed(COLOURS[idx].name);
    }
    requestAnimationFrame(frame);
  }
  async function landed(colour) {
    $("#wheel-hint").innerHTML = `<span style="color:${colourHex(colour)};${colour === "Black" ? "text-shadow:0 0 2px #f6ead8,0 0 14px rgba(255,236,210,.6)" : ""}">${esc(colour)}!</span>`;
    if (navigator.vibrate) navigator.vibrate(25);
    await sleep(900);
    const wall = { id: "w" + Date.now().toString(36), colour, created: new Date().toISOString() };
    state.walls.push(wall);
    state.currentWall = wall.id;
    save();
    $("#wheel-stage").classList.add("fade-out");
    await sleep(600);
    spinning = false;
    renderPictures();
  }
  $("#wheel").addEventListener("click", spin);
  $("#wheel-hub").addEventListener("click", spin);

  function renderPictures() {
    renderSoundToggle();
    const wall = state.walls.find((w) => w.id === state.currentWall);
    const wheelStage = $("#wheel-stage"), wallStage = $("#wall-stage");
    if (!wall) {
      wallStage.hidden = true;
      wheelStage.hidden = false;
      wheelStage.classList.remove("fade-out");
      $("#wheel-hint").textContent = "tap the wheel";
      if (!$("#wheel").firstChild) buildWheel();
      renderPrevWalls(null, $("#wheel-stage"));
      return;
    }
    wheelStage.hidden = true;
    wallStage.hidden = false;
    const word = $("#colour-word");
    word.textContent = wall.colour;
    word.style.color = colourHex(wall.colour);
    word.classList.toggle("light", isLight(wall.colour));
    word.classList.toggle("darkc", wall.colour === "Black");
    buildWall(wall);
    renderPrevWalls(wall.id, $("#prev-walls"));
  }

  /* wall layout: slot ids */
  const LEFT = ["L1", "L2"], RIGHT = ["R1", "R2"];
  const STRIP_A = ["A1", "A2", "A3", "A4"], STRIP_B = ["B1", "B2", "B3", "B4"];
  const PH_ICON = `<svg class="ph-icon" viewBox="0 0 48 36" xmlns="${SVGNS}" aria-hidden="true">
      <circle cx="35" cy="10" r="4.5" fill="#e2a93b"/>
      <path d="M0 36 L0 25 Q10 15 19 22 Q27 13 36 19 Q43 23 48 20 L48 36 Z" fill="#dcc29e"/>
      <path d="M0 36 L0 30 Q12 23 24 29 Q36 24 48 28 L48 36 Z" fill="#c49a6c"/></svg>`;
  const WALL_SPARKS = [[3, 9, 14], [47, 7, 11], [95, 14, 13], [31, 44, 9], [66, 52, 10], [2, 62, 11], [96, 70, 12], [52, 93, 10], [22, 97, 9], [80, 95, 12]];

  let objectUrls = [];
  function frameHTML(slot) {
    return `<div class="ph" data-slot="${slot}">${PH_ICON}</div>`;
  }
  function buildWall(wall) {
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    objectUrls = [];
    const el = $("#wall");
    el.dataset.wall = wall.id;
    const hex = colourHex(wall.colour);
    el.innerHTML =
      `<div class="wall-lights"></div>` +
      WALL_SPARKS.map(([x, y, s]) => `<span class="wall-spark" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px">${sparkleSVG()}</span>`).join("") +
      `<div class="wall-grid">
        <div class="wall-col">
          <div class="polaroid" style="--r:-3deg">${frameHTML(LEFT[0])}</div>
          <div class="polaroid" style="--r:2.5deg">${frameHTML(LEFT[1])}</div>
          <p class="cap">my favourite<br>moments</p>
        </div>
        <div class="wall-col">
          <div class="strips">
            <div class="strip s1" style="--r:-1.5deg">${STRIP_A.map(frameHTML).join("")}</div>
            <div class="strip s2" style="--r:2deg">${STRIP_B.map(frameHTML).join("")}</div>
          </div>
          <p class="cap" style="margin-top:12px"><span style="color:${hex};${isLight(wall.colour) ? "text-shadow:0 0 1px #8b7d6b,0 0 1px #8b7d6b" : ""}">${esc(wall.colour.toLowerCase())}</span> hunt</p>
        </div>
        <div class="wall-col">
          <div class="polaroid" style="--r:3deg">${frameHTML(RIGHT[0])}</div>
          <div class="polaroid" style="--r:-2deg">${frameHTML(RIGHT[1])}</div>
          <p class="cap">us, this<br>Saturday</p>
        </div>
      </div>
      <p class="wall-foot">Paris · 19.12.2026</p>`;
    sizeWallLights();
    $$(".ph", el).forEach((ph) => loadPhoto(wall.id, ph));
  }
  function sizeWallLights() {
    const box = $("#wall .wall-lights");
    if (box) box.innerHTML = lightsSVG($("#wall").clientWidth || 360, 56);
  }
  async function loadPhoto(wallId, ph) {
    try {
      const blob = await photoGet(`${wallId}/${ph.dataset.slot}`);
      if (blob) setPhoto(ph, blob);
    } catch (e) { /* IndexedDB unavailable */ }
  }
  function setPhoto(ph, blob) {
    const url = URL.createObjectURL(blob);
    objectUrls.push(url);
    ph.style.backgroundImage = `url("${url}")`;
    ph.classList.add("filled");
  }

  /* tapping a frame → camera or gallery */
  let pendingSlot = null;
  $("#wall").addEventListener("click", (e) => {
    const ph = e.target.closest(".ph") || (e.target.closest(".polaroid") && e.target.closest(".polaroid").querySelector(".ph"));
    if (!ph) return;
    pendingSlot = { wall: $("#wall").dataset.wall, slot: ph.dataset.slot };
    const filled = ph.classList.contains("filled");
    const el = openModal(
      `<h2>${filled ? "Replace this photo?" : "Add a photo"}</h2>
       <div class="sheet-actions">
         <button class="btn btn-primary" data-src="camera" type="button">📷 Take a photo</button>
         <button class="btn btn-ghost" data-src="gallery" type="button">🖼️ Choose from gallery</button>
         <button class="link-btn" data-src="cancel" type="button" style="margin-top:0">Cancel</button>
       </div>`
    );
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-src]");
      if (!b) return;
      closeModal(true);
      if (b.dataset.src === "camera") $("#file-camera").click();
      else if (b.dataset.src === "gallery") $("#file-gallery").click();
    });
  });
  ["#file-camera", "#file-gallery"].forEach((sel) => {
    $(sel).addEventListener("change", async (e) => {
      const input = e.target;
      const file = input.files && input.files[0];
      input.value = "";
      if (!file || !pendingSlot) return;
      const { wall, slot } = pendingSlot;
      pendingSlot = null;
      const ph = $(`#wall[data-wall="${wall}"] .ph[data-slot="${slot}"]`);
      if (ph) ph.classList.add("loading");
      try {
        const blob = await shrink(file);
        await photoPut(`${wall}/${slot}`, blob);
        if (ph) setPhoto(ph, blob);
      } catch (err) {
        openModal(`<h2>Oops</h2><p>That photo couldn't be saved. Try another one?</p><button class="btn btn-primary" type="button" onclick="this.closest('.modal-backdrop').remove()">OK</button>`);
      } finally {
        if (ph) ph.classList.remove("loading");
      }
    });
  });

  function shrink(file, max = 1600) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement("canvas");
          c.width = Math.round(img.naturalWidth * s);
          c.height = Math.round(img.naturalHeight * s);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((b) => { URL.revokeObjectURL(url); resolve(b || file); }, "image/jpeg", 0.86);
        } catch (e) { URL.revokeObjectURL(url); resolve(file); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  /* previous walls */
  function renderPrevWalls(currentId, host) {
    let box = host.id === "prev-walls" ? host : host.querySelector(".prev-walls");
    if (!box) { box = document.createElement("div"); box.className = "prev-walls"; host.appendChild(box); }
    const others = state.walls.filter((w) => w.id !== currentId);
    if (!others.length) { box.innerHTML = ""; return; }
    box.innerHTML = `<h3>${currentId ? "Our other walls" : "Our walls so far"}</h3><div class="chips">` +
      others.map((w) => `<button class="chip" type="button" data-wall="${w.id}"><span class="swatch" style="background:${colourHex(w.colour)}"></span>${esc(w.colour)} · ${new Date(w.created).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</button>`).join("") +
      `</div>`;
    box.onclick = (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      state.currentWall = c.dataset.wall; save();
      renderPictures();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  }

  $("#wall-respin").addEventListener("click", async () => {
    const ok = await confirmBox("Spin again?", "We'll start a fresh wall with a new colour. This one stays saved, and you can open it again anytime.", "Spin again", "Keep this wall");
    if (!ok) return;
    state.currentWall = null; save();
    renderPictures();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* download the wall as a PNG */
  $("#wall-download").addEventListener("click", async () => {
    const btn = $("#wall-download");
    if (typeof html2canvas !== "function") {
      openModal(`<h2>One moment</h2><p>Still loading, try again in a second.</p><button class="btn btn-primary" type="button" onclick="this.closest('.modal-backdrop').remove()">OK</button>`);
      return;
    }
    btn.disabled = true;
    btn.textContent = "Making your picture…";
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const wallEl = $("#wall");
      const canvas = await html2canvas(wallEl, {
        backgroundColor: "#f6ecdc",
        scale: 3,
        useCORS: true,
        logging: false,
        onclone: (doc) => {
          // html2canvas draws inset shadows / layered gradients poorly: flatten them for the export
          const w = doc.getElementById("wall");
          w.style.boxShadow = "none";
          w.style.borderRadius = "0";
          w.style.background = "#f6ecdc";
        },
      });
      const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
      const url = URL.createObjectURL(blob);
      const wall = state.walls.find((w) => w.id === state.currentWall);
      const fname = `our-wall-${(wall ? wall.colour : "saturday").toLowerCase()}.png`;
      const file = new File([blob], fname, { type: "image/png" });
      const canShare = navigator.canShare && navigator.canShare({ files: [file] });
      const el = openModal(
        `<h2>Our wall ✨</h2>
         <img class="export-img" src="${url}" alt="Our photo wall">
         <p class="hint">On iPhone you can also press and hold the picture → “Save to Photos”.</p>
         <a class="btn btn-primary" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="${url}" download="${fname}">Download PNG</a>
         ${canShare ? `<button class="btn btn-ghost" type="button" data-share>Share / Save to Photos</button>` : ""}
         <button class="link-btn" type="button" data-close>Close</button>`
      );
      el.querySelector("[data-close]").onclick = () => closeModal();
      const sh = el.querySelector("[data-share]");
      if (sh) sh.onclick = () => navigator.share({ files: [file], title: "Our wall" }).catch(() => {});
    } catch (err) {
      console.error(err);
      openModal(`<h2>Hmm</h2><p>Couldn't make the picture this time. Try again?</p><button class="btn btn-primary" type="button" onclick="this.closest('.modal-backdrop').remove()">OK</button>`);
    } finally {
      btn.disabled = false;
      btn.textContent = "Download our wall";
    }
  });

  /* light that follows the finger across glass cards */
  const moveLight = (e) => {
    const el = e.target.closest && e.target.closest(".tile-card, .card");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", (e.clientX - r.left) + "px");
    el.style.setProperty("--my", (e.clientY - r.top) + "px");
  };
  document.addEventListener("pointermove", moveLight, { passive: true });
  document.addEventListener("pointerdown", moveLight, { passive: true });

  /* ================= boot ================= */
  renderBgSparkles();
  let rz = null;
  let lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (Math.abs(window.innerWidth - lastW) < 2) return; // ignore iOS toolbar height changes
      lastW = window.innerWidth;
      sizeWallLights();
    }, 150);
  });
  window.addEventListener("hashchange", route);
  route();

  // debug/test hook (harmless): window.__saturday.state
  window.__saturday = { get state() { return state; }, photoKeys };
})();
