// 트레이딩 엔진 장면 — 영상용 입체판. 이야기·배치·색·문구는 기존 홈페이지 장면(src/scenes/trading.ts, 사본 = ./trading.ts)과 같다.
// 다른 점: 2D 그림은 깊이별 판(term 터미널 화면 · flat 바닥 선 · label 글자 · card 시나리오 카드)에 나눠 그리고,
// 입자·봉·막대·블록·고리·점·선은 3D 표시 목록(Frame)으로 내보낸다. 그리는 쪽 = ../trading3d.html(three.js).
// 좌표 = 장면 논리 px(1280×720), z = 화면 앞(+)·뒤(-) px.
import { TRADING } from './trading.meta';

type LayerName = 'term' | 'flat' | 'label' | 'card';
export interface Tube { id: string; pts: number[]; u: number; k: number; a: number; z: number; w: number; fade: boolean; m: number[]; base: number }
export interface Panel { id: string; x: number; y: number; w: number; h: number; r: number; s: number; z: number; d: number; rgb: number[]; a: number }
export interface Frame { N: number; P: Float32Array; P2: Float32Array; hasPrev: boolean; boxes: number[]; rings: number[]; dots: number[]; tubes: Tube[]; panels: Panel[]; strip: number[]; used: Record<LayerName, boolean> }
export interface Scene3D { resize(): void; render(pos: number, time: number, prevPos?: number, prevTime?: number): Frame; beats: number; RGB: number[][]; BG: number[]; CARDZ: number }

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
const eob = (x: number) => { const c1 = 0.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };   // 살짝 지나쳤다 자리 잡기
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const fmt = (n: number) => Math.round(n).toLocaleString('ko-KR');

