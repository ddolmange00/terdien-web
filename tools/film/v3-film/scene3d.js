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

// tools/film/v3-film/src/trading3d.ts
var TAU = Math.PI * 2;
var clamp = (x, a, b) => x < a ? a : x > b ? b : x;
var lerp = (a, b, t) => a + (b - a) * t;
var sm = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
var eio = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
var eout = (x) => 1 - Math.pow(1 - x, 3);
var eob = (x) => {
  const c1 = 0.9, c3 = c1 + 1;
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
var fmt = (n) => Math.round(n).toLocaleString("ko-KR");
function createScene(L) {
  const LAY = { term: L.term.getContext("2d"), flat: L.flat.getContext("2d"), label: L.label.getContext("2d"), card: L.card.getContext("2d") };
  const ALL = [LAY.term, LAY.flat, LAY.label, LAY.card];
  let ctx = LAY.flat;
  const used = { term: false, flat: false, label: false, card: false };
  const use = (n) => {
    ctx = LAY[n];
    used[n] = true;
  };
  const G = {
    save() {
      for (const c of ALL) c.save();
    },
    restore() {
      for (const c of ALL) c.restore();
    },
    translate(x, y) {
      for (const c of ALL) c.translate(x, y);
    },
    scale(x, y) {
      for (const c of ALL) c.scale(x, y);
    },
    alpha(a) {
      for (const c of ALL) c.globalAlpha = a;
    }
  };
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
  const col = (k, a) => STY[k][Math.round(clamp(a, 0, 1) * 20)];
  const BG = hex("--bg", "#0c1016");
  const SANS = (s, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s) => `500 ${s}px ui-monospace, "SFMono-Regular", Consolas, monospace`;
  const mobileInit = innerWidth < 820;
  const N = mobileInit ? 1200 : 1800;
  const R = rng(20261010);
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
  const series = [0, 1, 2].map((m) => {
    const r = rng(100 + m);
    let v = 0;
    return Array.from({ length: SLOTS }, () => v += (r() - 0.5) * (m === 2 ? 0.9 : 0.5));
  });
  const sMin = Math.min(...series.flat()) - 0.4, sMax = Math.max(...series.flat()) + 0.4;
  const CN = 64, NOW = 34, ENTRY = 38, RETEST = 41;
  const RES = 103, E1 = 103.5, E2 = 103, STOP = 99, TARGET = 112;
  const C = [];
  {
    const r = rng(77);
    let p = 100.4;
    const pull = [104.1, 103.6, 103.35];
    for (let k = 0; k < CN; k++) {
      const o = p;
      let c;
      if (k < 28) c = clamp(100 + (r() - 0.5) * 4.2, 97.9, 102.6);
      else if (k < ENTRY) c = clamp(100.6 + (k - 28) * 0.21 + (r() - 0.5) * 1.1, 98.8, 102.8);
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
      C.push({ o, h, l, c });
      p = c;
    }
  }
  let EXIT = C.findIndex((c, k) => k > RETEST && c.h >= TARGET);
  if (EXIT < 0) EXIT = CN - 6;
  for (let k = EXIT + 1; k < CN; k++) {
    const o = C[k - 1].c, c = o - 0.45 + (rng(k)() - 0.5) * 1.1;
    C[k] = { o, h: Math.max(o, c) + 0.4, l: Math.min(o, c) - 0.4, c };
  }
  const P0 = C[NOW - 1].c;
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
  const ZM = [-80, 0, 80];
  const ZSINK = -230;
  const LENS = 70;
  const CARDZ = 60;
  let W = 0, H = 0, DPR = 1, mobile = false;
  const V = { x: 0, y: 0, w: 0, h: 0 };
  let TU = { x: 0, y: 0, w: 0, h: 0 }, rowH = 18, tblY = 0, cellX = 0, fs = 11;
  let E = { x: 0, y: 0, r: 0 }, D = { x: 0, y: 0, r: 0 };
  const CH = { x: 0, y: 0, w: 0, h: 0 }, PC = { x: 0, y: 0, w: 0, h: 0 };
  let colX = [0, 0, 0], colBase = 0, cellB = 9, perRow = 4;
  const discX = new Float32Array(N), discY = new Float32Array(N), innerX = new Float32Array(N), innerY = new Float32Array(N);
  let DC = { x: 0, y: 0, r: 0 };
  let SER = [[], [], []], PATHPTS = [[], [], []];
  function resize() {
    const g = globalThis;
    const r = g.__sceneRect ?? L.flat.getBoundingClientRect();
    W = r.width;
    H = r.height;
    DPR = g.__capDPR ?? Math.min(2, devicePixelRatio || 1);
    for (const c of ALL) {
      c.canvas.width = Math.round(W * DPR);
      c.canvas.height = Math.round(H * DPR);
    }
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
    SER = [0, 1, 2].map((m) => {
      const a = [];
      for (let s = 0; s < SLOTS; s++) a.push(chX(s), chY(series[m][s]));
      return a;
    });
    PATHPTS = PATHS.map((p) => {
      const a = [];
      for (let s = 0; s <= 80; s++) {
        const [x, y] = pathPt(p.pts, s / 80);
        a.push(x, y);
      }
      return a;
    });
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
  const iconFront = (a6) => V.x + V.w * (sm(0.18, 0.62, a6) * 1.3 - 0.15);
  const shownVotes = (i, a6) => a6 >= 0.64 ? votes[i] : Math.min(votes[i], clamp(Math.floor((iconFront(a6) - rowX(cand[i])) / VOTE_GAP) + 1, 0, 4));
  const cellPos = (i) => {
    const r = i % SYMS.length;
    return [cellX + (j1[i] - 0.5) * 34, tblY + r * rowH - rowH * 0.3 + (j2[i] - 0.5) * 6];
  };
  const enginePos = (i, t) => {
    const a = ph[i] * TAU + t * (0.18 + 0.4 * j1[i]) * (i % 2 ? 1 : -1), r = E.r * (0.12 + 0.88 * Math.sqrt(j2[i]));
    const tilt = (j1[i] * 2 - 1) * 0.95, tilt2 = (stg[i] - 0.5) * 0.7;
    return [E.x + Math.cos(a) * r, E.y + Math.sin(a) * r * 0.92, Math.cos(a) * r * tilt + Math.sin(a) * r * tilt2];
  };
  const stackPos = (i) => {
    const g = grade[i], r = gRank[i];
    return [colX[g] + (r % perRow + 0.5) * cellB, colBase - Math.floor(r / perRow) * cellB];
  };
  const hourAng = (h) => h / 24 * TAU - Math.PI / 2;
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
  const lens = (i, x, y) => (j2[i] * 2 - 1) * LENS * Math.sqrt(Math.max(0, 1 - ((x - D.x) ** 2 + (y - D.y) ** 2) / (D.r * D.r)));
  function pathPt(pts, u) {
    const n = pts.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    return [cx(cr(p0[0], p1[0], p2[0], p3[0])), cy(cr(p0[1], p1[1], p2[1], p3[1]))];
  }
  const P = new Float32Array(N * 6), P2 = new Float32Array(N * 3);
  const F = { N, P, P2, hasPrev: false, boxes: [], rings: [], dots: [], tubes: [], panels: [], strip: [0, 0], used };
  const tf = (x, y) => {
    const m = ctx.getTransform();
    return [(m.a * x + m.c * y + m.e) / DPR, (m.b * x + m.d * y + m.f) / DPR];
  };
  const tsc = () => {
    const m = ctx.getTransform();
    return Math.hypot(m.a, m.b) / DPR;
  };
  function box3(x, y, w, h, d, k, a, z = 0, rot = 0, glass = 0) {
    a *= ctx.globalAlpha;
    if (a < 0.01) return;
    const [X0, Y0] = tf(x, y), s = tsc();
    F.boxes.push(X0, Y0, z * s, w * s, h * s, d * s, rot, k, a, glass);
  }
  function ring3(x, y, r, tube, k, a, z = 0, a0 = 0, a1 = TAU, rx = 0, ry = 0) {
    a *= ctx.globalAlpha;
    if (a < 0.01) return;
    const [X0, Y0] = tf(x, y), s = tsc();
    F.rings.push(X0, Y0, z * s, r * s, tube * s, k, a, a0, a1, rx, ry);
  }
  function dot3(x, y, r, k, a, z = 0) {
    a *= ctx.globalAlpha;
    if (a < 0.01) return;
    const [X0, Y0] = tf(x, y), s = tsc();
    F.dots.push(X0, Y0, z * s, r * s, k, a);
  }
  function tube3(id, pts, u, k, a, z, w, fade, base = NaN) {
    a *= ctx.globalAlpha;
    if (a < 0.01 || u <= 2e-3) return;
    const m = ctx.getTransform();
    F.tubes.push({ id, pts, u, k, a, z, w, fade, base, m: [m.a / DPR, m.b / DPR, m.c / DPR, m.d / DPR, m.e / DPR, m.f / DPR] });
  }
  function panel3(id, x, y, w, h, r, z, d, rgb, a) {
    a *= ctx.globalAlpha;
    if (a < 0.01) return;
    const [X0, Y0] = tf(x + w / 2, y + h / 2), s = tsc();
    F.panels.push({ id, x: X0, y: Y0, w, h, r, s, z: z * s, d: d * s, rgb, a });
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
  function hline(x0, x1, y, color, w = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  function drawTerminal(al, time, scale = 1, dy = 0) {
    if (al < 0.01) return;
    use("term");
    G.save();
    const ox = TU.x + TU.w / 2, oy = TU.y + TU.h / 2;
    G.translate(ox, oy + dy);
    G.scale(scale, scale);
    G.translate(-ox, -oy);
    G.alpha(al);
    panel3("term", TU.x, TU.y, TU.w, TU.h, 10, -1.5, 26, [16, 21, 30], 1);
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
      ctx.arc(TU.x + 16 + n * 14, TU.y + 14, 4, 0, TAU);
      ctx.fill();
    });
    text("terdien-feed", TU.x + TU.w / 2, TU.y + 14, MONO(fs + 1), col(7, 0.75), "center", "middle");
    const blink = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = col(4, 0.6 + 0.4 * blink);
    ctx.beginPath();
    ctx.arc(TU.x + TU.w - 52, TU.y + 14, 3.5, 0, TAU);
    ctx.fill();
    text("LIVE", TU.x + TU.w - 44, TU.y + 14, MONO(fs), col(7, 0.7), "left", "middle");
    const lx = TU.x + 14, lw = TU.w * 0.44, top = TU.y + 44, lines = Math.floor((TU.h - 70) / (rowH * 0.95));
    const tick = Math.floor(time * 3.2) + 40, fr = time * 3.2 + 40 - tick, scroll = eio(clamp(fr / 0.35, 0, 1)) * rowH * 0.95;
    ctx.save();
    ctx.beginPath();
    ctx.rect(TU.x, top - 10, lw + 10, TU.h - 60);
    ctx.clip();
    for (let n = 0; n <= lines; n++) {
      const t = tick - (lines - 1 - n) - 1;
      if (t < 0) continue;
      const s = LOGS[t % LOGS.length](t), y = top + n * rowH * 0.95 - scroll;
      const fresh = n === lines ? sm(0.1, 0.45, fr) : 1, fade = n === 0 ? 1 - clamp(fr / 0.35, 0, 1) : 1;
      text(s.slice(0, Math.max(1, Math.floor(s.length * fresh))), lx, y, MONO(fs), col(s.startsWith("WS") ? 2 : s.startsWith("NORM") ? 3 : 0, 0.8 * fade), "left", "top");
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
      const seed = Math.floor(time * 2.5 + r * 0.37), nr = rng(seed * 31 + r)();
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
    G.restore();
  }
  function drawLanes(al) {
    if (al < 0.01) return;
    ["\uAD6D\uC7A5", "\uBBF8\uC7A5", "\uCF54\uC778"].forEach((nm, m) => {
      const y = laneY(m), z = ZM[m];
      box3(V.x + V.w / 2, y, V.w, 1.2, 1.2, m, 0.45 * al, z);
      for (let s = 0; s < SLOTS; s += 5) box3(chX(s), y, 1.1, 6, 1.1, 6, al, z);
      use("label");
      if (mobile) text(nm, V.x, y - 8, SANS(10, 600), col(m, al));
      else text(nm, V.x - 8, y, SANS(11, 600), col(m, al), "right", "middle");
    });
    use("label");
    text("1\uBD84 \uC815\uB82C", V.x + V.w, laneY(0) - 12, SANS(11), col(10, al), "right");
  }
  function drawSeries(al, reveal = 1) {
    if (al < 0.01) return;
    const zy = chY(0);
    use("flat");
    hline(CH.x, CH.x + CH.w, zy, col(6, 0.55 * al));
    for (const v of [-3, -2, -1, 1, 2, 3]) {
      const y = chY(v);
      if (y < CH.y - 2 || y > CH.y + CH.h + 2) continue;
      hline(CH.x, CH.x + CH.w, y, col(6, 0.2 * al));
    }
    for (let s2 = 0; s2 < SLOTS; s2 += 10) {
      ctx.strokeStyle = col(6, 0.5 * al);
      ctx.beginPath();
      ctx.moveTo(chX(s2), CH.y + CH.h + 4);
      ctx.lineTo(chX(s2), CH.y + CH.h + 9);
      ctx.stroke();
    }
    use("label");
    for (const v of [-3, -2, -1, 1, 2, 3]) {
      const y = chY(v);
      if (y < CH.y - 2 || y > CH.y + CH.h + 2) continue;
      text(`${v > 0 ? "+" : ""}${v}%`, CH.x - 8, y, SANS(10), col(10, 0.75 * al), "right", "middle");
    }
    text("0%", CH.x + CH.w + 6, zy, SANS(11), col(10, al), "left", "middle");
    text("\uB4F1\uB77D\uB960", CH.x, CH.y - 12, SANS(11, 600), col(10, al));
    for (let m = 0; m < 3; m++) {
      tube3("s" + m, SER[m], reveal, m, 0.85 * al, ZM[m], 0.85, false, CH.y + CH.h);
      if (reveal > 0.98) {
        use("label");
        text(["\uAD6D\uC7A5", "\uBBF8\uC7A5", "\uCF54\uC778"][m], CH.x + CH.w + 6, chY(series[m][SLOTS - 1]), SANS(11, 600), col(m, al), "left", "middle");
      }
    }
  }
  function drawEngine(al, time, grow = 1) {
    if (al < 0.01) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    ring3(E.x, E.y, E.r * 1.25 * grow, 0.9, 3, (0.3 + 0.2 * pulse) * al);
    ring3(E.x, E.y, E.r * (1.35 + 0.12 * pulse) * grow, 0.6, 3, 0.16 * al);
    ring3(E.x, E.y, E.r * 1.02 * grow, 0.4, 3, 0.2 * al, 0, 0, TAU, 1.05 + 0.1 * Math.sin(time * 0.4), time * 0.35);
    ring3(E.x, E.y, E.r * 0.88 * grow, 0.35, 7, 0.13 * al, 0, 0, TAU, -0.9, -time * 0.28 + 1.2);
    use("label");
    ctx.font = `700 11px "Archivo", ${SANS(11)}`;
    ctx.fillStyle = col(3, al);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("TERDIEN", E.x, E.y + E.r * 1.25 * grow + 22);
  }
  function ring(r, label, al, color = 7) {
    if (al < 0.01) return;
    ring3(D.x, D.y, r, 1.1, color, 0.6 * al, 0);
    use("flat");
    for (let n = 0; n < 60; n++) {
      const a = n / 60 * TAU, big = n % 5 === 0, r0 = r + 4, r1 = r + (big ? 11 : 7);
      ctx.strokeStyle = col(color, (big ? 0.55 : 0.28) * al);
      ctx.lineWidth = big ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(D.x + Math.cos(a) * r0, D.y + Math.sin(a) * r0);
      ctx.lineTo(D.x + Math.cos(a) * r1, D.y + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    use("label");
    text(label, D.x, D.y - r - 18, SANS(12, 600), col(color, al), "center");
  }
  function drawCandles(from, to, al, grow = 1) {
    const cw = Math.max(2, PC.w / CN * 0.58);
    const last = Math.min(CN - 1, to);
    for (let k = Math.max(0, from); k <= last; k++) {
      const c = C[k], up = c.c >= c.o, x = cx(k), cc = up ? 4 : 5, g = k === last ? eout(clamp(grow, 0, 1)) : 1;
      const cl = lerp(c.o, c.c, g), hi = lerp(Math.max(c.o, cl), c.h, g), lo = lerp(Math.min(c.o, cl), c.l, g);
      box3(x, (cy(hi) + cy(lo)) / 2, 1.3, Math.max(0.5, cy(lo) - cy(hi)), 1.3, cc, 0.8 * al);
      const y1 = cy(Math.max(c.o, cl)), y2 = cy(Math.min(c.o, cl));
      box3(x, (y1 + y2) / 2, cw, Math.max(1, y2 - y1), cw, cc, (up ? 0.92 : 0.85) * al);
    }
  }
  function drawPriceChart(st) {
    const { al } = st;
    if (al < 0.01) return;
    use("flat");
    for (let v = 96; v <= 114; v += 4) hline(PC.x, PC.x + PC.w, Math.round(cy(v)) + 0.5, col(6, 0.5 * al));
    const hf = st.hist * (NOW - 1), histEnd = Math.floor(hf);
    drawCandles(0, histEnd, al, st.hist >= 1 ? 1 : hf - histEnd + 0.35);
    use("flat");
    for (let k2 = 0; k2 < CN; k2 += 8) {
      const x = cx(k2) - PC.w / CN / 2;
      ctx.strokeStyle = col(6, 0.22 * al);
      ctx.beginPath();
      ctx.moveTo(x, PC.y);
      ctx.lineTo(x, PC.y + PC.h);
      ctx.stroke();
      ctx.strokeStyle = col(6, 0.6 * al);
      ctx.beginPath();
      ctx.moveTo(x, PC.y + PC.h);
      ctx.lineTo(x, PC.y + PC.h + 6);
      ctx.stroke();
    }
    const ry = Math.round(cy(RES)) + 0.5;
    use("flat");
    hline(PC.x, cx(NOW - 1), ry, col(7, 0.34 * al));
    if (st.hist > 0.6) {
      use("label");
      text("\uC800\uD56D\uC120", PC.x + 4, ry - 7, SANS(11), col(7, 0.6 * al));
    }
    const nx = cx(NOW - 0.5), na = al * sm(0.7, 1, st.hist) * (1 - 0.6 * st.done);
    use("flat");
    ctx.strokeStyle = col(7, 0.55 * na);
    ctx.beginPath();
    ctx.moveTo(nx, PC.y);
    ctx.lineTo(nx, PC.y + PC.h);
    ctx.stroke();
    use("label");
    text("\uD604\uC7AC\uAC00", nx, PC.y - 8, SANS(11, 600), col(7, na), "center");
    PATHS.forEach((p, n) => {
      const vis = n === 0 ? 1 : 1 - st.match;
      const u = clamp(st.paths * 1.25 - n * 0.12, 0, 1);
      tube3("p" + p.key, PATHPTS[n], eio(u), p.color, al * vis * (n === 0 ? 1 - 0.55 * st.done : 1), 2, 1.05, true);
      if (u > 0.01 && u < 0.985) {
        const [hx, hy] = pathPt(p.pts, eio(u));
        dot3(hx, hy, 2.6, p.color, al * vis * sm(0.97, 0.9, u), 3);
      }
      if (u > 0.97) {
        const e = p.pts[p.pts.length - 1];
        dot3(cx(e[0]), cy(e[1]), 3.5, p.color, al * vis, 2);
      }
    });
    if (st.cards > 0.01) PATHS.forEach((p, n) => {
      const a = clamp(st.cards * 1.6 - n * 0.3, 0, 1) * al * (1 - st.match * (n === 0 ? 0.5 : 1));
      if (a < 0.01) return;
      const e = p.pts[p.pts.length - 1], w = mobile ? 96 : 138, h = mobile ? 46 : 60;
      let x = cx(e[0]) - w - 14, y = cy(e[1]) - h / 2 + (n === 1 ? 26 : n === 2 ? 18 : -26);
      x = clamp(x, PC.x + 4, PC.x + PC.w - w);
      y = clamp(y, PC.y, PC.y + PC.h - h);
      const s = 0.9 + 0.1 * eout(clamp(st.cards * 1.6 - n * 0.3, 0, 1));
      G.save();
      G.translate(x + w / 2, y + h / 2);
      G.scale(s, s);
      G.translate(-(x + w / 2), -(y + h / 2));
      G.alpha(a);
      panel3("card" + n, x, y, w, h, 8, CARDZ, 8, [238, 242, 246], 1);
      use("card");
      rrect(x, y, w, h, 8);
      ctx.fillStyle = "#eef2f6";
      ctx.fill();
      text(p.key, x + 10, y + 18, SANS(mobile ? 12 : 14, 800), col(p.color === 10 ? 6 : p.color, 1), "left", "middle");
      text(p.name, x + 26, y + 18, SANS(mobile ? 10 : 12, 700), "#25303d", "left", "middle");
      const L2 = [["\uC800\uD56D\uC120 \uB3CC\uD30C \u2192 \uB418\uB3CC\uB9BC \uD655\uC778", "1\xB72\uCC28 \uB098\uB220 \uB9E4\uC218"], ["\uC9C0\uC9C0\uC120\uAE4C\uC9C0 \uB20C\uB9BC", "\uBC18\uB4F1 \uD655\uC778 \uD6C4 \uB9E4\uC218"], ["\uC9C0\uC9C0\uC120 \uC774\uD0C8", "\uC2DC\uB098\uB9AC\uC624 \uD3D0\uAE30"]][n];
      text(L2[0], x + 10, y + 36, SANS(10, 550), "rgba(37,48,61,0.78)", "left", "middle");
      text(L2[1], x + 10, y + 49, SANS(10, 550), "rgba(37,48,61,0.55)", "left", "middle");
      G.restore();
    });
    if (st.live > 0) {
      const lf = st.live * (EXIT + 2 - NOW), last = NOW + Math.floor(lf);
      drawCandles(NOW, last, al, lf - Math.floor(lf) + 0.25);
      const [hx, hy] = [cx(last), cy(C[Math.min(CN - 1, last)].c)];
      dot3(hx, hy, 3, 7, 0.95 * al, 6);
    }
    const la = al * Math.max(st.match, st.fills) * (1 - 0.3 * st.done);
    if (la > 0.01) {
      const x0 = nx, x1 = PC.x + PC.w;
      [[E1, 3, "1\uCC28 \uB9E4\uC218"], [E2, 3, "2\uCC28 \uB9E4\uC218"], [STOP, 5, "\uC190\uC808\uAC00"], [TARGET, 4, "\uBAA9\uD45C\uAC00"]].forEach(([v, c, lab], n) => {
        const y = Math.round(cy(v)) + 0.5;
        use("flat");
        hline(x0, x1, y, col(c, 0.42 * la));
        use("label");
        text(lab, x1 - 4, y + (n === 0 ? -7 : n === 1 ? 9 : -7), SANS(10, 600), col(c, la), "right", "middle");
      });
    }
    const fill = (k, v, lab, t, left) => {
      if (t <= 0) return;
      const a = al * eout(clamp(t, 0, 1)), x = cx(k), y = cy(v);
      dot3(x, y, 4.5, 3, a, 4);
      ring3(x, y, 6 + 18 * clamp(t, 0, 1), 0.7, 3, 0.5 * a * (1 - clamp(t - 0.2, 0, 1)), 4);
      use("label");
      text(lab, x + (left ? -12 : 12), y + (left ? 0 : 14), SANS(11, 700), col(3, a), left ? "right" : "left", "middle");
    };
    fill(ENTRY, E1, "1\uCC28 \uB9E4\uC218", st.fills * 2.2, true);
    fill(RETEST, E2, "2\uCC28 \uB9E4\uC218", st.fills * 2.2 - 1.2, false);
    if (st.done > 0) {
      const a = al * eout(st.done);
      const avg = (E1 + E2) / 2;
      use("flat");
      ctx.fillStyle = col(4, 0.12 * a);
      ctx.fillRect(cx(ENTRY), cy(TARGET), (cx(EXIT) - cx(ENTRY)) * sm(0, 0.8, st.done), cy(avg) - cy(TARGET));
      if (st.done > 0.8) {
        const x = cx(EXIT), y = cy(TARGET);
        dot3(x, y, 4.5, 3, a, 4);
        use("label");
        text("\uB9E4\uB3C4", x - 12, y, SANS(11, 700), col(3, a), "right", "middle");
      }
    }
  }
  function arc3(h1, h2, r, c, a, w) {
    let a1 = hourAng(h1), a2 = hourAng(h2);
    if (a2 < a1) a2 += TAU;
    ring3(DC.x, DC.y, r, w * 0.62, c, a, 0, a1, a2);
  }
  function drawClock(al, time, scale) {
    if (al < 0.01) return;
    G.save();
    G.translate(DC.x, DC.y);
    G.scale(scale, scale);
    G.translate(-DC.x, -DC.y);
    const R1 = DC.r * 1.14;
    ring3(DC.x, DC.y, R1, 0.9, 6, al);
    use("flat");
    for (let q2 = 0; q2 < 96; q2++) {
      if (q2 % 4 === 0) continue;
      const a2 = hourAng(q2 / 4);
      ctx.strokeStyle = col(7, al * 0.14);
      ctx.beginPath();
      ctx.moveTo(DC.x + Math.cos(a2) * R1, DC.y + Math.sin(a2) * R1);
      ctx.lineTo(DC.x + Math.cos(a2) * (R1 + 2.5), DC.y + Math.sin(a2) * (R1 + 2.5));
      ctx.stroke();
    }
    for (let h = 0; h < 24; h++) {
      const a2 = hourAng(h), r2 = R1 + (h % 3 === 0 ? 8 : 4);
      use("flat");
      ctx.strokeStyle = col(7, al * (h % 3 === 0 ? 0.55 : 0.25));
      ctx.beginPath();
      ctx.moveTo(DC.x + Math.cos(a2) * R1, DC.y + Math.sin(a2) * R1);
      ctx.lineTo(DC.x + Math.cos(a2) * r2, DC.y + Math.sin(a2) * r2);
      ctx.stroke();
      if (h % 6 === 0) {
        use("label");
        text(String(h).padStart(2, "0"), DC.x + Math.cos(a2) * (r2 + 13), DC.y + Math.sin(a2) * (r2 + 13), SANS(10, 600), col(7, al * 0.55), "center", "middle");
      }
    }
    const hh = (9 + time / 12 * 24) % 24;
    const on = [hh >= 9 && hh < 15.5, hh >= 22.5 || hh < 5, true];
    arc3(9, 15.5, DC.r * 1.07, 0, al * (on[0] ? 0.9 : 0.35), 2.5);
    arc3(22.5, 5, DC.r * 1.07, 1, al * (on[1] ? 0.9 : 0.35), 2.5);
    arc3(0, 24, DC.r * 0.66, 2, al * 0.4, 1.5);
    use("label");
    const lab = (h, r, s, c) => {
      const a2 = hourAng(h);
      text(s, DC.x + Math.cos(a2) * r, DC.y + Math.sin(a2) * r, SANS(11, 600), col(c, al), "center", "middle");
    };
    lab(12.25, DC.r * 1.36, "\uAD6D\uC7A5", 0);
    lab(1.75, DC.r * 1.36, "\uBBF8\uC7A5", 1);
    lab(18, DC.r * 0.5, "\uCF54\uC778", 2);
    const a = hourAng(hh), r0 = DC.r * 0.32, r1 = DC.r * 1.2;
    box3(DC.x + Math.cos(a) * (r0 + r1) / 2, DC.y + Math.sin(a) * (r0 + r1) / 2, r1 - r0, 1.6, 1.6, 3, al, 3, a);
    dot3(DC.x + Math.cos(a) * r1, DC.y + Math.sin(a) * r1, 3, 3, al, 3);
    const m = Math.floor(hh % 1 * 6) * 10;
    use("label");
    text(`${String(Math.floor(hh)).padStart(2, "0")}:${String(m).padStart(2, "0")}`, DC.x, DC.y - 4, SANS(mobile ? 22 : 30, 700), col(7, al), "center", "middle");
    text(["\uAD6D\uC7A5", "\uBBF8\uC7A5", "\uCF54\uC778"].filter((_, n) => on[n]).join(" \xB7 "), DC.x, DC.y + 20, SANS(11, 600), col(10, al), "center", "middle");
    G.restore();
  }
  let X = 0, Y = 0, A = 0, K = 0, S = 1.6, Z = 0;
  function set(x, y, a, k, s = 1.6, z = 0) {
    X = x;
    Y = y;
    A = a;
    K = k;
    S = s;
    Z = z;
  }
  function rest(i, b, t) {
    switch (b) {
      case 0: {
        const [x, y] = cellPos(i);
        set(x, y, 0, mk[i], 1.6, 2);
        return;
      }
      case 1:
        set(chX(slot[i]) + (j1[i] - 0.5) * 3, chY(series[mk[i]][slot[i]]) + (j2[i] - 0.5) * 4, 0.55 + 0.25 * Math.sin(t * 2 + i), mk[i], 1.6, ZM[mk[i]]);
        return;
      case 2: {
        const [x, y, z] = enginePos(i, t);
        set(x, y, 0.5 + 0.5 * j1[i], i % 5 === 0 ? 3 : mk[i], i % 5 === 0 ? 2 : 1.6, z);
        return;
      }
      case 3:
        if (fail[i] === 0) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 14, 0.08, 6, 1.6, ZSINK);
        else {
          const x = D.x + (discX[i] - D.x) * 0.72, y = D.y + (discY[i] - D.y) * 0.72;
          set(x, y, 0.75, mk[i], 1.8, lens(i, x, y));
        }
        return;
      case 4:
        if (fail[i] < 3) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 18, fail[i] === 0 ? 0.05 : 0.08, 6, 1.6, ZSINK);
        else set(innerX[i], innerY[i], 0.85, mk[i], 1.8, lens(i, innerX[i], innerY[i]));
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
        const g = 1 - sm(0, 1.4, dh);
        set(x, y, 0.3 + 0.7 * g, mk[i], 1.6 + g * 1.2, (j2[i] - 0.5) * 24);
        return;
      }
      default:
        set(PC.x + PC.w / 2, PC.y + PC.h / 2, 0, 7);
        return;
    }
  }
  function trans(i, b, k, t) {
    const q = (lo, hi) => eio(clamp((k - lo - stg[i] * 0.15) / (hi - lo), 0, 1));
    switch (b) {
      case 1: {
        const [x0, y0] = cellPos(i), ly = laneY(mk[i]), tx = chX(slot[i]), ty = chY(series[mk[i]][slot[i]]), zl = ZM[mk[i]];
        const a1 = q(0, 0.32), a2 = q(0.3, 0.66), a3 = q(0.64, 0.96);
        let x = x0, y = y0, z = zl;
        if (a1 < 1) {
          x = lerp(x0, V.x + 6 + j1[i] * 30, a1);
          y = lerp(y0, ly, a1 * a1);
          z = lerp(2, zl, a1) + Math.sin(Math.PI * a1) * (70 + 60 * j2[i]);
        } else if (a2 < 1) {
          x = lerp(V.x + 6 + j1[i] * 30, tx, a2);
          y = ly + Math.sin(a2 * Math.PI * 3 + i) * 1.5;
        } else {
          x = tx + (j1[i] - 0.5) * 3 * a3;
          y = lerp(ly, ty + (j2[i] - 0.5) * 4, a3);
        }
        set(x, y, 0.85, mk[i], a1 < 1 ? 2.4 : 1.8, z);
        return;
      }
      case 2: {
        rest(i, 1, t);
        const x0 = X, y0 = Y, z0 = Z;
        const [ex, ey, ez] = enginePos(i, t);
        const u = eio(clamp((k - slot[i] / SLOTS * 0.35 - stg[i] * 0.1) / 0.55, 0, 1));
        const c1x = V.x + V.w * 0.36, c1y = V.y + V.h * (0.28 + mk[i] * 0.2), c2x = V.x + V.w * 0.52, iu = 1 - u;
        const x = iu * iu * iu * x0 + 3 * iu * iu * u * c1x + 3 * iu * u * u * c2x + u * u * u * ex;
        const y = iu * iu * iu * y0 + 3 * iu * iu * u * c1y + 3 * iu * u * u * c1y + u * u * u * ey;
        const z = lerp(z0, ez, u) + Math.sin(Math.PI * u) * (mk[i] - 1) * 80;
        set(x, y, 0.8, u > 0.9 && i % 5 === 0 ? 3 : mk[i], 1.7, z);
        return;
      }
      case 3: {
        const [ex, ey, ez] = enginePos(i, t);
        const u = q(0, 0.5);
        let x = lerp(ex, discX[i], u), y = lerp(ey, discY[i], u), a = 0.8, z = lerp(ez, lens(i, discX[i], discY[i]), u);
        const v = q(0.5, 0.95);
        rest(i, 3, t);
        x = lerp(x, X, v);
        y = lerp(y, Y, v);
        a = lerp(a, A, v);
        z = lerp(z, Z, v);
        set(x, y, a, v > 0.5 ? K : mk[i], 1.6, z);
        return;
      }
      case 4: {
        rest(i, 3, t);
        const x0 = X, y0 = Y, a0 = A, k0 = K, z0 = Z;
        rest(i, 4, t);
        const u = q(0.15, 0.85);
        let kk = K;
        if (fail[i] === 1 && k > 0.1 && k < 0.6) kk = 8;
        set(lerp(x0, X, u), lerp(y0, Y, u), fail[i] === 1 ? lerp(a0, A, sm(0.45, 0.8, k)) : fail[i] === 2 ? lerp(a0, A, sm(0.5, 0.9, k)) : lerp(a0, A, u), u < 0.5 ? fail[i] === 1 && k > 0.1 ? 8 : k0 : kk, 1.6, lerp(z0, Z, u));
        return;
      }
      case 5: {
        rest(i, 4, t);
        const x0 = X, y0 = Y, a0 = A, z0 = Z;
        if (fail[i] < 3) {
          set(x0, y0, a0 * (1 - k), 6, 1.6, z0);
          return;
        }
        const u = q(0, 0.4), bx = bandX(band[i]), by = bandY() + 4;
        let x = lerp(x0, bx, u), y = lerp(y0, by, u), a = lerp(a0, 0.7, u), kk = mk[i], s = 1.8;
        const beam = V.x + V.w * (sm(0.45, 0.95, k) * 1.08 - 0.04);
        if (bx < beam) {
          const w = eob(clamp((beam - bx) / (V.w * 0.1), 0, 1));
          if (fail[i] === 4) {
            y = lerp(by, bandY() - rv[i] * BH() - 4, w);
            a = 1;
            s = 1.8 + 1.2 * w;
            kk = w > 0.4 ? 3 : kk;
          } else {
            a = lerp(a, 0.25, w);
            s = 1.4;
            kk = w > 0.5 ? 6 : kk;
          }
        }
        set(x, y, a, kk, s, lerp(z0, 0, u));
        return;
      }
      case 6: {
        rest(i, 5, t);
        const x0 = X, y0 = Y, a0 = A;
        if (cand[i] < 0) {
          set(x0, y0, a0 * (1 - sm(0, 0.3, k)), 6, 1.4);
          return;
        }
        const u = eob(clamp((k - stg[i] * 0.15) / 0.24, 0, 1)), r = sm(0.68, 0.98, k);
        const xo = rowX(cand[i]), xs = rowX(rank[i]), ty = rowY() - shownVotes(i, k) * BLK() - 7;
        set(lerp(x0, lerp(xo, xs, eio(r)), u), lerp(y0, ty, u), 1, 3, lerp(3, 3.6, u));
        return;
      }
      case 7: {
        if (cand[i] < 0) {
          set(D.x, D.y, 0, 6);
          return;
        }
        const [tx, ty] = stackPos(i), x0 = rowX(rank[i]), y0 = rowY() - votes[i] * BLK() - 7;
        const m0 = clamp((k - 0.08 - Math.min(gRank[i], 40) / 40 * 0.4 - grade[i] * 0.04) / 0.45, 0, 1), m = eio(m0), mb = m + (eob(m0) - m) * 0.45;
        const g = grade[i];
        set(lerp(x0, tx, m), lerp(y0, ty, mb) - Math.sin(Math.PI * m) * V.h * 0.16, 1, m > 0.5 ? g === 0 ? 3 : g === 1 ? 7 : 0 : mk[i], lerp(3.2, cellB * 0.62, m), Math.sin(Math.PI * m) * 70);
        return;
      }
      case 8: {
        rest(i, 7, t);
        if (i !== chosen) {
          set(X + (X - D.x) * 0.3 * k, Y + 30 * k, A * (1 - sm(0, 0.4, k)), K, S, -90 * k);
          return;
        }
        const u = eio(clamp(k / 0.5, 0, 1)), tx = cx(NOW - 1), ty = cy(P0);
        set(lerp(X, tx, u), lerp(Y, ty, u) - Math.sin(Math.PI * u) * 40, 1, 3, lerp(S, 9, Math.sin(Math.PI * u)) + 3 * (1 - u), Math.sin(Math.PI * u) * 140);
        if (k > 0.55) A = 1 - sm(0.55, 0.8, k);
        return;
      }
      case 14: {
        const [x, y] = clockPos(i), u = eio(clamp((k - 0.42 - stg[i] * 0.2) / 0.45, 0, 1));
        set(lerp(DC.x, x, u), lerp(DC.y, y, u), 0.6 * u, mk[i], 1.6, lerp(0, (j2[i] - 0.5) * 24, u));
        return;
      }
      default:
        rest(i, b, t);
        A = 0;
        return;
    }
  }
  function clearAll() {
    for (const c of ALL) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.setTransform(DPR, 0, 0, DPR, 0, 0);
      c.lineWidth = 1;
    }
    F.boxes.length = 0;
    F.rings.length = 0;
    F.dots.length = 0;
    F.tubes.length = 0;
    F.panels.length = 0;
    used.term = used.flat = used.label = used.card = false;
  }
  function render(pos, time, prevPos, prevTime) {
    const last = TRADING.durations.length - 1;
    pos = clamp(pos, 0, last);
    const b = Math.floor(pos), k = pos - b;
    const tb = k > 0 ? b + 1 : b;
    clearAll();
    const at = (beat) => pos >= beat ? 1 : pos <= beat - 1 ? 0 : pos - (beat - 1);
    const tIn1 = at(1);
    drawTerminal(1 - sm(0.15, 0.7, tIn1), time, 1 - 0.12 * eio(tIn1), -40 * eio(tIn1));
    drawLanes(sm(0.15, 0.32, tIn1) * (1 - sm(0.82, 1, tIn1)));
    const sA = sm(0.6, 0.85, tIn1) * (1 - sm(0, 0.35, at(2)));
    drawSeries(sA, sm(0.8, 1, tIn1));
    const eA = sm(0.4, 0.9, at(2)) * (1 - sm(0, 0.35, at(3)));
    drawEngine(eA, time, 0.6 + 0.4 * sm(0.4, 0.9, at(2)));
    const a3 = at(3), a4 = at(4), a5 = at(5);
    ring(lerp(D.r * 1.08, D.r * 0.72, sm(0.5, 0.95, a3)), "\uC2DC\uCD1D \xB7 \uAC70\uB798\uB300\uAE08 \xB7 \uAC00\uACA9", sm(0.4, 0.55, a3) * (1 - sm(0, 0.4, a4)));
    ring(lerp(D.r * 0.82, D.r * 0.66, sm(0.1, 0.8, a4)), "\uB370\uC774\uD130 \uD488\uC9C8 \xB7 \uAC70\uB798\uC815\uC9C0 \uC81C\uC678", sm(0, 0.15, a4) * (1 - sm(0, 0.3, a5)), 8);
    if (a4 > 0 && a4 < 1) {
      const xa = sm(0.45, 0.6, a4) * (1 - sm(0.8, 1, a4)), u = sm(0.15, 0.85, a4);
      for (let i = 0; i < N; i++) if (fail[i] === 2) {
        const x0 = D.x + (discX[i] - D.x) * 0.72, y0 = D.y + (discY[i] - D.y) * 0.72;
        const x = lerp(x0, D.x + (discX[i] - D.x) * 1.3, u), y = lerp(y0, discY[i] + 18, u), z = lerp(lens(i, x0, y0), ZSINK, u) + 4;
        box3(x, y, 11, 1.5, 1.5, 4, xa, z, Math.PI / 4);
        box3(x, y, 11, 1.5, 1.5, 4, xa, z, -Math.PI / 4);
      }
    }
    const bandA = sm(0.3, 0.5, a5) * (1 - sm(0, 0.3, at(6)));
    if (bandA > 0.01) {
      const by = bandY(), bh = BH(), beam = V.x + V.w * (sm(0.45, 0.95, a5) * 1.08 - 0.04);
      const thY = by - TH * bh;
      for (const i of alive) {
        const x = bandX(band[i]), passed = x < beam && a5 > 0.45, win = fail[i] === 4;
        const xf = (x - V.x) / V.w, gi = eob(sm(0.28 + 0.14 * xf, 0.44 + 0.14 * xf, a5)), hgt = rv[i] * bh * gi;
        if (hgt < 0.4) continue;
        if (!passed) box3(x, by - hgt / 2, 1.4, hgt, 6, 10, 0.4 * bandA);
        else if (win) box3(x, by - hgt / 2, 1.5, hgt, 6, 3, 0.95 * bandA);
        else box3(x, by - hgt / 2, 1.4, hgt, 6, 6, 0.55 * bandA);
      }
      use("flat");
      hline(V.x, V.x + V.w, by + 0.5, col(6, bandA));
      {
        const ta = bandA * sm(0.35, 0.5, a5);
        box3(V.x + V.w / 2, thY, V.w, 1.3, 1.3, 3, 0.85 * ta, 2);
      }
      {
        use("label");
        const la = bandA * sm(0.35, 0.5, a5), f = SANS(mobile ? 11 : 12, 700);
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
      use("label");
      text("\uB9C9\uB300 = \uAC70\uB798\uB7C9 \uAE09\uC99D \xB7 \uC9C0\uC9C0\xB7\uC800\uD56D\uC120 \uADFC\uC811", V.x, by + 22, SANS(12, 500), col(10, bandA));
      if (a5 > 0.45 && a5 < 1) {
        box3(beam, by - bh / 2 - 3, 44, bh + 14, 8, 3, 0.05, 0, 0, 1);
        box3(beam, by - bh / 2 - 3, 1.3, bh + 14, 1.3, 3, 0.85, 0);
      }
    }
    const a6 = at(6), voteA = (a6 > 0 ? 1 : 0) * (1 - sm(0, 0.3, at(7)));
    if (voteA > 0.01 && a6 > 0) {
      const ry = rowY(), blk = BLK(), bw = Math.max(3, V.w * 0.9 / cands.length * 0.64), lab = ["\uB3CC\uD30C", "\uB20C\uB9BC", "VWAP", "\uAD6C\uC870"];
      const ix = iconFront(a6), iy = ry - 4 * blk - 34;
      const engines = [3, 9, 0, 1];
      use("flat");
      hline(V.x, V.x + V.w, ry + 0.5, col(6, voteA));
      for (const i of cands) {
        const x = lerp(rowX(cand[i]), rowX(rank[i]), eio(sm(0.68, 0.98, a6)));
        const n = shownVotes(i, a6);
        for (let v = 0; v < n; v++) {
          const fresh = a6 < 0.64 && v === n - 1 ? clamp(1 - (iconFront(a6) - rowX(cand[i]) - (n - 1) * VOTE_GAP) / VOTE_GAP, 0, 1) : 0;
          const h = blk - 2, y = ry - (v + 1) * blk + 1 - fresh * 3;
          box3(x, y + h / 2, bw + fresh * 4, h, bw + fresh * 4, engines[v], (0.82 + 0.18 * fresh) * voteA, fresh * 10);
        }
      }
      if (a6 > 0.16 && a6 < 0.66) {
        use("label");
        lab.forEach((s, n) => {
          const x = ix - n * VOTE_GAP, r = mobile ? 12 : 16;
          ctx.fillStyle = col(engines[n], 0.95);
          ctx.beginPath();
          ctx.arc(x, iy, r, 0, TAU);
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
      }
      use("label");
      text(a6 < 0.68 ? "\uC804\uBB38 \uC5D4\uC9C4 \uD22C\uD45C \u2014 \uC5D4\uC9C4\uC774 \uC9C0\uB098\uAC08 \uB54C\uB9C8\uB2E4 \uD55C \uCE78\uC529" : "\uC810\uC218 \uB192\uC740 \uC21C\uC73C\uB85C \uC815\uB82C", V.x, ry + 22, SANS(12, 600), col(10, voteA * sm(0.05, 0.2, a6)));
    }
    F.strip[0] = sm(0, 0.3, at(3)) * (1 - sm(0, 0.3, at(8)));
    F.strip[1] = clamp((k > 0 ? b + 1 : b) - 3, 0, 4);
    const a7 = at(7), stA = sm(0.55, 0.9, a7) * (1 - sm(0, 0.3, at(8)));
    if (stA > 0.01) ["A", "B", "C"].forEach((g, n) => {
      const x = colX[n] + perRow * cellB / 2, cc = n === 0 ? 3 : n === 1 ? 7 : 0;
      use("flat");
      hline(colX[n] - 6, colX[n] + perRow * cellB + 6, colBase + cellB, col(cc, 0.35 * stA));
      use("label");
      text(g, x, colBase + cellB + 30, SANS(mobile ? 20 : 26, 800), col(cc, stA), "center");
    });
    if (stA > 0.01 && pos >= 6.6) {
      const [x, y] = stackPos(chosen), pulse = 0.5 + 0.5 * Math.sin(time * 5);
      ring3(x, y, 10 + 3 * pulse, 0.8, 3, stA * (0.5 + 0.5 * pulse), 2);
      use("label");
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
      const shrink = eio(sm(0, 0.45, a14));
      G.save();
      const ccx = PC.x + PC.w / 2, ccy = PC.y + PC.h / 2;
      const tx = lerp(ccx, DC.x, shrink), ty = lerp(ccy, DC.y, shrink) - Math.sin(Math.PI * shrink) * 60;
      G.translate(tx, ty);
      G.scale(1 - 0.97 * shrink, 1 - 0.97 * shrink);
      G.translate(-ccx, -ccy);
      drawPriceChart({ al: sm(0.3, 0.6, a8) * (1 - sm(0.3, 0.5, a14)), hist: sm(0.35, 1, a8), live: sm(0, 1, a11) * 0.1 + sm(0, 1, a12) * 0.25 + sm(0, 1, a13) * 0.65, paths: sm(0, 1, a9), cards: a10 * (1 - sm(0, 0.4, a11)), match: sm(0.2, 0.9, a11), fills: a12, done: a13, time });
      G.restore();
      if (a14 > 0.35 && a14 < 0.6) dot3(DC.x, DC.y, 5, 3, 1 - sm(0.5, 0.6, a14), 4);
    }
    if (a14 > 0.4) drawClock(sm(0.4, 0.7, a14), time, 0.2 + 0.8 * eout(sm(0.4, 1, a14)) + 0.06 * Math.sin(Math.PI * sm(0.4, 1, a14)));
    for (let i = 0; i < N; i++) {
      if (k > 0) trans(i, tb, k, time);
      else rest(i, b, time);
      const o = i * 6;
      P[o] = X;
      P[o + 1] = Y;
      P[o + 2] = Z;
      P[o + 3] = A < 0.03 ? 0 : A;
      P[o + 4] = S;
      P[o + 5] = K;
    }
    F.hasPrev = false;
    if (prevPos !== void 0 && prevTime !== void 0) {
      const pp = clamp(prevPos, 0, last), pb = Math.floor(pp), pk = pp - pb, ptb = pk > 0 ? pb + 1 : pb;
      for (let i = 0; i < N; i++) {
        if (pk > 0) trans(i, ptb, pk, prevTime);
        else rest(i, pb, prevTime);
        const o = i * 3;
        P2[o] = X;
        P2[o + 1] = Y;
        P2[o + 2] = Z;
      }
      F.hasPrev = true;
    }
    return F;
  }
  resize();
  return { resize, render, beats: TRADING.durations.length, RGB, BG, CARDZ };
}

// tools/film/v3-film/src/entry3d.ts
window.__t3d = createScene;
