/* =========================================================================
   BLOOM — the bouquet that opens after she taps OPEN.
   Six parametric lilies (two colours), tied with a ribbon, drawn on a <canvas> with plain JS:
     1. stems and leaves grow from the bottom (wireframe)
     2. each flower draws itself as a wireframe, petal by petal
     3. the petals open, fill with light, get their speckles
     4. stamens grow, particles float, then everything fades into the app
   Usage: playBloom(() => { ...called when it's finished... })
   ========================================================================= */
(function () {
  "use strict";

  const W = 400, H = 720;          // design space; scaled to fit the screen
  const TOTAL = 7.6;               // seconds until the fade-out ends
  const FADE_AT = 6.5;             // when the fade-out starts

  /* ---------- tiny maths helpers ---------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const prog = (t, start, dur) => ease((t - start) / dur);     // 0 → 1 between start and start+dur
  const quad = (p0, c, p1, s) => [                              // point on a quadratic curve
    (1 - s) * (1 - s) * p0[0] + 2 * (1 - s) * s * c[0] + s * s * p1[0],
    (1 - s) * (1 - s) * p0[1] + 2 * (1 - s) * s * c[1] + s * s * p1[1],
  ];

  // seeded random → the bouquet looks the same every time
  let seed = 19122026;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  /* ---------- colours ----------
     Each palette is a set of [red, green, blue] numbers from 0 to 255.
     Change a number here and every flower using that palette changes. */
  const PINK = {                   // purple-pink
    throat: [150, 30, 130], mid: [200, 110, 240], tip: [235, 195, 255],
    band: [190, 40, 160], speck: [105, 8, 70], wire: [215, 160, 255], halo: [190, 90, 255],
  };
  const BLUE = {                   // blue-purple
    throat: [50, 25, 140], mid: [60, 180, 220], tip: [180, 200, 255],
    band: [65, 50, 200], speck: [35, 15, 110], wire: [150, 175, 255], halo: [90, 100, 255],
  };
  // turns [r, g, b] + an opacity into the text the canvas needs: "rgba(r, g, b, a)"
  const rgba = (c, a) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

  /* ---------- the bouquet ---------- */
  // c = flower centre, axis = where the flower faces (z points at the viewer), L = petal length
  // pal = which palette it uses. Later flowers in the list are drawn on top.
  const FLOWERS = [
    { c: [226, 156, 0], axis: [0.10, -0.38, 0.92], L: 74, delay: 1.5, spin: 0.4, pal: PINK },
    { c: [326, 208, 0], axis: [0.38, -0.34, 0.86], L: 72, delay: 2.05, spin: 0.7, pal: BLUE },
    { c: [122, 252, 0], axis: [-0.40, -0.42, 0.81], L: 132, delay: 1.35, spin: 0.9, pal: BLUE },
    { c: [286, 462, 0], axis: [0.34, 0.04, 0.94], L: 75, delay: 1.9, spin: 0.15, pal: BLUE },
    { c: [132, 450, 0], axis: [-0.18, 0.06, 0.98], L: 86, delay: 1.7, spin: 0.55, pal: PINK },
    { c: [242, 318, 0], axis: [0.42, -0.30, 0.86], L: 104, delay: 1.0, spin: 0.25, pal: PINK },
  ];
  // every stem starts at the ribbon (TIE) and bends through c to reach its flower
  const TIE = [200, 622];
  const STEMS = [
    { p0: [199, 622], c: [214, 480], p1: [242, 334] },
    { p0: [196, 622], c: [172, 430], p1: [124, 268] },
    { p0: [194, 622], c: [180, 550], p1: [134, 464] },
    { p0: [201, 622], c: [196, 400], p1: [225, 170] },
    { p0: [204, 622], c: [262, 430], p1: [324, 222] },
    { p0: [206, 622], c: [226, 550], p1: [284, 476] },
  ];
  // the cut ends below the ribbon: they fan out the opposite way
  const TAILS = [[172, 712], [186, 717], [199, 719], [213, 716], [227, 711]].map((end) => (
    { p0: TIE, c: [200 + (end[0] - 200) * 0.35, 665], p1: end }
  ));
  // [stem, position along stem, length, angle (0 = up, + = right), width]
  const LEAVES = [
    [0, 0.50, 80, 1.0, 13], [1, 0.62, 84, -1.15, 13], [4, 0.62, 78, 1.1, 12],
    [3, 0.72, 62, -0.8, 10], [2, 0.12, 104, -1.25, 15], [5, 0.12, 104, 1.25, 15],
    [1, 0.16, 96, -0.95, 13], [4, 0.14, 96, 0.95, 13],
  ];

  // speckles on each petal, and floating particles
  FLOWERS.forEach((f) => {
    f.speck = Array.from({ length: 6 }, () =>
      Array.from({ length: 16 }, () => [0.14 + rnd() * 0.48, (rnd() - 0.5) * 1.1, 0.7 + rnd() * 1.1]));
  });
  const PARTICLES = Array.from({ length: 46 }, () => ({
    x: rnd() * W, y: rnd() * H, r: 0.7 + rnd() * 1.9, vy: 4 + rnd() * 10, ph: rnd() * 6.28,
  }));

  /* ---------- geometry of one petal (a "tepal") ----------
     u runs from the centre (0) to the tip (1); v runs across the petal (-1 … 1).
     width:  w(u) = wmax · sin(π · u^0.72)        (wide in the middle, pointed tip)
     ruffle: a small wave that only moves the edges (v near -1 or 1)
     shape:  goes out along d, rises along the axis, then curls back at the tip   */
  function petalPoint(f, basis, i, u, v, open) {
    const { A, e1, e2, theta0 } = basis;
    const inner = i % 2 === 1;
    const L = f.L * (inner ? 0.93 : 1);
    const wmax = inner ? 0.37 : 0.28;
    const th = theta0 + i * Math.PI / 3;
    const d = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
    const side = add(mul(e1, -Math.sin(th)), mul(e2, Math.cos(th)));
    const ruffle = 1 + 0.07 * open * Math.sin(u * 24 + i * 2 + v) * v * v;
    const w = wmax * Math.sin(Math.PI * Math.pow(u, 0.72)) * (0.75 + 0.25 * open) * ruffle * v;
    const out = L * (0.05 + 0.95 * u) * (0.35 + 0.65 * open);
    const up = L * ((0.55 * u - 0.62 * u * u) * open + (1 - open) * 0.85 * u);
    let p = add(f.c, mul(d, out));
    p = add(p, mul(A, up + L * 0.22 * w * w));
    p = add(p, mul(side, L * w));
    return p;
  }

  function flowerBasis(f, t) {
    const A = norm(f.axis);
    const e1 = norm(cross(A, [0, -1, 0]));
    const e2 = cross(A, e1);
    return { A, e1, e2, theta0: f.spin + Math.sin(t * 0.7 + f.spin) * 0.04 };
  }

  /* ---------- drawing ---------- */
  function draw(ctx, t) {
    // night background
    const bg = ctx.createRadialGradient(W / 2, H * 0.45, 20, W / 2, H * 0.45, H * 0.75);
    bg.addColorStop(0, "#2b1237");
    bg.addColorStop(0.55, "#150a1d");
    bg.addColorStop(1, "#08050b");
    ctx.fillStyle = bg;
    ctx.fillRect(-W, -H, W * 3, H * 3);

    // stems
    STEMS.forEach((s, i) => drawStem(ctx, s, prog(t, i * 0.08, 1.5)));
    TAILS.forEach((s) => drawStem(ctx, s, prog(t, 0, 0.8)));
    // leaves
    LEAVES.forEach((l, i) => drawLeaf(ctx, l, prog(t, 0.55 + i * 0.07, 1.0)));
    // ribbon
    drawRibbon(ctx, prog(t, 1.0, 1.3));
    // flowers, back ones first
    FLOWERS.forEach((f) => drawFlower(ctx, f, t));
    // floating particles
    drawParticles(ctx, t);
  }

  function drawStem(ctx, s, g) {
    if (g <= 0) return;
    const N = 40;
    const pts = [];
    for (let k = 0; k <= N * g; k++) pts.push(quad(s.p0, s.c, s.p1, k / N));
    if (pts.length < 2) return;
    ctx.lineCap = "round";
    // soft body
    ctx.strokeStyle = "rgba(40, 95, 100, 0.55)";
    ctx.lineWidth = 5;
    line(ctx, pts);
    // two wire edges + rings
    ctx.strokeStyle = "rgba(110, 200, 200, 0.55)";
    ctx.lineWidth = 0.7;
    [-2.4, 2.4].forEach((o) => line(ctx, pts.map((p, k) => offset(pts, k, o))));
    for (let k = 3; k < pts.length; k += 4) {
      const a = offset(pts, k, -2.6), b = offset(pts, k, 2.6);
      line(ctx, [a, b]);
    }
  }
  function offset(pts, k, o) {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [pts[k][0] - (dy / l) * o, pts[k][1] + (dx / l) * o];
  }
  function line(ctx, pts) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }

  function drawLeaf(ctx, [si, at, len, ang, wid], g) {
    if (g <= 0) return;
    const s = STEMS[si];
    const base = quad(s.p0, s.c, s.p1, at);
    const dir = [Math.sin(ang), -Math.cos(ang)];
    const perp = [-dir[1], dir[0]];
    const N = 14, L = len * g;
    const mid = (q) => [base[0] + dir[0] * L * q, base[1] + dir[1] * L * q + len * 0.22 * q * q];
    const half = (q) => wid * g * Math.sin(Math.PI * Math.pow(q, 0.7)) * (1 - 0.25 * q);
    const left = [], right = [], midl = [];
    for (let k = 0; k <= N; k++) {
      const q = k / N, m = mid(q), h = half(q);
      midl.push(m);
      left.push([m[0] + perp[0] * h, m[1] + perp[1] * h]);
      right.push([m[0] - perp[0] * h, m[1] - perp[1] * h]);
    }
    const shape = left.concat(right.slice().reverse());
    const gr = ctx.createLinearGradient(base[0], base[1], midl[N][0], midl[N][1]);
    gr.addColorStop(0, "rgba(30, 80, 82, 0.75)");
    gr.addColorStop(1, "rgba(55, 120, 118, 0.55)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    shape.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(120, 210, 205, 0.45)";
    ctx.lineWidth = 0.6;
    ctx.stroke();
    line(ctx, midl);
    for (let k = 2; k < N; k += 2) line(ctx, [left[k], midl[Math.min(N, k + 1)], right[k]]);
  }

  // a bow: two loops, two tails and a knot. g goes 0 → 1 and scales it up from the knot.
  function drawRibbon(ctx, g) {
    if (g <= 0) return;
    ctx.save();
    ctx.translate(TIE[0], TIE[1]);      // (0, 0) is now the knot
    ctx.scale(g, g);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = rgba(PINK.tip, 0.7);
    [-1, 1].forEach((side) => {         // -1 draws the left half, 1 mirrors it to the right
      const gr = ctx.createLinearGradient(0, 0, side * 50, 10);
      gr.addColorStop(0, rgba(PINK.throat, 0.95));
      gr.addColorStop(1, rgba(side < 0 ? PINK.mid : BLUE.mid, 0.9));
      ctx.fillStyle = gr;
      // tail
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 14, 22, side * 22, 38, side * 40, 66);
      ctx.lineTo(side * 33, 64);
      ctx.lineTo(side * 27, 71);
      ctx.bezierCurveTo(side * 14, 44, side * 6, 26, 0, 0);
      ctx.fill(); ctx.stroke();
      // loop
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 18, -26, side * 52, -26, side * 50, -2);
      ctx.bezierCurveTo(side * 48, 18, side * 18, 14, 0, 0);
      ctx.fill(); ctx.stroke();
      // fold inside the loop
      ctx.beginPath();
      ctx.moveTo(side * 5, -1);
      ctx.quadraticCurveTo(side * 24, -11, side * 38, -5);
      ctx.stroke();
    });
    ctx.fillStyle = rgba(PINK.mid, 1);
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 7.5, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawFlower(ctx, f, t) {
    const grow = prog(t, f.delay, 1.4);                 // wireframe drawing
    if (grow <= 0) return;
    const open = prog(t, f.delay + 1.1, 1.7);           // petals open
    const fill = prog(t, f.delay + 1.45, 1.4);          // petals fill with light
    const stam = prog(t, f.delay + 2.2, 1.0);           // stamens grow
    const wireA = 0.95 - 0.73 * fill;                   // wires fade as colour arrives
    const pal = f.pal;
    const basis = flowerBasis(f, t);
    const P = (i, u, v) => petalPoint(f, basis, i, u, v, open);

    // halo behind the flower
    if (fill > 0) {
      ctx.globalCompositeOperation = "lighter";
      const h = ctx.createRadialGradient(f.c[0], f.c[1], 0, f.c[0], f.c[1], f.L * 1.5);
      h.addColorStop(0, rgba(pal.halo, 0.32 * fill));
      h.addColorStop(1, rgba(pal.halo, 0));
      ctx.fillStyle = h;
      ctx.beginPath(); ctx.arc(f.c[0], f.c[1], f.L * 1.5, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }

    // like a real lily: the 3 narrow outer petals (even) go behind the 3 wide inner ones (odd)
    const order = [0, 2, 4, 1, 3, 5];
    const N = 32;                                       // points per edge: more = smoother
    order.forEach((i) => {
      // filled petal
      if (fill > 0) {
        const pu = P(i, 0.5, 0), pa = P(i, 0.55, 0), pb = P(i, 0.5, 0.3);
        const n = norm(cross([pa[0] - pu[0], pa[1] - pu[1], pa[2] - pu[2]], [pb[0] - pu[0], pb[1] - pu[1], pb[2] - pu[2]]));
        const light = 0.6 + 0.4 * Math.abs(n[2]);
        const tip = P(i, 1, 0);
        const gr = ctx.createLinearGradient(f.c[0], f.c[1], tip[0], tip[1]);
        gr.addColorStop(0, rgba(pal.throat, fill));
        gr.addColorStop(0.45, rgba(mul(pal.mid, light), fill));
        gr.addColorStop(1, rgba(mul(pal.tip, light), fill));
        ctx.fillStyle = gr;
        ctx.beginPath();
        for (let k = 0; k <= N; k++) { const p = P(i, k / N, -1); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
        for (let k = N; k >= 0; k--) { const p = P(i, k / N, 1); ctx.lineTo(p[0], p[1]); }
        ctx.closePath();
        ctx.fill();
        // pale rim, so overlapping petals stay easy to tell apart
        ctx.strokeStyle = rgba(pal.tip, 0.75 * fill);
        ctx.lineWidth = 1.1;
        ctx.stroke();
        // darker band down the middle, fading out before the tip
        const bg = ctx.createLinearGradient(f.c[0], f.c[1], tip[0], tip[1]);
        bg.addColorStop(0, rgba(pal.band, 0.75 * fill));
        bg.addColorStop(0.9, rgba(pal.band, 0));
        ctx.fillStyle = bg;
        ctx.beginPath();
        for (let k = 0; k <= N; k++) { const p = P(i, k / N, -0.4); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
        for (let k = N; k >= 0; k--) { const p = P(i, k / N, 0.4); ctx.lineTo(p[0], p[1]); }
        ctx.fill();
        // speckles
        ctx.fillStyle = rgba(pal.speck, 0.85 * fill);
        f.speck[i].forEach(([u, v, r]) => {
          const p = P(i, u, v);
          ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
        });
      }
      // wireframe
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = rgba(pal.wire, wireA);
      const umax = grow;
      [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].forEach((v) => {
        const pts = [];
        for (let k = 0; k <= N * umax; k++) { const p = P(i, k / N, v); pts.push([p[0], p[1]]); }
        if (pts.length > 1) line(ctx, pts);
        if (v === -1 || v === 1 || v === 0) {
          const end = P(i, umax, v);
          glowDot(ctx, end, 1.5, rgba(pal.tip, 0.9 * (1 - 0.8 * fill)));
        }
      });
      [0.25, 0.5, 0.75, 0.95].forEach((u) => {
        if (u > umax) return;
        const pts = [];
        for (let k = 0; k <= 8; k++) { const p = P(i, u, -1 + k / 4); pts.push([p[0], p[1]]); }
        line(ctx, pts);
      });
      ctx.globalCompositeOperation = "source-over";
    });

    // stamens + pistil
    if (stam > 0) {
      const { A, e1, e2, theta0 } = basis;
      for (let k = 0; k < 6; k++) {
        const th = theta0 + Math.PI / 6 + k * Math.PI / 3;
        const d = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
        const dir = norm(add(mul(A, 0.72), mul(d, 0.62)));
        const end = add(f.c, mul(dir, f.L * 0.62 * stam));
        const midp = add(add(f.c, mul(dir, f.L * 0.31 * stam)), mul(d, f.L * 0.05));
        ctx.strokeStyle = "rgba(215, 235, 230, 0.75)";
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(f.c[0], f.c[1]); ctx.quadraticCurveTo(midp[0], midp[1], end[0], end[1]); ctx.stroke();
        if (stam > 0.6) {
          ctx.save();
          ctx.translate(end[0], end[1]);
          ctx.rotate(Math.atan2(end[1] - f.c[1], end[0] - f.c[0]) + Math.PI / 2);
          ctx.fillStyle = `rgba(214, 120, 45, ${(stam - 0.6) * 2.5})`;
          ctx.beginPath(); ctx.ellipse(0, 0, 7, 2.8, 0, 0, 7); ctx.fill();
          ctx.fillStyle = `rgba(255, 190, 110, ${(stam - 0.6) * 2})`;      // highlight
          ctx.beginPath(); ctx.ellipse(0, -0.9, 4.8, 0.8, 0, 0, 7); ctx.fill();
          ctx.restore();
        }
      }
      const pend = add(f.c, mul(norm(basis.A), f.L * 0.7 * stam));
      ctx.strokeStyle = "rgba(190, 230, 215, 0.85)";
      ctx.lineWidth = 1.3;
      line(ctx, [[f.c[0], f.c[1]], [pend[0], pend[1]]]);
      glowDot(ctx, pend, 2.4, `rgba(225, 255, 240, ${stam})`);
    }
  }

  function glowDot(ctx, p, r, col) {
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3.2);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(200, 160, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p[0], p[1], r * 3.2, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = prev;
  }

  function drawParticles(ctx, t) {
    const a = prog(t, 0.3, 1.5);
    PARTICLES.forEach((p) => {
      const y = ((p.y - p.vy * t) % H + H) % H;
      const tw = 0.45 + 0.55 * Math.sin(t * 2 + p.ph);
      glowDot(ctx, [p.x + Math.sin(t * 0.6 + p.ph) * 6, y], p.r, `rgba(225, 190, 255, ${0.7 * a * tw})`);
    });
  }

  /* ---------- player ---------- */
  window.playBloom = function playBloom(onDone) {
    const wrap = document.createElement("div");
    wrap.className = "bloom";
    wrap.innerHTML = `<canvas></canvas><p class="bloom-caption">for you</p><p class="bloom-skip">tap to skip</p>`;
    document.body.appendChild(wrap);
    const cv = wrap.querySelector("canvas");
    const ctx = cv.getContext("2d");
    let scale = 1, ox = 0, oy = 0;
    function size() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vw = window.innerWidth, vh = window.innerHeight;
      cv.width = vw * dpr; cv.height = vh * dpr;
      cv.style.width = vw + "px"; cv.style.height = vh + "px";
      scale = Math.min(vw / W, vh / H) * 0.98;
      ox = (vw - W * scale) / 2; oy = (vh - H * scale) / 2;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    }
    size();
    window.addEventListener("resize", size);

    const start = performance.now();
    let finished = false, fadeStarted = false;

    function finish() {
      if (finished) return;
      finished = true;
      window.removeEventListener("resize", size);
      wrap.remove();
      onDone && onDone();
    }
    function fade() {
      if (fadeStarted) return;
      fadeStarted = true;
      wrap.classList.add("out");
      onDone && setTimeout(() => { const cb = onDone; onDone = null; cb(); }, 250);
      setTimeout(finish, 1100);
    }
    wrap.addEventListener("click", () => { if (performance.now() - start > 600) fade(); });

    (function frame(now) {
      if (finished) return;
      const t = (now - start) / 1000;
      draw(ctx, t);
      if (t > 4.6) wrap.classList.add("show-caption");
      if (t > FADE_AT) fade();
      if (t < TOTAL + 1) requestAnimationFrame(frame); else finish();
    })(performance.now());
  };
})();
