// tools/film/v3-film/src/labor-office.meta.ts
var LABOR = {
  chapters: [
    { id: "LB-1", rail: "\uC218\uC9D1", copy: "\uACE0\uAC1D\uC758 \uB9D0 \uC218\uC9D1", first: 0 },
    { id: "LB-2", rail: "\uBD84\uC11D", copy: "AI \uB9C8\uCF00\uD305 \uBD84\uC11D", first: 2 },
    { id: "LB-3", rail: "\uAD11\uACE0", copy: "\uAD11\uACE0 \uC704\uCE58 \uC120\uC815", first: 4 },
    { id: "LB-4", rail: "\uBB38\uC758", copy: "-", first: 5 }
  ],
  // 비트 b 로 들어오는 전환 길이(초). 0 = LB-1a(도착)
  //        1a  1b   2a   2b   3a   4a   4b
  durations: [0, 4.2, 3.8, 3.6, 3.8, 4.2, 3.8],
  summary: { text: "1\uC778 \uB178\uBB34\uC0AC \uC0AC\uBB34\uC18C\uB97C \uC704\uD55C AI \uB9C8\uCF00\uD305 \uC6B4\uC601 \uC2DC\uC2A4\uD15C", features: ["\uC0C8\uBCBD\uB9C8\uB2E4 \uACE0\uAC1D\uC758 \uB9D0\uC744 \uBAA8\uC544 \uD0A4\uC6CC\uB4DC\uB85C \uC815\uB9AC", "\uAC1C\uC778\uC815\uBCF4 \uC5C6\uC774 \uC9D1\uACC4\uB9CC \uC77D\uB294 AI \uBD84\uC11D", "\uAD11\uACE0 \uBB38\uAD6C \uCD08\uC548\uACFC \uAC8C\uC2DC \uC790\uB9AC \uCD94\uCC9C", "\uBB38\uC758\uBD80\uD130 \uC218\uC784\uAE4C\uC9C0 \uD55C \uD750\uB984\uC73C\uB85C \uAD00\uB9AC"] },
  notes: [
    "\uBC24\uC0AC\uC774 \uC0AC\uB78C\uB4E4\uC740 \uAC80\uC0C9\uCC3D\uACFC \uC9C8\uBB38 \uAC8C\uC2DC\uD310, \uB274\uC2A4 \uB313\uAE00\uC5D0 \uC790\uAE30 \uC0AC\uC815\uC744 \uC801\uC2B5\uB2C8\uB2E4.",
    "\uC0C8\uBCBD\uB9C8\uB2E4 \uADF8 \uBB38\uC7A5\uC744 \uBAA8\uC544 \uB2E8\uC5B4\uB85C \uB098\uB204\uACE0 \uAC19\uC740 \uB73B\uB07C\uB9AC \uBB36\uC2B5\uB2C8\uB2E4. \uB9CE\uC774 \uB098\uC628 \uB9D0\uC77C\uC218\uB85D \uD06C\uAC8C \uBB49\uCE69\uB2C8\uB2E4.",
    "AI\uB294 \uC774\uB984\uC774\uB098 \uC5F0\uB77D\uCC98\uB294 \uBC1B\uC9C0 \uC54A\uACE0, \uC5B4\uB5A4 \uC0AC\uC815\uC774 \uBA87 \uAC74\uC778\uC9C0 \uC9D1\uACC4\uB9CC \uC77D\uC2B5\uB2C8\uB2E4.",
    "\uADF8 \uC9D1\uACC4\uB85C \uC9C0\uAE08 \uC0AC\uB78C\uB4E4\uC774 \uAD81\uAE08\uD574\uD558\uB294 \uAC83\uC744 \uC815\uB9AC\uD558\uACE0, \uBC14\uB85C \uC4F8 \uC218 \uC788\uB294 \uAD11\uACE0 \uBB38\uAD6C \uCD08\uC548\uC744 \uB9CC\uB4ED\uB2C8\uB2E4.",
    "\uD604\uC218\uB9C9\uC744 \uAC78 \uC790\uB9AC\uB3C4 \uC870\uAC74\uC5D0 \uB9DE\uB294 \uACF3\uB9CC \uB0A8\uAE30\uACE0, 1\uC21C\uC704\uC640 \uC608\uBE44 \uC790\uB9AC\uB97C \uD568\uAED8 \uACE0\uB985\uB2C8\uB2E4.",
    "\uAD11\uACE0\uB97C \uBCF4\uACE0 \uC628 \uBB38\uC758\uB294 \uC811\uC218\uBD80\uD130 \uC0C1\uB2F4, \uC218\uC784\uAE4C\uC9C0 \uD55C \uD750\uB984\uC73C\uB85C \uC774\uC5B4\uC9D1\uB2C8\uB2E4.",
    "\uC218\uC784\uAE4C\uC9C0 \uC774\uC5B4\uC9C4 \uACB0\uACFC\uB294 \uB2E4\uC2DC \uB370\uC774\uD130\uAC00 \uB418\uC5B4 \uB2E4\uC74C \uC0C8\uBCBD \uC218\uC9D1\uC5D0 \uBC18\uC601\uB429\uB2C8\uB2E4."
  ]
};