export function createScene(L: Record<LayerName, HTMLCanvasElement>): Scene3D {
  const LAY = { term: L.term.getContext('2d')!, flat: L.flat.getContext('2d')!, label: L.label.getContext('2d')!, card: L.card.getContext('2d')! };
  const ALL = [LAY.term, LAY.flat, LAY.label, LAY.card];
  let ctx = LAY.flat;
  const used: Record<LayerName, boolean> = { term: false, flat: false, label: false, card: false };   // 이번 프레임에 그린 판(빈 판은 올리지 않는다)
  const use = (n: LayerName) => { ctx = LAY[n]; used[n] = true; };
  // 변환·투명도는 모든 판에 같이 건다(판을 바꿔 그려도 위치가 맞게)
  const G = {
    save() { for (const c of ALL) c.save(); },
    restore() { for (const c of ALL) c.restore(); },
    translate(x: number, y: number) { for (const c of ALL) c.translate(x, y); },
    scale(x: number, y: number) { for (const c of ALL) c.scale(x, y); },
    alpha(a: number) { for (const c of ALL) c.globalAlpha = a; },
  };
  const css = getComputedStyle(document.documentElement);
  const hex = (v: string, fb: string) => { const h = (css.getPropertyValue(v).trim() || fb).replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
  // 0 국장 1 미장 2 코인 3 엔진 4 상승 5 하락 6 탈락 7 기본 8 경고 9 눌림형 10 무효화
  const RGB = [hex('--krx', '#a7c4c2'), hex('--us', '#c7b9e6'), hex('--coin', '#e3d2b0'), hex('--accent', '#e2b45c'), hex('--up', '#f0605a'), hex('--down', '#4f8ef7'),
    [58, 71, 90], hex('--fg', '#e6ebf1'), [240, 163, 90], [95, 196, 184], [126, 140, 160]];
  const STY = RGB.map(c => Array.from({ length: 21 }, (_, a) => `rgba(${c[0]},${c[1]},${c[2]},${a / 20})`));
  const col = (k: number, a: number) => STY[k][Math.round(clamp(a, 0, 1) * 20)];
  const BG = hex('--bg', '#0c1016');
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s: number) => `500 ${s}px ui-monospace, "SFMono-Regular", Consolas, monospace`;

  // ---------------- 데이터 (시드 고정, 기존과 같음) ----------------
  const mobileInit = innerWidth < 820;
  const N = mobileInit ? 1200 : 1800;
  const R = rng(20261010);
  const mk = new Uint8Array(N), ph = new Float32Array(N), j1 = new Float32Array(N), j2 = new Float32Array(N), stg = new Float32Array(N);
  const slot = new Uint8Array(N), fail = new Uint8Array(N), rv = new Float32Array(N), disc = new Uint16Array(N);
  const band = new Int16Array(N).fill(-1), cand = new Int16Array(N).fill(-1), rank = new Int16Array(N).fill(-1);
  const votes = new Uint8Array(N), grade = new Int8Array(N).fill(-1), gRank = new Int16Array(N);
  const SLOTS = 60, PASS = [0.42, 0.9, 0.97, 0.15];
  for (let i = 0; i < N; i++) {
    const r = R(); mk[i] = r < 0.4 ? 0 : r < 0.75 ? 1 : 2;
    ph[i] = R(); j1[i] = R(); j2[i] = R(); stg[i] = R(); slot[i] = Math.floor(R() * SLOTS); rv[i] = Math.pow(R(), 1.6);
    let f = 4; for (let s = 0; s < 4; s++) if (R() > PASS[s]) { f = s; break; }
    fail[i] = f; disc[i] = i;
  }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = disc[i]; disc[i] = disc[j]; disc[j] = t; }
  const alive: number[] = [], cands: number[] = [];
  for (let i = 0; i < N; i++) if (fail[i] >= 3) alive.push(i);
  alive.sort((a, b) => j1[a] - j1[b]);
  alive.forEach((i, n) => { band[i] = n; if (fail[i] === 4) { rv[i] = 0.62 + 0.38 * rv[i]; cands.push(i); } else rv[i] *= 0.6; });
  cands.forEach((i, n) => { cand[i] = n; const r = R(); votes[i] = r < 0.15 ? 1 : r < 0.45 ? 2 : r < 0.8 ? 3 : 4; });
  const byScore = [...cands].sort((a, b) => (votes[b] * 0.6 + j2[b] * 0.8) - (votes[a] * 0.6 + j2[a] * 0.8));
  const gCount = [0, 0, 0];
  byScore.forEach((i, n) => { rank[i] = n; const g = n < byScore.length * 0.2 ? 0 : n < byScore.length * 0.55 ? 1 : 2; grade[i] = g; });
  [...byScore].reverse().forEach(i => { gRank[i] = gCount[grade[i]]++; });
  const chosen = byScore[0];

  const series = [0, 1, 2].map(m => { const r = rng(100 + m); let v = 0; return Array.from({ length: SLOTS }, () => (v += (r() - 0.5) * (m === 2 ? 0.9 : 0.5))); });
  const sMin = Math.min(...series.flat()) - 0.4, sMax = Math.max(...series.flat()) + 0.4;

  const CN = 64, NOW = 34, ENTRY = 38, RETEST = 41;
  const RES = 103.0, E1 = 103.5, E2 = 103.0, STOP = 99.0, TARGET = 112.0;
  const C: { o: number; h: number; l: number; c: number }[] = [];
  { const r = rng(77); let p = 100.4; const pull = [104.1, 103.6, 103.35];
    for (let k = 0; k < CN; k++) {
      const o = p; let c: number;
      if (k < 28) c = clamp(100 + (r() - 0.5) * 4.2, 97.9, 102.6);
      else if (k < ENTRY) c = clamp(100.6 + (k - 28) * 0.21 + (r() - 0.5) * 1.1, 98.8, 102.8);
      else if (k === ENTRY) c = 104.6;
      else if (k <= RETEST) c = pull[k - ENTRY - 1];
      else c = o + 0.78 + (r() - 0.45) * 1.2;
      let h = Math.max(o, c) + r() * 0.8, l = Math.min(o, c) - r() * 0.8;
      if (k < ENTRY) h = Math.min(h, 102.95);
      if (k === ENTRY) { l = Math.min(o, c) - 0.3; h = c + 0.5; }
      if (k === RETEST) l = E2 - 0.08;
      if (k > RETEST && k <= RETEST + 2) l = Math.max(l, E2 + 0.2);
      C.push({ o, h, l, c }); p = c;
    }
  }
  let EXIT = C.findIndex((c, k) => k > RETEST && c.h >= TARGET); if (EXIT < 0) EXIT = CN - 6;
  for (let k = EXIT + 1; k < CN; k++) { const o = C[k - 1].c, c = o - 0.45 + (rng(k)() - 0.5) * 1.1; C[k] = { o, h: Math.max(o, c) + 0.4, l: Math.min(o, c) - 0.4, c }; }
  const P0 = C[NOW - 1].c;
  const PMIN = 95.8, PMAX = 114.2;
  const PATHS = [
    { key: 'A', name: '돌파형', color: 3, pts: [[NOW - 1, P0], [ENTRY, 104.6], [RETEST, 103.7], [47, 108.2], [EXIT, TARGET]] },
    { key: 'B', name: '눌림형', color: 9, pts: [[NOW - 1, P0], [40, 99.7], [46, 101.6], [52, 104.4], [58, 107.6]] },
    { key: 'C', name: '무효화', color: 10, pts: [[NOW - 1, P0], [39, 100.8], [44, 98.7], [50, 97.0]] },
  ];

  const SYMS = [['005930', 0], ['000660', 0], ['373220', 0], ['035420', 0], ['NVDA', 1], ['AAPL', 1], ['TSLA', 1], ['MSFT', 1], ['KRW-BTC', 2], ['KRW-ETH', 2], ['KRW-SOL', 2], ['KRW-XRP', 2]] as [string, number][];
  const BASEPX = [71400, 182300, 384500, 196200, 186.4, 231.2, 248.7, 512.3, 98420000, 4512000, 268400, 3412];
  const LOGS = [
    (t: number) => `GET  국장 시세 ${SYMS[t % 4][0]}  → 200 · ${8 + (t * 7) % 23}ms`,
    (t: number) => `WS   코인 체결 ${SYMS[8 + (t % 4)][0]}  ← ${fmt(900 + ((t * 137) % 800))}/s`,
    (t: number) => `GET  미장 1분봉 ${SYMS[4 + (t % 4)][0]} → 200 · ${14 + (t * 11) % 30}ms`,
    (t: number) => `NORM 1m 봉 정렬  ${3 + (t % 3)} 시장 · ok`,
    (t: number) => `WS   국장 호가 ${SYMS[t % 4][0]}  ← ${fmt(300 + ((t * 71) % 400))}/s`,
  ];

  // ---------------- 깊이(입체판 전용) ----------------
  const ZM = [-80, 0, 80];          // 국장·미장·코인 레인과 등락률 선의 깊이
  const ZSINK = -230;                // 탈락한 점이 가라앉는 깊이
  const LENS = 70;                   // 스캔 원판 = 가운데가 두꺼운 렌즈 모양 점 구름(앞뒤 두께 절반)
  const CARDZ = 60;                  // 시나리오 카드가 차트 앞에 뜨는 높이

  // ---------------- 화면 기하 ----------------
  let W = 0, H = 0, DPR = 1, mobile = false;
  const V = { x: 0, y: 0, w: 0, h: 0 };
  let TU = { x: 0, y: 0, w: 0, h: 0 }, rowH = 18, tblY = 0, cellX = 0, fs = 11;
  let E = { x: 0, y: 0, r: 0 }, D = { x: 0, y: 0, r: 0 };
  const CH = { x: 0, y: 0, w: 0, h: 0 }, PC = { x: 0, y: 0, w: 0, h: 0 };
  let colX = [0, 0, 0], colBase = 0, cellB = 9, perRow = 4;
  const discX = new Float32Array(N), discY = new Float32Array(N), innerX = new Float32Array(N), innerY = new Float32Array(N);
  let DC = { x: 0, y: 0, r: 0 };
  let SER: number[][] = [[], [], []], PATHPTS: number[][] = [[], [], []];

  function resize() {
    const g = globalThis as unknown as { __sceneRect?: { width: number; height: number }; __capDPR?: number };
    const r = g.__sceneRect ?? L.flat.getBoundingClientRect();
    W = r.width; H = r.height; DPR = g.__capDPR ?? Math.min(2, devicePixelRatio || 1);
    for (const c of ALL) { c.canvas.width = Math.round(W * DPR); c.canvas.height = Math.round(H * DPR); }
    mobile = W < 820;
    if (mobile) { V.x = 16; V.y = H * 0.15; V.w = W - 32; V.h = H * 0.44; }
    else { V.x = W * 0.07; V.y = H * 0.1; V.w = W * 0.86; V.h = H * 0.8; }
    fs = mobile ? 9 : 11; rowH = mobile ? 13 : 18;
    TU = { x: V.x, y: V.y + V.h * 0.04, w: V.w * (mobile ? 1 : 0.94), h: V.h * 0.8 };
    tblY = TU.y + 44 + rowH * 1.92; cellX = TU.x + TU.w * 0.48 + TU.w * 0.5 * (mobile ? 0.72 : 0.6) + 18;
    CH.x = V.x + V.w * 0.02; CH.y = V.y + V.h * 0.12; CH.w = V.w * 0.92; CH.h = V.h * 0.5;
    E = { x: V.x + V.w * 0.72, y: V.y + V.h * 0.46, r: Math.min(V.w, V.h) * 0.15 };
    D = { x: V.x + V.w * 0.5, y: V.y + V.h * 0.46, r: Math.min(V.w, V.h) * 0.42 };
    for (let i = 0; i < N; i++) {
      const n = disc[i], a = n * 2.399963, rr = D.r * Math.sqrt((n + 0.5) / N);
      discX[i] = D.x + Math.cos(a) * rr; discY[i] = D.y + Math.sin(a) * rr;
    }
    const alive2: number[] = []; for (let i = 0; i < N; i++) if (fail[i] >= 3) alive2.push(i);
    alive2.forEach((i, n) => { const a = n * 2.399963, rr = D.r * 0.62 * Math.sqrt((n + 0.5) / alive2.length); innerX[i] = D.x + Math.cos(a) * rr; innerY[i] = D.y + Math.sin(a) * rr; });
    perRow = 4; cellB = mobile ? 6.5 : 10;
    const colW = perRow * cellB, gap = Math.min(V.w * 0.14, 110), start = V.x + V.w / 2 - (3 * colW + 2 * gap) / 2;
    colX = [0, 1, 2].map(g => start + g * (colW + gap)); colBase = V.y + V.h * 0.7;
    PC.x = V.x; PC.y = V.y + V.h * 0.06; PC.w = V.w * (mobile ? 0.86 : 0.88); PC.h = V.h * 0.8;
    DC = { x: V.x + V.w / 2, y: V.y + V.h * 0.48, r: Math.min(V.w, V.h) * 0.38 };
    SER = [0, 1, 2].map(m => { const a: number[] = []; for (let s = 0; s < SLOTS; s++) a.push(chX(s), chY(series[m][s])); return a; });
    PATHPTS = PATHS.map(p => { const a: number[] = []; for (let s = 0; s <= 80; s++) { const [x, y] = pathPt(p.pts, s / 80); a.push(x, y); } return a; });
  }

  const chX = (s: number) => CH.x + (s + 0.5) / SLOTS * CH.w;
  const chY = (v: number) => CH.y + (1 - (v - sMin) / (sMax - sMin)) * CH.h;
  const laneY = (m: number) => V.y + V.h * (0.66 + m * 0.1);
  const cx = (k: number) => PC.x + (k + 0.5) * PC.w / CN;
  const cy = (v: number) => PC.y + (1 - (v - PMIN) / (PMAX - PMIN)) * PC.h;
  const bandX = (n: number) => V.x + V.w * (0.04 + 0.92 * (n + 0.5) / alive.length);
  const bandY = () => V.y + V.h * 0.76;
  const BH = () => V.h * 0.44;
  const TH = 0.6;
  const rowX = (n: number) => V.x + V.w * (0.05 + 0.9 * (n + 0.5) / cands.length);
  const rowY = () => V.y + V.h * 0.76;
  const BLK = () => V.h * (mobile ? 0.06 : 0.065);
  const VOTE_GAP = 46;
  const iconFront = (a6: number) => V.x + V.w * (sm(0.18, 0.62, a6) * 1.3 - 0.15);
  const shownVotes = (i: number, a6: number) => a6 >= 0.64 ? votes[i] : Math.min(votes[i], clamp(Math.floor((iconFront(a6) - rowX(cand[i])) / VOTE_GAP) + 1, 0, 4));
  const cellPos = (i: number): [number, number] => { const r = i % SYMS.length; return [cellX + (j1[i] - 0.5) * 34, tblY + r * rowH - rowH * 0.3 + (j2[i] - 0.5) * 6]; };
  // 엔진: 점마다 기울어진 궤도를 도는 공 모양(정면에서 보면 기존 원과 같다)
  const enginePos = (i: number, t: number): [number, number, number] => {
    const a = ph[i] * TAU + t * (0.18 + 0.4 * j1[i]) * (i % 2 ? 1 : -1), r = E.r * (0.12 + 0.88 * Math.sqrt(j2[i]));
    const tilt = (j1[i] * 2 - 1) * 0.95, tilt2 = (stg[i] - 0.5) * 0.7;
    return [E.x + Math.cos(a) * r, E.y + Math.sin(a) * r * 0.92, Math.cos(a) * r * tilt + Math.sin(a) * r * tilt2];
  };
  const stackPos = (i: number): [number, number] => { const g = grade[i], r = gRank[i]; return [colX[g] + (r % perRow + 0.5) * cellB, colBase - Math.floor(r / perRow) * cellB]; };
  const hourAng = (h: number) => h / 24 * TAU - Math.PI / 2;
  const clockPos = (i: number): [number, number, number] => {
    const m = mk[i]; let h: number, rr: number;
    if (m === 0) { h = 9 + ph[i] * 6.5; rr = DC.r * (1 + (j1[i] - 0.5) * 0.09); }
    else if (m === 1) { h = (22.5 + ph[i] * 6.5) % 24; rr = DC.r * (1 + (j1[i] - 0.5) * 0.09); }
    else { h = ph[i] * 24; rr = DC.r * 0.74 * (1 + (j1[i] - 0.5) * 0.07); }
    const a = hourAng(h); return [DC.x + Math.cos(a) * rr, DC.y + Math.sin(a) * rr, h];
  };
  const lens = (i: number, x: number, y: number) => (j2[i] * 2 - 1) * LENS * Math.sqrt(Math.max(0, 1 - ((x - D.x) ** 2 + (y - D.y) ** 2) / (D.r * D.r)));
  function pathPt(pts: number[][], u: number): [number, number] {
    const n = pts.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    const cr = (a: number, b: number, c: number, d: number) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    return [cx(cr(p0[0], p1[0], p2[0], p3[0])), cy(cr(p0[1], p1[1], p2[1], p3[1]))];
  }

  // ---------------- 3D 표시 목록 ----------------
  const P = new Float32Array(N * 6), P2 = new Float32Array(N * 3);   // P2 = 조금 전 위치(움직임 꼬리)
  const F: Frame = { N, P, P2, hasPrev: false, boxes: [], rings: [], dots: [], tubes: [], panels: [], strip: [0, 0], used };
  const tf = (x: number, y: number): [number, number] => { const m = ctx.getTransform(); return [(m.a * x + m.c * y + m.e) / DPR, (m.b * x + m.d * y + m.f) / DPR]; };
  const tsc = () => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) / DPR; };
  // 상자: 가운데 x,y · 크기 w,h,d · rot(라디안, 화면 기준) · glass = 반투명 빛 판
  function box3(x: number, y: number, w: number, h: number, d: number, k: number, a: number, z = 0, rot = 0, glass = 0) {
    a *= ctx.globalAlpha; if (a < 0.01) return;
    const [X0, Y0] = tf(x, y), s = tsc(); F.boxes.push(X0, Y0, z * s, w * s, h * s, d * s, rot, k, a, glass);
  }
  // 고리: a0~a1 = 화면 각도(시계 방향) 호
  function ring3(x: number, y: number, r: number, tube: number, k: number, a: number, z = 0, a0 = 0, a1 = TAU, rx = 0, ry = 0) {
    a *= ctx.globalAlpha; if (a < 0.01) return;
    const [X0, Y0] = tf(x, y), s = tsc(); F.rings.push(X0, Y0, z * s, r * s, tube * s, k, a, a0, a1, rx, ry);
  }
  function dot3(x: number, y: number, r: number, k: number, a: number, z = 0) {
    a *= ctx.globalAlpha; if (a < 0.01) return;
    const [X0, Y0] = tf(x, y), s = tsc(); F.dots.push(X0, Y0, z * s, r * s, k, a);
  }
  // 관: base = 아래로 내리는 반투명 면의 바닥 y(없으면 NaN)
  function tube3(id: string, pts: number[], u: number, k: number, a: number, z: number, w: number, fade: boolean, base = NaN) {
    a *= ctx.globalAlpha; if (a < 0.01 || u <= 0.002) return;
    const m = ctx.getTransform(); F.tubes.push({ id, pts, u, k, a, z, w, fade, base, m: [m.a / DPR, m.b / DPR, m.c / DPR, m.d / DPR, m.e / DPR, m.f / DPR] });
  }
  // 판(두께 있는 둥근 사각형): z = 앞면 깊이, d = 뒤로 두께
  function panel3(id: string, x: number, y: number, w: number, h: number, r: number, z: number, d: number, rgb: number[], a: number) {
    a *= ctx.globalAlpha; if (a < 0.01) return;
    const [X0, Y0] = tf(x + w / 2, y + h / 2), s = tsc(); F.panels.push({ id, x: X0, y: Y0, w, h, r, s, z: z * s, d: d * s, rgb, a });
  }

  // ---------------- 그리기 도구 ----------------
  function text(s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', base: CanvasTextBaseline = 'alphabetic') {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
  }
  function rrect(x: number, y: number, w: number, h: number, r: number) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function squiggle(x: number, y: number, w: number, color: string, phase: number) {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath();
    for (let s = 0; s <= w; s += 3) { const yy = y + Math.sin(s * 0.22 + phase) * 1.6; s === 0 ? ctx.moveTo(x + s, yy) : ctx.lineTo(x + s, yy); }
    ctx.stroke(); ctx.lineWidth = 1;
  }
  function hline(x0: number, x1: number, y: number, color: string, w = 1) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.lineWidth = 1; }

  // TR-1a 터미널: 두께 있는 판 + 화면(term 판)
  function drawTerminal(al: number, time: number, scale = 1, dy = 0) {
    if (al < 0.01) return;
    use('term');
    G.save();
    const ox = TU.x + TU.w / 2, oy = TU.y + TU.h / 2;
    G.translate(ox, oy + dy); G.scale(scale, scale); G.translate(-ox, -oy);
    G.alpha(al);
    panel3('term', TU.x, TU.y, TU.w, TU.h, 10, -1.5, 26, [16, 21, 30], 1);
    rrect(TU.x, TU.y, TU.w, TU.h, 10); ctx.fillStyle = 'rgba(14,19,27,0.96)'; ctx.fill(); ctx.strokeStyle = col(6, 1); ctx.stroke();
    rrect(TU.x, TU.y, TU.w, 28, 10); ctx.fillStyle = 'rgba(25,32,44,1)'; ctx.fill();
    [0, 1, 2].forEach(n => { ctx.fillStyle = col(6, 1); ctx.beginPath(); ctx.arc(TU.x + 16 + n * 14, TU.y + 14, 4, 0, TAU); ctx.fill(); });
    text('terdien-feed', TU.x + TU.w / 2, TU.y + 14, MONO(fs + 1), col(7, 0.75), 'center', 'middle');
    const blink = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = col(4, 0.6 + 0.4 * blink); ctx.beginPath(); ctx.arc(TU.x + TU.w - 52, TU.y + 14, 3.5, 0, TAU); ctx.fill();
    text('LIVE', TU.x + TU.w - 44, TU.y + 14, MONO(fs), col(7, 0.7), 'left', 'middle');
    const lx = TU.x + 14, lw = TU.w * 0.44, top = TU.y + 44, lines = Math.floor((TU.h - 70) / (rowH * 0.95));
    const tick = Math.floor(time * 3.2) + 40, fr = time * 3.2 + 40 - tick, scroll = eio(clamp(fr / 0.35, 0, 1)) * rowH * 0.95;
    ctx.save(); ctx.beginPath(); ctx.rect(TU.x, top - 10, lw + 10, TU.h - 60); ctx.clip();
    for (let n = 0; n <= lines; n++) {
      const t = tick - (lines - 1 - n) - 1; if (t < 0) continue;
      const s = LOGS[t % LOGS.length](t), y = top + n * rowH * 0.95 - scroll;
      const fresh = n === lines ? sm(0.1, 0.45, fr) : 1, fade = n === 0 ? 1 - clamp(fr / 0.35, 0, 1) : 1;
      text(s.slice(0, Math.max(1, Math.floor(s.length * fresh))), lx, y, MONO(fs), col(s.startsWith('WS') ? 2 : s.startsWith('NORM') ? 3 : 0, 0.8 * fade), 'left', 'top');
    }
    ctx.restore();
    const tx = TU.x + TU.w * 0.48, tw = TU.w * 0.5;
    ctx.strokeStyle = col(6, 0.8); ctx.beginPath(); ctx.moveTo(tx - 8, TU.y + 38); ctx.lineTo(tx - 8, TU.y + TU.h - 28); ctx.stroke();
    const hy = TU.y + 44;
    const CX = mobile ? [0, 0.36, 0.72, 9] : [0, 0.34, 0.6, 0.82];
    ['종목', '가격', '등락', '거래'].forEach((h, n) => { if (CX[n] < 1) text(h, tx + tw * CX[n], hy, SANS(fs, 600), col(10, 1), 'left', 'top'); });
    for (let r = 0; r < SYMS.length; r++) {
      const y = tblY + r * rowH - rowH * 0.62;
      const seed = Math.floor(time * 2.5 + r * 0.37), nr = rng(seed * 31 + r)();
      const chg = (Math.sin(r * 1.7 + seed * 0.9) * 2.2 + (nr - 0.5)).toFixed(2);
      const flash = 1 - ((time * 2.5 + r * 0.37) % 1);
      const up = +chg >= 0;
      text(SYMS[r][0], tx, y, MONO(fs), col(SYMS[r][1], 0.9), 'left', 'top');
      const px = BASEPX[r] * (1 + +chg / 100);
      text(px >= 1000 ? fmt(px) : px.toFixed(2), tx + tw * CX[1], y, MONO(fs), col(7, 0.8), 'left', 'top');
      ctx.fillStyle = col(up ? 4 : 5, 0.18 * flash); ctx.fillRect(tx + tw * (CX[2] - 0.02), y - 2, tw * (mobile ? 0.28 : 0.2), rowH - 2);
      text(`${up ? '+' : ''}${chg}%`, tx + tw * CX[2], y, MONO(fs), col(up ? 4 : 5, 1), 'left', 'top');
      if (CX[3] < 1) text(fmt(1000 + nr * 90000), tx + tw * CX[3], y, MONO(fs), col(10, 0.8), 'left', 'top');
    }
    const sy = TU.y + TU.h - 20;
    ['국장', '미장', '코인'].forEach((nm, m) => {
      const x = TU.x + 14 + m * (TU.w / 3);
      text(nm, x, sy, SANS(fs, 600), col(m, 0.9), 'left', 'middle');
      const bw = TU.w / 3 - 60, v = 0.45 + 0.35 * Math.sin(time * (1.3 + m * 0.4) + m);
      ctx.fillStyle = col(6, 0.8); ctx.fillRect(x + 32, sy - 3, bw, 6);
      ctx.fillStyle = col(m, 0.8); ctx.fillRect(x + 32, sy - 3, bw * v, 6);
    });
    G.restore();
  }

  // 레인: 시장마다 다른 깊이의 가는 막대
  function drawLanes(al: number) {
    if (al < 0.01) return;
    ['국장', '미장', '코인'].forEach((nm, m) => {
      const y = laneY(m), z = ZM[m];
      box3(V.x + V.w / 2, y, V.w, 1.2, 1.2, m, 0.45 * al, z);
      for (let s = 0; s < SLOTS; s += 5) box3(chX(s), y, 1.1, 6, 1.1, 6, al, z);
      use('label');
      if (mobile) text(nm, V.x, y - 8, SANS(10, 600), col(m, al)); else text(nm, V.x - 8, y, SANS(11, 600), col(m, al), 'right', 'middle');
    });
    use('label'); text('1분 정렬', V.x + V.w, laneY(0) - 12, SANS(11), col(10, al), 'right');
  }

  // 등락률: 세 시장 선이 깊이로 갈라진 입체 선
  function drawSeries(al: number, reveal = 1) {
    if (al < 0.01) return;
    const zy = chY(0);
    use('flat'); hline(CH.x, CH.x + CH.w, zy, col(6, 0.55 * al));
    for (const v of [-3, -2, -1, 1, 2, 3]) { const y = chY(v); if (y < CH.y - 2 || y > CH.y + CH.h + 2) continue; hline(CH.x, CH.x + CH.w, y, col(6, 0.2 * al)); }
    for (let s2 = 0; s2 < SLOTS; s2 += 10) { ctx.strokeStyle = col(6, 0.5 * al); ctx.beginPath(); ctx.moveTo(chX(s2), CH.y + CH.h + 4); ctx.lineTo(chX(s2), CH.y + CH.h + 9); ctx.stroke(); }
    use('label');
    for (const v of [-3, -2, -1, 1, 2, 3]) { const y = chY(v); if (y < CH.y - 2 || y > CH.y + CH.h + 2) continue; text(`${v > 0 ? '+' : ''}${v}%`, CH.x - 8, y, SANS(10), col(10, 0.75 * al), 'right', 'middle'); }
    text('0%', CH.x + CH.w + 6, zy, SANS(11), col(10, al), 'left', 'middle');
    text('등락률', CH.x, CH.y - 12, SANS(11, 600), col(10, al));
    for (let m = 0; m < 3; m++) {
      tube3('s' + m, SER[m], reveal, m, 0.85 * al, ZM[m], 0.85, false, CH.y + CH.h);
      if (reveal > 0.98) { use('label'); text(['국장', '미장', '코인'][m], CH.x + CH.w + 6, chY(series[m][SLOTS - 1]), SANS(11, 600), col(m, al), 'left', 'middle'); }
    }
  }

  function drawEngine(al: number, time: number, grow = 1) {
    if (al < 0.01) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    ring3(E.x, E.y, E.r * 1.25 * grow, 0.9, 3, (0.3 + 0.2 * pulse) * al);
    ring3(E.x, E.y, E.r * (1.35 + 0.12 * pulse) * grow, 0.6, 3, 0.16 * al);
    ring3(E.x, E.y, E.r * 1.02 * grow, 0.4, 3, 0.2 * al, 0, 0, TAU, 1.05 + 0.1 * Math.sin(time * 0.4), time * 0.35);
    ring3(E.x, E.y, E.r * 0.88 * grow, 0.35, 7, 0.13 * al, 0, 0, TAU, -0.9, -time * 0.28 + 1.2);
    use('label');
    ctx.font = `700 11px "Archivo", ${SANS(11)}`; ctx.fillStyle = col(3, al); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('TERDIEN', E.x, E.y + E.r * 1.25 * grow + 22);
  }

  // 스캔 고리: 원판 돔 높이에 걸친 고리
  function ring(r: number, label: string, al: number, color = 7) {
    if (al < 0.01) return;
    ring3(D.x, D.y, r, 1.1, color, 0.6 * al, 0);
    use('flat');
    for (let n = 0; n < 60; n++) {
      const a = n / 60 * TAU, big = n % 5 === 0, r0 = r + 4, r1 = r + (big ? 11 : 7);
      ctx.strokeStyle = col(color, (big ? 0.55 : 0.28) * al); ctx.lineWidth = big ? 1.2 : 0.8; ctx.beginPath();
      ctx.moveTo(D.x + Math.cos(a) * r0, D.y + Math.sin(a) * r0); ctx.lineTo(D.x + Math.cos(a) * r1, D.y + Math.sin(a) * r1); ctx.stroke();
    }
    ctx.lineWidth = 1;
    use('label'); text(label, D.x, D.y - r - 18, SANS(12, 600), col(color, al), 'center');
  }

  function drawCandles(from: number, to: number, al: number, grow = 1) {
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

  function drawPriceChart(st: { al: number; hist: number; live: number; paths: number; cards: number; match: number; fills: number; done: number; time: number }) {
    const { al } = st;
    if (al < 0.01) return;
    use('flat');
    for (let v = 96; v <= 114; v += 4) hline(PC.x, PC.x + PC.w, Math.round(cy(v)) + 0.5, col(6, 0.5 * al));
    const hf = st.hist * (NOW - 1), histEnd = Math.floor(hf);
    drawCandles(0, histEnd, al, st.hist >= 1 ? 1 : hf - histEnd + 0.35);
    // 시간 눈금(봉 8개마다)
    use('flat');
    for (let k2 = 0; k2 < CN; k2 += 8) { const x = cx(k2) - PC.w / CN / 2; ctx.strokeStyle = col(6, 0.22 * al); ctx.beginPath(); ctx.moveTo(x, PC.y); ctx.lineTo(x, PC.y + PC.h); ctx.stroke(); ctx.strokeStyle = col(6, 0.6 * al); ctx.beginPath(); ctx.moveTo(x, PC.y + PC.h); ctx.lineTo(x, PC.y + PC.h + 6); ctx.stroke(); }
    const ry = Math.round(cy(RES)) + 0.5;
    use('flat'); hline(PC.x, cx(NOW - 1), ry, col(7, 0.34 * al));
    if (st.hist > 0.6) { use('label'); text('저항선', PC.x + 4, ry - 7, SANS(11), col(7, 0.6 * al)); }
    const nx = cx(NOW - 0.5), na = al * sm(0.7, 1, st.hist) * (1 - 0.6 * st.done);
    use('flat'); ctx.strokeStyle = col(7, 0.55 * na); ctx.beginPath(); ctx.moveTo(nx, PC.y); ctx.lineTo(nx, PC.y + PC.h); ctx.stroke();
    use('label'); text('현재가', nx, PC.y - 8, SANS(11, 600), col(7, na), 'center');   // 대표님 2026-10-13: '지금' → '현재가'
    PATHS.forEach((p, n) => {
      const vis = n === 0 ? 1 : 1 - st.match;
      const u = clamp(st.paths * 1.25 - n * 0.12, 0, 1);
      tube3('p' + p.key, PATHPTS[n], eio(u), p.color, al * vis * (n === 0 ? 1 - 0.55 * st.done : 1), 2, 1.05, true);
      if (u > 0.01 && u < 0.985) { const [hx, hy] = pathPt(p.pts, eio(u)); dot3(hx, hy, 2.6, p.color, al * vis * sm(0.97, 0.9, u), 3); }
      if (u > 0.97) { const e = p.pts[p.pts.length - 1]; dot3(cx(e[0]), cy(e[1]), 3.5, p.color, al * vis, 2); }
    });
    if (st.cards > 0.01) PATHS.forEach((p, n) => {
      const a = clamp(st.cards * 1.6 - n * 0.3, 0, 1) * al * (1 - st.match * (n === 0 ? 0.5 : 1));
      if (a < 0.01) return;
      const e = p.pts[p.pts.length - 1], w = mobile ? 96 : 138, h = mobile ? 46 : 60;
      let x = cx(e[0]) - w - 14, y = cy(e[1]) - h / 2 + (n === 1 ? 26 : n === 2 ? 18 : -26);
      x = clamp(x, PC.x + 4, PC.x + PC.w - w); y = clamp(y, PC.y, PC.y + PC.h - h);
      const s = 0.9 + 0.1 * eout(clamp(st.cards * 1.6 - n * 0.3, 0, 1));
      G.save(); G.translate(x + w / 2, y + h / 2); G.scale(s, s); G.translate(-(x + w / 2), -(y + h / 2));
      G.alpha(a);
      panel3('card' + n, x, y, w, h, 8, CARDZ, 8, [238, 242, 246], 1);
      use('card');
      rrect(x, y, w, h, 8); ctx.fillStyle = '#eef2f6'; ctx.fill();
      text(p.key, x + 10, y + 18, SANS(mobile ? 12 : 14, 800), col(p.color === 10 ? 6 : p.color, 1), 'left', 'middle');
      text(p.name, x + 26, y + 18, SANS(mobile ? 10 : 12, 700), '#25303d', 'left', 'middle');
      const L2 = [['저항선 돌파 → 되돌림 확인', '1·2차 나눠 매수'], ['지지선까지 눌림', '반등 확인 후 매수'], ['지지선 이탈', '시나리오 폐기']][n];
      text(L2[0], x + 10, y + 36, SANS(10, 550), 'rgba(37,48,61,0.78)', 'left', 'middle');
      text(L2[1], x + 10, y + 49, SANS(10, 550), 'rgba(37,48,61,0.55)', 'left', 'middle');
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
      [[E1, 3, '1차 매수'], [E2, 3, '2차 매수'], [STOP, 5, '손절가'], [TARGET, 4, '목표가']].forEach(([v, c, lab], n) => {
        const y = Math.round(cy(v as number)) + 0.5;
        use('flat'); hline(x0, x1, y, col(c as number, 0.42 * la));
        use('label'); text(lab as string, x1 - 4, y + (n === 0 ? -7 : n === 1 ? 9 : -7), SANS(10, 600), col(c as number, la), 'right', 'middle');
      });
    }
    const fill = (k: number, v: number, lab: string, t: number, left: boolean) => {
      if (t <= 0) return;
      const a = al * eout(clamp(t, 0, 1)), x = cx(k), y = cy(v);
      dot3(x, y, 4.5, 3, a, 4);
      ring3(x, y, 6 + 18 * clamp(t, 0, 1), 0.7, 3, 0.5 * a * (1 - clamp(t - 0.2, 0, 1)), 4);
      use('label'); text(lab, x + (left ? -12 : 12), y + (left ? 0 : 14), SANS(11, 700), col(3, a), left ? 'right' : 'left', 'middle');
    };
    fill(ENTRY, E1, '1차 매수', st.fills * 2.2, true);
    fill(RETEST, E2, '2차 매수', st.fills * 2.2 - 1.2, false);
    if (st.done > 0) {
      const a = al * eout(st.done);
      const avg = (E1 + E2) / 2;
      use('flat'); ctx.fillStyle = col(4, 0.12 * a); ctx.fillRect(cx(ENTRY), cy(TARGET), (cx(EXIT) - cx(ENTRY)) * sm(0, 0.8, st.done), cy(avg) - cy(TARGET));
      if (st.done > 0.8) { const x = cx(EXIT), y = cy(TARGET); dot3(x, y, 4.5, 3, a, 4); use('label'); text('매도', x - 12, y, SANS(11, 700), col(3, a), 'right', 'middle'); }
    }
  }

  function arc3(h1: number, h2: number, r: number, c: number, a: number, w: number) {
    let a1 = hourAng(h1), a2 = hourAng(h2); if (a2 < a1) a2 += TAU;
    ring3(DC.x, DC.y, r, w * 0.62, c, a, 0, a1, a2);
  }
  function drawClock(al: number, time: number, scale: number) {
    if (al < 0.01) return;
    G.save(); G.translate(DC.x, DC.y); G.scale(scale, scale); G.translate(-DC.x, -DC.y);
    const R1 = DC.r * 1.14;
    ring3(DC.x, DC.y, R1, 0.9, 6, al);
    use('flat');
    for (let q2 = 0; q2 < 96; q2++) { if (q2 % 4 === 0) continue; const a = hourAng(q2 / 4); ctx.strokeStyle = col(7, al * 0.14); ctx.beginPath(); ctx.moveTo(DC.x + Math.cos(a) * R1, DC.y + Math.sin(a) * R1); ctx.lineTo(DC.x + Math.cos(a) * (R1 + 2.5), DC.y + Math.sin(a) * (R1 + 2.5)); ctx.stroke(); }
    for (let h = 0; h < 24; h++) {
      const a = hourAng(h), r2 = R1 + (h % 3 === 0 ? 8 : 4);
      use('flat'); ctx.strokeStyle = col(7, al * (h % 3 === 0 ? 0.55 : 0.25)); ctx.beginPath();
      ctx.moveTo(DC.x + Math.cos(a) * R1, DC.y + Math.sin(a) * R1); ctx.lineTo(DC.x + Math.cos(a) * r2, DC.y + Math.sin(a) * r2); ctx.stroke();
      if (h % 6 === 0) { use('label'); text(String(h).padStart(2, '0'), DC.x + Math.cos(a) * (r2 + 13), DC.y + Math.sin(a) * (r2 + 13), SANS(10, 600), col(7, al * 0.55), 'center', 'middle'); }
    }
    const hh = (9 + time / 12 * 24) % 24;
    const on = [hh >= 9 && hh < 15.5, hh >= 22.5 || hh < 5, true];
    arc3(9, 15.5, DC.r * 1.07, 0, al * (on[0] ? 0.9 : 0.35), 2.5);
    arc3(22.5, 5, DC.r * 1.07, 1, al * (on[1] ? 0.9 : 0.35), 2.5);
    arc3(0, 24, DC.r * 0.66, 2, al * 0.4, 1.5);
    use('label');
    const lab = (h: number, r: number, s: string, c: number) => { const a = hourAng(h); text(s, DC.x + Math.cos(a) * r, DC.y + Math.sin(a) * r, SANS(11, 600), col(c, al), 'center', 'middle'); };
    lab(12.25, DC.r * 1.36, '국장', 0); lab(1.75, DC.r * 1.36, '미장', 1); lab(18, DC.r * 0.5, '코인', 2);
    const a = hourAng(hh), r0 = DC.r * 0.32, r1 = DC.r * 1.2;
    box3(DC.x + Math.cos(a) * (r0 + r1) / 2, DC.y + Math.sin(a) * (r0 + r1) / 2, r1 - r0, 1.6, 1.6, 3, al, 3, a);
    dot3(DC.x + Math.cos(a) * r1, DC.y + Math.sin(a) * r1, 3, 3, al, 3);
    const m = Math.floor((hh % 1) * 6) * 10;
    use('label');
    text(`${String(Math.floor(hh)).padStart(2, '0')}:${String(m).padStart(2, '0')}`, DC.x, DC.y - 4, SANS(mobile ? 22 : 30, 700), col(7, al), 'center', 'middle');
    text(['국장', '미장', '코인'].filter((_, n) => on[n]).join(' · '), DC.x, DC.y + 20, SANS(11, 600), col(10, al), 'center', 'middle');
    G.restore();
  }

  // ---------------- 입자 배치: 비트별 멈춘 위치 + 전환 (z 추가) ----------------
  let X = 0, Y = 0, A = 0, K = 0, S = 1.6, Z = 0;
  function set(x: number, y: number, a: number, k: number, s = 1.6, z = 0) { X = x; Y = y; A = a; K = k; S = s; Z = z; }

  function rest(i: number, b: number, t: number) {
    switch (b) {
      case 0: { const [x, y] = cellPos(i); set(x, y, 0, mk[i], 1.6, 2); return; }
      case 1: set(chX(slot[i]) + (j1[i] - 0.5) * 3, chY(series[mk[i]][slot[i]]) + (j2[i] - 0.5) * 4, 0.55 + 0.25 * Math.sin(t * 2 + i), mk[i], 1.6, ZM[mk[i]]); return;
      case 2: { const [x, y, z] = enginePos(i, t); set(x, y, 0.5 + 0.5 * j1[i], i % 5 === 0 ? 3 : mk[i], i % 5 === 0 ? 2 : 1.6, z); return; }
      case 3: if (fail[i] === 0) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 14, 0.08, 6, 1.6, ZSINK);
        else { const x = D.x + (discX[i] - D.x) * 0.72, y = D.y + (discY[i] - D.y) * 0.72; set(x, y, 0.75, mk[i], 1.8, lens(i, x, y)); } return;
      case 4: if (fail[i] < 3) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 18, fail[i] === 0 ? 0.05 : 0.08, 6, 1.6, ZSINK);
        else set(innerX[i], innerY[i], 0.85, mk[i], 1.8, lens(i, innerX[i], innerY[i])); return;
      case 5: if (fail[i] < 3) set(D.x, D.y, 0, 6); else if (fail[i] === 4) set(bandX(band[i]), bandY() - rv[i] * BH() - 4, 1, 3, 3); else set(bandX(band[i]), bandY() + 4, 0.25, 6, 1.4); return;
      case 6: if (cand[i] < 0) set(D.x, D.y, 0, 6); else set(rowX(rank[i]), rowY() - votes[i] * BLK() - 7, 1, 3, 3.6); return;
      case 7: if (cand[i] < 0) set(D.x, D.y, 0, 6); else { const [x, y] = stackPos(i); const g = grade[i]; set(x, y, i === chosen ? 0.75 + 0.25 * Math.sin(t * 5) : 1, g === 0 ? 3 : g === 1 ? 7 : 0, cellB * 0.62); } return;
      case 14: { const [x, y, h] = clockPos(i); const hh = (9 + t / 12 * 24) % 24; let dh = Math.abs(h - hh); dh = Math.min(dh, 24 - dh); const g = 1 - sm(0, 1.4, dh); set(x, y, 0.3 + 0.7 * g, mk[i], 1.6 + g * 1.2, (j2[i] - 0.5) * 24); return; }
      default: set(PC.x + PC.w / 2, PC.y + PC.h / 2, 0, 7); return;
    }
  }

  function trans(i: number, b: number, k: number, t: number) {
    const q = (lo: number, hi: number) => eio(clamp((k - lo - stg[i] * 0.15) / (hi - lo), 0, 1));
    switch (b) {
      case 1: { // 터미널 칸에서 튀어나와(화면 앞으로) 레인 → 차트
        const [x0, y0] = cellPos(i), ly = laneY(mk[i]), tx = chX(slot[i]), ty = chY(series[mk[i]][slot[i]]), zl = ZM[mk[i]];
        const a1 = q(0, 0.32), a2 = q(0.3, 0.66), a3 = q(0.64, 0.96);
        let x = x0, y = y0, z = zl;
        if (a1 < 1) { x = lerp(x0, V.x + 6 + j1[i] * 30, a1); y = lerp(y0, ly, a1 * a1); z = lerp(2, zl, a1) + Math.sin(Math.PI * a1) * (70 + 60 * j2[i]); }
        else if (a2 < 1) { x = lerp(V.x + 6 + j1[i] * 30, tx, a2); y = ly + Math.sin(a2 * Math.PI * 3 + i) * 1.5; }
        else { x = tx + (j1[i] - 0.5) * 3 * a3; y = lerp(ly, ty + (j2[i] - 0.5) * 4, a3); }
        set(x, y, 0.85, mk[i], a1 < 1 ? 2.4 : 1.8, z); return;
      }
      case 2: { // 차트 선이 풀려 세 줄기로 엔진에(줄기마다 깊이가 다르다)
        rest(i, 1, t); const x0 = X, y0 = Y, z0 = Z; const [ex, ey, ez] = enginePos(i, t);
        const u = eio(clamp((k - (slot[i] / SLOTS) * 0.35 - stg[i] * 0.1) / 0.55, 0, 1));
        const c1x = V.x + V.w * 0.36, c1y = V.y + V.h * (0.28 + mk[i] * 0.2), c2x = V.x + V.w * 0.52, iu = 1 - u;
        const x = iu * iu * iu * x0 + 3 * iu * iu * u * c1x + 3 * iu * u * u * c2x + u * u * u * ex;
        const y = iu * iu * iu * y0 + 3 * iu * iu * u * c1y + 3 * iu * u * u * c1y + u * u * u * ey;
        const z = lerp(z0, ez, u) + Math.sin(Math.PI * u) * (mk[i] - 1) * 80;
        set(x, y, 0.8, u > 0.9 && i % 5 === 0 ? 3 : mk[i], 1.7, z); return;
      }
      case 3: { // 엔진이 열려 원판(돔), 첫 고리가 좁혀지고 걸러진 점은 뒤로 가라앉는다
        const [ex, ey, ez] = enginePos(i, t); const u = q(0, 0.5);
        let x = lerp(ex, discX[i], u), y = lerp(ey, discY[i], u), a = 0.8, z = lerp(ez, lens(i, discX[i], discY[i]), u);
        const v = q(0.5, 0.95);
        rest(i, 3, t);
        x = lerp(x, X, v); y = lerp(y, Y, v); a = lerp(a, A, v); z = lerp(z, Z, v);
        set(x, y, a, v > 0.5 ? K : mk[i], 1.6, z); return;
      }
      case 4: { // 품질·거래정지
        rest(i, 3, t); const x0 = X, y0 = Y, a0 = A, k0 = K, z0 = Z; rest(i, 4, t);
        const u = q(0.15, 0.85);
        let kk = K;
        if (fail[i] === 1 && k > 0.1 && k < 0.6) kk = 8;
        set(lerp(x0, X, u), lerp(y0, Y, u), fail[i] === 1 ? lerp(a0, A, sm(0.45, 0.8, k)) : fail[i] === 2 ? lerp(a0, A, sm(0.5, 0.9, k)) : lerp(a0, A, u), u < 0.5 ? (fail[i] === 1 && k > 0.1 ? 8 : k0) : kk, 1.6, lerp(z0, Z, u)); return;
      }
      case 5: { // 원판 → 띠, 검색식 빔
        rest(i, 4, t); const x0 = X, y0 = Y, a0 = A, z0 = Z;
        if (fail[i] < 3) { set(x0, y0, a0 * (1 - k), 6, 1.6, z0); return; }
        const u = q(0, 0.4), bx = bandX(band[i]), by = bandY() + 4;
        let x = lerp(x0, bx, u), y = lerp(y0, by, u), a = lerp(a0, 0.7, u), kk = mk[i], s = 1.8;
        const beam = V.x + V.w * (sm(0.45, 0.95, k) * 1.08 - 0.04);
        if (bx < beam) { const w = eob(clamp((beam - bx) / (V.w * 0.1), 0, 1)); if (fail[i] === 4) { y = lerp(by, bandY() - rv[i] * BH() - 4, w); a = 1; s = 1.8 + 1.2 * w; kk = w > 0.4 ? 3 : kk; } else { a = lerp(a, 0.25, w); s = 1.4; kk = w > 0.5 ? 6 : kk; } }
        set(x, y, a, kk, s, lerp(z0, 0, u)); return;
      }
      case 6: { // 1차 후보 줄 → 투표 → 재정렬
        rest(i, 5, t); const x0 = X, y0 = Y, a0 = A;
        if (cand[i] < 0) { set(x0, y0, a0 * (1 - sm(0, 0.3, k)), 6, 1.4); return; }
        const u = eob(clamp((k - stg[i] * 0.15) / 0.24, 0, 1)), r = sm(0.68, 0.98, k);
        const xo = rowX(cand[i]), xs = rowX(rank[i]), ty = rowY() - shownVotes(i, k) * BLK() - 7;
        set(lerp(x0, lerp(xo, xs, eio(r)), u), lerp(y0, ty, u), 1, 3, lerp(3, 3.6, u)); return;
      }
      case 7: { // 줄 → 앞으로 휘어 떠올라 A·B·C 탑에 쌓인다
        if (cand[i] < 0) { set(D.x, D.y, 0, 6); return; }
        const [tx, ty] = stackPos(i), x0 = rowX(rank[i]), y0 = rowY() - votes[i] * BLK() - 7;
        const m0 = clamp((k - 0.08 - Math.min(gRank[i], 40) / 40 * 0.4 - grade[i] * 0.04) / 0.45, 0, 1), m = eio(m0), mb = m + (eob(m0) - m) * 0.45;
        const g = grade[i];
        set(lerp(x0, tx, m), lerp(y0, ty, mb) - Math.sin(Math.PI * m) * V.h * 0.16, 1, m > 0.5 ? (g === 0 ? 3 : g === 1 ? 7 : 0) : mk[i], lerp(3.2, cellB * 0.62, m), Math.sin(Math.PI * m) * 70); return;
      }
      case 8: { // 최종 후보 하나가 앞으로 날아올라 차트의 현재가 자리로
        rest(i, 7, t);
        if (i !== chosen) { set(X + (X - D.x) * 0.3 * k, Y + 30 * k, A * (1 - sm(0, 0.4, k)), K, S, -90 * k); return; }
        const u = eio(clamp(k / 0.5, 0, 1)), tx = cx(NOW - 1), ty = cy(P0);
        set(lerp(X, tx, u), lerp(Y, ty, u) - Math.sin(Math.PI * u) * 40, 1, 3, lerp(S, 9, Math.sin(Math.PI * u)) + 3 * (1 - u), Math.sin(Math.PI * u) * 140);
        if (k > 0.55) A = 1 - sm(0.55, 0.8, k);
        return;
      }
      case 14: { // 시계 속으로: 점에서 호로 퍼진다
        const [x, y] = clockPos(i), u = eio(clamp((k - 0.42 - stg[i] * 0.2) / 0.45, 0, 1));
        set(lerp(DC.x, x, u), lerp(DC.y, y, u), 0.6 * u, mk[i], 1.6, lerp(0, (j2[i] - 0.5) * 24, u)); return;
      }
      default: rest(i, b, t); A = 0; return;
    }
  }

  function clearAll() {
    for (const c of ALL) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.lineWidth = 1; }
    F.boxes.length = 0; F.rings.length = 0; F.dots.length = 0; F.tubes.length = 0; F.panels.length = 0;
    used.term = used.flat = used.label = used.card = false;
  }

  // ---------------- 렌더 ----------------
  function render(pos: number, time: number, prevPos?: number, prevTime?: number): Frame {
    const last = TRADING.durations.length - 1;
    pos = clamp(pos, 0, last);
    const b = Math.floor(pos), k = pos - b;
    const tb = k > 0 ? b + 1 : b;
    clearAll();
    const at = (beat: number) => (pos >= beat ? 1 : pos <= beat - 1 ? 0 : pos - (beat - 1));

    const tIn1 = at(1);
    drawTerminal(1 - sm(0.15, 0.7, tIn1), time, 1 - 0.12 * eio(tIn1), -40 * eio(tIn1));
    drawLanes(sm(0.15, 0.32, tIn1) * (1 - sm(0.82, 1, tIn1)));
    const sA = sm(0.6, 0.85, tIn1) * (1 - sm(0, 0.35, at(2)));
    drawSeries(sA, sm(0.8, 1, tIn1));
    const eA = sm(0.4, 0.9, at(2)) * (1 - sm(0, 0.35, at(3)));
    drawEngine(eA, time, 0.6 + 0.4 * sm(0.4, 0.9, at(2)));
    const a3 = at(3), a4 = at(4), a5 = at(5);
    ring(lerp(D.r * 1.08, D.r * 0.72, sm(0.5, 0.95, a3)), '시총 · 거래대금 · 가격', sm(0.4, 0.55, a3) * (1 - sm(0, 0.4, a4)));
    ring(lerp(D.r * 0.82, D.r * 0.66, sm(0.1, 0.8, a4)), '데이터 품질 · 거래정지 제외', sm(0, 0.15, a4) * (1 - sm(0, 0.3, a5)), 8);
    if (a4 > 0 && a4 < 1) {  // 거래정지 × 표시(점과 함께 가라앉는다)
      const xa = sm(0.45, 0.6, a4) * (1 - sm(0.8, 1, a4)), u = sm(0.15, 0.85, a4);
      for (let i = 0; i < N; i++) if (fail[i] === 2) {
        const x0 = D.x + (discX[i] - D.x) * 0.72, y0 = D.y + (discY[i] - D.y) * 0.72;
        const x = lerp(x0, D.x + (discX[i] - D.x) * 1.3, u), y = lerp(y0, discY[i] + 18, u), z = lerp(lens(i, x0, y0), ZSINK, u) + 4;
        box3(x, y, 11, 1.5, 1.5, 4, xa, z, Math.PI / 4); box3(x, y, 11, 1.5, 1.5, 4, xa, z, -Math.PI / 4);
      }
    }
    // 검색식 띠: 거래량 막대(입체) + 빔(빛 판)
    const bandA = sm(0.3, 0.5, a5) * (1 - sm(0, 0.3, at(6)));
    if (bandA > 0.01) {
      const by = bandY(), bh = BH(), beam = V.x + V.w * (sm(0.45, 0.95, a5) * 1.08 - 0.04);
      const thY = by - TH * bh;
      for (const i of alive) {
        const x = bandX(band[i]), passed = x < beam && a5 > 0.45, win = fail[i] === 4;
        const xf = (x - V.x) / V.w, gi = eob(sm(0.28 + 0.14 * xf, 0.44 + 0.14 * xf, a5)), hgt = rv[i] * bh * gi; if (hgt < 0.4) continue;
        if (!passed) box3(x, by - hgt / 2, 1.4, hgt, 6, 10, 0.4 * bandA);
        else if (win) box3(x, by - hgt / 2, 1.5, hgt, 6, 3, 0.95 * bandA);
        else box3(x, by - hgt / 2, 1.4, hgt, 6, 6, 0.55 * bandA);
      }
      use('flat'); hline(V.x, V.x + V.w, by + 0.5, col(6, bandA));
      { const ta = bandA * sm(0.35, 0.5, a5); box3(V.x + V.w / 2, thY, V.w, 1.3, 1.3, 3, 0.85 * ta, 2); }
      { use('label'); const la = bandA * sm(0.35, 0.5, a5), f = SANS(mobile ? 11 : 12, 700); ctx.font = f; const tw = ctx.measureText('검색식 기준선').width;
        ctx.globalAlpha = la; rrect(V.x + V.w - tw - 16, thY - 11, tw + 16, 22, 11); ctx.fillStyle = `rgb(${BG.join(',')})`; ctx.fill(); ctx.strokeStyle = col(3, 0.8); ctx.stroke(); ctx.globalAlpha = 1;
        text('검색식 기준선', V.x + V.w - 8, thY, f, col(3, la), 'right', 'middle'); }
      use('label'); text('막대 = 거래량 급증 · 지지·저항선 근접', V.x, by + 22, SANS(12, 500), col(10, bandA));
      if (a5 > 0.45 && a5 < 1) { box3(beam, by - bh / 2 - 3, 44, bh + 14, 8, 3, 0.05, 0, 0, 1); box3(beam, by - bh / 2 - 3, 1.3, bh + 14, 1.3, 3, 0.85, 0); }
    }
    // 엔진 투표: 블록(입체)
    const a6 = at(6), voteA = (a6 > 0 ? 1 : 0) * (1 - sm(0, 0.3, at(7)));
    if (voteA > 0.01 && a6 > 0) {
      const ry = rowY(), blk = BLK(), bw = Math.max(3, V.w * 0.9 / cands.length * 0.64), lab = ['돌파', '눌림', 'VWAP', '구조'];
      const ix = iconFront(a6), iy = ry - 4 * blk - 34;
      const engines = [3, 9, 0, 1];
      use('flat'); hline(V.x, V.x + V.w, ry + 0.5, col(6, voteA));
      for (const i of cands) {
        const x = lerp(rowX(cand[i]), rowX(rank[i]), eio(sm(0.68, 0.98, a6)));
        const n = shownVotes(i, a6);
        for (let v = 0; v < n; v++) {
          const fresh = a6 < 0.64 && v === n - 1 ? clamp(1 - (iconFront(a6) - rowX(cand[i]) - (n - 1) * VOTE_GAP) / VOTE_GAP, 0, 1) : 0;
          const h = blk - 2, y = ry - (v + 1) * blk + 1 - fresh * 3;
          box3(x, y + h / 2, bw + fresh * 4, h, bw + fresh * 4, engines[v], (0.82 + 0.18 * fresh) * voteA, fresh * 10);
        }
      }
      if (a6 > 0.16 && a6 < 0.66) { use('label'); lab.forEach((s, n) => {
        const x = ix - n * VOTE_GAP, r = mobile ? 12 : 16;
        ctx.fillStyle = col(engines[n], 0.95); ctx.beginPath(); ctx.arc(x, iy, r, 0, TAU); ctx.fill();
        text(s, x, iy, SANS(mobile ? 8 : 10, 800), 'rgba(16,20,26,1)', 'center', 'middle');
        { const vg = ctx.createLinearGradient(0, iy + r, 0, ry - 4); vg.addColorStop(0, col(engines[n], 0.45)); vg.addColorStop(1, col(engines[n], 0)); ctx.strokeStyle = vg; ctx.beginPath(); ctx.moveTo(x, iy + r); ctx.lineTo(x, ry - 4); ctx.stroke(); }
      }); }
      use('label'); text(a6 < 0.68 ? '전문 엔진 투표 — 엔진이 지나갈 때마다 한 칸씩' : '점수 높은 순으로 정렬', V.x, ry + 22, SANS(12, 600), col(10, voteA * sm(0.05, 0.2, a6)));
    }
    // 스캔 단계 표시줄: 영상에서는 화면에 고정된 글(HTML)로 그린다 — 카메라가 돌아도 잘리지 않게
    F.strip[0] = sm(0, 0.3, at(3)) * (1 - sm(0, 0.3, at(8))); F.strip[1] = clamp((k > 0 ? b + 1 : b) - 3, 0, 4);
    // A·B·C
    const a7 = at(7), stA = sm(0.55, 0.9, a7) * (1 - sm(0, 0.3, at(8)));
    if (stA > 0.01) ['A', 'B', 'C'].forEach((g, n) => {
      const x = colX[n] + perRow * cellB / 2, cc = n === 0 ? 3 : n === 1 ? 7 : 0;
      use('flat'); hline(colX[n] - 6, colX[n] + perRow * cellB + 6, colBase + cellB, col(cc, 0.35 * stA));
      use('label'); text(g, x, colBase + cellB + 30, SANS(mobile ? 20 : 26, 800), col(cc, stA), 'center');
    });
    if (stA > 0.01 && pos >= 6.6) {
      const [x, y] = stackPos(chosen), pulse = 0.5 + 0.5 * Math.sin(time * 5);
      ring3(x, y, 10 + 3 * pulse, 0.8, 3, stA * (0.5 + 0.5 * pulse), 2);
      use('label');
      ctx.font = SANS(mobile ? 11 : 13, 800); const tw = ctx.measureText('최종 후보').width, ph2 = mobile ? 22 : 26;
      const lx = colX[0] - (mobile ? 24 : 48) - (tw + 20), ly = y - (mobile ? 34 : 50);
      ctx.strokeStyle = col(3, 0.7 * stA); ctx.beginPath(); ctx.moveTo(x - 9, y - 6); ctx.lineTo(lx + tw + 20, ly + ph2 / 2); ctx.stroke();
      ctx.globalAlpha = stA; rrect(lx, ly, tw + 20, ph2, ph2 / 2); ctx.fillStyle = col(3, 1); ctx.fill(); ctx.globalAlpha = 1;
      text('최종 후보', lx + 10, ly + ph2 / 2, SANS(mobile ? 11 : 13, 800), `rgba(16,20,26,${stA})`, 'left', 'middle');
    }

    // 가격 차트 (TR-3 ~ TR-4), TR-5a 에서 줄어들며 점으로
    const a8 = at(8), a9 = at(9), a10 = at(10), a11 = at(11), a12 = at(12), a13 = at(13), a14 = at(14);
    if (a8 > 0) {
      const shrink = eio(sm(0, 0.45, a14));
      G.save();
      const ccx = PC.x + PC.w / 2, ccy = PC.y + PC.h / 2;
      const tx = lerp(ccx, DC.x, shrink), ty = lerp(ccy, DC.y, shrink) - Math.sin(Math.PI * shrink) * 60;
      G.translate(tx, ty); G.scale(1 - 0.97 * shrink, 1 - 0.97 * shrink); G.translate(-ccx, -ccy);
      drawPriceChart({ al: sm(0.3, 0.6, a8) * (1 - sm(0.3, 0.5, a14)), hist: sm(0.35, 1, a8), live: sm(0, 1, a11) * 0.1 + sm(0, 1, a12) * 0.25 + sm(0, 1, a13) * 0.65, paths: sm(0, 1, a9), cards: a10 * (1 - sm(0, 0.4, a11)), match: sm(0.2, 0.9, a11), fills: a12, done: a13, time });
      G.restore();
      if (a14 > 0.35 && a14 < 0.6) dot3(DC.x, DC.y, 5, 3, 1 - sm(0.5, 0.6, a14), 4);
    }
    if (a14 > 0.4) drawClock(sm(0.4, 0.7, a14), time, 0.2 + 0.8 * eout(sm(0.4, 1, a14)) + 0.06 * Math.sin(Math.PI * sm(0.4, 1, a14)));

    // 입자
    for (let i = 0; i < N; i++) {
      if (k > 0) trans(i, tb, k, time); else rest(i, b, time);
      const o = i * 6; P[o] = X; P[o + 1] = Y; P[o + 2] = Z; P[o + 3] = A < 0.03 ? 0 : A; P[o + 4] = S; P[o + 5] = K;
    }
    // 움직임 꼬리: 조금 전(prevTime) 위치
    F.hasPrev = false;
    if (prevPos !== undefined && prevTime !== undefined) {
      const pp = clamp(prevPos, 0, last), pb = Math.floor(pp), pk = pp - pb, ptb = pk > 0 ? pb + 1 : pb;
      for (let i = 0; i < N; i++) { if (pk > 0) trans(i, ptb, pk, prevTime); else rest(i, pb, prevTime); const o = i * 3; P2[o] = X; P2[o + 1] = Y; P2[o + 2] = Z; }
      F.hasPrev = true;
    }
    return F;
  }

  resize();
  return { resize, render, beats: TRADING.durations.length, RGB, BG, CARDZ };
}