// tools/film/v3-film/src/_annot.ts
function makeAnnot(g, o) {
  const clamp4 = (x, a, b) => x < a ? a : x > b ? b : x;
  const TONE = {
    default: { bd: "rgba(255,255,255,.13)", tx: o.fg, dot: "#e2b45c" },
    warn: { bd: "rgba(240,96,90,.6)", tx: "#ffd9d6", dot: "#f0605a" },
    ok: { bd: "rgba(95,196,168,.6)", tx: "#d8f5ec", dot: "#5fc4a8" }
  };
  function chip(x, y, text, c = {}) {
    const a = c.a ?? 1;
    if (a <= 0.01) return null;
    const t = TONE[c.tone ?? "default"], fs = c.size ?? 12, h = Math.round(fs * 2.1), padX = fs * 0.85;
    g.save();
    g.globalAlpha = a;
    g.font = o.sans(fs, 600);
    const tw = g.measureText(text).width;
    g.font = o.sans(fs - 1, 500);
    const sw = c.sub ? g.measureText(c.sub).width + fs * 1.1 : 0;
    const dotW = fs * 0.95, gw = c.gauge != null ? fs * 3.4 : 0;
    const w = padX * 2 + dotW + tw + sw + (gw ? gw + fs * 0.8 : 0);
    const cw = g.canvas.width / (g.getTransform().a || 1);
    const x0 = clamp4(c.align === "left" ? x : c.align === "right" ? x - w : x - w / 2, 8, Math.max(8, cw - w - 8)), y0 = y - h;
    g.shadowColor = "rgba(0,0,0,.42)";
    g.shadowBlur = 16;
    g.shadowOffsetY = 4;
    g.fillStyle = "rgba(9,13,19,.84)";
    g.beginPath();
    g.roundRect(x0, y0, w, h, 7);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = t.bd;
    g.lineWidth = 1;
    g.stroke();
    let cx = x0 + padX;
    g.fillStyle = c.dot ?? t.dot;
    g.beginPath();
    g.arc(cx + fs * 0.28, y0 + h / 2, fs * 0.28, 0, Math.PI * 2);
    g.fill();
    cx += dotW;
    g.fillStyle = t.tx;
    g.font = o.sans(fs, 600);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(text, cx, y0 + h / 2 + 0.5);
    cx += tw;
    if (c.sub) {
      g.fillStyle = "rgba(255,255,255,.16)";
      g.fillRect(cx + fs * 0.5, y0 + h * 0.3, 1, h * 0.4);
      g.fillStyle = c.tone === "warn" ? "#ff9d96" : o.muted;
      g.font = o.sans(fs - 1, 500);
      g.fillText(c.sub, cx + fs * 1.1, y0 + h / 2 + 0.5);
      cx += sw;
    }
    if (gw) {
      const gx = cx + fs * 0.8, gy = y0 + h / 2 - 2;
      g.fillStyle = "rgba(255,255,255,.12)";
      g.beginPath();
      g.roundRect(gx, gy, gw, 4, 2);
      g.fill();
      g.fillStyle = c.gaugeCol ?? t.dot;
      g.beginPath();
      g.roundRect(gx, gy, Math.max(2, gw * clamp4(c.gauge, 0, 1)), 4, 2);
      g.fill();
    }
    g.restore();
    return { x: x0, y: y0, w, h };
  }
  function callout(ax, ay, text, c = {}) {
    const a = c.a ?? 1;
    if (a <= 0.01) return;
    const t = TONE[c.tone ?? "default"], dir = c.dir ?? 1, rise = c.rise ?? 34, run = c.run ?? 18;
    const ex = ax + dir * rise * 0.7, ey = ay - rise, hx = ex + dir * run;
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = "rgba(255,255,255,.6)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(ex, ey);
    g.lineTo(hx, ey);
    g.stroke();
    g.fillStyle = c.dot ?? t.dot;
    g.beginPath();
    g.arc(ax, ay, 3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = c.dot ?? t.dot;
    g.globalAlpha = a * 0.45;
    g.beginPath();
    g.arc(ax, ay, 6.5, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    const fs = c.size ?? 12;
    chip(hx, ey + fs * 1.05, text, { ...c, align: dir > 0 ? "left" : "right" });
  }
  function lens(pts) {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return L;
  }
  function at(pts, L, s) {
    s = clamp4(s, 0, L[L.length - 1]);
    let i = 1;
    while (i < pts.length - 1 && L[i] < s) i++;
    const k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
  }
  function comet(pts, head, c) {
    if (pts.length < 2) return;
    const L = c.L ?? lens(pts), tot = L[L.length - 1];
    if (tot < 1) return;
    const a = c.a ?? 1, tail = c.tail ?? 40, hs = head * tot, n = 14;
    g.save();
    g.lineCap = "round";
    g.strokeStyle = c.col;
    g.shadowColor = c.col;
    g.shadowBlur = 10;
    let prev = at(pts, L, hs - tail);
    for (let k = 1; k <= n; k++) {
      const p = at(pts, L, hs - tail + tail * k / n);
      g.globalAlpha = a * (k / n) * (k / n);
      g.lineWidth = (c.w ?? 2.2) * (0.4 + 0.6 * (k / n));
      g.beginPath();
      g.moveTo(prev[0], prev[1]);
      g.lineTo(p[0], p[1]);
      g.stroke();
      prev = p;
    }
    g.globalAlpha = a;
    g.fillStyle = "#fffaf0";
    g.beginPath();
    g.arc(prev[0], prev[1], (c.w ?? 2.2) * 1.1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  function flow(pts, time, c) {
    if (pts.length < 2 || (c.a ?? 1) <= 0.01) return;
    const L = lens(pts), n = c.n ?? 4, up = c.upTo ?? 1;
    g.save();
    g.globalAlpha = (c.a ?? 1) * 0.16;
    g.strokeStyle = c.col;
    g.lineWidth = 1.2;
    g.beginPath();
    const tot = L[L.length - 1];
    let first = true;
    for (let s = 0; s <= tot * up; s += Math.max(4, tot / 60)) {
      const p = at(pts, L, s);
      if (first) {
        g.moveTo(p[0], p[1]);
        first = false;
      } else g.lineTo(p[0], p[1]);
    }
    g.stroke();
    g.restore();
    for (let i = 0; i < n; i++) {
      const h = (time * (c.speed ?? 0.35) + i / n) % 1 * up;
      comet(pts, h, { col: c.col, a: (c.a ?? 1) * Math.min(1, h * 6), tail: c.tail ?? 26, w: c.w ?? 2, L });
    }
  }
  function pulse(x, y, t, col, r = 14, a = 1) {
    const ph = t % 1;
    g.save();
    g.strokeStyle = col;
    g.globalAlpha = a * (1 - ph);
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x, y, 3 + ph * r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  return { chip, callout, comet, flow, pulse };
}

// tools/film/v3-film/src/labor-office.ts
var TAU = Math.PI * 2;
var clamp = (x, a, b) => x < a ? a : x > b ? b : x;
var lerp = (a, b, t) => a + (b - a) * t;
var sm = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
var eio = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
var eout = (x) => 1 - Math.pow(1 - x, 3);
var eback = (x) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
function rng(seed) {
  return () => {
    seed |= 0;
    seed = seed + 1831565813 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function createScene(canvas) {
  const ctx = canvas.getContext("2d");
  const g = ctx;
  const css = getComputedStyle(document.documentElement);
  const cssv = (v, fb) => css.getPropertyValue(v).trim() || fb;
  const BGC = cssv("--bg", "#0c1016"), FG = cssv("--fg", "#e6ebf1"), MUTED = cssv("--muted", "#8796a8"), LINE = cssv("--line", "#223042");
  const VIO = "#9d8df1", TEAL = "#5fc4a8", RED = "#f0605a", AMB = "#e2b45c";
  const SANS = (s, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s, w = 600) => `${w} ${s}px ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, monospace`;
  const alpha = (hex, a) => {
    const h = hex.replace("#", "");
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`;
  };
  const A = makeAnnot(g, { sans: SANS, fg: FG, muted: MUTED });
  let W = 1, H = 1, DPR = 1, mobile = false, S = 100;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  const X = (u) => V.x + u * V.w, Y = (v) => V.y + v * V.h;
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    mobile = W < 820;
    if (mobile) {
      V.x = 16;
      V.y = H * 0.14;
      V.w = W - 32;
      V.h = H * 0.44;
    } else {
      V.x = W * 0.06;
      V.y = H * 0.08;
      V.w = W * 0.88;
      V.h = H * 0.84;
    }
    S = Math.min(V.w, V.h);
    photo = makePhoto();
  }
  const R = rng(20261011);
  const CL = [
    { label: "\uD5C8\uB9AC \uC0B0\uC7AC", u: 0.3, v: 0.4, f: 1, words: ["\uD5C8\uB9AC", "\uB514\uC2A4\uD06C", "\uC0B0\uC7AC \uC2E0\uCCAD", "\uC694\uCD94", "\uBB34\uAC70\uC6B4 \uC9D0", "\uD5C8\uB9AC \uD1B5\uC99D"] },
    { label: "\uC5B4\uAE68 \uD1B5\uC99D", u: 0.58, v: 0.27, f: 0.78, words: ["\uC5B4\uAE68", "\uD68C\uC804\uADFC\uAC1C", "\uD314 \uC800\uB9BC", "\uD1B5\uC99D"] },
    { label: "\uCD9C\uD1F4\uADFC \uC0AC\uACE0", u: 0.72, v: 0.56, f: 0.62, words: ["\uD1F4\uADFC\uAE38", "\uAD50\uD1B5\uC0AC\uACE0", "\uCD9C\uD1F4\uADFC", "\uC624\uD1A0\uBC14\uC774"] },
    { label: "\uC694\uC591\uBCF4\uD638\uC0AC", u: 0.46, v: 0.7, f: 0.5, words: ["\uC694\uC591\uBCF4\uD638\uC0AC", "\uB3CC\uBD04", "\uC57C\uAC04 \uADFC\uBB34"] },
    { label: "\uC2B9\uC778 \uC5EC\uBD80", u: 0.17, v: 0.66, f: 0.42, words: ["\uC2B9\uC778", "\uBD88\uC2B9\uC778", "\uC2E0\uCCAD \uBC29\uBC95"] }
  ];
  const CARDS = [
    { kind: "search", u: 0.04, v: 0.06, w: 0.46, h: 0.15, d: 0.9 },
    { kind: "board", u: 0.54, v: 0.18, w: 0.42, h: 0.38, d: 1.2 },
    { kind: "news", u: 0.06, v: 0.38, w: 0.4, h: 0.36, d: 0.7 }
  ];
  const pills = [];
  CL.forEach((c, ci) => {
    const n = Math.round(4 + c.f * 7);
    for (let k = 0; k < n; k++) {
      const card = CARDS[(ci + k) % 3];
      pills.push({ t: c.words[k % c.words.length], c: ci, ou: card.u + 0.06 + R() * (card.w - 0.16), ov: card.v + 0.05 + R() * (card.h - 0.1), t0: R() * 0.24, ang: R() * TAU, rad: 0.5 + R() * 0.6 });
    }
  });
  const PRIV = ["\uAE40\u25CB\u25CB", "010-\u25CF\u25CF\u25CF\u25CF", "\u25CB\u25CB\uB3D9 \u25CB\u25CB\uBC88\uC9C0", "\uC774\u25CB\u25CB", "\uC8FC\uBBFC\uBC88\uD638 \u25CF\u25CF\u25CF", "\uC5F0\uB77D\uCC98"].map((t, i) => ({ t, v: 0.22 + i * 0.11, t0: 0.12 + i * 0.07 }));
  const MAP = (() => {
    const r = rng(77), blocks = [];
    const xs = [0, 0.11, 0.2, 0.33, 0.41, 0.55, 0.63, 0.78, 0.86, 1], ys = [0, 0.13, 0.27, 0.36, 0.52, 0.62, 0.78, 0.88, 1];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const u0 = xs[i] + 0.012, v0 = ys[j] + 0.016, w = xs[i + 1] - xs[i] - 0.024, h = ys[j + 1] - ys[j] - 0.032;
      if (r() < 0.2) {
        blocks.push({ u: u0, v: v0, w: w / 2 - 4e-3, h, s: r() });
        blocks.push({ u: u0 + w / 2 + 4e-3, v: v0, w: w / 2 - 4e-3, h, s: r() });
      } else blocks.push({ u: u0, v: v0, w, h, s: r() });
    }
    const pins = [];
    const okSet = [{ u: 0.555, v: 0.505, ok: 1 }, { u: 0.32, v: 0.54, ok: 2 }, { u: 0.8, v: 0.5, ok: 3 }];
    for (let i = 0; i < 22; i++) pins.push({ u: 0.06 + r() * 0.88, v: 0.08 + r() * 0.84, ok: 0, t0: r() });
    okSet.forEach((p, i) => {
      pins[i * 7 + 3] = { ...p, t0: pins[i * 7 + 3].t0 };
    });
    return { blocks, xs, ys, pins };
  })();
  const DOTS = Array.from({ length: 64 }, (_, i) => {
    const r = R();
    return { ph: i / 64, r, src: R() < 0.55 ? 0 : 1, j: R() };
  });
  const PASS = [1, 0.5, 0.26];
  let photo = null;
  function makePhoto() {
    const c = document.createElement("canvas"), w = 360, h = 220;
    c.width = w;
    c.height = h;
    const x = c.getContext("2d"), r = rng(9);
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#2b3550");
    sky.addColorStop(0.55, "#6d6a8a");
    sky.addColorStop(1, "#3a3a44");
    x.fillStyle = sky;
    x.fillRect(0, 0, w, h);
    x.filter = "blur(5px)";
    for (let i = 0; i < 9; i++) {
      const bx = i * 44 - 10 + r() * 10, bw = 30 + r() * 26, bh = 70 + r() * 90;
      x.fillStyle = `hsl(${220 + r() * 30},${10 + r() * 12}%,${16 + r() * 14}%)`;
      x.fillRect(bx, h * 0.72 - bh, bw, bh);
      for (let k = 0; k < 14; k++) {
        x.fillStyle = `rgba(255,${200 + r() * 40},${120 + r() * 60},${0.35 + r() * 0.4})`;
        x.fillRect(bx + 4 + k % 3 * (bw / 3.4), h * 0.72 - bh + 8 + Math.floor(k / 3) * 14, 5, 6);
      }
    }
    x.fillStyle = "#26262c";
    x.fillRect(0, h * 0.72, w, h);
    x.fillStyle = "rgba(255,220,150,.5)";
    for (let i = 0; i < 8; i++) x.fillRect(i * 48, h * 0.83, 22, 3);
    x.fillStyle = "rgba(157,141,241,.55)";
    x.fillRect(w * 0.44, h * 0.38, w * 0.2, h * 0.09);
    x.filter = "none";
    return c;
  }
  const rr = (x, y, w, h, r) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  const glass = (x, y, w, h, a, r = 12, edge = "rgba(255,255,255,.1)") => {
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    g.shadowColor = "rgba(0,0,0,.5)";
    g.shadowBlur = 28;
    g.shadowOffsetY = 10;
    const gr = g.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, "rgba(26,32,46,.94)");
    gr.addColorStop(1, "rgba(15,19,28,.94)");
    g.fillStyle = gr;
    rr(x, y, w, h, r);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = edge;
    g.lineWidth = 1;
    g.stroke();
    const hl = g.createLinearGradient(x, y, x, y + 24);
    hl.addColorStop(0, "rgba(255,255,255,.06)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = hl;
    rr(x + 1, y + 1, w - 2, 24, r);
    g.fill();
    g.restore();
  };
  const squig = (x, y, w, col, lw = 1.6, prog = 1, amp = 1.6, seed = 0) => {
    if (prog <= 1e-3 || w <= 1) return;
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.lineCap = "round";
    g.beginPath();
    const n = Math.max(6, Math.round(w / 5));
    for (let i = 0; i <= n * prog; i++) {
      const t = i / n, xx = x + t * w, yy = y + Math.sin(t * w * 0.21 + seed) * amp + Math.sin(t * w * 0.07 + seed * 2) * amp * 0.5;
      i ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
    }
    g.stroke();
  };
  const pillAt = (x, y, t, a, col = VIO, fs = 11, fill = 0.16) => {
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    g.font = SANS(fs, 600);
    const w = g.measureText(t).width + fs * 1.3, h = fs * 1.9;
    g.fillStyle = alpha(col, fill);
    rr(x - w / 2, y - h / 2, w, h, h / 2);
    g.fill();
    g.strokeStyle = alpha(col, 0.55);
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = FG;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(t, x, y + 0.5);
    g.restore();
  };
  const orb = (x, y, r, a, label, time, ci) => {
    if (a <= 0.01 || r < 1) return;
    g.save();
    g.globalAlpha = a;
    const halo = g.createRadialGradient(x, y, r * 0.2, x, y, r * 2.1);
    halo.addColorStop(0, alpha(VIO, 0.35));
    halo.addColorStop(1, alpha(VIO, 0));
    g.fillStyle = halo;
    g.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    const body = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    body.addColorStop(0, "#d9d2ff");
    body.addColorStop(0.35, "#9d8df1");
    body.addColorStop(1, "#3d3478");
    g.fillStyle = body;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,.35)";
    g.lineWidth = 1;
    g.stroke();
    for (let k = 0; k < 7; k++) {
      const an = time * (0.5 + ci * 0.07) + k * (TAU / 7), rx = r * 1.35, ry = r * 0.45;
      g.fillStyle = `rgba(230,225,255,${0.55 + 0.3 * Math.sin(an * 2)})`;
      g.beginPath();
      g.arc(x + Math.cos(an) * rx, y + Math.sin(an) * ry, 1.6, 0, TAU);
      g.fill();
    }
    g.fillStyle = "#16122e";
    g.font = SANS(Math.max(9, Math.min(15, r * 0.38)), 800);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, x, y + 1);
    g.restore();
  };
  const P = (pos, i) => clamp(pos - (i - 1), 0, 1);
  function aiWindow(x, y, w, h, a, time) {
    glass(x, y, w, h, a, 14, alpha(VIO, 0.45));
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    const glow = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
    glow.addColorStop(0, alpha(VIO, 0.12));
    glow.addColorStop(1, alpha(VIO, 0));
    g.fillStyle = glow;
    rr(x, y, w, h, 14);
    g.fill();
    g.fillStyle = alpha(VIO, 0.9);
    g.beginPath();
    const cx = x + 18, cy = y + 19;
    for (let k = 0; k < 4; k++) {
      const an = time * 1.2 + k * TAU / 4;
      g.moveTo(cx, cy);
      g.arc(cx, cy, 6, an, an + 0.9);
    }
    g.fill();
    g.fillStyle = FG;
    g.font = SANS(mobile ? 11 : 13, 700);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText("AI \uB9C8\uCF00\uD305 \uBD84\uC11D", x + 32, y + 19);
    g.strokeStyle = "rgba(255,255,255,.07)";
    g.beginPath();
    g.moveTo(x + 12, y + 36);
    g.lineTo(x + w - 12, y + 36);
    g.stroke();
    g.restore();
  }
  function render(pos, time, ptr) {
    const p1 = P(pos, 1), p2 = P(pos, 2), p3 = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5), p6 = P(pos, 6);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const dawn = sm(0, 1, p1) * (1 - sm(0, 0.6, p4)) * 0.6;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, BGC);
    bg.addColorStop(1, `rgb(${12 + dawn * 22},${16 + dawn * 12},${22 + dawn * 30})`);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const halo = g.createRadialGradient(X(0.55), Y(0.45), 0, X(0.55), Y(0.45), V.w * 0.75);
    halo.addColorStop(0, alpha(VIO, 0.08 + dawn * 0.06));
    halo.addColorStop(1, alpha(VIO, 0));
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
    {
      const r = rng(3);
      g.fillStyle = "rgba(200,210,240,.5)";
      for (let i = 0; i < 90; i++) {
        const x = r() * W, y = r() * H * 0.9, tw = 0.3 + 0.7 * Math.abs(Math.sin(time * 0.6 + i));
        g.globalAlpha = tw * 0.35 * (1 - sm(0, 0.5, p4));
        g.fillRect(x, y, 1.2, 1.2);
      }
      g.globalAlpha = 1;
    }
    const px = ptr.on && pos < 2 ? ptr.x / W - 0.5 : 0, py = ptr.on && pos < 2 ? ptr.y / H - 0.5 : 0;
    const fs = mobile ? 9 : 11, csz = mobile ? 10 : 12;
    const cardsA = 1 - sm(0.5, 0.9, p1) * 0.85 - sm(0, 0.3, p2) * 0.15;
    if (cardsA > 0.01 && p3 < 1) CARDS.forEach((c, ci) => {
      const bob = Math.sin(time * 0.8 + ci * 1.7) * 4, ox = -px * 18 * c.d, oy = -py * 12 * c.d + bob;
      const x = X(c.u) + ox, y = Y(c.v) + oy, w = c.w * V.w, h = c.h * V.h;
      glass(x, y, w, h, cardsA, 12);
      g.save();
      g.globalAlpha = cardsA;
      if (c.kind === "search") {
        g.strokeStyle = alpha(FG, 0.7);
        g.lineWidth = 1.8;
        g.beginPath();
        g.arc(x + 22, y + h / 2 - 2, 7, 0, TAU);
        g.moveTo(x + 27, y + h / 2 + 3);
        g.lineTo(x + 32, y + h / 2 + 8);
        g.stroke();
        const q = "\uD5C8\uB9AC \uB514\uC2A4\uD06C \uC0B0\uC7AC \uC2E0\uCCAD \uBC29\uBC95", n = p1 > 0 ? q.length : 3 + Math.floor(time * 5 % (q.length + 10));
        g.fillStyle = FG;
        g.font = SANS(mobile ? 10 : 13, 500);
        g.textAlign = "left";
        g.textBaseline = "middle";
        const shown = q.slice(0, Math.min(n, q.length));
        g.fillText(shown, x + 44, y + h / 2);
        if (Math.sin(time * 6) > 0) {
          const tw = g.measureText(shown).width;
          g.fillStyle = VIO;
          g.fillRect(x + 46 + tw, y + h / 2 - 8, 1.5, 16);
        }
      } else if (c.kind === "board") {
        g.fillStyle = MUTED;
        g.font = SANS(fs, 700);
        g.textAlign = "left";
        g.textBaseline = "top";
        g.fillText("\uC9C8\uBB38 \uAC8C\uC2DC\uD310", x + 14, y + 12);
        for (let k = 0; k < 4; k++) {
          const ry = y + 38 + k * ((h - 50) / 4);
          g.fillStyle = "rgba(255,255,255,.08)";
          g.beginPath();
          g.arc(x + 22, ry + 10, 8, 0, TAU);
          g.fill();
          const lift = k < 3 ? sm(0.02 + k * 0.05, 0.25 + k * 0.05, p1) : 0;
          g.globalAlpha = cardsA * (1 - lift);
          squig(x + 38, ry + 7, w * 0.62 - k * 8, alpha(FG, 0.55), 1.5, 1, 1.4, k);
          squig(x + 38, ry + 17, w * 0.38, alpha(FG, 0.3), 1.3, 1, 1.2, k + 3);
          g.globalAlpha = cardsA;
          g.fillStyle = alpha(VIO, 0.2);
          rr(x + w - 36, ry + 3, 24, 14, 7);
          g.fill();
          g.fillStyle = VIO;
          g.font = MONO(fs - 2, 700);
          g.textAlign = "center";
          g.fillText(String(3 + k * 2), x + w - 24, ry + 5);
          g.textAlign = "left";
        }
      } else {
        const th = h * 0.42;
        const gr = g.createLinearGradient(x, y, x + w, y + th);
        gr.addColorStop(0, "#2b2f45");
        gr.addColorStop(1, "#46406e");
        g.fillStyle = gr;
        rr(x + 10, y + 10, w - 20, th, 8);
        g.fill();
        g.fillStyle = "rgba(255,255,255,.08)";
        for (let k = 0; k < 5; k++) g.fillRect(x + 22 + k * (w - 44) / 5, y + 10 + th * (0.45 + k % 2 * 0.12), (w - 44) / 6, th * 0.55 - k % 2 * th * 0.12);
        g.fillStyle = MUTED;
        g.font = SANS(fs, 700);
        g.textBaseline = "top";
        g.fillText("\uB274\uC2A4", x + 14, y + th + 18);
        squig(x + 14, y + th + 40, w * 0.78, alpha(FG, 0.7), 2.2, 1, 1.6, 4);
        squig(x + 14, y + th + 56, w * 0.6, alpha(FG, 0.35), 1.4, 1, 1.3, 6);
        if (!mobile) squig(x + 14, y + th + 70, w * 0.66, alpha(FG, 0.3), 1.4, 1, 1.3, 8);
      }
      g.restore();
    });
    if (p3 < 1) {
      const ca = 1 - sm(0, 0.4, p2);
      if (ca > 0.01) {
        const mins = p1 > 0 ? lerp(23 * 60 + 40 + time * 18 % 240, 4 * 60 + 10 + 24 * 60, sm(0, 0.6, p1)) : 23 * 60 + 40 + time * 18 % 250;
        const m = Math.floor(mins) % (24 * 60), hh = Math.floor(m / 60), mm = m % 60;
        const cx = X(0.94) - 20, cy = Y(0) - (mobile ? -6 : 4), r = mobile ? 10 : 13;
        g.save();
        g.globalAlpha = ca;
        g.strokeStyle = alpha(FG, 0.5);
        g.lineWidth = 1.3;
        g.beginPath();
        g.arc(cx, cy, r, 0, TAU);
        g.stroke();
        const ah = (hh % 12 / 12 + mm / 720) * TAU - Math.PI / 2, am = mm / 60 * TAU - Math.PI / 2;
        g.strokeStyle = FG;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(ah) * r * 0.5, cy + Math.sin(ah) * r * 0.5);
        g.stroke();
        g.strokeStyle = VIO;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(am) * r * 0.8, cy + Math.sin(am) * r * 0.8);
        g.stroke();
        g.restore();
        A.chip(cx - r - 8, cy + 12, p1 > 0.1 ? "\uC0C8\uBCBD \uC790\uB3D9 \uC218\uC9D1" : "\uBC24\uC0AC\uC774 \uC313\uC774\uB294 \uAE00", { a: ca, align: "right", dot: VIO, sub: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`, size: csz });
      }
    }
    const orbR = (ci) => S * (mobile ? 0.09 : 0.085) * (0.62 + 0.55 * Math.sqrt(CL[ci].f));
    if (p1 > 0 && p2 < 0.6) {
      pills.forEach((pl, i) => {
        const c = CL[pl.c], lift = sm(pl.t0, pl.t0 + 0.18, p1), fly = eio(sm(pl.t0 + 0.2, pl.t0 + 0.7, p1)), conv = sm(0.72, 0.98, p1);
        const sx = X(pl.ou), sy = Y(pl.ov) - lift * 22;
        const rad = orbR(pl.c) * (1.7 + pl.rad) * (1 - conv * 0.55), an = pl.ang + time * 0.25 * (i % 2 ? 1 : -1);
        const tx = X(c.u) + Math.cos(an) * rad, ty = Y(c.v) + Math.sin(an) * rad * 0.6;
        const x = lerp(sx, tx, fly), y = lerp(sy, ty, fly);
        const a = lift * (1 - conv * 0.75) * (1 - sm(0, 0.4, p2));
        if (conv < 0.98) pillAt(x, y, pl.t, a, VIO, mobile ? 8 : 10, 0.18);
        else {
          g.fillStyle = `rgba(220,214,255,${a})`;
          g.beginPath();
          g.arc(x, y, 1.6, 0, TAU);
          g.fill();
        }
      });
    }
    const SH = { u: 0.44 };
    const WIN2a = { u: 0.5, v: 0.1, w: 0.48, h: 0.8 }, WIN2b = { u: 0.02, v: 0.1, w: 0.5, h: 0.8 };
    const wk = eio(sm(0, 0.35, p3));
    const win = { u: lerp(WIN2a.u, WIN2b.u, wk), v: WIN2a.v, w: lerp(WIN2a.w, WIN2b.w, wk), h: WIN2a.h };
    const winA = sm(0.05, 0.3, p2) * (1 - sm(0, 0.25, p4));
    if (p1 > 0.55 && p3 < 0.5) {
      CL.forEach((c, ci) => {
        const grow = eback(sm(0.6 + ci * 0.04, 0.9 + ci * 0.02, p1));
        const go = eio(sm(0.08 + ci * 0.06, 0.45 + ci * 0.06, p2)), cross = sm(0.4 + ci * 0.06, 0.5 + ci * 0.06, p2);
        const x = lerp(X(c.u), X(SH.u + 0.03), go) + Math.sin(time * 0.7 + ci) * 3 * (1 - go), y = lerp(Y(c.v), Y(0.3 + ci * 0.11), go) + Math.cos(time * 0.9 + ci * 2) * 3 * (1 - go);
        const r = orbR(ci) * grow * lerp(1, 0.45, go) * (1 - cross);
        orb(x, y, r, 1 - cross, c.label, time, ci);
      });
    }
    if (winA > 0.01) {
      const wx = X(win.u), wy = Y(win.v), ww = win.w * V.w, wh = win.h * V.h;
      aiWindow(wx, wy, ww, wh, winA, time);
      g.save();
      g.globalAlpha = winA;
      const chTop = wy + 52, chH = lerp(wh * 0.5, wh * 0.2, sm(0.1, 0.4, p3)), bw = (ww - 48) / CL.length;
      g.fillStyle = MUTED;
      g.font = SANS(fs, 600);
      g.textAlign = "left";
      g.textBaseline = "top";
      g.fillText("\uC720\uD615\uBCC4 \uC9D1\uACC4", wx + 16, chTop - 8);
      CL.forEach((c, ci) => {
        const k = eout(sm(0.45 + ci * 0.06, 0.62 + ci * 0.06, p2)) + (p3 > 0 ? 1 : 0), kk = clamp(k, 0, 1);
        const bx = wx + 24 + ci * bw + bw * 0.2, bh = (chH - 30) * c.f * kk, by = chTop + 14 + (chH - 30) - bh;
        const gr = g.createLinearGradient(0, by, 0, by + bh);
        gr.addColorStop(0, "#c9bfff");
        gr.addColorStop(1, alpha(VIO, 0.5));
        g.fillStyle = gr;
        rr(bx, by, bw * 0.6, Math.max(bh, 0.1), 4);
        g.fill();
        if (!mobile && chH > 90) {
          g.fillStyle = MUTED;
          g.font = SANS(fs - 1, 500);
          g.textAlign = "center";
          g.textBaseline = "top";
          g.globalAlpha = winA * kk;
          g.fillText(c.label, bx + bw * 0.3, chTop + chH - 10);
          g.globalAlpha = winA;
        }
      });
      const dimA = sm(0.55, 0.85, p2) * (1 - sm(0.05, 0.22, p3));
      if (dimA > 0.01) {
        const rows = [["\uC0C1\uBCD1", ["\uD5C8\uB9AC", "\uC5B4\uAE68", "\uBB34\uB98E"]], ["\uC5C5\uC885", ["\uB3CC\uBD04", "\uBB3C\uB958", "\uAC74\uC124"]], ["\uACBD\uB85C", ["\uC791\uC5C5 \uC911", "\uCD9C\uD1F4\uADFC"]]];
        const ry0 = chTop + chH + 26, rh = Math.min(34, (wy + wh - ry0 - 14) / 3);
        g.globalAlpha = winA * dimA;
        g.fillStyle = MUTED;
        g.font = SANS(fs, 600);
        g.textAlign = "left";
        g.textBaseline = "top";
        g.fillText("\uBB36\uB294 \uAE30\uC900", wx + 16, ry0 - 16);
        rows.forEach(([lab, tags], k) => {
          const ry = ry0 + 10 + k * rh;
          g.fillStyle = "rgba(255,255,255,.035)";
          rr(wx + 14, ry - 2, ww - 28, rh - 6, 7);
          g.fill();
          g.fillStyle = FG;
          g.font = SANS(fs, 700);
          g.textBaseline = "middle";
          g.fillText(lab, wx + 24, ry + (rh - 8) / 2);
          let tx2 = wx + (mobile ? 58 : 72);
          tags.forEach((t) => {
            g.font = SANS(fs - 1, 600);
            const tw2 = g.measureText(t).width + 14;
            g.fillStyle = alpha(VIO, 0.14);
            rr(tx2, ry + (rh - 8) / 2 - 8, tw2, 16, 8);
            g.fill();
            g.fillStyle = "#cfc7ff";
            g.fillText(t, tx2 + 7, ry + (rh - 8) / 2 + 0.5);
            tx2 += tw2 + 5;
          });
          const bx2 = wx + ww - 24 - (mobile ? 40 : 70), bw3 = mobile ? 40 : 70, fk = [0.82, 0.6, 0.44][k];
          g.fillStyle = "rgba(255,255,255,.08)";
          rr(bx2, ry + (rh - 8) / 2 - 2, bw3, 4, 2);
          g.fill();
          g.fillStyle = alpha(VIO, 0.8);
          rr(bx2, ry + (rh - 8) / 2 - 2, bw3 * fk * (0.9 + 0.1 * Math.sin(time + k)), 4, 2);
          g.fill();
        });
        g.globalAlpha = winA;
      }
      g.restore();
      if (p3 > 0) {
        const ay = chTop + chH + 18, lines = [0.86, 0.72, 0.8, 0.5];
        g.save();
        g.globalAlpha = winA;
        g.fillStyle = MUTED;
        g.font = SANS(fs, 600);
        g.textAlign = "left";
        g.textBaseline = "top";
        g.globalAlpha = winA * sm(0.2, 0.3, p3);
        g.fillText("\uC694\uC998 \uB9CE\uC774 \uBB3B\uB294 \uAC83", wx + 16, ay);
        g.globalAlpha = winA;
        let caret = null;
        lines.forEach((l, i) => {
          const k = sm(0.28 + i * 0.12, 0.42 + i * 0.12, p3);
          if (k <= 0) return;
          const ly = ay + 26 + i * (mobile ? 13 : 20);
          squig(wx + 16, ly, (ww - 32) * l, alpha(FG, i === 0 ? 0.8 : 0.5), i === 0 ? 2 : 1.5, k, 1.4, i * 3);
          if (k < 1 || i === lines.length - 1) caret = [wx + 16 + (ww - 32) * l * k + 4, ly];
        });
        if (caret && Math.sin(time * 7) > -0.2) {
          g.fillStyle = VIO;
          g.fillRect(caret[0], caret[1] - 7, 1.6, 14);
        }
        const kA = sm(0.7, 0.9, p3);
        if (kA > 0.01) {
          const ky = Math.min(wy + wh - 34, ay + 26 + lines.length * (mobile ? 13 : 20) + 22);
          g.globalAlpha = winA * kA;
          g.fillStyle = MUTED;
          g.font = SANS(fs, 600);
          g.textAlign = "left";
          g.textBaseline = "top";
          g.fillText("\uCD94\uCC9C \uD0A4\uC6CC\uB4DC", wx + 16, ky);
          let kx = wx + 16;
          const kw = ["\uD5C8\uB9AC \uB514\uC2A4\uD06C \uC0B0\uC7AC", "\uC5B4\uAE68 \uC0B0\uC7AC \uC2B9\uC778", "\uD1F4\uADFC\uAE38 \uC0AC\uACE0", "\uC694\uC591\uBCF4\uD638\uC0AC \uC0B0\uC7AC"];
          kw.forEach((t, i) => {
            g.font = SANS(fs - 1, 600);
            const w2 = g.measureText(t).width + 16;
            if (kx + w2 > wx + ww - 12) return;
            const k2 = sm(0.72 + i * 0.05, 0.85 + i * 0.05, p3);
            g.globalAlpha = winA * k2;
            g.fillStyle = alpha(VIO, 0.16);
            rr(kx, ky + 20, w2, 20, 10);
            g.fill();
            g.strokeStyle = alpha(VIO, 0.45);
            g.stroke();
            g.fillStyle = FG;
            g.textBaseline = "middle";
            g.fillText(t, kx + 8, ky + 30.5);
            kx += w2 + 6;
          });
          const sy0 = ky + 58, sh2 = wy + wh - 16 - sy0;
          if (sh2 > 50 && !mobile) {
            g.globalAlpha = winA * kA;
            g.fillStyle = MUTED;
            g.font = SANS(fs, 600);
            g.textAlign = "left";
            g.textBaseline = "top";
            g.fillText("\uCD5C\uADFC 4\uC8FC \uAD00\uC2EC \uBCC0\uD654", wx + 16, sy0);
            const gx0 = wx + 16, gx1 = wx + ww - 16, gy0 = sy0 + 22, gy1 = sy0 + sh2 - 6;
            g.strokeStyle = "rgba(255,255,255,.05)";
            g.lineWidth = 1;
            for (let q = 0; q < 3; q++) {
              const yy = lerp(gy0, gy1, q / 2);
              g.beginPath();
              g.moveTo(gx0, yy);
              g.lineTo(gx1, yy);
              g.stroke();
            }
            CL.slice(0, 3).forEach((c, ci) => {
              const pr = sm(0.75 + ci * 0.05, 1, p3);
              g.strokeStyle = ci === 0 ? "#cfc7ff" : alpha(VIO, 0.5 - ci * 0.12);
              g.lineWidth = ci === 0 ? 2.2 : 1.5;
              g.beginPath();
              for (let q = 0; q <= 28 * pr; q++) {
                const t2 = q / 28, v2 = 0.3 + c.f * 0.5 * t2 + Math.sin(t2 * 9 + ci * 2) * 0.06 - ci * 0.08;
                const xx = lerp(gx0, gx1, t2), yy = lerp(gy1, gy0, clamp(v2, 0, 1));
                q ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
              }
              g.stroke();
            });
          }
        }
        g.restore();
        const dA = 1 - sm(0, 0.25, p4);
        ["\uCD08\uC548 A", "\uCD08\uC548 B", "\uCD08\uC548 C"].forEach((lab, i) => {
          const k = eout(sm(0.38 + i * 0.12, 0.66 + i * 0.12, p3));
          if (k <= 0.01) return;
          const cx = X(0.57), cw = V.w * 0.41, ch = V.h * (mobile ? 0.25 : 0.24), cy = Y(0.1) + i * (ch + V.h * 0.04) + (mobile ? 0 : 0);
          g.save();
          rr(cx - 2, cy - 2, cw + 4, (ch + 4) * k, 14);
          g.clip();
          glass(cx, cy - (1 - k) * 18, cw, ch, dA, 12, alpha(VIO, i === 0 ? 0.55 : 0.22));
          g.globalAlpha = dA;
          const ty2 = cy - (1 - k) * 18;
          g.fillStyle = alpha(VIO, 0.2);
          rr(cx + 12, ty2 + 12, 46, 18, 9);
          g.fill();
          g.fillStyle = VIO;
          g.font = SANS(fs - 1, 700);
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(lab, cx + 35, ty2 + 21.5);
          squig(cx + 14, ty2 + ch * 0.42, cw * 0.72, alpha(FG, 0.85), mobile ? 2 : 2.8, 1, 1.8, i * 5);
          squig(cx + 14, ty2 + ch * 0.57, cw * 0.56, alpha(FG, 0.4), 1.4, 1, 1.3, i * 5 + 2);
          if (!mobile) squig(cx + 14, ty2 + ch * 0.69, cw * 0.62, alpha(FG, 0.3), 1.4, 1, 1.3, i * 5 + 4);
          pillAt(cx + cw - 50, ty2 + 21, CL[i].label, dA, VIO, fs - 1, 0.1);
          {
            const kind = ["\uAC80\uC0C9 \uAD11\uACE0", "\uBE14\uB85C\uADF8 \uAE00", "\uD604\uC218\uB9C9 \uBB38\uAD6C"][i];
            g.font = SANS(fs - 1, 600);
            const kw2 = g.measureText(kind).width + 14;
            g.fillStyle = "rgba(255,255,255,.06)";
            rr(cx + 12, ty2 + ch - 28, kw2, 18, 9);
            g.fill();
            g.fillStyle = MUTED;
            g.textAlign = "left";
            g.textBaseline = "middle";
            g.fillText(kind, cx + 19, ty2 + ch - 18.5);
            g.strokeStyle = alpha(FG, 0.45);
            g.lineWidth = 1.3;
            const ix2 = cx + cw - 26, iy2 = ty2 + ch - 26;
            rr(ix2, iy2, 10, 12, 2);
            g.stroke();
            rr(ix2 + 4, iy2 + 3, 10, 12, 2);
            g.stroke();
          }
          g.restore();
        });
      }
    }
    const shA = sm(0.1, 0.3, p2) * (1 - sm(0, 0.3, p3));
    if (shA > 0.01) {
      const sx = X(SH.u), y0 = Y(0.16), y1 = Y(0.84);
      g.save();
      g.globalAlpha = shA;
      const gr = g.createLinearGradient(sx - 14, 0, sx + 14, 0);
      gr.addColorStop(0, alpha(TEAL, 0));
      gr.addColorStop(0.5, alpha(TEAL, 0.32));
      gr.addColorStop(1, alpha(TEAL, 0));
      g.fillStyle = gr;
      g.fillRect(sx - 14, y0, 28, y1 - y0);
      g.strokeStyle = alpha(TEAL, 0.85);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(sx, y0);
      g.lineTo(sx, y1);
      g.stroke();
      for (let k = 0; k < 9; k++) {
        const yy = lerp(y0, y1, (k + 0.5) / 9), hx = 7;
        g.strokeStyle = alpha(TEAL, 0.28);
        g.beginPath();
        for (let q = 0; q < 6; q++) {
          const an = q / 6 * TAU + Math.PI / 6;
          const px2 = sx + Math.cos(an) * hx, py2 = yy + Math.sin(an) * hx;
          q ? g.lineTo(px2, py2) : g.moveTo(px2, py2);
        }
        g.closePath();
        g.stroke();
      }
      g.restore();
      PRIV.forEach((pv, i) => {
        const t = (p2 - pv.t0) / 0.32;
        if (t <= 0 || t >= 1.4) return;
        const hitT = 0.55, y = Y(pv.v);
        let x, a = 1;
        if (t < hitT) x = lerp(X(0.08), sx - 28, eio(t / hitT));
        else {
          const b = (t - hitT) / 0.85;
          x = sx - 28 - eout(clamp(b, 0, 1)) * V.w * 0.18;
          a = 1 - clamp(b, 0, 1);
        }
        pillAt(x, y + (t > hitT ? (t - hitT) * 30 * (i % 2 ? 1 : -1) : 0), pv.t, shA * a, RED, mobile ? 8 : 10, 0.14);
        if (t > hitT - 0.05 && t < hitT + 0.35) {
          const k = (t - hitT + 0.05) / 0.4;
          g.strokeStyle = alpha(RED, (1 - k) * 0.9 * shA);
          g.lineWidth = 1.5;
          g.beginPath();
          g.ellipse(sx, y, 6 + k * 10, 10 + k * 24, 0, 0, TAU);
          g.stroke();
        }
      });
      const loopA = sm(0.9, 1, p2) * (1 - sm(0, 0.25, p3));
      if (loopA > 0.01) for (let k = 0; k < 10; k++) {
        const ph = (time * 0.2 + k / 10) % 1, y = Y(0.2 + k * 37 % 10 * 0.065);
        if (k % 2 === 0) {
          const x = lerp(X(0.06), X(win.u) + 18, eio(ph)), a = loopA * Math.min(1, ph * 5) * (1 - sm(0.85, 1, ph));
          g.save();
          g.globalAlpha = a;
          for (let q = 0; q < 3; q++) {
            g.fillStyle = q === 2 ? "#d9d2ff" : alpha(VIO, 0.85);
            g.fillRect(x - 7 + q * 5, y + 4 - (q + 1) * 4, 3.5, (q + 1) * 4);
          }
          g.restore();
        } else {
          const t = ph / 0.6, nm = PRIV[k % PRIV.length].t;
          let x, a = loopA;
          if (t < 1) x = lerp(X(0.06), sx - 26, eio(t));
          else {
            const b = (ph - 0.6) / 0.4;
            x = sx - 26 - eout(b) * V.w * 0.12;
            a *= 1 - b;
          }
          pillAt(x, y + (t > 1 ? (ph - 0.6) * 40 : 0), nm, a, RED, mobile ? 8 : 10, 0.14);
          if (t > 0.95 && t < 1.4) {
            const kk = (t - 0.95) / 0.45;
            g.strokeStyle = alpha(RED, (1 - kk) * 0.8 * loopA);
            g.lineWidth = 1.4;
            g.beginPath();
            g.ellipse(sx, y, 5 + kk * 9, 9 + kk * 20, 0, 0, TAU);
            g.stroke();
          }
        }
      }
      A.callout(sx, Y(0.84), "\uAC1C\uC778\uC815\uBCF4 \uCC28\uB2E8", { a: shA * sm(0.45, 0.6, p2), tone: "warn", sub: "\uC774\uB984\xB7\uC5F0\uB77D\uCC98", size: csz, dir: -1, rise: -26 });
      A.chip(X(win.u) + win.w * V.w - 12, Y(win.v) + 30, "\uC9D1\uACC4\uB9CC \uC77D\uC74C", { a: shA * sm(0.6, 0.75, p2), tone: "ok", align: "right", size: csz - 1 });
    }
    const mapA = sm(0, 0.15, p4) * 1;
    if (p4 > 0 && p6 < 1) {
      const fold = eio(sm(0, 0.32, p4)), tile = eio(sm(0, 0.32, p5));
      const MF = { u: 0.02, v: 0.02, w: 0.96, h: 0.94 }, MT = { u: 0, v: 0.06, w: 0.36, h: 0.4 };
      const mu = lerp(MF.u, MT.u, tile), mv = lerp(MF.v, MT.v, tile), mw = lerp(MF.w, MT.w, tile), mh = lerp(MF.h, MT.h, tile);
      const mx = X(mu), my0 = Y(mv), mW = mw * V.w, mH0 = mh * V.h, mH = mH0 * fold, my = my0 + (mH0 - mH) / 2;
      const ma = mapA * (1 - sm(0, 0.3, p6));
      g.save();
      g.globalAlpha = ma;
      glass(mx, my, mW, Math.max(mH, 2), 1, 14);
      rr(mx, my, mW, Math.max(mH, 2), 14);
      g.clip();
      g.fillStyle = "#121925";
      g.fillRect(mx, my, mW, mH);
      const MX = (u) => mx + u * mW, MY = (v) => my + v * mH;
      MAP.blocks.forEach((b) => {
        const park = b.s > 0.9, bx = MX(b.u), by = MY(b.v), bw = b.w * mW, bh = b.h * mH;
        if (park) {
          g.fillStyle = "rgba(52,96,80,.45)";
          rr(bx, by, bw, bh, 3);
          g.fill();
          return;
        }
        const lift = 2 + b.s * 4;
        g.fillStyle = "rgba(0,0,0,.35)";
        rr(bx + lift, by + lift, bw, bh, 2);
        g.fill();
        const gr = g.createLinearGradient(bx, by, bx, by + bh);
        gr.addColorStop(0, `rgb(${40 + b.s * 18},${48 + b.s * 18},${66 + b.s * 20})`);
        gr.addColorStop(1, `rgb(${28 + b.s * 12},${34 + b.s * 12},${48 + b.s * 14})`);
        g.fillStyle = gr;
        rr(bx, by, bw, bh, 2);
        g.fill();
        g.strokeStyle = "rgba(255,255,255,.06)";
        g.lineWidth = 1;
        g.stroke();
      });
      g.strokeStyle = "rgba(70,110,170,.35)";
      g.lineWidth = mW * 0.03;
      g.beginPath();
      g.moveTo(MX(0), MY(0.93));
      g.bezierCurveTo(MX(0.3), MY(0.86), MX(0.6), MY(1), MX(1), MY(0.9));
      g.stroke();
      const axis = sm(0.4, 0.55, p4) * (1 - tile);
      g.strokeStyle = "rgba(200,210,230,.16)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(MX(0), MY(0.52));
      g.lineTo(MX(1), MY(0.52));
      g.moveTo(MX(0.55), MY(0));
      g.lineTo(MX(0.55), MY(1));
      g.stroke();
      if (axis > 0) {
        const gr = g.createLinearGradient(0, MY(0.45), 0, MY(0.59));
        gr.addColorStop(0, alpha(AMB, 0));
        gr.addColorStop(0.5, alpha(AMB, 0.22 * axis));
        gr.addColorStop(1, alpha(AMB, 0));
        g.fillStyle = gr;
        g.fillRect(MX(0), MY(0.45), mW, mH * 0.14);
      }
      g.strokeStyle = alpha(VIO, 0.75);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(MX(0.02), MY(0.2));
      g.bezierCurveTo(MX(0.3), MY(0.25), MX(0.42), MY(0.55), MX(0.6), MY(0.5));
      g.bezierCurveTo(MX(0.75), MY(0.46), MX(0.85), MY(0.7), MX(0.98), MY(0.74));
      g.stroke();
      [[0.16, 0.22], [0.42, 0.47], [0.6, 0.5], [0.86, 0.66]].forEach(([u, v]) => {
        g.fillStyle = "#121925";
        g.beginPath();
        g.arc(MX(u), MY(v), 4.5, 0, TAU);
        g.fill();
        g.strokeStyle = VIO;
        g.lineWidth = 2;
        g.stroke();
      });
      g.restore();
      if (fold > 0.95) MAP.pins.forEach((pn, i) => {
        const t0 = 0.3 + pn.t0 * 0.18, drop = sm(t0, t0 + 0.08, p4);
        if (drop <= 0) return;
        const out = pn.ok ? 0 : sm(0.55 + pn.t0 * 0.06, 0.66 + pn.t0 * 0.06, p4);
        const top1 = pn.ok === 1 ? eback(sm(0.66, 0.8, p4)) : 0;
        const x = MX(pn.u), yb = MY(pn.v), y = yb - (1 - eout(drop)) * 60 - Math.abs(Math.sin(drop * Math.PI)) * 6 * (1 - drop);
        const s = (mobile ? 0.7 : 1) * (1 - out * 0.6) * (1 + top1 * 0.7) * (tile > 0 ? lerp(1, 0.55, tile) : 1);
        const col = out > 0.2 ? "#566175" : pn.ok === 1 ? AMB : pn.ok ? VIO : "#c7cee0";
        const a = ma * (1 - out);
        if (a <= 0.01) return;
        g.save();
        g.globalAlpha = a;
        if (top1 > 0) {
          const gr = g.createLinearGradient(0, y - 90 * top1 * s, 0, y);
          gr.addColorStop(0, alpha(AMB, 0));
          gr.addColorStop(1, alpha(AMB, 0.4 * top1));
          g.fillStyle = gr;
          g.fillRect(x - 6 * s, y - 90 * top1 * s, 12 * s, 90 * top1 * s);
        }
        g.fillStyle = "rgba(0,0,0,.35)";
        g.beginPath();
        g.ellipse(x, yb + 1, 5 * s, 2 * s, 0, 0, TAU);
        g.fill();
        g.fillStyle = col;
        g.beginPath();
        g.arc(x, y - 13 * s, 7 * s, Math.PI * 0.85, Math.PI * 2.15);
        g.lineTo(x, y);
        g.closePath();
        g.fill();
        g.fillStyle = "#121925";
        g.beginPath();
        g.arc(x, y - 13 * s, 2.6 * s, 0, TAU);
        g.fill();
        g.restore();
        if (pn.ok >= 2 && tile < 0.5) A.chip(x, yb + 32, pn.ok === 2 ? "\uC608\uBE44 A" : "\uC608\uBE44 B", { a: a * sm(0.7, 0.82, p4) * (1 - tile * 2), dot: VIO, size: csz - 2 });
        if (pn.ok === 1 && tile < 0.5) {
          const ca = sm(0.76, 0.92, p4) * (1 - tile * 2);
          if (ca > 0.01 && photo) {
            const pw = Math.min(V.w * 0.34, 240), phh = pw * 0.61, cx = x + (mobile ? -pw / 2 : 18), cy = y - phh - (mobile ? 74 : 92);
            g.save();
            g.globalAlpha = ca;
            g.shadowColor = "rgba(0,0,0,.5)";
            g.shadowBlur = 24;
            rr(cx, cy + (1 - ca) * 12, pw, phh, 10);
            g.fillStyle = "#000";
            g.fill();
            g.shadowColor = "transparent";
            g.save();
            rr(cx, cy + (1 - ca) * 12, pw, phh, 10);
            g.clip();
            g.drawImage(photo, cx, cy + (1 - ca) * 12, pw, phh);
            g.restore();
            g.strokeStyle = "rgba(255,255,255,.18)";
            g.lineWidth = 1;
            rr(cx, cy + (1 - ca) * 12, pw, phh, 10);
            g.stroke();
            g.restore();
            g.save();
            g.globalAlpha = ca;
            g.strokeStyle = alpha(AMB, 0.6);
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(x, y - 24 * 1.7);
            g.lineTo(cx + 10, cy + phh);
            g.stroke();
            g.restore();
            A.chip(cx + pw, cy - 6 + (1 - ca) * 12, "1\uC21C\uC704", { a: ca, align: "right", dot: AMB, sub: "\uD1B5\uADFC\uAE38 \xB7 \uAC8C\uC2DC\uB300 \uC790\uB9AC", size: csz });
          }
        }
      });
      if (tile < 0.5) A.chip(MX(0.04), MY(0.43), "\uD1B5\uADFC\uCD95", { a: axis * sm(0.45, 0.55, p4), align: "left", dot: AMB, size: csz - 1 });
    }
    const fA = sm(0.15, 0.4, p5) * (1 - sm(0, 0.3, p6));
    if (fA > 0.01) {
      const tx = X(0), ty = Y(0.52), tw = V.w * 0.36, th = V.h * 0.4;
      glass(tx, ty, tw, th, fA * sm(0.1, 0.35, p5), 12, alpha(VIO, 0.35));
      g.save();
      g.globalAlpha = fA * sm(0.1, 0.35, p5);
      g.fillStyle = alpha(VIO, 0.2);
      rr(tx + 12, ty + 12, 46, 18, 9);
      g.fill();
      g.fillStyle = VIO;
      g.font = SANS(fs - 1, 700);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("\uAE00\xB7\uAD11\uACE0", tx + 35, ty + 21.5);
      {
        const gr = g.createLinearGradient(tx, ty + 38, tx + tw, ty + th * 0.5);
        gr.addColorStop(0, "#2c2950");
        gr.addColorStop(1, "#4a3f86");
        g.fillStyle = gr;
        rr(tx + 12, ty + 38, tw - 24, th * 0.32, 8);
        g.fill();
        g.fillStyle = "rgba(255,255,255,.75)";
        g.font = SANS(mobile ? 10 : 14, 800);
        g.textAlign = "left";
        g.textBaseline = "middle";
        squig(tx + 24, ty + 38 + th * 0.16, (tw - 48) * 0.6, "rgba(255,255,255,.85)", mobile ? 2.2 : 3, 1, 1.8, 9);
      }
      squig(tx + 14, ty + th * 0.62, tw * 0.72, alpha(FG, 0.7), 2, 1, 1.5, 2);
      squig(tx + 14, ty + th * 0.75, tw * 0.55, alpha(FG, 0.35), 1.4, 1, 1.3, 4);
      squig(tx + 14, ty + th * 0.87, tw * 0.62, alpha(FG, 0.3), 1.4, 1, 1.3, 7);
      g.restore();
      const off = { x: X(0.5), y: Y(0.26) };
      g.save();
      g.globalAlpha = fA;
      const bw2 = S * 0.11, bh2 = S * 0.13;
      const og = g.createRadialGradient(off.x, off.y, 0, off.x, off.y, S * 0.2);
      og.addColorStop(0, alpha(VIO, 0.25));
      og.addColorStop(1, alpha(VIO, 0));
      g.fillStyle = og;
      g.fillRect(off.x - S * 0.2, off.y - S * 0.2, S * 0.4, S * 0.4);
      const bgd = g.createLinearGradient(0, off.y - bh2 / 2, 0, off.y + bh2 / 2);
      bgd.addColorStop(0, "#3a3466");
      bgd.addColorStop(1, "#1d1a36");
      g.fillStyle = bgd;
      rr(off.x - bw2 / 2, off.y - bh2 / 2, bw2, bh2, 4);
      g.fill();
      g.strokeStyle = alpha(VIO, 0.6);
      g.lineWidth = 1;
      g.stroke();
      for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(255,220,150,${0.45 + 0.4 * Math.abs(Math.sin(time * 0.7 + k))})`;
        g.fillRect(off.x - bw2 / 2 + 7 + k % 2 * (bw2 / 2 - 4), off.y - bh2 / 2 + 8 + Math.floor(k / 2) * (bh2 / 4), bw2 / 2 - 12, bh2 / 7);
      }
      g.fillStyle = "#100e1e";
      g.fillRect(off.x - 5, off.y + bh2 / 2 - 12, 10, 12);
      g.restore();
      const ring = time * 0.9 % 1, phx = mobile ? off.x - bw2 / 2 - 18 : off.x + bw2 / 2 + 22, phy = off.y - bh2 / 2 + (mobile ? 30 : 4);
      g.save();
      g.globalAlpha = fA;
      g.translate(phx, phy);
      g.rotate(Math.sin(time * 30) * 0.18 * (ring < 0.3 ? 1 : 0));
      g.fillStyle = TEAL;
      g.beginPath();
      g.roundRect(-7, -4, 14, 8, 4);
      g.fill();
      g.fillRect(-2, 2, 4, 6);
      g.beginPath();
      g.roundRect(-8, 7, 16, 6, 3);
      g.fill();
      g.restore();
      for (let k = 0; k < 2; k++) {
        const rp = (ring + k * 0.5) % 1;
        g.strokeStyle = alpha(TEAL, (1 - rp) * 0.8 * fA);
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(phx, phy + 4, 10 + rp * 14, -1.2, 0.2);
        g.stroke();
      }
      const ix = X(0.62), iy = Y(0.04), iw = V.w * 0.36, ih = V.h * 0.38;
      glass(ix, iy, iw, ih, fA, 12);
      g.save();
      g.globalAlpha = fA;
      g.fillStyle = FG;
      g.font = SANS(mobile ? 10 : 12, 700);
      g.textAlign = "left";
      g.textBaseline = "top";
      g.fillText("\uBB38\uC758 \uC811\uC218", ix + 14, iy + 12);
      const fields = ["\uC720\uD615", "\uC0AC\uACE0 \uC2DC\uAE30", "\uC5F0\uB77D", "\uB0B4\uC6A9"];
      fields.forEach((f, k) => {
        const fy = iy + 40 + k * ((ih - 52) / 4);
        g.fillStyle = MUTED;
        g.font = SANS(fs - 1, 600);
        g.fillText(f, ix + 14, fy);
        const fk = sm(0.35 + k * 0.08, 0.5 + k * 0.08, p5) + (p6 > 0 ? 1 : 0);
        g.fillStyle = "rgba(255,255,255,.06)";
        rr(ix + (mobile ? 54 : 74), fy - 2, iw - (mobile ? 66 : 88), 14, 4);
        g.fill();
        g.fillStyle = k === 0 ? alpha(VIO, 0.7) : "rgba(200,205,220,.35)";
        rr(ix + (mobile ? 54 : 74), fy - 2, (iw - (mobile ? 66 : 88)) * clamp(fk, 0, 1) * (k === 0 ? 0.42 : 0.75 - k * 0.08), 14, 4);
        g.fill();
      });
      g.restore();
      const gates = [{ u: 0.52, h: 0.3, lab: "\uC811\uC218" }, { u: 0.7, h: 0.2, lab: "\uC0C1\uB2F4" }, { u: 0.88, h: 0.12, lab: "\uC218\uC784" }], gy = Y(0.74);
      g.save();
      g.globalAlpha = fA;
      g.fillStyle = alpha(VIO, 0.06);
      g.beginPath();
      g.moveTo(X(0.46), gy - V.h * 0.17);
      g.lineTo(X(0.95), gy - V.h * 0.06);
      g.lineTo(X(0.95), gy + V.h * 0.06);
      g.lineTo(X(0.46), gy + V.h * 0.17);
      g.closePath();
      g.fill();
      gates.forEach((gt) => {
        const hh = gt.h * V.h, x = X(gt.u);
        const gr = g.createLinearGradient(x - 4, 0, x + 4, 0);
        gr.addColorStop(0, alpha(VIO, 0));
        gr.addColorStop(0.5, alpha(VIO, 0.5));
        gr.addColorStop(1, alpha(VIO, 0));
        g.fillStyle = gr;
        g.fillRect(x - 4, gy - hh / 2, 8, hh);
        g.strokeStyle = alpha(VIO, 0.9);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, gy - hh / 2);
        g.lineTo(x, gy - hh / 2 + 8);
        g.moveTo(x, gy + hh / 2 - 8);
        g.lineTo(x, gy + hh / 2);
        g.stroke();
      });
      g.restore();
      gates.forEach((gt) => A.chip(X(gt.u), gy + gt.h * V.h / 2 + 30, gt.lab, { a: fA * sm(0.3, 0.5, p5), dot: gt.lab === "\uC218\uC784" ? TEAL : VIO, size: csz - 1 }));
      const srcPts = [{ x: X(0.18), y: Y(0.26) }, { x: tx + tw * 0.6, y: ty + 10 }];
      DOTS.forEach((d, i) => {
        const ph = (time * 0.075 + d.ph) % 1, src = srcPts[d.src];
        let x = 0, y = 0, a = fA * sm(0.25, 0.5, p5);
        const stopAt = d.r < PASS[2] ? 3 : d.r < PASS[1] ? 2 : 1;
        if (ph < 0.32) {
          const t = eio(ph / 0.32), mx2 = lerp(src.x, off.x, 0.5), my2 = Math.min(src.y, off.y) - 50;
          x = (1 - t) * (1 - t) * src.x + 2 * t * (1 - t) * mx2 + t * t * off.x;
          y = (1 - t) * (1 - t) * src.y + 2 * t * (1 - t) * my2 + t * t * (off.y + bh2 / 2);
        } else if (ph < 0.45) {
          const t = eio((ph - 0.32) / 0.13);
          x = lerp(off.x, X(0.47), t);
          y = lerp(off.y + bh2 / 2, gy + (d.j - 0.5) * V.h * 0.2, t);
        } else {
          const t = (ph - 0.45) / 0.55, gu = [0.47, 0.52, 0.7, 0.88, 0.95], segT = t * 4, si = Math.min(3, Math.floor(segT)), lt = segT - si;
          const stopGate = stopAt;
          const lim = stopGate === 1 ? 1 : stopGate === 2 ? 2 : 4;
          const tt = Math.min(segT, lim), sj = Math.min(3, Math.floor(tt)), lt2 = tt - sj;
          x = lerp(X(gu[sj]), X(gu[sj + 1]), lt2);
          const spread = [0.2, 0.16, 0.1, 0.05, 0.03];
          y = gy + (d.j - 0.5) * V.h * lerp(spread[sj], spread[sj + 1], lt2);
          if (segT > lim) a *= 1 - clamp((segT - lim) / 0.6, 0, 1);
          void si;
          void lt;
        }
        if (a <= 0.01) return;
        const col = d.r < PASS[2] && ph > 0.8 ? TEAL : "#e6e2ff";
        g.fillStyle = alpha(col === TEAL ? TEAL : "#e6e2ff", a);
        g.beginPath();
        g.arc(x, y, mobile ? 1.8 : 2.4, 0, TAU);
        g.fill();
      });
      A.callout(off.x - bw2 / 2, off.y - bh2 / 2, "\uBB38\uC758 \uC804\uD654", { a: fA * sm(0.3, 0.45, p5), tone: "ok", size: csz - 1, dir: -1, rise: 22, run: 10 });
    }
    if (p6 > 0) {
      const la = sm(0.1, 0.4, p6);
      const cx = X(0.5), cy = Y(0.5), rx = V.w * (mobile ? 0.36 : 0.34), ry = V.h * 0.34;
      const ell = (t) => [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry];
      const draw = eio(sm(0.15, 0.7, p6));
      const pts = [];
      for (let k = 0; k <= 120; k++) {
        const t = -Math.PI / 2 + k / 120 * TAU;
        pts.push(ell(t));
      }
      g.save();
      g.globalAlpha = la * 0.9;
      g.strokeStyle = alpha(VIO, 0.35);
      g.lineWidth = 2;
      g.beginPath();
      for (let k = 0; k <= 120 * draw; k++) {
        const [x, y] = pts[k];
        k ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      g.restore();
      const back = pts.slice(90, 121);
      if (draw > 0.95) {
        A.flow(back, time, { col: TEAL, a: la, n: 3, speed: 0.35, w: 2.4 });
        A.flow(pts.slice(0, 91), time, { col: VIO, a: la, n: 6, speed: 0.18, w: 2 });
      }
      const nodes = [
        { t: -Math.PI / 2, lab: "\uC0C8\uBCBD \uC218\uC9D1", sub: "\uACE0\uAC1D\uC758 \uB9D0", icon: "moon" },
        { t: 0, lab: "AI \uBD84\uC11D", sub: "\uC9D1\uACC4\uB9CC", icon: "ai" },
        { t: Math.PI / 2, lab: "\uAD11\uACE0\xB7\uAE00", sub: "\uC790\uB9AC\xB7\uBB38\uAD6C", icon: "pin" },
        { t: Math.PI, lab: "\uBB38\uC758\xB7\uC218\uC784", sub: "\uD55C \uD750\uB984", icon: "phone" }
      ];
      nodes.forEach((n, i) => {
        const k = eback(sm(0.25 + i * 0.1, 0.5 + i * 0.1, p6));
        if (k <= 0.01) return;
        const [x, y] = ell(n.t), w = mobile ? 92 : Math.min(150, V.w * 0.24), h = mobile ? 50 : 66;
        g.save();
        g.translate(x, y);
        g.scale(k, k);
        glass(-w / 2, -h / 2, w, h, la, 12, alpha(i === 3 ? TEAL : VIO, 0.5));
        g.globalAlpha = la;
        const ix = -w / 2 + (mobile ? 18 : 24), iy = 0, ic = i === 3 ? TEAL : VIO;
        const ig = g.createRadialGradient(ix, iy, 0, ix, iy, 18);
        ig.addColorStop(0, alpha(ic, 0.35));
        ig.addColorStop(1, alpha(ic, 0));
        g.fillStyle = ig;
        g.fillRect(ix - 18, iy - 18, 36, 36);
        g.fillStyle = ic;
        g.strokeStyle = ic;
        g.lineWidth = 1.8;
        if (n.icon === "moon") {
          g.beginPath();
          g.arc(ix, iy, 8, 0, TAU);
          g.fill();
          g.fillStyle = "#1a1f2e";
          g.beginPath();
          g.arc(ix + 4, iy - 3, 7, 0, TAU);
          g.fill();
        } else if (n.icon === "ai") {
          for (let q = 0; q < 3; q++) {
            g.fillRect(ix - 8 + q * 6, iy + 6 - (q + 1) * 4, 4, (q + 1) * 4);
          }
        } else if (n.icon === "pin") {
          g.beginPath();
          g.arc(ix, iy - 3, 6, Math.PI * 0.85, Math.PI * 2.15);
          g.lineTo(ix, iy + 7);
          g.closePath();
          g.fill();
          g.fillStyle = "#1a1f2e";
          g.beginPath();
          g.arc(ix, iy - 3, 2.2, 0, TAU);
          g.fill();
        } else {
          g.beginPath();
          g.roundRect(ix - 7, iy - 6, 14, 7, 3.5);
          g.fill();
          g.fillRect(ix - 2, iy, 4, 4);
          g.beginPath();
          g.roundRect(ix - 8, iy + 3, 16, 5, 2.5);
          g.fill();
        }
        g.fillStyle = FG;
        g.font = SANS(mobile ? 10 : 13, 700);
        g.textAlign = "left";
        g.textBaseline = "middle";
        g.fillText(n.lab, ix + (mobile ? 14 : 20), iy - (mobile ? 6 : 8));
        g.fillStyle = MUTED;
        g.font = SANS(mobile ? 8.5 : 11, 500);
        g.fillText(n.sub, ix + (mobile ? 14 : 20), iy + (mobile ? 7 : 10));
        g.restore();
      });
      const ca = sm(0.6, 0.9, p6);
      if (ca > 0.01) CL.forEach((c, ci) => {
        const an = time * 0.22 + ci / CL.length * TAU, r = S * 0.05 * (0.7 + 0.5 * Math.sqrt(c.f));
        orb(cx + Math.cos(an) * rx * 0.36, cy + Math.sin(an) * ry * 0.36, r, ca, mobile ? "" : c.label, time, ci);
      });
      const [bx, by] = pts[105];
      A.chip(bx - 10, by - 14, "\uB2E4\uC2DC \uB370\uC774\uD130\uB85C", { a: la * sm(0.7, 0.9, p6), tone: "ok", align: "right", size: csz - 1 });
    }
    if (!mobile) {
      const gr = g.createLinearGradient(0, 0, V.x, 0);
      gr.addColorStop(0, alpha(BGC, 0.95));
      gr.addColorStop(0.62, alpha(BGC, 0.6));
      gr.addColorStop(1, alpha(BGC, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, V.x, H);
    } else {
      const gr = g.createLinearGradient(0, H * 0.58, 0, H);
      gr.addColorStop(0, alpha(BGC, 0));
      gr.addColorStop(0.3, alpha(BGC, 0.92));
      gr.addColorStop(1, alpha(BGC, 1));
      g.fillStyle = gr;
      g.fillRect(0, H * 0.58, W, H * 0.42);
    }
    {
      const gr = g.createLinearGradient(0, H - 110, 0, H);
      gr.addColorStop(0, alpha(BGC, 0));
      gr.addColorStop(1, alpha(BGC, 0.8));
      g.fillStyle = gr;
      g.fillRect(0, H - 110, W, 110);
    }
    void LINE;
    void mapA;
  }
  function still(pos) {
    render(pos, 0, { x: 0, y: 0, on: false });
    return canvas.toDataURL("image/webp", 0.85);
  }
  resize();
  const ready = (document.fonts?.ready ?? Promise.resolve()).then(() => void 0);
  return { resize, render, still, ready, beats: LABOR.durations.length };
}

// tools/film/v3-film/src/brainstorm.meta.ts
var BRAINSTORM = {
  chapters: [
    { id: "BS-1", rail: "\uC2DC\uC791", copy: "-", first: 0 },
    { id: "BS-2", rail: "\uAC00\uC9C0", copy: "\uC544\uC774\uB514\uC5B4 \uD655\uC7A5", first: 2 },
    { id: "BS-3", rail: "\uBA54\uBAA8", copy: "-", first: 4 },
    { id: "BS-4", rail: "\uD568\uAED8", copy: "\uD300\uC6D0\uACFC \uD568\uAED8", first: 5 }
  ],
  // 비트 b 로 들어오는 전환 길이(초). 0 = BS-1a(도착)
  //        1a  1b   2a   2b   3a   4a   4b
  durations: [0, 3.4, 4.4, 3.4, 4, 4.4, 4.4],
  summary: { text: "\uD300 \uD504\uB85C\uC81D\uD2B8\uB97C \uC704\uD574 \uC9C1\uC811 \uB9CC\uB4E0 \uB9C8\uC778\uB4DC\uB9F5 \uD654\uC774\uD2B8\uBCF4\uB4DC", features: ["\uAC00\uC9C0\uB97C \uBED7\uC5B4 \uB05D\uC5C6\uC774 \uB113\uD788\uB294 \uC544\uC774\uB514\uC5B4", "\uC62E\uACA8\uB3C4 \uB530\uB77C\uBD99\uB294 \uC5F0\uACB0\uC120", "\uC0C9\uACFC \uD06C\uAE30\uB97C \uBC14\uAFB8\uB294 \uBA54\uBAA8\uC9C0", "\uB9C1\uD06C \uD558\uB098\uB85C \uD300 \uACF5\uC720, \uC791\uC131\uC790 \uAE30\uB85D"] },
  notes: [
    "\uBE48 \uD654\uC774\uD2B8\uBCF4\uB4DC\uC5D0\uC11C \uC2DC\uC791\uD569\uB2C8\uB2E4.",
    "\uC67C\uCABD \uB3C4\uAD6C\uC5D0\uC11C \uB369\uC5B4\uB9AC\uB97C \uB04C\uC5B4\uB2E4 \uB193\uACE0 \uCCAB \uC544\uC774\uB514\uC5B4\uB97C \uC801\uC2B5\uB2C8\uB2E4.",
    "\uB369\uC5B4\uB9AC\uB9C8\uB2E4 \uAC00\uC9C0\uB97C \uBED7\uC5B4 \uC0DD\uAC01\uC744 \uB113\uD799\uB2C8\uB2E4. \uB369\uC5B4\uB9AC\uB97C \uC62E\uAE30\uBA74 \uC5F0\uACB0\uC120\uC774 \uAC00\uAE4C\uC6B4 \uCABD\uC73C\uB85C \uB530\uB77C\uBD99\uC2B5\uB2C8\uB2E4.",
    "\uAC00\uC9C0\uAC00 \uBA87 \uACB9\uC73C\uB85C \uC774\uC5B4\uC838\uB3C4 \uD55C \uD654\uBA74\uC5D0\uC11C \uC804\uCCB4\uB97C \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
    "\uBA54\uBAA8\uC9C0\uB97C \uBD99\uC5EC \uB367\uBD99\uC77C \uB0B4\uC6A9\uC744 \uC801\uACE0, \uC0C9\uACFC \uD22C\uBA85\uB3C4, \uD06C\uAE30\uB97C \uBC14\uAFC9\uB2C8\uB2E4.",
    "\uC774\uB984\uC744 \uC801\uC5B4 \uC800\uC7A5\uD558\uBA74 \uD300 \uBCF4\uB4DC \uBAA9\uB85D\uC5D0 \uC62C\uB77C\uAC11\uB2C8\uB2E4. \uB9C1\uD06C \uD558\uB098\uB85C \uD300\uC6D0\uACFC \uB098\uB20C \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
    "\uB2E4\uB978 \uD300\uC6D0\uC774 \uB098\uC911\uC5D0 \uBCF4\uB4DC\uB97C \uC5F4\uC5B4 \uAC00\uC9C0\uB97C \uC774\uC5B4 \uBD99\uC774\uBA74, \uC791\uC131\uC790\uAC00 \uD568\uAED8 \uAE30\uB85D\uB429\uB2C8\uB2E4."
  ]
};

// tools/film/v3-film/src/brainstorm.ts
var TAU2 = Math.PI * 2;
var clamp2 = (x, a, b) => x < a ? a : x > b ? b : x;
var lerp2 = (a, b, t) => a + (b - a) * t;
var sm2 = (e0, e1, x) => {
  const t = clamp2((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
var eio2 = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
var eout2 = (x) => 1 - Math.pow(1 - x, 3);
var eback2 = (x) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
var lerpR = (a, b, t) => ({ x: lerp2(a.x, b.x, t), y: lerp2(a.y, b.y, t), w: lerp2(a.w, b.w, t), h: lerp2(a.h, b.h, t) });
var C = { bg: "#0d141c", surface: "#161f29", surface2: "#1f2a36", border: "#263441", border2: "#33465a", text: "#e8eef4", muted: "#93a2b2", accent: "#ea9b36", accentStrong: "#f5b968", accentSoft: "#2a2013", teal: "#5fc4a8" };
var NOTE_BG = ["#fff3b0", "#ffd7e3", "#cfe6ff"];
var NODES = [
  { id: "R", x: 0, y: 0, text: "\uD300 \uD504\uB85C\uC81D\uD2B8 \uC8FC\uC81C", t: -1, lv: 0 },
  { id: "A", x: -250, y: -120, text: "\uC790\uB8CC \uC870\uC0AC", t: 0.04, lv: 1, parent: "R" },
  { id: "B", x: 250, y: -120, text: "\uC5ED\uD560 \uBD84\uB2F4", t: 0.11, lv: 1, parent: "R" },
  { id: "C", x: -250, y: 130, text: "\uBC1C\uD45C \uAD6C\uC131", t: 0.18, lv: 1, parent: "R" },
  { id: "D", x: 250, y: 130, text: "\uC77C\uC815 \uC815\uB9AC", t: 0.25, lv: 1, parent: "R" },
  { id: "A1", x: -470, y: -210, text: "\uB17C\uBB38 \uC138 \uD3B8", t: 0.33, lv: 2, parent: "A" },
  { id: "A2", x: -480, y: -50, text: "\uD604\uC7A5 \uC778\uD130\uBDF0", t: 0.39, lv: 2, parent: "A" },
  { id: "B1", x: 480, y: -200, text: "\uC870\uC7A5 \xB7 \uC11C\uAE30", t: 0.45, lv: 2, parent: "B" },
  { id: "C1", x: -470, y: 220, text: "\uB3C4\uC785 \uC601\uC0C1", t: 0.51, lv: 2, parent: "C" },
  { id: "D1", x: 470, y: 220, text: "\uC911\uAC04 \uC810\uAC80", t: 0.57, lv: 2, parent: "D" },
  // 2b 에서 펼쳐지는 셋째 겹
  { id: "A1a", x: -660, y: -290, text: "\uC694\uC57D \uACF5\uC720", t: 0.3, lv: 3, parent: "A1", beat: 3 },
  { id: "A2a", x: -680, y: -20, text: "\uC9C8\uBB38\uC9C0", t: 0.42, lv: 3, parent: "A2", beat: 3 },
  { id: "B1a", x: 680, y: -280, text: "\uD68C\uC758\uB85D", t: 0.36, lv: 3, parent: "B1", beat: 3 },
  { id: "C1a", x: -660, y: 300, text: "\uB300\uBCF8 \uCD08\uC548", t: 0.48, lv: 3, parent: "C1", beat: 3 },
  { id: "D1a", x: 660, y: 300, text: "\uD53C\uB4DC\uBC31 \uBC18\uC601", t: 0.54, lv: 3, parent: "D1", beat: 3 },
  { id: "D2", x: 470, y: 60, text: "\uB9C8\uAC10\uC77C", t: 0.6, lv: 2, parent: "D", beat: 3 },
  // 4b: 다른 팀원이 이어 붙인 가지
  { id: "T1", x: 330, y: 340, text: "\uB9AC\uD5C8\uC124", t: 0.5, lv: 2, parent: "D", beat: 6, teal: true },
  { id: "T2", x: 110, y: 320, text: "\uC7A5\uBE44 \uB300\uC5EC", t: 0.6, lv: 2, parent: "D", beat: 6, teal: true }
];
var byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
var kids = (id) => NODES.filter((n) => n.parent === id).length;
var B_MOVED = { x: 190, y: -300 };
var NOTE = { x: -150, y: -330 };
function createScene2(canvas) {
  const g = canvas.getContext("2d");
  const css = getComputedStyle(document.documentElement);
  const BGC = css.getPropertyValue("--bg").trim() || "#0c1016";
  const FG = css.getPropertyValue("--fg").trim() || "#e6ebf1";
  const MUTED = css.getPropertyValue("--muted").trim() || "#8796a8";
  const SANS = (s, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s, w = 600) => `${w} ${s}px ui-monospace, "SFMono-Regular", Consolas, monospace`;
  const A = makeAnnot(g, { sans: SANS, fg: FG, muted: MUTED });
  const alpha = (hex, a) => {
    const h = hex.replace("#", "");
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp2(a, 0, 1)})`;
  };
  const rr = (x, y, w, h, r) => {
    g.beginPath();
    g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  };
  let W = 1, H = 1, DPR = 1, mobile = false;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  let B1 = V, B2 = V, L = V;
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    mobile = W < 820;
    if (mobile) {
      V.x = 16;
      V.y = H * 0.13;
      V.w = W - 32;
      V.h = H * 0.42;
    } else {
      V.x = W * 0.06;
      V.y = H * 0.08;
      V.w = W * 0.88;
      V.h = H * 0.84;
    }
    B1 = { ...V };
    if (mobile) {
      B2 = { x: V.x, y: V.y, w: V.w, h: V.h * 0.6 };
      L = { x: V.x, y: V.y + V.h * 0.6 + 8, w: V.w, h: V.h * 0.4 - 8 };
    } else {
      const gap = 14, lw = Math.max(220, V.w * 0.32);
      B2 = { x: V.x, y: V.y, w: V.w - lw - gap, h: V.h };
      L = { x: V.x + V.w - lw, y: V.y, w: lw, h: V.h };
    }
  }
  const fit = (r, bw, bh) => Math.min((r.w - (mobile ? 24 : 80)) / bw, (r.h - 70) / bh);
  const toS = (t, x, y) => [t.ox + (x - t.cx) * t.z, t.oy + (y - t.cy) * t.z];
  const boardT = (r, z, cx = 0, cy = 10) => ({ cx, cy, z, ox: r.x + r.w / 2 + (mobile ? 0 : 22), oy: r.y + 20 + (r.h - 20) / 2 });
  const tw = /* @__PURE__ */ new Map();
  const nodeScale = (n, extra = 1) => (n.lv === 0 ? 1.3 : kids(n.id) >= 2 ? 1.16 : kids(n.id) >= 1 ? 1.06 : 1) * extra;
  function nodeSize(n, ns) {
    let w = tw.get(n.text);
    if (w == null) {
      g.font = SANS(14, 600);
      w = g.measureText(n.text).width;
      tw.set(n.text, w);
    }
    return { w: Math.max(118, w + 34) * ns, h: 44 * ns };
  }
  function edgePts(ax, ay, aw, ah, bx, by, bw, bh) {
    const dx = bx - ax, dy = by - ay;
    let s, e;
    if (Math.abs(dx) / (aw + bw) > Math.abs(dy) / (ah + bh)) {
      const sg = Math.sign(dx) || 1;
      s = [ax + sg * aw / 2, ay, sg, 0];
      e = [bx - sg * bw / 2, by, -sg, 0];
    } else {
      const sg = Math.sign(dy) || 1;
      s = [ax, ay + sg * ah / 2, 0, sg];
      e = [bx, by - sg * bh / 2, 0, -sg];
    }
    const d = Math.hypot(e[0] - s[0], e[1] - s[1]) * 0.45;
    return [s[0], s[1], s[0] + s[2] * d, s[1] + s[3] * d, e[0] + e[2] * d, e[1] + e[3] * d, e[0], e[1]];
  }
  const bez = (p, t) => {
    const u = 1 - t;
    return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6], u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]];
  };
  function state(p) {
    const [, p1, p2, p3, p4, p5, p6] = p;
    const reached = (b) => p[b] > 0 || b <= 0;
    return {
      show: (n) => {
        if (n.id === "R") return p1 > 0 || reached(2) ? p2 > 0 || p3 > 0 ? 1 : sm2(0.6, 0.66, p1) : 0;
        if (n.beat === 6) return sm2(n.t + 0.04, n.t + 0.1, p6);
        if (n.beat === 3) return sm2(n.t + 0.04, n.t + 0.1, p3);
        return sm2(n.t + 0.04, n.t + 0.1, p2);
      },
      edge: (n) => {
        const q = n.beat === 6 ? p6 : n.beat === 3 ? p3 : p2;
        if (q <= 0) return 0;
        return sm2(n.t - 0.06, n.t + 0.04, q);
      },
      pos: (n) => {
        if (n.id !== "B") return { x: n.x, y: n.y };
        const k = eio2(sm2(0.7, 0.9, p2));
        return { x: lerp2(n.x, B_MOVED.x, k), y: lerp2(n.y, B_MOVED.y, k) };
      },
      ring: (n) => {
        if (n.id === "R") return p1 > 0.62 && p2 === 0 ? 1 : 0;
        if (n.id === "B") return p2 > 0.66 && p3 === 0 ? sm2(0.66, 0.7, p2) * (1 - sm2(0.96, 1, p2)) : 0;
        if (n.id === "A") return p4 > 0.84 && p5 === 0 ? 1 : 0;
        if (n.id === "D") return p6 > 0.38 && p6 < 0.75 ? 1 : 0;
        return 0;
      },
      ns: (n) => nodeScale(n, n.id === "A" ? lerp2(1, 1.4, eout2(sm2(0.84, 0.98, p4))) : 1),
      typed: (n) => {
        if (n.id !== "R" || p2 > 0 || p3 > 0) return n.text;
        const k = sm2(0.66, 0.95, p1);
        return n.text.slice(0, Math.round(k * n.text.length));
      },
      note: p4 > 0 || p5 > 0 || p6 > 0 ? (() => {
        const drop = sm2(0.24, 0.3, p4), col = p4 < 0.36 ? 0 : p4 < 0.46 ? 1 : 2;
        return { a: p4 > 0 && p4 < 0.24 ? 0 : 1, col: p5 > 0 || p6 > 0 ? 2 : col, op: lerp2(1, 0.82, sm2(0.52, 0.62, p4)), s: lerp2(1, 1.45, eout2(sm2(0.64, 0.82, p4))) * (p4 > 0 && p4 < 0.3 ? eback2(drop) : 1) };
      })() : null
    };
  }
  function drawMap(t, st, a, mini = false) {
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    const geo = /* @__PURE__ */ new Map();
    for (const n of NODES) {
      const p = st.pos(n), s = nodeSize(n, st.ns(n));
      geo.set(n.id, { x: p.x, y: p.y, w: s.w, h: s.h });
    }
    for (const n of NODES) {
      if (!n.parent) continue;
      const e = st.edge(n);
      if (e <= 0) continue;
      const pa = geo.get(n.parent), pb = geo.get(n.id);
      const ep = edgePts(pa.x, pa.y, pa.w, pa.h, pb.x, pb.y, pb.w, pb.h);
      const sp = ep.map((v, i) => i % 2 === 0 ? t.ox + (v - t.cx) * t.z : t.oy + (v - t.cy) * t.z);
      g.strokeStyle = n.teal ? C.teal : C.accent;
      g.lineWidth = Math.max(1, 2 * Math.min(1.4, t.z));
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(sp[0], sp[1]);
      const steps = 24, end = Math.ceil(steps * e);
      for (let i = 1; i <= end; i++) {
        const q = bez(sp, Math.min(e, i / steps));
        g.lineTo(q[0], q[1]);
      }
      g.stroke();
      if (!mini && e > 0 && e < 1) {
        const q = bez(sp, e);
        g.fillStyle = "#fff6e6";
        g.beginPath();
        g.arc(q[0], q[1], 2.6, 0, TAU2);
        g.fill();
      }
    }
    if (st.note && st.note.a > 0) {
      const nt = st.note, w0 = 150 * nt.s, h0 = 104 * nt.s;
      const [x, y] = toS(t, NOTE.x, NOTE.y), w = w0 * t.z, h = h0 * t.z;
      g.save();
      g.globalAlpha = a * nt.a * nt.op;
      if (!mini) {
        g.shadowColor = "rgba(0,0,0,.35)";
        g.shadowBlur = 18;
        g.shadowOffsetY = 6;
      }
      g.fillStyle = NOTE_BG[nt.col];
      rr(x, y, w, h, 4 * t.z);
      g.fill();
      g.shadowColor = "transparent";
      g.fillStyle = "rgba(0,0,0,.06)";
      g.beginPath();
      g.moveTo(x + w, y + h - 14 * t.z);
      g.lineTo(x + w - 14 * t.z, y + h);
      g.lineTo(x + w, y + h);
      g.fill();
      if (!mini && t.z * 13 > 6) {
        g.fillStyle = "#1a1a1a";
        g.font = SANS(13 * t.z * Math.min(1.25, nt.s), 700);
        g.textAlign = "left";
        g.textBaseline = "top";
        g.fillText("\uCC38\uACE0 \uC790\uB8CC", x + 12 * t.z, y + 12 * t.z);
        g.font = SANS(12 * t.z * Math.min(1.25, nt.s), 500);
        g.fillStyle = "#3a3a3a";
        g.fillText("\uACF5\uC720 \uD3F4\uB354 \uB9C1\uD06C", x + 12 * t.z, y + 34 * t.z * Math.min(1.25, nt.s));
        g.fillText("\uC778\uD130\uBDF0 \uB179\uCDE8 \uC815\uB9AC", x + 12 * t.z, y + 54 * t.z * Math.min(1.25, nt.s));
      }
      g.restore();
    }
    for (const n of NODES) {
      const sh = st.show(n);
      if (sh <= 1e-3) continue;
      const gm = geo.get(n.id), k = sh < 1 ? eback2(sh) : 1;
      const [cx, cy] = toS(t, gm.x, gm.y), w = gm.w * t.z * k, h = gm.h * t.z * k;
      g.save();
      g.globalAlpha = a * Math.min(1, sh * 2);
      if (!mini) {
        g.shadowColor = "rgba(0,0,0,.5)";
        g.shadowBlur = 22 * t.z;
        g.shadowOffsetY = 8 * t.z;
      }
      g.fillStyle = C.surface;
      rr(cx - w / 2, cy - h / 2, w, h, 12 * t.z * k);
      g.fill();
      g.shadowColor = "transparent";
      const ring = st.ring(n);
      g.strokeStyle = n.teal ? C.teal : ring > 0 ? C.accent : C.border2;
      g.lineWidth = n.teal || ring > 0 ? 1.6 : 1;
      g.stroke();
      if (ring > 0) {
        g.globalAlpha = a * ring * 0.35;
        g.lineWidth = 4;
        g.strokeStyle = n.teal ? C.teal : C.accent;
        rr(cx - w / 2 - 2, cy - h / 2 - 2, w + 4, h + 4, 13 * t.z);
        g.stroke();
        g.globalAlpha = a * Math.min(1, sh * 2);
      }
      if (n.lv === 0) {
        g.fillStyle = C.accent;
        rr(cx - w / 2 + 10 * t.z, cy - 7 * t.z, 3 * t.z, 14 * t.z, 1.5 * t.z);
        g.fill();
      }
      const fpx0 = 14 * st.ns(n) * t.z * k, fpx = mini ? fpx0 : Math.max(fpx0, Math.min(8, h * 0.42));
      if (fpx >= (mini ? 6 : 5)) {
        const txt = st.typed(n);
        g.fillStyle = C.text;
        g.font = SANS(fpx, n.lv <= 1 ? 700 : 600);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(txt, cx + (n.lv === 0 ? 4 * t.z : 0), cy + 0.5, w * 0.88);
        if (n.id === "R" && txt.length < n.text.length) {
          const tw2 = g.measureText(txt).width;
          g.fillStyle = C.accent;
          g.fillRect(cx + 4 * t.z + tw2 / 2 + 2, cy - fpx * 0.6, 1.6, fpx * 1.2);
        }
      } else {
        g.fillStyle = alpha(C.text, 0.5);
        rr(cx - w * 0.3, cy - 1.5, w * 0.6, 3, 1.5);
        g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  function boardFrame(r, a, opts = {}) {
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    g.shadowColor = "rgba(0,0,0,.45)";
    g.shadowBlur = 30;
    g.shadowOffsetY = 10;
    g.fillStyle = C.bg;
    rr(r.x, r.y, r.w, r.h, 14);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = C.border;
    g.lineWidth = 1;
    g.stroke();
    g.save();
    rr(r.x, r.y, r.w, r.h, 14);
    g.clip();
    g.fillStyle = alpha("#93a2b2", 0.16);
    const step = mobile ? 16 : 22;
    for (let y = r.y + 40 + step / 2; y < r.y + r.h; y += step) for (let x = r.x + step / 2; x < r.x + r.w; x += step) g.fillRect(x, y, 1.2, 1.2);
    g.restore();
    g.fillStyle = alpha(C.surface, 0.92);
    rr(r.x, r.y, r.w, 40, 14);
    g.fill();
    g.fillRect(r.x, r.y + 26, r.w, 14);
    g.strokeStyle = C.border;
    g.beginPath();
    g.moveTo(r.x, r.y + 40);
    g.lineTo(r.x + r.w, r.y + 40);
    g.stroke();
    g.fillStyle = C.accent;
    g.beginPath();
    g.arc(r.x + 16, r.y + 20, 3, 0, TAU2);
    g.fill();
    g.fillStyle = C.text;
    g.font = SANS(mobile ? 11 : 13, 700);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(opts.title ?? "\uD300 \uD504\uB85C\uC81D\uD2B8 \uBE0C\uB808\uC778\uC2A4\uD1A0\uBC0D", r.x + 28, r.y + 20, r.w - 140);
    const bw = mobile ? 46 : 58, bx = r.x + r.w - bw - 10, by = r.y + 8, hi = opts.saveHi ?? 0;
    g.fillStyle = hi > 0 ? C.accentStrong : C.accent;
    rr(bx, by, bw, 24, 8);
    g.fill();
    if (hi > 0) {
      g.globalAlpha = a * hi;
      g.strokeStyle = C.accentStrong;
      g.lineWidth = 3;
      rr(bx - 3, by - 3, bw + 6, 30, 10);
      g.stroke();
      g.globalAlpha = a;
    }
    g.fillStyle = "#1b1204";
    g.font = SANS(mobile ? 10 : 12, 700);
    g.textAlign = "center";
    g.fillText("\uC800\uC7A5", bx + bw / 2, by + 12.5);
    if (!mobile) {
      g.strokeStyle = C.muted;
      g.lineWidth = 1.4;
      const sx = bx - 26;
      g.beginPath();
      g.arc(sx, by + 12, 6, 0, TAU2);
      g.moveTo(sx - 3, by + 12);
      g.lineTo(sx + 3, by + 12);
      g.stroke();
    }
    g.restore();
  }
  function drawTools(r, a) {
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    {
      const tx = r.x + 10, ty = r.y + 52, tsz = mobile ? 30 : 38;
      g.fillStyle = alpha(C.surface, 0.95);
      rr(tx, ty, tsz + 8, tsz * 4 + 20, 10);
      g.fill();
      g.strokeStyle = C.border;
      g.stroke();
      for (let i = 0; i < 4; i++) {
        const ix = tx + 4 + tsz / 2, iy = ty + 6 + i * (tsz + 3) + tsz / 2;
        g.strokeStyle = C.muted;
        g.fillStyle = C.muted;
        g.lineWidth = 1.5;
        if (i === 0) {
          rr(ix - tsz * 0.3, iy - tsz * 0.18, tsz * 0.6, tsz * 0.36, 4);
          g.stroke();
        } else if (i === 1) {
          g.fillStyle = NOTE_BG[0];
          g.fillRect(ix - tsz * 0.22, iy - tsz * 0.22, tsz * 0.44, tsz * 0.44);
        } else if (i === 2) {
          g.font = SANS(tsz * 0.42, 700);
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("T", ix, iy + 1);
        } else {
          g.beginPath();
          g.moveTo(ix - tsz * 0.25, iy + tsz * 0.15);
          g.bezierCurveTo(ix - tsz * 0.05, iy + tsz * 0.15, ix + tsz * 0.05, iy - tsz * 0.15, ix + tsz * 0.25, iy - tsz * 0.15);
          g.stroke();
        }
      }
    }
    g.restore();
  }
  const toolPos = (r, i) => {
    const tsz = mobile ? 30 : 38;
    return [r.x + 10 + 4 + tsz / 2, r.y + 52 + 6 + i * (tsz + 3) + tsz / 2];
  };
  function cursor(x, y, a, col = "#ffffff", name = "", press = 0) {
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    g.translate(x, y);
    const s = mobile ? 0.85 : 1;
    g.scale(s, s);
    if (press > 0) {
      g.strokeStyle = col;
      g.globalAlpha = a * (1 - press);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 6 + press * 16, 0, TAU2);
      g.stroke();
      g.globalAlpha = a;
    }
    g.shadowColor = "rgba(0,0,0,.5)";
    g.shadowBlur = 6;
    g.shadowOffsetY = 2;
    g.fillStyle = col;
    g.strokeStyle = "#0c1016";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 17);
    g.lineTo(4.4, 13.2);
    g.lineTo(7.6, 20);
    g.lineTo(10.2, 18.8);
    g.lineTo(7.2, 12.2);
    g.lineTo(12.6, 12);
    g.closePath();
    g.fill();
    g.shadowColor = "transparent";
    g.stroke();
    if (name) {
      g.font = SANS(11, 700);
      const w = g.measureText(name).width + 14;
      g.fillStyle = col;
      rr(12, 20, w, 19, 9.5);
      g.fill();
      g.fillStyle = "#0c1016";
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText(name, 19, 30);
    }
    g.restore();
  }
  const OLD = [
    { tag: "#7C2", title: "\uB3D9\uC544\uB9AC \uCD95\uC81C \uC544\uC774\uB514\uC5B4", authors: ["\uB3C4\uC724"], date: "10.06", mini: 1 },
    { tag: "#41A", title: "\uBC1C\uD45C \uD53C\uB4DC\uBC31 \uC815\uB9AC", authors: ["\uD558\uB9B0", "\uC9C0\uBBFC"], date: "10.02", mini: 2 },
    { tag: "#93F", title: "\uC5EC\uB984 \uCEA0\uD504 \uC77C\uC815", authors: ["\uC11C\uC5F0"], date: "09.27", mini: 3 }
  ];
  function miniMap(r, seed) {
    g.save();
    g.strokeStyle = alpha(C.accent, 0.8);
    g.lineWidth = 1.2;
    g.fillStyle = C.surface2;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = Math.min(r.w, r.h);
    const pts = [[0, 0], [-0.32, -0.25], [0.32, -0.22], [-0.3, 0.25], [0.34, 0.24]].slice(0, 3 + seed % 3);
    for (let i = 1; i < pts.length; i++) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.quadraticCurveTo(cx + pts[i][0] * k * 0.6, cy, cx + pts[i][0] * k * 1.4, cy + pts[i][1] * k);
      g.stroke();
    }
    for (const [px, py] of pts) {
      rr(cx + px * k * 1.4 - k * 0.14, cy + py * k - k * 0.06, k * 0.28, k * 0.12, 2);
      g.fill();
      g.strokeStyle = C.border2;
      g.stroke();
      g.strokeStyle = alpha(C.accent, 0.8);
    }
    g.restore();
  }
  function cardRect(i) {
    const top = L.y + (mobile ? 30 : 46), gap = mobile ? 6 : 10, n = mobile ? 2 : 3.6;
    const ch = mobile ? (L.h - 36 - gap) / 2 : Math.min(150, (L.h - 56 - gap * 3) / n);
    return { x: L.x + 10, y: top + i * (ch + gap), w: L.w - 20, h: ch };
  }
  const thumbOf = (c) => mobile ? { x: c.x + 6, y: c.y + 6, w: c.h * 1.3, h: c.h - 12 } : { x: c.x + 8, y: c.y + 30, w: c.w - 16, h: c.h - 64 };
  function drawCard(c, card, a, opts = {}) {
    if (a <= 0.01 || c.y > L.y + L.h - 10) return;
    g.save();
    g.globalAlpha = a;
    g.fillStyle = C.surface;
    rr(c.x, c.y, c.w, c.h, 12);
    g.fill();
    g.strokeStyle = opts.glow ? alpha(C.accent, 0.4 + 0.6 * opts.glow) : C.border2;
    g.lineWidth = opts.glow ? 1.6 : 1;
    g.stroke();
    const fs = mobile ? 9 : 11;
    if (!mobile) {
      g.fillStyle = C.muted;
      g.font = MONO(fs - 1, 500);
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText(`\uBCF4\uB4DC ${card.tag}`, c.x + 12, c.y + 15);
      g.fillStyle = C.accent;
      g.beginPath();
      g.arc(c.x + c.w - 14, c.y + 15, 2.6, 0, TAU2);
      g.fill();
      g.strokeStyle = C.border;
      g.beginPath();
      g.moveTo(c.x, c.y + 26);
      g.lineTo(c.x + c.w, c.y + 26);
      g.stroke();
    }
    const th = thumbOf(c);
    g.fillStyle = C.bg;
    rr(th.x, th.y, th.w, th.h, 6);
    g.fill();
    if (opts.mapState) {
      g.save();
      rr(th.x, th.y, th.w, th.h, 6);
      g.clip();
      const z = Math.min(th.w / 1500, th.h / 760);
      drawMap({ cx: 0, cy: 0, z, ox: th.x + th.w / 2, oy: th.y + th.h / 2 }, opts.mapState, 1, true);
      g.restore();
    } else miniMap(th, card.mini);
    const tx = mobile ? th.x + th.w + 8 : c.x + 12, ty = mobile ? c.y + 14 : c.y + c.h - 24;
    g.fillStyle = C.text;
    g.font = SANS(fs + 1, 700);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(card.title, tx, ty, c.x + c.w - tx - 8);
    let ax = tx;
    const rowY = mobile ? c.y + c.h - 22 : c.y + c.h - 24 + 13;
    card.authors.forEach((au, i) => {
      const pop = i === card.authors.length - 1 && opts.authorsPop != null ? eback2(clamp2(opts.authorsPop, 0, 1)) : 1;
      g.font = MONO(fs - 1, 700);
      const w = g.measureText(au).width + 12;
      g.save();
      g.translate(ax + w / 2, rowY + 8);
      g.scale(pop, pop);
      const teal = au === "\uC11C\uC5F0" && opts.authorsPop != null;
      g.fillStyle = teal ? alpha(C.teal, 0.18) : C.accentSoft;
      rr(-w / 2, -8, w, 16, 4);
      g.fill();
      g.fillStyle = teal ? C.teal : C.accentStrong;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(au, 0, 0.5);
      g.restore();
      ax += w * pop + 4;
    });
    g.fillStyle = C.muted;
    g.font = MONO(fs - 1, 500);
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(card.date, c.x + c.w - 10, rowY + 8);
    g.restore();
  }
  function listPanel(a, slide) {
    if (a <= 0.01) return;
    g.save();
    g.globalAlpha = a;
    g.translate((1 - slide) * (mobile ? 0 : 60), (1 - slide) * (mobile ? 30 : 0));
    g.fillStyle = alpha(C.bg, 0.96);
    rr(L.x, L.y, L.w, L.h, 14);
    g.fill();
    g.strokeStyle = C.border;
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = C.accentStrong;
    g.font = MONO(mobile ? 9 : 11, 600);
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText("TEAM BOARDS", L.x + 14, L.y + (mobile ? 14 : 22));
    g.fillStyle = C.muted;
    g.font = SANS(mobile ? 9 : 11, 500);
    g.textAlign = "right";
    g.fillText("\uD300 \uBCF4\uB4DC", L.x + L.w - 14, L.y + (mobile ? 14 : 22));
    g.restore();
  }
  const P = (pos, i) => clamp2(pos - (i - 1), 0, 1);
  const NEW_CARD = (authors) => ({ tag: "#B07", title: "\uD300 \uD504\uB85C\uC81D\uD2B8 \uBE0C\uB808\uC778\uC2A4\uD1A0\uBC0D", authors, date: "10.10", mini: 0 });
  function render(pos, time, _ptr) {
    const p = [0, 1, 2, 3, 4, 5, 6].map((i) => i === 0 ? 0 : P(pos, i));
    const [, p1, p2, p3, p4, p5, p6] = p;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = BGC;
    g.fillRect(0, 0, W, H);
    const st = state(p);
    const fs = mobile ? 10 : 12;
    const shrink = eio2(sm2(0, 0.22, p5));
    const BR = lerpR(B1, B2, shrink);
    const z1 = mobile ? fit(B1, 760, 420) : fit(B1, 1060, 560), zf1 = mobile ? fit(B1, 1060, 560) : fit(B1, 1520, 760), zf2 = mobile ? fit(B2, 1060, 560) : fit(B2, 1520, 760);
    let z = lerp2(z1, zf1, eio2(sm2(0, 0.6, p3)));
    if (p5 > 0) z = lerp2(zf1, zf2, shrink);
    let T0 = boardT(BR, z);
    if (p4 > 0 && p5 === 0) {
      const k = eio2(sm2(0, 0.25, p4)) * (1 - eio2(sm2(0.92, 1, p4)));
      T0 = { ...T0, z: z * lerp2(1, 1.18, k), cx: lerp2(T0.cx, -150, k), cy: lerp2(T0.cy, -150, k) };
    }
    if (p6 > 0) {
      const k = eio2(sm2(0.42, 0.62, p6));
      T0 = { ...T0, z: lerp2(T0.z, mobile ? fit(B2, 700, 420) : fit(B2, 1480, 760), k), cx: lerp2(T0.cx, 10, k), cy: lerp2(T0.cy, 40, k) };
    }
    const fold = eio2(sm2(0.58, 0.9, p5)), unfold = eio2(sm2(0.2, 0.45, p6));
    const folded = p5 > 0 ? fold * (1 - unfold) : 0;
    const shift = eio2(sm2(0.6, 0.8, p5));
    const c0 = cardRect(0), th0 = thumbOf(c0);
    const mapR = lerpR(BR, th0, folded);
    const zThumb = Math.min(th0.w / 1500, th0.h / 760);
    const Tm = folded > 0 ? { cx: lerp2(T0.cx, 0, folded), cy: lerp2(T0.cy, 0, folded), z: Math.exp(lerp2(Math.log(T0.z), Math.log(zThumb), folded)), ox: lerp2(T0.ox, th0.x + th0.w / 2, folded), oy: lerp2(T0.oy, th0.y + th0.h / 2, folded) } : T0;
    const frameA = 1;
    boardFrame(BR, frameA, { tools: false, saveHi: (p5 > 0.24 && p5 < 0.34 ? 1 - Math.abs(p5 - 0.29) / 0.05 : 0) + (p6 > 0.74 && p6 < 0.86 ? 1 - Math.abs(p6 - 0.8) / 0.06 : 0) });
    if (folded > 0.6) {
      g.save();
      g.globalAlpha = sm2(0.6, 1, folded);
      g.fillStyle = C.muted;
      g.font = SANS(fs, 500);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("\uBAA9\uB85D\uC5D0\uC11C \uBCF4\uB4DC\uB97C \uC5F4\uBA74 \uC774\uC5B4\uC11C \uC791\uC5C5\uD569\uB2C8\uB2E4", BR.x + BR.w / 2, BR.y + BR.h / 2 + 10);
      g.restore();
    }
    const listA = sm2(0.04, 0.22, p5);
    listPanel(listA, eout2(sm2(0.04, 0.24, p5)));
    if (listA > 0) {
      OLD.forEach((cd, i) => {
        const r0 = cardRect(i), r1 = cardRect(i + 1);
        drawCard(lerpR(r0, r1, shift), cd, listA * eout2(sm2(0.1 + i * 0.04, 0.28 + i * 0.04, p5)));
      });
      const authors = p6 > 0.86 ? ["\uC9C0\uBBFC", "\uC11C\uC5F0"] : ["\uC9C0\uBBFC"];
      const cardA = sm2(0.62, 0.78, p5);
      if (cardA > 0) {
        const glow = (p5 > 0.9 && p6 === 0 ? 1 : 0) + (p6 > 0.86 ? 0.6 + 0.4 * Math.sin(time * 3) : 0);
        drawCard(c0, NEW_CARD(authors), cardA, { glow: Math.min(1, glow), mapState: p5 > 0.9 ? st : null, authorsPop: p6 > 0.86 ? sm2(0.86, 0.96, p6) : void 0 });
      }
    }
    if (pos >= 1 || p1 > 0.6 || true) {
      const padL = (1 - folded) * ((mobile ? 30 : 38) + 22);
      g.save();
      rr(mapR.x + padL, mapR.y + (folded > 0 ? 0 : 40), mapR.w - padL, mapR.h - (folded > 0 ? 0 : 40), folded > 0 ? lerp2(14, 6, folded) : 0);
      g.clip();
      if (folded < 0.99) drawMap(Tm, st, 1);
      g.restore();
      if (folded > 0.02 && folded < 0.99) {
        g.save();
        g.strokeStyle = alpha(C.accent, 0.6 * (1 - Math.abs(folded - 0.5) * 2) + 0.2);
        g.lineWidth = 1.5;
        rr(mapR.x, mapR.y, mapR.w, mapR.h, lerp2(14, 6, folded));
        g.stroke();
        g.restore();
      }
    }
    drawTools(BR, 1);
    const center = toS(T0, 0, 0);
    if (pos < 1.02) {
      const blink = 0.55 + 0.45 * Math.round((Math.sin(time * 5) + 1) / 2);
      const cx = lerp2(center[0] + 40, center[0] + 40, 0), cy = center[1] + 30;
      if (p1 === 0) {
        A.pulse(cx, cy, time * 0.7, C.accent, 22, 0.8);
        cursor(cx, cy, blink);
      }
    }
    if (p1 > 0 && p2 === 0) {
      const tp = toolPos(BR, 0), drop = [center[0], center[1]];
      const go = eio2(sm2(0, 0.18, p1)), drag = eio2(sm2(0.22, 0.58, p1));
      let cx = lerp2(center[0] + 40, tp[0], go), cy = lerp2(center[1] + 30, tp[1], go);
      if (p1 > 0.2) {
        cx = lerp2(tp[0], drop[0] + 30, drag);
        cy = lerp2(tp[1], drop[1] + 14, drag);
      }
      if (p1 > 0.2 && p1 < 0.62) {
        const s = nodeSize(byId.R, 1.3), w = s.w * T0.z * 0.9, h = s.h * T0.z * 0.9;
        g.save();
        g.globalAlpha = 0.7;
        g.fillStyle = C.surface;
        g.strokeStyle = C.accent;
        g.lineWidth = 1.4;
        rr(cx - 30 - w / 2, cy - 14 - h / 2, w, h, 12 * T0.z);
        g.fill();
        g.stroke();
        g.restore();
      }
      cursor(cx, cy, 1, "#ffffff", "", p1 > 0.18 && p1 < 0.26 ? sm2(0.18, 0.26, p1) : p1 > 0.6 && p1 < 0.7 ? sm2(0.6, 0.7, p1) : 0);
      A.callout(tp[0] + 26, tp[1], "\uB369\uC5B4\uB9AC \uB04C\uC5B4 \uB193\uAE30", { a: sm2(0.14, 0.24, p1) * (1 - sm2(0.56, 0.66, p1)), size: fs, dir: 1, rise: 10, run: 12 });
    }
    if (p2 > 0 && p3 === 0) {
      const bOld = toS(T0, byId.B.x, byId.B.y), bNew = toS(T0, B_MOVED.x, B_MOVED.y), k = eio2(sm2(0.7, 0.9, p2));
      const mx = lerp2(bOld[0], bNew[0], k) + 22, my = lerp2(bOld[1], bNew[1], k) + 10;
      const arrive = eio2(sm2(0.6, 0.68, p2));
      const cx = lerp2(center[0] + 60, mx, arrive), cy = lerp2(center[1] + 40, my, arrive);
      cursor(cx, cy, sm2(0.58, 0.62, p2), "#ffffff", "", p2 > 0.66 && p2 < 0.72 ? sm2(0.66, 0.72, p2) : 0);
      if (!mobile) A.callout(lerp2(bOld[0], bNew[0], k) + 50, lerp2(bOld[1], bNew[1], k) - 10, "\uC62E\uAE30\uBA74 \uC120\uC774 \uAC00\uAE4C\uC6B4 \uBA74\uC73C\uB85C", { a: sm2(0.74, 0.8, p2) * (1 - sm2(0.97, 1, p2)), size: fs, dir: 1, rise: 24 });
    }
    if (p4 > 0 && p5 === 0) {
      const tp = toolPos(BR, 1), np = toS(T0, NOTE.x, NOTE.y), nt = st.note;
      const go = eio2(sm2(0, 0.1, p4)), drag = eio2(sm2(0.1, 0.26, p4));
      const corner = toS(T0, NOTE.x + 150 * nt.s, NOTE.y + 104 * nt.s);
      let cx = lerp2(center[0], tp[0], go), cy = lerp2(center[1], tp[1], go);
      if (p4 > 0.1) {
        cx = lerp2(tp[0], np[0] + 20, drag);
        cy = lerp2(tp[1], np[1] + 20, drag);
      }
      if (p4 > 0.1 && p4 < 0.26) {
        g.save();
        g.globalAlpha = 0.8;
        g.fillStyle = NOTE_BG[0];
        g.fillRect(cx - 18, cy - 18, 150 * T0.z * 0.8, 104 * T0.z * 0.8);
        g.restore();
      }
      if (p4 > 0.3 && p4 < 0.64) {
        cx = np[0] + 150 * nt.s * T0.z * 0.5;
        cy = np[1] - 18;
      }
      if (p4 >= 0.64) {
        const k2 = sm2(0.6, 0.66, p4);
        cx = lerp2(np[0] + 75 * T0.z, corner[0] - 4, k2);
        cy = lerp2(np[1] - 18, corner[1] - 4, k2);
      }
      if (p4 > 0.84) {
        const a0 = toS(T0, byId.A.x, byId.A.y);
        const k3 = sm2(0.82, 0.86, p4);
        cx = lerp2(corner[0] - 4, a0[0] + 40, k3);
        cy = lerp2(corner[1] - 4, a0[1] + 12, k3);
      }
      const fbA = sm2(0.3, 0.34, p4) * (1 - sm2(0.62, 0.66, p4));
      if (fbA > 0) {
        const bx = np[0], by = np[1] - 36, bw = 150;
        g.save();
        g.globalAlpha = fbA;
        g.fillStyle = C.surface;
        rr(bx, by, bw, 26, 8);
        g.fill();
        g.strokeStyle = C.border2;
        g.stroke();
        NOTE_BG.forEach((c, i) => {
          g.fillStyle = c;
          g.beginPath();
          g.arc(bx + 16 + i * 20, by + 13, 6, 0, TAU2);
          g.fill();
          if (i === nt.col) {
            g.strokeStyle = C.accent;
            g.lineWidth = 2;
            g.beginPath();
            g.arc(bx + 16 + i * 20, by + 13, 8.5, 0, TAU2);
            g.stroke();
          }
        });
        g.fillStyle = C.border2;
        rr(bx + 82, by + 11, 56, 4, 2);
        g.fill();
        g.fillStyle = C.accent;
        rr(bx + 82, by + 11, 56 * nt.op, 4, 2);
        g.fill();
        g.restore();
        if (p4 > 0.3 && p4 < 0.64) {
          cx = bx + 16 + Math.min(2, nt.col + (p4 > 0.52 ? 3 : 0)) * 20 + (p4 > 0.5 ? 70 + 40 * sm2(0.52, 0.62, p4) - 2 * 20 : 0);
          cy = by + 16;
        }
      }
      cursor(cx, cy, 1, "#ffffff", "", p4 > 0.24 && p4 < 0.3 ? sm2(0.24, 0.3, p4) : 0);
      A.chip(corner[0], corner[1] + 30, "\uC0C9 \xB7 \uD22C\uBA85\uB3C4 \xB7 \uD06C\uAE30", { a: sm2(0.4, 0.46, p4) * (1 - sm2(0.9, 0.96, p4)), size: fs, align: "left" });
    }
    if (p5 > 0 && p6 === 0) {
      const sb = [BR.x + BR.w - (mobile ? 46 : 58) / 2 - 10, BR.y + 20];
      let cx = lerp2(center[0], sb[0] + 4, eio2(sm2(0.14, 0.26, p5))), cy = lerp2(center[1], sb[1] + 4, eio2(sm2(0.14, 0.26, p5)));
      const mA = sm2(0.3, 0.36, p5) * (1 - sm2(0.56, 0.6, p5));
      if (mA > 0) {
        const mw = mobile ? 200 : 260, mh = 128, mx = BR.x + BR.w / 2 - mw / 2, my = BR.y + BR.h / 2 - mh / 2;
        g.save();
        g.globalAlpha = mA * 0.55;
        g.fillStyle = "#05080c";
        rr(BR.x, BR.y, BR.w, BR.h, 14);
        g.fill();
        g.globalAlpha = mA;
        g.translate(0, (1 - mA) * 10);
        g.shadowColor = "rgba(0,0,0,.5)";
        g.shadowBlur = 30;
        g.fillStyle = C.surface;
        rr(mx, my, mw, mh, 14);
        g.fill();
        g.shadowColor = "transparent";
        g.strokeStyle = C.border2;
        g.stroke();
        g.fillStyle = C.text;
        g.font = SANS(fs + 1, 700);
        g.textAlign = "left";
        g.textBaseline = "top";
        g.fillText("\uBCF4\uB4DC \uC800\uC7A5", mx + 16, my + 14);
        g.fillStyle = C.muted;
        g.font = SANS(fs - 1, 500);
        g.fillText("\uC791\uC131\uC790 \uC774\uB984", mx + 16, my + 40);
        g.fillStyle = C.bg;
        rr(mx + 16, my + 58, mw - 32, 28, 7);
        g.fill();
        g.strokeStyle = C.accent;
        g.stroke();
        const name = "\uC9C0\uBBFC".slice(0, Math.round(sm2(0.38, 0.48, p5) * 2));
        g.fillStyle = C.text;
        g.font = SANS(fs + 1, 600);
        g.textBaseline = "middle";
        g.fillText(name, mx + 26, my + 72);
        if (p5 < 0.5) {
          const tw2 = g.measureText(name).width;
          g.fillStyle = C.accent;
          g.fillRect(mx + 28 + tw2, my + 64, 1.5, 16);
        }
        g.fillStyle = C.accent;
        rr(mx + mw - 76, my + mh - 32, 60, 22, 7);
        g.fill();
        g.fillStyle = "#1b1204";
        g.font = SANS(fs - 1, 700);
        g.textAlign = "center";
        g.fillText("\uC800\uC7A5", mx + mw - 46, my + mh - 20.5);
        g.restore();
        if (p5 > 0.34) {
          cx = lerp2(sb[0], mx + mw - 46, eio2(sm2(0.46, 0.54, p5)));
          cy = lerp2(sb[1], my + mh - 20, eio2(sm2(0.46, 0.54, p5)));
        }
      }
      cursor(cx, cy, 1 - sm2(0.6, 0.66, p5), "#ffffff", "", p5 > 0.26 && p5 < 0.32 ? sm2(0.26, 0.32, p5) : p5 > 0.54 && p5 < 0.6 ? sm2(0.54, 0.6, p5) : 0);
      if (!mobile) A.callout(c0.x - 2, c0.y + c0.h * 0.5, "\uB9C1\uD06C \uD558\uB098\uB85C \uD300 \uACF5\uC720", { a: sm2(0.9, 0.96, p5), tone: "ok", size: fs, dir: -1, rise: 26, run: 14 });
    }
    if (p6 > 0) {
      const cardC = [c0.x + c0.w * 0.6, c0.y + c0.h * 0.5], dP = toS(T0, byId.D.x, byId.D.y), sb = [BR.x + BR.w - (mobile ? 46 : 58) / 2 - 10, BR.y + 20];
      let cx = lerp2(L.x + L.w + 20, cardC[0], eio2(sm2(0, 0.16, p6))), cy = lerp2(L.y + L.h * 0.9, cardC[1], eio2(sm2(0, 0.16, p6)));
      if (p6 > 0.2) {
        const k = eio2(sm2(0.3, 0.42, p6));
        cx = lerp2(cardC[0], dP[0] + 30, k);
        cy = lerp2(cardC[1], dP[1] + 16, k);
      }
      if (p6 > 0.7) {
        const k = eio2(sm2(0.7, 0.78, p6));
        cx = lerp2(dP[0] + 30, sb[0] + 4, k);
        cy = lerp2(dP[1] + 16, sb[1] + 4, k);
      }
      if (p6 > 0.88) {
        const k = eio2(sm2(0.88, 1, p6));
        cx = lerp2(sb[0] + 4, BR.x + BR.w * 0.62, k);
        cy = lerp2(sb[1] + 4, BR.y + BR.h * 0.78, k);
      }
      cursor(cx, cy, 1, C.teal, "\uC11C\uC5F0", p6 > 0.15 && p6 < 0.22 ? sm2(0.15, 0.22, p6) : p6 > 0.78 && p6 < 0.86 ? sm2(0.78, 0.86, p6) : 0);
      if (!mobile) A.callout(c0.x - 2, c0.y + c0.h * 0.72, "\uC791\uC131\uC790 2\uBA85 \uAE30\uB85D", { a: sm2(0.9, 0.96, p6), tone: "ok", size: fs, dir: -1, rise: -28, run: 14 });
    }
    if (!mobile) {
      const gr = g.createLinearGradient(0, 0, V.x, 0);
      gr.addColorStop(0, alpha(BGC, 0.94));
      gr.addColorStop(0.62, alpha(BGC, 0.6));
      gr.addColorStop(1, alpha(BGC, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, V.x - 24, H);
    } else {
      const gr = g.createLinearGradient(0, H * 0.58, 0, H);
      gr.addColorStop(0, alpha(BGC, 0));
      gr.addColorStop(0.3, alpha(BGC, 0.94));
      gr.addColorStop(1, alpha(BGC, 1));
      g.fillStyle = gr;
      g.fillRect(0, H * 0.58, W, H * 0.42);
    }
    {
      const gr = g.createLinearGradient(0, H - 110, 0, H);
      gr.addColorStop(0, alpha(BGC, 0));
      gr.addColorStop(1, alpha(BGC, 0.8));
      g.fillStyle = gr;
      g.fillRect(0, H - 110, W, 110);
    }
    void FG;
  }
  resize();
  const ready = (document.fonts?.ready ?? Promise.resolve()).then(() => {
    tw.clear();
  });
  return { resize, render, ready, beats: BRAINSTORM.durations.length };
}

// tools/film/v3-film/src/trading.meta.ts
var TRADING = {
  chapters: [
    { id: "TR-1", rail: "\uC218\uC9D1", copy: "\uB370\uC774\uD130 \uC2E4\uC2DC\uAC04 \uC218\uC9D1", first: 0 },
    { id: "TR-2", rail: "\uC2A4\uCE94", copy: "\uC885\uBAA9 \uC2A4\uCE94", first: 3 },
    { id: "TR-3", rail: "\uC2DC\uB098\uB9AC\uC624 \uC0DD\uC131", copy: "\uC2DC\uB098\uB9AC\uC624 \uC0DD\uC131", first: 8 },
    { id: "TR-4", rail: "\uB9E4\uB9E4", copy: "\uC2DC\uB098\uB9AC\uC624\uC5D0 \uB530\uB978 \uB9E4\uB9E4", first: 11 },
    { id: "TR-5", rail: "24h \uC5F0\uC18D", copy: "24\uC2DC\uAC04 \uC790\uB3D9\uB9E4\uB9E4", first: 14 }
  ],
  // 비트 b 로 들어오는 전환 길이(초). 0 = TR-1a(도착)
  //        1a  1b   1c   2a   2b   2c   2d   2e   3a   3b   3c   4a   4b   4c   5a
  durations: [0, 2.8, 2.6, 2.4, 2.2, 2.6, 2.8, 2.6, 2.2, 2.8, 1.8, 3.2, 2.4, 2.8, 3],
  summary: { text: "\uAD6D\uC7A5\xB7\uBBF8\uC7A5\xB7\uCF54\uC778\uC744 \uD558\uB8E8 24\uC2DC\uAC04 \uC6B4\uC6A9\uD558\uB294 \uC790\uB3D9\uB9E4\uB9E4 \uC5D4\uC9C4", features: ["\uC138 \uC2DC\uC7A5\uC744 \uAC19\uC740 \uAE30\uC900\uC73C\uB85C \uC2E4\uC2DC\uAC04 \uC2A4\uCE94", "\uD6C4\uBCF4\uB9C8\uB2E4 \uC2DC\uB098\uB9AC\uC624\uB97C \uBA3C\uC800 \uC138\uC6B0\uACE0 \uADF8\uB300\uB85C \uB9E4\uB9E4", "\uC2DC\uC7A5\uC774 \uBC14\uB00C\uC5B4\uB3C4 \uB04A\uAE30\uC9C0 \uC54A\uB294 24\uC2DC\uAC04 \uC6B4\uC6A9"] }
};

// tools/film/v3-film/src/trading.ts
var TAU3 = Math.PI * 2;
var clamp3 = (x, a, b) => x < a ? a : x > b ? b : x;
var lerp3 = (a, b, t) => a + (b - a) * t;
var sm3 = (e0, e1, x) => {
  const t = clamp3((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
var eio3 = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
var eout3 = (x) => 1 - Math.pow(1 - x, 3);
function rng2(seed) {
  return () => {
    seed |= 0;
    seed = seed + 1831565813 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var fmt = (n) => Math.round(n).toLocaleString("ko-KR");
function createScene3(canvas) {
  const ctx = canvas.getContext("2d");
  const css = getComputedStyle(document.documentElement);
  const hex = (v, fb) => {
    const h = (css.getPropertyValue(v).trim() || fb).replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const RGB = [
    hex("--krx", "#a7c4c2"),
    hex("--us", "#c7b9e6"),
    hex("--coin", "#e3d2b0"),
    hex("--accent", "#e2b45c"),
    hex("--up", "#f0605a"),
    hex("--down", "#4f8ef7"),
    [58, 71, 90],
    hex("--fg", "#e6ebf1"),
    [240, 163, 90],
    [95, 196, 184],
    [126, 140, 160]
  ];
  const STY = RGB.map((c) => Array.from({ length: 21 }, (_, a) => `rgba(${c[0]},${c[1]},${c[2]},${a / 20})`));
  const col = (k, a) => STY[k][Math.round(clamp3(a, 0, 1) * 20)];
  const BG = hex("--bg", "#0c1016");
  const SANS = (s, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s) => `500 ${s}px ui-monospace, "SFMono-Regular", Consolas, monospace`;
  const mobileInit = innerWidth < 820;
  const N = mobileInit ? 1200 : 1800;
  const R = rng2(20261010);
  const mk = new Uint8Array(N), ph = new Float32Array(N), j1 = new Float32Array(N), j2 = new Float32Array(N), stg = new Float32Array(N);
  const slot = new Uint8Array(N), fail = new Uint8Array(N), rv = new Float32Array(N), disc = new Uint16Array(N);
  const band = new Int16Array(N).fill(-1), cand = new Int16Array(N).fill(-1), rank = new Int16Array(N).fill(-1);
  const votes = new Uint8Array(N), grade = new Int8Array(N).fill(-1), gRank = new Int16Array(N);
  const SLOTS = 60, PASS = [0.42, 0.9, 0.97, 0.15];
  for (let i = 0; i < N; i++) {
    const r = R();
    mk[i] = r < 0.4 ? 0 : r < 0.75 ? 1 : 2;
    ph[i] = R();
    j1[i] = R();
    j2[i] = R();
    stg[i] = R();
    slot[i] = Math.floor(R() * SLOTS);
    rv[i] = Math.pow(R(), 1.6);
    let f = 4;
    for (let s = 0; s < 4; s++) if (R() > PASS[s]) {
      f = s;
      break;
    }
    fail[i] = f;
    disc[i] = i;
  }
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    const t = disc[i];
    disc[i] = disc[j];
    disc[j] = t;
  }
  const alive = [], cands = [];
  for (let i = 0; i < N; i++) if (fail[i] >= 3) alive.push(i);
  alive.sort((a, b) => j1[a] - j1[b]);
  alive.forEach((i, n) => {
    band[i] = n;
    if (fail[i] === 4) {
      rv[i] = 0.62 + 0.38 * rv[i];
      cands.push(i);
    } else rv[i] *= 0.6;
  });
  cands.forEach((i, n) => {
    cand[i] = n;
    const r = R();
    votes[i] = r < 0.15 ? 1 : r < 0.45 ? 2 : r < 0.8 ? 3 : 4;
  });
  const byScore = [...cands].sort((a, b) => votes[b] * 0.6 + j2[b] * 0.8 - (votes[a] * 0.6 + j2[a] * 0.8));
  const gCount = [0, 0, 0];
  byScore.forEach((i, n) => {
    rank[i] = n;
    const g = n < byScore.length * 0.2 ? 0 : n < byScore.length * 0.55 ? 1 : 2;
    grade[i] = g;
  });
  [...byScore].reverse().forEach((i) => {
    gRank[i] = gCount[grade[i]]++;
  });
  const chosen = byScore[0];
  const counts = { all: N, r1: 0, r2: 0, cand: cands.length };
  for (let i = 0; i < N; i++) {
    if (fail[i] >= 1) counts.r1++;
    if (fail[i] >= 3) counts.r2++;
  }
  const series = [0, 1, 2].map((m) => {
    const r = rng2(100 + m);
    let v = 0;
    return Array.from({ length: SLOTS }, () => v += (r() - 0.5) * (m === 2 ? 0.9 : 0.5));
  });
  const sMin = Math.min(...series.flat()) - 0.4, sMax = Math.max(...series.flat()) + 0.4;
  const CN = 64, NOW = 34, ENTRY = 38, RETEST = 41;
  const RES = 103, E1 = 103.5, E2 = 103, STOP = 99, TARGET = 112;
  const C2 = [];
  {
    const r = rng2(77);
    let p = 100.4;
    const pull = [104.1, 103.6, 103.35];
    for (let k = 0; k < CN; k++) {
      const o = p;
      let c;
      if (k < 28) c = clamp3(100 + (r() - 0.5) * 4.2, 97.9, 102.6);
      else if (k < ENTRY) c = clamp3(100.6 + (k - 28) * 0.21 + (r() - 0.5) * 1.1, 98.8, 102.8);
      else if (k === ENTRY) c = 104.6;
      else if (k <= RETEST) c = pull[k - ENTRY - 1];
      else c = o + 0.78 + (r() - 0.45) * 1.2;
      let h = Math.max(o, c) + r() * 0.8, l = Math.min(o, c) - r() * 0.8;
      if (k < ENTRY) h = Math.min(h, 102.95);
      if (k === ENTRY) {
        l = Math.min(o, c) - 0.3;
        h = c + 0.5;
      }
      if (k === RETEST) l = E2 - 0.08;
      if (k > RETEST && k <= RETEST + 2) l = Math.max(l, E2 + 0.2);
      C2.push({ o, h, l, c });
      p = c;
    }
  }
  let EXIT = C2.findIndex((c, k) => k > RETEST && c.h >= TARGET);
  if (EXIT < 0) EXIT = CN - 6;
  for (let k = EXIT + 1; k < CN; k++) {
    const o = C2[k - 1].c, c = o - 0.45 + (rng2(k)() - 0.5) * 1.1;
    C2[k] = { o, h: Math.max(o, c) + 0.4, l: Math.min(o, c) - 0.4, c };
  }
  const P0 = C2[NOW - 1].c;
  const PMIN = 95.8, PMAX = 114.2;
  const PATHS = [
    { key: "A", name: "\uB3CC\uD30C\uD615", color: 3, pts: [[NOW - 1, P0], [ENTRY, 104.6], [RETEST, 103.7], [47, 108.2], [EXIT, TARGET]] },
    { key: "B", name: "\uB20C\uB9BC\uD615", color: 9, pts: [[NOW - 1, P0], [40, 99.7], [46, 101.6], [52, 104.4], [58, 107.6]] },
    { key: "C", name: "\uBB34\uD6A8\uD654", color: 10, pts: [[NOW - 1, P0], [39, 100.8], [44, 98.7], [50, 97]] }
  ];
  const SYMS = [["005930", 0], ["000660", 0], ["373220", 0], ["035420", 0], ["NVDA", 1], ["AAPL", 1], ["TSLA", 1], ["MSFT", 1], ["KRW-BTC", 2], ["KRW-ETH", 2], ["KRW-SOL", 2], ["KRW-XRP", 2]];
  const BASEPX = [71400, 182300, 384500, 196200, 186.4, 231.2, 248.7, 512.3, 9842e4, 4512e3, 268400, 3412];
  const LOGS = [
    (t) => `GET  \uAD6D\uC7A5 \uC2DC\uC138 ${SYMS[t % 4][0]}  \u2192 200 \xB7 ${8 + t * 7 % 23}ms`,
    (t) => `WS   \uCF54\uC778 \uCCB4\uACB0 ${SYMS[8 + t % 4][0]}  \u2190 ${fmt(900 + t * 137 % 800)}/s`,
    (t) => `GET  \uBBF8\uC7A5 1\uBD84\uBD09 ${SYMS[4 + t % 4][0]} \u2192 200 \xB7 ${14 + t * 11 % 30}ms`,
    (t) => `NORM 1m \uBD09 \uC815\uB82C  ${3 + t % 3} \uC2DC\uC7A5 \xB7 ok`,
    (t) => `WS   \uAD6D\uC7A5 \uD638\uAC00 ${SYMS[t % 4][0]}  \u2190 ${fmt(300 + t * 71 % 400)}/s`
  ];
  let W = 0, H = 0, DPR = 1, mobile = false;
  const V = { x: 0, y: 0, w: 0, h: 0 };
  let TU = { x: 0, y: 0, w: 0, h: 0 }, rowH = 18, tblY = 0, cellX = 0, fs = 11;
  let E = { x: 0, y: 0, r: 0 }, D = { x: 0, y: 0, r: 0 };
  const CH = { x: 0, y: 0, w: 0, h: 0 }, PC = { x: 0, y: 0, w: 0, h: 0 };
  let colX = [0, 0, 0], colBase = 0, cellB = 9, perRow = 4;
  const discX = new Float32Array(N), discY = new Float32Array(N), innerX = new Float32Array(N), innerY = new Float32Array(N);
  let DC = { x: 0, y: 0, r: 0 };
  function resize() {
    const g = globalThis;
    const r = g.__sceneRect ?? canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    DPR = g.__capDPR ?? Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    mobile = W < 820;
    if (mobile) {
      V.x = 16;
      V.y = H * 0.15;
      V.w = W - 32;
      V.h = H * 0.44;
    } else {
      V.x = W * 0.07;
      V.y = H * 0.1;
      V.w = W * 0.86;
      V.h = H * 0.8;
    }
    fs = mobile ? 9 : 11;
    rowH = mobile ? 13 : 18;
    TU = { x: V.x, y: V.y + V.h * 0.04, w: V.w * (mobile ? 1 : 0.94), h: V.h * 0.8 };
    tblY = TU.y + 44 + rowH * 1.92;
    cellX = TU.x + TU.w * 0.48 + TU.w * 0.5 * (mobile ? 0.72 : 0.6) + 18;
    CH.x = V.x + V.w * 0.02;
    CH.y = V.y + V.h * 0.12;
    CH.w = V.w * 0.92;
    CH.h = V.h * 0.5;
    E = { x: V.x + V.w * 0.72, y: V.y + V.h * 0.46, r: Math.min(V.w, V.h) * 0.15 };
    D = { x: V.x + V.w * 0.5, y: V.y + V.h * 0.46, r: Math.min(V.w, V.h) * 0.42 };
    for (let i = 0; i < N; i++) {
      const n = disc[i], a = n * 2.399963, rr = D.r * Math.sqrt((n + 0.5) / N);
      discX[i] = D.x + Math.cos(a) * rr;
      discY[i] = D.y + Math.sin(a) * rr;
    }
    const alive2 = [];
    for (let i = 0; i < N; i++) if (fail[i] >= 3) alive2.push(i);
    alive2.forEach((i, n) => {
      const a = n * 2.399963, rr = D.r * 0.62 * Math.sqrt((n + 0.5) / alive2.length);
      innerX[i] = D.x + Math.cos(a) * rr;
      innerY[i] = D.y + Math.sin(a) * rr;
    });
    perRow = 4;
    cellB = mobile ? 6.5 : 10;
    const colW = perRow * cellB, gap = Math.min(V.w * 0.14, 110), start = V.x + V.w / 2 - (3 * colW + 2 * gap) / 2;
    colX = [0, 1, 2].map((g2) => start + g2 * (colW + gap));
    colBase = V.y + V.h * 0.7;
    PC.x = V.x;
    PC.y = V.y + V.h * 0.06;
    PC.w = V.w * (mobile ? 0.86 : 0.88);
    PC.h = V.h * 0.8;
    DC = { x: V.x + V.w / 2, y: V.y + V.h * 0.48, r: Math.min(V.w, V.h) * 0.38 };
  }
  const chX = (s) => CH.x + (s + 0.5) / SLOTS * CH.w;
  const chY = (v) => CH.y + (1 - (v - sMin) / (sMax - sMin)) * CH.h;
  const laneY = (m) => V.y + V.h * (0.66 + m * 0.1);
  const cx = (k) => PC.x + (k + 0.5) * PC.w / CN;
  const cy = (v) => PC.y + (1 - (v - PMIN) / (PMAX - PMIN)) * PC.h;
  const bandX = (n) => V.x + V.w * (0.04 + 0.92 * (n + 0.5) / alive.length);
  const bandY = () => V.y + V.h * 0.76;
  const BH = () => V.h * 0.44;
  const TH = 0.6;
  const rowX = (n) => V.x + V.w * (0.05 + 0.9 * (n + 0.5) / cands.length);
  const rowY = () => V.y + V.h * 0.76;
  const BLK = () => V.h * (mobile ? 0.06 : 0.065);
  const VOTE_GAP = 46;
  const iconFront = (a6) => V.x + V.w * (sm3(0.18, 0.62, a6) * 1.3 - 0.15);
  const shownVotes = (i, a6) => a6 >= 0.64 ? votes[i] : Math.min(votes[i], clamp3(Math.floor((iconFront(a6) - rowX(cand[i])) / VOTE_GAP) + 1, 0, 4));
  const cellPos = (i) => {
    const r = i % SYMS.length;
    return [cellX + (j1[i] - 0.5) * 34, tblY + r * rowH - rowH * 0.3 + (j2[i] - 0.5) * 6];
  };
  const enginePos = (i, t) => {
    const a = ph[i] * TAU3 + t * (0.18 + 0.4 * j1[i]) * (i % 2 ? 1 : -1), r = E.r * (0.12 + 0.88 * Math.sqrt(j2[i]));
    return [E.x + Math.cos(a) * r, E.y + Math.sin(a) * r * 0.92];
  };
  const stackPos = (i) => {
    const g = grade[i], r = gRank[i];
    return [colX[g] + (r % perRow + 0.5) * cellB, colBase - Math.floor(r / perRow) * cellB];
  };
  const hourAng = (h) => h / 24 * TAU3 - Math.PI / 2;
  const clockPos = (i) => {
    const m = mk[i];
    let h, rr;
    if (m === 0) {
      h = 9 + ph[i] * 6.5;
      rr = DC.r * (1 + (j1[i] - 0.5) * 0.09);
    } else if (m === 1) {
      h = (22.5 + ph[i] * 6.5) % 24;
      rr = DC.r * (1 + (j1[i] - 0.5) * 0.09);
    } else {
      h = ph[i] * 24;
      rr = DC.r * 0.74 * (1 + (j1[i] - 0.5) * 0.07);
    }
    const a = hourAng(h);
    return [DC.x + Math.cos(a) * rr, DC.y + Math.sin(a) * rr, h];
  };
  function pathPt(pts, u) {
    const n = pts.length - 1, f = clamp3(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    return [cx(cr(p0[0], p1[0], p2[0], p3[0])), cy(cr(p0[1], p1[1], p2[1], p3[1]))];
  }
  function text(s, x, y, font, color, align = "left", base = "alphabetic") {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    ctx.fillText(s, x, y);
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function squiggle(x, y, w, color, phase) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let s = 0; s <= w; s += 3) {
      const yy = y + Math.sin(s * 0.22 + phase) * 1.6;
      s === 0 ? ctx.moveTo(x + s, yy) : ctx.lineTo(x + s, yy);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  function drawTerminal(al, time, scale = 1, dy = 0) {
    if (al < 0.01) return;
    ctx.save();
    const ox = TU.x + TU.w / 2, oy = TU.y + TU.h / 2;
    ctx.translate(ox, oy + dy);
    ctx.scale(scale, scale);
    ctx.translate(-ox, -oy);
    ctx.globalAlpha = al;
    rrect(TU.x, TU.y, TU.w, TU.h, 10);
    ctx.fillStyle = "rgba(14,19,27,0.96)";
    ctx.fill();
    ctx.strokeStyle = col(6, 1);
    ctx.stroke();
    rrect(TU.x, TU.y, TU.w, 28, 10);
    ctx.fillStyle = "rgba(25,32,44,1)";
    ctx.fill();
    [0, 1, 2].forEach((n) => {
      ctx.fillStyle = col(6, 1);
      ctx.beginPath();
      ctx.arc(TU.x + 16 + n * 14, TU.y + 14, 4, 0, TAU3);
      ctx.fill();
    });
    text("terdien-feed", TU.x + TU.w / 2, TU.y + 14, MONO(fs + 1), col(7, 0.75), "center", "middle");
    const blink = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = col(4, 0.6 + 0.4 * blink);
    ctx.beginPath();
    ctx.arc(TU.x + TU.w - 52, TU.y + 14, 3.5, 0, TAU3);
    ctx.fill();
    text("LIVE", TU.x + TU.w - 44, TU.y + 14, MONO(fs), col(7, 0.7), "left", "middle");
    const lx = TU.x + 14, lw = TU.w * 0.44, top = TU.y + 44, lines = Math.floor((TU.h - 70) / (rowH * 0.95));
    const tick = Math.floor(time * 3.2) + 40;
    ctx.save();
    ctx.beginPath();
    ctx.rect(TU.x, top - 10, lw + 10, TU.h - 60);
    ctx.clip();
    for (let n = 0; n < lines; n++) {
      const t = tick - (lines - 1 - n);
      if (t < 0) continue;
      const s = LOGS[t % LOGS.length](t);
      const fresh = n === lines - 1 ? sm3(0, 0.3, time * 3.2 + 40 - tick) : 1;
      text(s.slice(0, Math.max(1, Math.floor(s.length * fresh))), lx, top + n * rowH * 0.95, MONO(fs), col(s.startsWith("WS") ? 2 : s.startsWith("NORM") ? 3 : 0, 0.8), "left", "top");
    }
    ctx.restore();
    const tx = TU.x + TU.w * 0.48, tw = TU.w * 0.5;
    ctx.strokeStyle = col(6, 0.8);
    ctx.beginPath();
    ctx.moveTo(tx - 8, TU.y + 38);
    ctx.lineTo(tx - 8, TU.y + TU.h - 28);
    ctx.stroke();
    const hy = TU.y + 44;
    const CX = mobile ? [0, 0.36, 0.72, 9] : [0, 0.34, 0.6, 0.82];
    ["\uC885\uBAA9", "\uAC00\uACA9", "\uB4F1\uB77D", "\uAC70\uB798"].forEach((h, n) => {
      if (CX[n] < 1) text(h, tx + tw * CX[n], hy, SANS(fs, 600), col(10, 1), "left", "top");
    });
    for (let r = 0; r < SYMS.length; r++) {
      const y = tblY + r * rowH - rowH * 0.62;
      const seed = Math.floor(time * 2.5 + r * 0.37), nr = rng2(seed * 31 + r)();
      const chg = (Math.sin(r * 1.7 + seed * 0.9) * 2.2 + (nr - 0.5)).toFixed(2);
      const flash = 1 - (time * 2.5 + r * 0.37) % 1;
      const up = +chg >= 0;
      text(SYMS[r][0], tx, y, MONO(fs), col(SYMS[r][1], 0.9), "left", "top");
      const px = BASEPX[r] * (1 + +chg / 100);
      text(px >= 1e3 ? fmt(px) : px.toFixed(2), tx + tw * CX[1], y, MONO(fs), col(7, 0.8), "left", "top");
      ctx.fillStyle = col(up ? 4 : 5, 0.18 * flash);
      ctx.fillRect(tx + tw * (CX[2] - 0.02), y - 2, tw * (mobile ? 0.28 : 0.2), rowH - 2);
      text(`${up ? "+" : ""}${chg}%`, tx + tw * CX[2], y, MONO(fs), col(up ? 4 : 5, 1), "left", "top");
      if (CX[3] < 1) text(fmt(1e3 + nr * 9e4), tx + tw * CX[3], y, MONO(fs), col(10, 0.8), "left", "top");
    }
    const sy = TU.y + TU.h - 20;
    ["\uAD6D\uC7A5", "\uBBF8\uC7A5", "\uCF54\uC778"].forEach((nm, m) => {
      const x = TU.x + 14 + m * (TU.w / 3);
      text(nm, x, sy, SANS(fs, 600), col(m, 0.9), "left", "middle");
      const bw = TU.w / 3 - 60, v = 0.45 + 0.35 * Math.sin(time * (1.3 + m * 0.4) + m);
      ctx.fillStyle = col(6, 0.8);
      ctx.fillRect(x + 32, sy - 3, bw, 6);
      ctx.fillStyle = col(m, 0.8);
      ctx.fillRect(x + 32, sy - 3, bw * v, 6);
    });
    ctx.restore();
  }
  function drawLanes(al) {
    if (al < 0.01) return;
    ["\uAD6D\uC7A5", "\uBBF8\uC7A5", "\uCF54\uC778"].forEach((nm, m) => {
      const y = laneY(m);
      ctx.strokeStyle = col(m, 0.35 * al);
      ctx.beginPath();
      ctx.moveTo(V.x, y);
      ctx.lineTo(V.x + V.w, y);
      ctx.stroke();
      for (let s = 0; s < SLOTS; s += 5) {
        ctx.strokeStyle = col(6, al);
        ctx.beginPath();
        ctx.moveTo(chX(s), y - 3);
        ctx.lineTo(chX(s), y + 3);
        ctx.stroke();
      }
      if (mobile) text(nm, V.x, y - 8, SANS(10, 600), col(m, al));
      else text(nm, V.x - 8, y, SANS(11, 600), col(m, al), "right", "middle");
    });
    text("1\uBD84 \uC815\uB82C", V.x + V.w, laneY(0) - 12, SANS(11), col(10, al), "right");
  }
  function drawSeries(al, reveal = 1) {
    if (al < 0.01) return;
    const zy = chY(0);
    ctx.strokeStyle = col(6, 0.55 * al);
    ctx.beginPath();
    ctx.moveTo(CH.x, zy);
    ctx.lineTo(CH.x + CH.w, zy);
    ctx.stroke();
    text("0%", CH.x + CH.w + 6, zy, SANS(11), col(10, al), "left", "middle");
    text("\uB4F1\uB77D\uB960", CH.x, CH.y - 12, SANS(11, 600), col(10, al));
    for (let m = 0; m < 3; m++) {
      ctx.strokeStyle = col(m, 0.85 * al);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const last = Math.floor(reveal * (SLOTS - 1));
      for (let s = 0; s <= last; s++) {
        const x = chX(s), y = chY(series[m][s]);
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      if (reveal > 0.98) text(["\uAD6D\uC7A5", "\uBBF8\uC7A5", "\uCF54\uC778"][m], CH.x + CH.w + 6, chY(series[m][SLOTS - 1]), SANS(11, 600), col(m, al), "left", "middle");
    }
  }
  function drawEngine(al, time, grow = 1) {
    if (al < 0.01) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    ctx.strokeStyle = col(3, (0.25 + 0.2 * pulse) * al);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(E.x, E.y, E.r * 1.25 * grow, 0, TAU3);
    ctx.stroke();
    ctx.strokeStyle = col(3, 0.12 * al);
    ctx.beginPath();
    ctx.arc(E.x, E.y, E.r * (1.35 + 0.12 * pulse) * grow, 0, TAU3);
    ctx.stroke();
    ctx.font = `700 11px "Archivo", ${SANS(11)}`;
    ctx.fillStyle = col(3, al);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("TERDIEN", E.x, E.y + E.r * 1.25 * grow + 22);
  }
  function ring(r, label, al, color = 7) {
    if (al < 0.01) return;
    ctx.strokeStyle = col(color, 0.5 * al);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(D.x, D.y, r, 0, TAU3);
    ctx.stroke();
    ctx.lineWidth = 1;
    text(label, D.x, D.y - r - 10, SANS(12, 600), col(color, al), "center");
  }
  function drawCandles(from, to, al) {
    const cw = Math.max(2, PC.w / CN * 0.58);
    for (let k = Math.max(0, from); k <= Math.min(CN - 1, to); k++) {
      const c = C2[k], up = c.c >= c.o, x = cx(k), cc = up ? 4 : 5;
      ctx.strokeStyle = col(cc, 0.75 * al);
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, cy(c.h));
      ctx.lineTo(Math.round(x) + 0.5, cy(c.l));
      ctx.stroke();
      const y1 = cy(Math.max(c.o, c.c)), y2 = cy(Math.min(c.o, c.c));
      ctx.fillStyle = col(cc, (up ? 0.85 : 0.7) * al);
      ctx.fillRect(x - cw / 2, y1, cw, Math.max(1, y2 - y1));
    }
  }
  function strokePath(pts, u, color, al, glow = true) {
    if (u <= 0 || al < 0.01) return;
    const steps = 80;
    const trace = () => {
      ctx.beginPath();
      for (let s = 0; s <= steps * u; s++) {
        const [x, y] = pathPt(pts, s / steps);
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
    };
    if (glow) {
      ctx.strokeStyle = col(color, 0.12 * al);
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      trace();
      ctx.stroke();
    }
    {
      const [ax, ay] = pathPt(pts, 0), [bx, by2] = pathPt(pts, 1), lg = ctx.createLinearGradient(ax, ay, bx, by2);
      lg.addColorStop(0, col(color, 0.95 * al));
      lg.addColorStop(1, col(color, 0.3 * al));
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      trace();
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
  function drawPriceChart(st) {
    const { al } = st;
    if (al < 0.01) return;
    ctx.lineWidth = 1;
    for (let v = 96; v <= 114; v += 4) {
      const y = Math.round(cy(v)) + 0.5;
      ctx.strokeStyle = col(6, 0.5 * al);
      ctx.beginPath();
      ctx.moveTo(PC.x, y);
      ctx.lineTo(PC.x + PC.w, y);
      ctx.stroke();
    }
    const histEnd = Math.floor(st.hist * (NOW - 1));
    drawCandles(0, histEnd, al);
    const ry = Math.round(cy(RES)) + 0.5;
    ctx.strokeStyle = col(7, 0.34 * al);
    ctx.beginPath();
    ctx.moveTo(PC.x, ry);
    ctx.lineTo(cx(NOW - 1), ry);
    ctx.stroke();
    if (st.hist > 0.6) text("\uC800\uD56D\uC120", PC.x + 4, ry - 7, SANS(11), col(7, 0.6 * al));
    const nx = cx(NOW - 0.5), na = al * sm3(0.7, 1, st.hist) * (1 - 0.6 * st.done);
    ctx.strokeStyle = col(7, 0.55 * na);
    ctx.beginPath();
    ctx.moveTo(nx, PC.y);
    ctx.lineTo(nx, PC.y + PC.h);
    ctx.stroke();
    text("\uD604\uC7AC\uAC00", nx, PC.y - 8, SANS(11, 600), col(7, na), "center");
    PATHS.forEach((p, n) => {
      const vis = n === 0 ? 1 : 1 - st.match;
      const u = clamp3(st.paths * 1.25 - n * 0.12, 0, 1);
      strokePath(p.pts, eio3(u), p.color, al * vis * (n === 0 ? 1 - 0.55 * st.done : 1));
      if (u > 0.97) {
        const e = p.pts[p.pts.length - 1];
        ctx.fillStyle = col(p.color, al * vis);
        ctx.beginPath();
        ctx.arc(cx(e[0]), cy(e[1]), 3.5, 0, TAU3);
        ctx.fill();
      }
    });
    if (st.cards > 0.01) PATHS.forEach((p, n) => {
      const a = clamp3(st.cards * 1.6 - n * 0.3, 0, 1) * al * (1 - st.match * (n === 0 ? 0.5 : 1));
      if (a < 0.01) return;
      const e = p.pts[p.pts.length - 1], w = mobile ? 96 : 138, h = mobile ? 46 : 60;
      let x = cx(e[0]) - w - 14, y = cy(e[1]) - h / 2 + (n === 1 ? 26 : n === 2 ? 18 : -26);
      x = clamp3(x, PC.x + 4, PC.x + PC.w - w);
      y = clamp3(y, PC.y, PC.y + PC.h - h);
      const s = 0.9 + 0.1 * eout3(clamp3(st.cards * 1.6 - n * 0.3, 0, 1));
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(s, s);
      ctx.translate(-(x + w / 2), -(y + h / 2));
      ctx.globalAlpha = a;
      rrect(x, y, w, h, 8);
      ctx.fillStyle = "#eef2f6";
      ctx.fill();
      text(p.key, x + 10, y + 18, SANS(mobile ? 12 : 14, 800), col(p.color === 10 ? 6 : p.color, 1), "left", "middle");
      text(p.name, x + 26, y + 18, SANS(mobile ? 10 : 12, 700), "#25303d", "left", "middle");
      squiggle(x + 10, y + 34, w - 30, "rgba(37,48,61,0.35)", n + st.time * 0.8);
      if (!mobile) squiggle(x + 10, y + 46, w - 52, "rgba(37,48,61,0.25)", n * 2 + st.time * 0.8);
      ctx.restore();
    });
    if (st.live > 0) {
      const last = NOW + Math.floor(st.live * (EXIT + 2 - NOW));
      drawCandles(NOW, last, al);
      const [hx, hy] = [cx(last), cy(C2[Math.min(CN - 1, last)].c)];
      ctx.fillStyle = col(7, 0.9 * al);
      ctx.beginPath();
      ctx.arc(hx, hy, 3, 0, TAU3);
      ctx.fill();
    }
    const la = al * Math.max(st.match, st.fills) * (1 - 0.3 * st.done);
    if (la > 0.01) {
      const x0 = nx, x1 = PC.x + PC.w;
      [[E1, 3, "1\uCC28 \uB9E4\uC218"], [E2, 3, "2\uCC28 \uB9E4\uC218"], [STOP, 5, "\uC190\uC808\uAC00"], [TARGET, 4, "\uBAA9\uD45C\uAC00"]].forEach(([v, c, lab], n) => {
        const y = Math.round(cy(v)) + 0.5;
        ctx.strokeStyle = col(c, 0.42 * la);
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
        text(lab, x1 - 4, y + (n === 0 ? -7 : n === 1 ? 9 : -7), SANS(10, 600), col(c, la), "right", "middle");
      });
    }
    const fill = (k, v, lab, t, left) => {
      if (t <= 0) return;
      const a = al * eout3(clamp3(t, 0, 1)), x = cx(k), y = cy(v);
      ctx.fillStyle = col(3, a);
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, TAU3);
      ctx.fill();
      ctx.strokeStyle = col(3, 0.45 * a * (1 - clamp3(t - 0.2, 0, 1)));
      ctx.beginPath();
      ctx.arc(x, y, 6 + 18 * clamp3(t, 0, 1), 0, TAU3);
      ctx.stroke();
      text(lab, x + (left ? -12 : 12), y + (left ? 0 : 14), SANS(11, 700), col(3, a), left ? "right" : "left", "middle");
    };
    fill(ENTRY, E1, "1\uCC28 \uB9E4\uC218", st.fills * 2.2, true);
    fill(RETEST, E2, "2\uCC28 \uB9E4\uC218", st.fills * 2.2 - 1.2, false);
    if (st.done > 0) {
      const a = al * eout3(st.done);
      const avg = (E1 + E2) / 2;
      ctx.fillStyle = col(4, 0.12 * a);
      ctx.fillRect(cx(ENTRY), cy(TARGET), (cx(EXIT) - cx(ENTRY)) * sm3(0, 0.8, st.done), cy(avg) - cy(TARGET));
      if (st.done > 0.8) {
        const x = cx(EXIT), y = cy(TARGET);
        ctx.fillStyle = col(3, a);
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, TAU3);
        ctx.fill();
        text("\uB9E4\uB3C4", x - 12, y, SANS(11, 700), col(3, a), "right", "middle");
      }
    }
  }
  function arc(h1, h2, r, c, a, w) {
    let a1 = hourAng(h1), a2 = hourAng(h2);
    if (a2 < a1) a2 += TAU3;
    ctx.strokeStyle = col(c, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(DC.x, DC.y, r, a1, a2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  function drawClock(al, time, scale) {
    if (al < 0.01) return;
    ctx.save();
    ctx.translate(DC.x, DC.y);
    ctx.scale(scale, scale);
    ctx.translate(-DC.x, -DC.y);
    const R1 = DC.r * 1.14;
    ctx.strokeStyle = col(6, al);
    ctx.beginPath();
    ctx.arc(DC.x, DC.y, R1, 0, TAU3);
    ctx.stroke();
    for (let h = 0; h < 24; h++) {
      const a2 = hourAng(h), r2 = R1 + (h % 3 === 0 ? 8 : 4);
      ctx.strokeStyle = col(7, al * (h % 3 === 0 ? 0.55 : 0.25));
      ctx.beginPath();
      ctx.moveTo(DC.x + Math.cos(a2) * R1, DC.y + Math.sin(a2) * R1);
      ctx.lineTo(DC.x + Math.cos(a2) * r2, DC.y + Math.sin(a2) * r2);
      ctx.stroke();
      if (h % 6 === 0) text(String(h).padStart(2, "0"), DC.x + Math.cos(a2) * (r2 + 13), DC.y + Math.sin(a2) * (r2 + 13), SANS(10, 600), col(7, al * 0.55), "center", "middle");
    }
    const hh = (9 + time / 12 * 24) % 24;
    const on = [hh >= 9 && hh < 15.5, hh >= 22.5 || hh < 5, true];
    arc(9, 15.5, DC.r * 1.07, 0, al * (on[0] ? 0.9 : 0.35), 2.5);
    arc(22.5, 5, DC.r * 1.07, 1, al * (on[1] ? 0.9 : 0.35), 2.5);
    arc(0, 24, DC.r * 0.66, 2, al * 0.4, 1.5);
    const lab = (h, r, s, c) => {
      const a2 = hourAng(h);
      text(s, DC.x + Math.cos(a2) * r, DC.y + Math.sin(a2) * r, SANS(11, 600), col(c, al), "center", "middle");
    };
    lab(12.25, DC.r * 1.36, "\uAD6D\uC7A5", 0);
    lab(1.75, DC.r * 1.36, "\uBBF8\uC7A5", 1);
    lab(18, DC.r * 0.5, "\uCF54\uC778", 2);
    const a = hourAng(hh);
    ctx.strokeStyle = col(3, al);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(DC.x + Math.cos(a) * DC.r * 0.32, DC.y + Math.sin(a) * DC.r * 0.32);
    ctx.lineTo(DC.x + Math.cos(a) * DC.r * 1.2, DC.y + Math.sin(a) * DC.r * 1.2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = col(3, al);
    ctx.beginPath();
    ctx.arc(DC.x + Math.cos(a) * DC.r * 1.2, DC.y + Math.sin(a) * DC.r * 1.2, 3, 0, TAU3);
    ctx.fill();
    const m = Math.floor(hh % 1 * 6) * 10;
    text(`${String(Math.floor(hh)).padStart(2, "0")}:${String(m).padStart(2, "0")}`, DC.x, DC.y - 4, SANS(mobile ? 22 : 30, 700), col(7, al), "center", "middle");
    text(["\uAD6D\uC7A5", "\uBBF8\uC7A5", "\uCF54\uC778"].filter((_, n) => on[n]).join(" \xB7 "), DC.x, DC.y + 20, SANS(11, 600), col(10, al), "center", "middle");
    ctx.restore();
  }
  let X = 0, Y = 0, A = 0, K = 0, S = 1.6;
  function set(x, y, a, k, s = 1.6) {
    X = x;
    Y = y;
    A = a;
    K = k;
    S = s;
  }
  function rest(i, b, t) {
    switch (b) {
      case 0: {
        const [x, y] = cellPos(i);
        set(x, y, 0, mk[i]);
        return;
      }
      case 1:
        set(chX(slot[i]) + (j1[i] - 0.5) * 3, chY(series[mk[i]][slot[i]]) + (j2[i] - 0.5) * 4, 0.55 + 0.25 * Math.sin(t * 2 + i), mk[i]);
        return;
      case 2: {
        const [x, y] = enginePos(i, t);
        set(x, y, 0.5 + 0.5 * j1[i], i % 5 === 0 ? 3 : mk[i], i % 5 === 0 ? 2 : 1.6);
        return;
      }
      case 3:
        if (fail[i] === 0) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 14, 0.08, 6);
        else set(D.x + (discX[i] - D.x) * 0.72, D.y + (discY[i] - D.y) * 0.72, 0.75, mk[i]);
        return;
      case 4:
        if (fail[i] < 3) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 18, fail[i] === 0 ? 0.05 : 0.08, 6);
        else set(innerX[i], innerY[i], 0.85, mk[i]);
        return;
      case 5:
        if (fail[i] < 3) set(D.x, D.y, 0, 6);
        else if (fail[i] === 4) set(bandX(band[i]), bandY() - rv[i] * BH() - 4, 1, 3, 3);
        else set(bandX(band[i]), bandY() + 4, 0.25, 6, 1.4);
        return;
      case 6:
        if (cand[i] < 0) set(D.x, D.y, 0, 6);
        else set(rowX(rank[i]), rowY() - votes[i] * BLK() - 7, 1, 3, 3.6);
        return;
      case 7:
        if (cand[i] < 0) set(D.x, D.y, 0, 6);
        else {
          const [x, y] = stackPos(i);
          const g = grade[i];
          set(x, y, i === chosen ? 0.75 + 0.25 * Math.sin(t * 5) : 1, g === 0 ? 3 : g === 1 ? 7 : 0, cellB * 0.62);
        }
        return;
      case 14: {
        const [x, y, h] = clockPos(i);
        const hh = (9 + t / 12 * 24) % 24;
        let dh = Math.abs(h - hh);
        dh = Math.min(dh, 24 - dh);
        const g = 1 - sm3(0, 1.4, dh);
        set(x, y, 0.3 + 0.7 * g, mk[i], 1.6 + g * 1.2);
        return;
      }
      default:
        set(PC.x + PC.w / 2, PC.y + PC.h / 2, 0, 7);
        return;
    }
  }
  function trans(i, b, k, t) {
    const q = (lo, hi) => eio3(clamp3((k - lo - stg[i] * 0.15) / (hi - lo), 0, 1));
    switch (b) {
      case 1: {
        const [x0, y0] = cellPos(i), ly = laneY(mk[i]), tx = chX(slot[i]), ty = chY(series[mk[i]][slot[i]]);
        const a1 = q(0, 0.32), a2 = q(0.3, 0.66), a3 = q(0.64, 0.96);
        let x = x0, y = y0;
        if (a1 < 1) {
          x = lerp3(x0, V.x + 6 + j1[i] * 30, a1);
          y = lerp3(y0, ly, a1 * a1);
        } else if (a2 < 1) {
          x = lerp3(V.x + 6 + j1[i] * 30, tx, a2);
          y = ly + Math.sin(a2 * Math.PI * 3 + i) * 1.5;
        } else {
          x = tx + (j1[i] - 0.5) * 3 * a3;
          y = lerp3(ly, ty + (j2[i] - 0.5) * 4, a3);
        }
        set(x, y, 0.85, mk[i], a1 < 1 ? 2.4 : 1.8);
        return;
      }
      case 2: {
        rest(i, 1, t);
        const x0 = X, y0 = Y;
        const [ex, ey] = enginePos(i, t);
        const u = eio3(clamp3((k - slot[i] / SLOTS * 0.35 - stg[i] * 0.1) / 0.55, 0, 1));
        const c1x = V.x + V.w * 0.36, c1y = V.y + V.h * (0.28 + mk[i] * 0.2), c2x = V.x + V.w * 0.52, iu = 1 - u;
        const x = iu * iu * iu * x0 + 3 * iu * iu * u * c1x + 3 * iu * u * u * c2x + u * u * u * ex;
        const y = iu * iu * iu * y0 + 3 * iu * iu * u * c1y + 3 * iu * u * u * c1y + u * u * u * ey;
        set(x, y, 0.8, u > 0.9 && i % 5 === 0 ? 3 : mk[i], 1.7);
        return;
      }
      case 3: {
        const [ex, ey] = enginePos(i, t);
        const u = q(0, 0.5);
        let x = lerp3(ex, discX[i], u), y = lerp3(ey, discY[i], u), a = 0.8;
        const v = q(0.5, 0.95);
        rest(i, 3, t);
        x = lerp3(x, X, v);
        y = lerp3(y, Y, v);
        a = lerp3(a, A, v);
        set(x, y, a, v > 0.5 ? K : mk[i]);
        return;
      }
      case 4: {
        rest(i, 3, t);
        const x0 = X, y0 = Y, a0 = A, k0 = K;
        rest(i, 4, t);
        const u = q(0.15, 0.85);
        let kk = K;
        if (fail[i] === 1 && k > 0.1 && k < 0.6) kk = 8;
        set(lerp3(x0, X, u), lerp3(y0, Y, u), fail[i] === 1 ? lerp3(a0, A, sm3(0.45, 0.8, k)) : fail[i] === 2 ? lerp3(a0, A, sm3(0.5, 0.9, k)) : lerp3(a0, A, u), u < 0.5 ? fail[i] === 1 && k > 0.1 ? 8 : k0 : kk);
        return;
      }
      case 5: {
        rest(i, 4, t);
        const x0 = X, y0 = Y, a0 = A;
        if (fail[i] < 3) {
          set(x0, y0, a0 * (1 - k), 6);
          return;
        }
        const u = q(0, 0.4), bx = bandX(band[i]), by = bandY() + 4;
        let x = lerp3(x0, bx, u), y = lerp3(y0, by, u), a = lerp3(a0, 0.7, u), kk = mk[i], s = 1.8;
        const beam = V.x + V.w * (sm3(0.45, 0.95, k) * 1.08 - 0.04);
        if (bx < beam) {
          const w = eout3(clamp3((beam - bx) / (V.w * 0.1), 0, 1));
          if (fail[i] === 4) {
            y = lerp3(by, bandY() - rv[i] * BH() - 4, w);
            a = 1;
            s = 1.8 + 1.2 * w;
            kk = w > 0.4 ? 3 : kk;
          } else {
            a = lerp3(a, 0.25, w);
            s = 1.4;
            kk = w > 0.5 ? 6 : kk;
          }
        }
        set(x, y, a, kk, s);
        return;
      }
      case 6: {
        rest(i, 5, t);
        const x0 = X, y0 = Y, a0 = A;
        if (cand[i] < 0) {
          set(x0, y0, a0 * (1 - sm3(0, 0.3, k)), 6);
          return;
        }
        const u = q(0, 0.2), r = sm3(0.68, 0.98, k);
        const xo = rowX(cand[i]), xs = rowX(rank[i]), ty = rowY() - shownVotes(i, k) * BLK() - 7;
        set(lerp3(x0, lerp3(xo, xs, eio3(r)), u), lerp3(y0, ty, u), 1, 3, lerp3(3, 3.6, u));
        return;
      }
      case 7: {
        if (cand[i] < 0) {
          set(D.x, D.y, 0, 6);
          return;
        }
        const [tx, ty] = stackPos(i), x0 = rowX(rank[i]), y0 = rowY() - votes[i] * BLK() - 7;
        const m = eio3(clamp3((k - 0.08 - Math.min(gRank[i], 40) / 40 * 0.4 - grade[i] * 0.04) / 0.45, 0, 1));
        const g = grade[i];
        set(lerp3(x0, tx, m), lerp3(y0, ty, m) - Math.sin(Math.PI * m) * V.h * 0.16, 1, m > 0.5 ? g === 0 ? 3 : g === 1 ? 7 : 0 : mk[i], lerp3(3.2, cellB * 0.62, m));
        return;
      }
      case 8: {
        rest(i, 7, t);
        if (i !== chosen) {
          set(X + (X - D.x) * 0.3 * k, Y + 30 * k, A * (1 - sm3(0, 0.4, k)), K, S);
          return;
        }
        const u = eio3(clamp3(k / 0.5, 0, 1)), tx = cx(NOW - 1), ty = cy(P0);
        set(lerp3(X, tx, u), lerp3(Y, ty, u) - Math.sin(Math.PI * u) * 40, 1, 3, lerp3(S, 9, Math.sin(Math.PI * u)) + 3 * (1 - u));
        if (k > 0.55) A = 1 - sm3(0.55, 0.8, k);
        return;
      }
      case 14: {
        const [x, y] = clockPos(i), u = eio3(clamp3((k - 0.42 - stg[i] * 0.2) / 0.45, 0, 1));
        set(lerp3(DC.x, x, u), lerp3(DC.y, y, u), 0.6 * u, mk[i]);
        return;
      }
      default:
        rest(i, b, t);
        A = 0;
        return;
    }
  }
  function render(pos, time, ptr) {
    const last = TRADING.durations.length - 1;
    pos = clamp3(pos, 0, last);
    const b = Math.floor(pos), k = pos - b;
    const tb = k > 0 ? b + 1 : b;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = `rgb(${BG.join(",")})`;
    ctx.fillRect(0, 0, W, H);
    const at = (beat) => pos >= beat ? 1 : pos <= beat - 1 ? 0 : pos - (beat - 1);
    const tIn1 = at(1);
    drawTerminal(1 - sm3(0.15, 0.7, tIn1), time, 1 - 0.12 * eio3(tIn1), -40 * eio3(tIn1));
    drawLanes(sm3(0.15, 0.32, tIn1) * (1 - sm3(0.82, 1, tIn1)));
    const sA = sm3(0.6, 0.85, tIn1) * (1 - sm3(0, 0.35, at(2)));
    drawSeries(sA, sm3(0.8, 1, tIn1));
    const eA = sm3(0.4, 0.9, at(2)) * (1 - sm3(0, 0.35, at(3)));
    drawEngine(eA, time, 0.6 + 0.4 * sm3(0.4, 0.9, at(2)));
    const a3 = at(3), a4 = at(4), a5 = at(5);
    ring(lerp3(D.r * 1.08, D.r * 0.72, sm3(0.5, 0.95, a3)), "\uC2DC\uCD1D \xB7 \uAC70\uB798\uB300\uAE08 \xB7 \uAC00\uACA9", sm3(0.4, 0.55, a3) * (1 - sm3(0, 0.4, a4)));
    ring(lerp3(D.r * 0.82, D.r * 0.66, sm3(0.1, 0.8, a4)), "\uB370\uC774\uD130 \uD488\uC9C8 \xB7 \uAC70\uB798\uC815\uC9C0 \uC81C\uC678", sm3(0, 0.15, a4) * (1 - sm3(0, 0.3, a5)), 8);
    if (a4 > 0 && a4 < 1) {
      const xa = sm3(0.45, 0.6, a4) * (1 - sm3(0.8, 1, a4));
      for (let i = 0; i < N; i++) if (fail[i] === 2) {
        const x = lerp3(D.x + (discX[i] - D.x) * 0.72, D.x + (discX[i] - D.x) * 1.3, sm3(0.15, 0.85, a4)), y = lerp3(D.y + (discY[i] - D.y) * 0.72, discY[i] + 18, sm3(0.15, 0.85, a4));
        ctx.strokeStyle = col(4, xa);
        ctx.beginPath();
        ctx.moveTo(x - 4, y - 4);
        ctx.lineTo(x + 4, y + 4);
        ctx.moveTo(x + 4, y - 4);
        ctx.lineTo(x - 4, y + 4);
        ctx.stroke();
      }
    }
    const bandA = sm3(0.3, 0.5, a5) * (1 - sm3(0, 0.3, at(6)));
    if (bandA > 0.01) {
      const by = bandY(), bh = BH(), grow = sm3(0.3, 0.5, a5), beam = V.x + V.w * (sm3(0.45, 0.95, a5) * 1.08 - 0.04);
      const thY = by - TH * bh;
      ctx.lineWidth = mobile ? 1 : 1.4;
      for (const i of alive) {
        const x = bandX(band[i]), passed = x < beam && a5 > 0.45, win = fail[i] === 4;
        ctx.strokeStyle = !passed ? col(10, 0.35 * bandA) : win ? col(3, 0.9 * bandA) : col(6, 0.5 * bandA);
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.lineTo(x, by - rv[i] * bh * grow);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = col(6, bandA);
      ctx.beginPath();
      ctx.moveTo(V.x, by + 0.5);
      ctx.lineTo(V.x + V.w, by + 0.5);
      ctx.stroke();
      {
        const ta = bandA * sm3(0.35, 0.5, a5);
        ctx.strokeStyle = col(3, 0.12 * ta);
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(V.x, thY);
        ctx.lineTo(V.x + V.w, thY);
        ctx.stroke();
        ctx.strokeStyle = col(3, 0.7 * ta);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(V.x, thY);
        ctx.lineTo(V.x + V.w, thY);
        ctx.stroke();
      }
      {
        const la = bandA * sm3(0.35, 0.5, a5), f = SANS(mobile ? 11 : 12, 700);
        ctx.font = f;
        const tw = ctx.measureText("\uAC80\uC0C9\uC2DD \uAE30\uC900\uC120").width;
        ctx.globalAlpha = la;
        rrect(V.x + V.w - tw - 16, thY - 11, tw + 16, 22, 11);
        ctx.fillStyle = `rgb(${BG.join(",")})`;
        ctx.fill();
        ctx.strokeStyle = col(3, 0.8);
        ctx.stroke();
        ctx.globalAlpha = 1;
        text("\uAC80\uC0C9\uC2DD \uAE30\uC900\uC120", V.x + V.w - 8, thY, f, col(3, la), "right", "middle");
      }
      text("\uB9C9\uB300 = \uAC70\uB798\uB7C9 \uAE09\uC99D \xB7 \uC9C0\uC9C0\xB7\uC800\uD56D\uC120 \uADFC\uC811", V.x, by + 22, SANS(12, 500), col(10, bandA));
      if (a5 > 0.45 && a5 < 1) {
        ctx.fillStyle = col(3, 0.07);
        ctx.fillRect(beam - 22, by - bh - 10, 44, bh + 14);
        ctx.strokeStyle = col(3, 0.8);
        ctx.beginPath();
        ctx.moveTo(beam, by - bh - 10);
        ctx.lineTo(beam, by + 4);
        ctx.stroke();
      }
    }
    const a6 = at(6), voteA = (a6 > 0 ? 1 : 0) * (1 - sm3(0, 0.3, at(7)));
    if (voteA > 0.01 && a6 > 0) {
      const ry = rowY(), blk = BLK(), bw = Math.max(3, V.w * 0.9 / cands.length * 0.64), lab = ["\uB3CC\uD30C", "\uB20C\uB9BC", "VWAP", "\uAD6C\uC870"];
      const ix = iconFront(a6), iy = ry - 4 * blk - 34;
      const engines = [3, 9, 0, 1];
      ctx.strokeStyle = col(6, voteA);
      ctx.beginPath();
      ctx.moveTo(V.x, ry + 0.5);
      ctx.lineTo(V.x + V.w, ry + 0.5);
      ctx.stroke();
      for (const i of cands) {
        const x = lerp3(rowX(cand[i]), rowX(rank[i]), eio3(sm3(0.68, 0.98, a6)));
        const n = shownVotes(i, a6);
        for (let v = 0; v < n; v++) {
          const fresh = a6 < 0.64 && v === n - 1 ? clamp3(1 - (iconFront(a6) - rowX(cand[i]) - (n - 1) * VOTE_GAP) / VOTE_GAP, 0, 1) : 0;
          ctx.fillStyle = col(engines[v], (0.75 + 0.25 * fresh) * voteA);
          const h = blk - 2, y = ry - (v + 1) * blk + 1;
          ctx.fillRect(x - bw / 2 - fresh * 2, y - fresh * 3, bw + fresh * 4, h);
        }
      }
      if (a6 > 0.16 && a6 < 0.66) lab.forEach((s, n) => {
        const x = ix - n * VOTE_GAP, r = mobile ? 12 : 16;
        ctx.fillStyle = col(engines[n], 0.95);
        ctx.beginPath();
        ctx.arc(x, iy, r, 0, TAU3);
        ctx.fill();
        text(s, x, iy, SANS(mobile ? 8 : 10, 800), "rgba(16,20,26,1)", "center", "middle");
        {
          const vg = ctx.createLinearGradient(0, iy + r, 0, ry - 4);
          vg.addColorStop(0, col(engines[n], 0.45));
          vg.addColorStop(1, col(engines[n], 0));
          ctx.strokeStyle = vg;
          ctx.beginPath();
          ctx.moveTo(x, iy + r);
          ctx.lineTo(x, ry - 4);
          ctx.stroke();
        }
      });
      text(a6 < 0.68 ? "\uC804\uBB38 \uC5D4\uC9C4 \uD22C\uD45C \u2014 \uC5D4\uC9C4\uC774 \uC9C0\uB098\uAC08 \uB54C\uB9C8\uB2E4 \uD55C \uCE78\uC529" : "\uC810\uC218 \uB192\uC740 \uC21C\uC73C\uB85C \uC815\uB82C", V.x, ry + 22, SANS(12, 600), col(10, voteA * sm3(0.05, 0.2, a6)));
    }
    const stripA = sm3(0, 0.3, at(3)) * (1 - sm3(0, 0.3, at(8)));
    if (stripA > 0.01) {
      const steps = ["\uC2DC\uCD1D\xB7\uAC70\uB798\uB300\uAE08", "\uD488\uC9C8\xB7\uC815\uC9C0", "\uAC80\uC0C9\uC2DD", "\uC5D4\uC9C4 \uD22C\uD45C", "\uB4F1\uAE09"];
      const cur = clamp3((k > 0 ? b + 1 : b) - 3, 0, 4);
      const sy = V.y - (mobile ? 8 : 22), f = SANS(mobile ? 10 : 13, 700);
      ctx.font = f;
      let x = V.x;
      steps.forEach((s, n) => {
        const w = ctx.measureText(s).width, c = n === cur ? col(3, stripA) : n < cur ? col(7, 0.55 * stripA) : col(10, 0.45 * stripA);
        text(s, x, sy, f, c);
        if (n === cur) {
          ctx.fillStyle = col(3, stripA);
          ctx.fillRect(x, sy + 7, w, 2);
        }
        x += w + (mobile ? 6 : 12);
        if (n < steps.length - 1) {
          text("\u203A", x, sy, SANS(mobile ? 11 : 14, 500), col(10, 0.5 * stripA), "left");
          x += mobile ? 11 : 20;
        }
      });
    }
    const a7 = at(7), stA = sm3(0.55, 0.9, a7) * (1 - sm3(0, 0.3, at(8)));
    if (stA > 0.01) ["A", "B", "C"].forEach((g, n) => {
      const x = colX[n] + perRow * cellB / 2, cc = n === 0 ? 3 : n === 1 ? 7 : 0;
      ctx.strokeStyle = col(cc, 0.35 * stA);
      ctx.beginPath();
      ctx.moveTo(colX[n] - 6, colBase + cellB);
      ctx.lineTo(colX[n] + perRow * cellB + 6, colBase + cellB);
      ctx.stroke();
      text(g, x, colBase + cellB + 30, SANS(mobile ? 20 : 26, 800), col(cc, stA), "center");
    });
    if (stA > 0.01 && pos >= 6.6) {
      const [x, y] = stackPos(chosen), pulse = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.strokeStyle = col(3, stA * (0.5 + 0.5 * pulse));
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 10 + 3 * pulse, 0, TAU3);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.font = SANS(mobile ? 11 : 13, 800);
      const tw = ctx.measureText("\uCD5C\uC885 \uD6C4\uBCF4").width, ph2 = mobile ? 22 : 26;
      const lx = colX[0] - (mobile ? 24 : 48) - (tw + 20), ly = y - (mobile ? 34 : 50);
      ctx.strokeStyle = col(3, 0.7 * stA);
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 6);
      ctx.lineTo(lx + tw + 20, ly + ph2 / 2);
      ctx.stroke();
      ctx.globalAlpha = stA;
      rrect(lx, ly, tw + 20, ph2, ph2 / 2);
      ctx.fillStyle = col(3, 1);
      ctx.fill();
      ctx.globalAlpha = 1;
      text("\uCD5C\uC885 \uD6C4\uBCF4", lx + 10, ly + ph2 / 2, SANS(mobile ? 11 : 13, 800), `rgba(16,20,26,${stA})`, "left", "middle");
    }
    const a8 = at(8), a9 = at(9), a10 = at(10), a11 = at(11), a12 = at(12), a13 = at(13), a14 = at(14);
    if (a8 > 0) {
      const shrink = eio3(sm3(0, 0.45, a14));
      ctx.save();
      const ccx = PC.x + PC.w / 2, ccy = PC.y + PC.h / 2;
      const tx = lerp3(ccx, DC.x, shrink), ty = lerp3(ccy, DC.y, shrink) - Math.sin(Math.PI * shrink) * 60;
      ctx.translate(tx, ty);
      ctx.scale(1 - 0.97 * shrink, 1 - 0.97 * shrink);
      ctx.translate(-ccx, -ccy);
      drawPriceChart({ al: sm3(0.3, 0.6, a8) * (1 - sm3(0.3, 0.5, a14)), hist: sm3(0.35, 1, a8), live: sm3(0, 1, a11) * 0.1 + sm3(0, 1, a12) * 0.25 + sm3(0, 1, a13) * 0.65, paths: sm3(0, 1, a9), cards: a10 * (1 - sm3(0, 0.4, a11)), match: sm3(0.2, 0.9, a11), fills: a12, done: a13, time });
      ctx.restore();
      if (a14 > 0.35 && a14 < 0.6) {
        ctx.fillStyle = col(3, 1 - sm3(0.5, 0.6, a14));
        ctx.beginPath();
        ctx.arc(DC.x, DC.y, 5, 0, TAU3);
        ctx.fill();
      }
    }
    if (a14 > 0.4) drawClock(sm3(0.4, 0.7, a14), time, 0.2 + 0.8 * eout3(sm3(0.4, 1, a14)) + 0.06 * Math.sin(Math.PI * sm3(0.4, 1, a14)));
    const pr = mobile ? 60 : 90, pr2 = pr * pr;
    for (let i = 0; i < N; i++) {
      if (k > 0) trans(i, tb, k, time);
      else rest(i, b, time);
      if (A < 0.03) continue;
      let x = X, y = Y, a = A;
      if (ptr.on) {
        const dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < pr2 && d2 > 0.01) {
          const d = Math.sqrt(d2), f = 1 - d / pr;
          x += dx / d * f * f * 26;
          y += dy / d * f * f * 26;
          a = Math.min(1, a + f * 0.3);
        }
      }
      ctx.fillStyle = col(K, a);
      ctx.fillRect(x - S / 2, y - S / 2, S, S);
    }
    void counts;
  }
  resize();
  return { resize, render, beats: TRADING.durations.length };
}

// tools/film/v3-film/src/entry.ts
window.__v3 = { labor: createScene, brainstorm: createScene2, trading: createScene3 };
