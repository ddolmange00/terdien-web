// 트레이딩 엔진 장면 — plan/screens.md §5-4 (TR-1a … TR-5b). 캔버스 2D, 시연 데이터(시드 고정).
// render(pos, time, pointer): pos = 비트 b + 전환 진행 k. k = 0 이면 비트 b 의 멈춘 화면(대기 루프는 time 으로만 움직인다).
import { TRADING } from './trading.meta';

type Ptr = { x: number; y: number; on: boolean };
export interface SceneAPI { resize(): void; render(pos: number, time: number, ptr: Ptr): void; beats: number }

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const fmt = (n: number) => Math.round(n).toLocaleString('ko-KR');

export function createScene(canvas: HTMLCanvasElement): SceneAPI {
  const ctx = canvas.getContext('2d')!;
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

  // ---------------- 데이터 (시드 고정) ----------------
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
  [...byScore].reverse().forEach(i => { gRank[i] = gCount[grade[i]]++; });   // 낮은 점수부터 바닥에 쌓고 최고점이 맨 위
  const chosen = byScore[0];
  const counts = { all: N, r1: 0, r2: 0, cand: cands.length };
  for (let i = 0; i < N; i++) { if (fail[i] >= 1) counts.r1++; if (fail[i] >= 3) counts.r2++; }

  // 등락률 시계열(TR-1 차트)
  const series = [0, 1, 2].map(m => { const r = rng(100 + m); let v = 0; return Array.from({ length: SLOTS }, () => (v += (r() - 0.5) * (m === 2 ? 0.9 : 0.5))); });
  const sMin = Math.min(...series.flat()) - 0.4, sMax = Math.max(...series.flat()) + 0.4;

  // 봉(TR-3/4): 박스 → 저항선 접근 → 돌파 → 되돌림 → 추세 → 목표가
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

  // 터미널 내용(TR-1a)
  const SYMS = [['005930', 0], ['000660', 0], ['373220', 0], ['035420', 0], ['NVDA', 1], ['AAPL', 1], ['TSLA', 1], ['MSFT', 1], ['KRW-BTC', 2], ['KRW-ETH', 2], ['KRW-SOL', 2], ['KRW-XRP', 2]] as [string, number][];
  const BASEPX = [71400, 182300, 384500, 196200, 186.4, 231.2, 248.7, 512.3, 98420000, 4512000, 268400, 3412];
  const LOGS = [
    (t: number) => `GET  국장 시세 ${SYMS[t % 4][0]}  → 200 · ${8 + (t * 7) % 23}ms`,
    (t: number) => `WS   코인 체결 ${SYMS[8 + (t % 4)][0]}  ← ${fmt(900 + ((t * 137) % 800))}/s`,
    (t: number) => `GET  미장 1분봉 ${SYMS[4 + (t % 4)][0]} → 200 · ${14 + (t * 11) % 30}ms`,
    (t: number) => `NORM 1m 봉 정렬  ${3 + (t % 3)} 시장 · ok`,
    (t: number) => `WS   국장 호가 ${SYMS[t % 4][0]}  ← ${fmt(300 + ((t * 71) % 400))}/s`,
  ];

  // ---------------- 화면 기하 ----------------
  let W = 0, H = 0, DPR = 1, mobile = false;
  const V = { x: 0, y: 0, w: 0, h: 0 };
  let TU = { x: 0, y: 0, w: 0, h: 0 }, rowH = 18, tblY = 0, cellX = 0, fs = 11;
  let E = { x: 0, y: 0, r: 0 }, D = { x: 0, y: 0, r: 0 };
  const CH = { x: 0, y: 0, w: 0, h: 0 }, PC = { x: 0, y: 0, w: 0, h: 0 };
  let colX = [0, 0, 0], colBase = 0, cellB = 9, perRow = 4;
  const discX = new Float32Array(N), discY = new Float32Array(N), innerX = new Float32Array(N), innerY = new Float32Array(N);
  let DC = { x: 0, y: 0, r: 0 };

  function resize() {
    // 영상 렌더: 장면 논리 크기(__sceneRect)와 해상도 배율(__capDPR)을 바깥에서 정한다(tools/film/v3-film)
    const g = globalThis as unknown as { __sceneRect?: { width: number; height: number }; __capDPR?: number };
    const r = g.__sceneRect ?? canvas.getBoundingClientRect();
    W = r.width; H = r.height; DPR = g.__capDPR ?? Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    mobile = W < 820;
    if (mobile) { V.x = 16; V.y = H * 0.15; V.w = W - 32; V.h = H * 0.44; }
    else { V.x = W * 0.07; V.y = H * 0.1; V.w = W * 0.86; V.h = H * 0.8; }   // 영상: 화면 전체 구도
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
  }

  const chX = (s: number) => CH.x + (s + 0.5) / SLOTS * CH.w;
  const chY = (v: number) => CH.y + (1 - (v - sMin) / (sMax - sMin)) * CH.h;
  const laneY = (m: number) => V.y + V.h * (0.66 + m * 0.1);
  const cx = (k: number) => PC.x + (k + 0.5) * PC.w / CN;
  const cy = (v: number) => PC.y + (1 - (v - PMIN) / (PMAX - PMIN)) * PC.h;
  const bandX = (n: number) => V.x + V.w * (0.04 + 0.92 * (n + 0.5) / alive.length);
  const bandY = () => V.y + V.h * 0.76;                 // 검색식 막대 바닥
  const BH = () => V.h * 0.44;                           // 거래량 막대 최대 높이
  const TH = 0.6;                                        // 검색식 기준선(막대 높이 비율)
  const rowX = (n: number) => V.x + V.w * (0.05 + 0.9 * (n + 0.5) / cands.length);
  const rowY = () => V.y + V.h * 0.76;                   // 투표 블록 바닥
  const BLK = () => V.h * (mobile ? 0.06 : 0.065);       // 투표 블록 1칸 높이
  const VOTE_GAP = 46;
  // 엔진 아이콘 행렬이 지나간 만큼 쌓인 투표 수(TR-2d)
  const iconFront = (a6: number) => V.x + V.w * (sm(0.18, 0.62, a6) * 1.3 - 0.15);
  const shownVotes = (i: number, a6: number) => a6 >= 0.64 ? votes[i] : Math.min(votes[i], clamp(Math.floor((iconFront(a6) - rowX(cand[i])) / VOTE_GAP) + 1, 0, 4));
  const cellPos = (i: number): [number, number] => { const r = i % SYMS.length; return [cellX + (j1[i] - 0.5) * 34, tblY + r * rowH - rowH * 0.3 + (j2[i] - 0.5) * 6]; };
  const enginePos = (i: number, t: number): [number, number] => {
    const a = ph[i] * TAU + t * (0.18 + 0.4 * j1[i]) * (i % 2 ? 1 : -1), r = E.r * (0.12 + 0.88 * Math.sqrt(j2[i]));
    return [E.x + Math.cos(a) * r, E.y + Math.sin(a) * r * 0.92];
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
  // Catmull-Rom 경로 위 점 (u 0..1)
  function pathPt(pts: number[][], u: number): [number, number] {
    const n = pts.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    const cr = (a: number, b: number, c: number, d: number) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    return [cx(cr(p0[0], p1[0], p2[0], p3[0])), cy(cr(p0[1], p1[1], p2[1], p3[1]))];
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

  // TR-1a 터미널
  function drawTerminal(al: number, time: number, scale = 1, dy = 0) {
    if (al < 0.01) return;
    ctx.save();
    const ox = TU.x + TU.w / 2, oy = TU.y + TU.h / 2;
    ctx.translate(ox, oy + dy); ctx.scale(scale, scale); ctx.translate(-ox, -oy);
    ctx.globalAlpha = al;
    rrect(TU.x, TU.y, TU.w, TU.h, 10); ctx.fillStyle = 'rgba(14,19,27,0.96)'; ctx.fill(); ctx.strokeStyle = col(6, 1); ctx.stroke();
    rrect(TU.x, TU.y, TU.w, 28, 10); ctx.fillStyle = 'rgba(25,32,44,1)'; ctx.fill();
    [0, 1, 2].forEach(n => { ctx.fillStyle = col(6, 1); ctx.beginPath(); ctx.arc(TU.x + 16 + n * 14, TU.y + 14, 4, 0, TAU); ctx.fill(); });
    text('terdien-feed', TU.x + TU.w / 2, TU.y + 14, MONO(fs + 1), col(7, 0.75), 'center', 'middle');
    const blink = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = col(4, 0.6 + 0.4 * blink); ctx.beginPath(); ctx.arc(TU.x + TU.w - 52, TU.y + 14, 3.5, 0, TAU); ctx.fill();
    text('LIVE', TU.x + TU.w - 44, TU.y + 14, MONO(fs), col(7, 0.7), 'left', 'middle');
    // 왼쪽: API 호출 로그
    const lx = TU.x + 14, lw = TU.w * 0.44, top = TU.y + 44, lines = Math.floor((TU.h - 70) / (rowH * 0.95));
    const tick = Math.floor(time * 3.2) + 40;
    ctx.save(); ctx.beginPath(); ctx.rect(TU.x, top - 10, lw + 10, TU.h - 60); ctx.clip();
    for (let n = 0; n < lines; n++) {
      const t = tick - (lines - 1 - n); if (t < 0) continue;
      const s = LOGS[t % LOGS.length](t);
      const fresh = n === lines - 1 ? sm(0, 0.3, time * 3.2 + 40 - tick) : 1;
      text(s.slice(0, Math.max(1, Math.floor(s.length * fresh))), lx, top + n * rowH * 0.95, MONO(fs), col(s.startsWith('WS') ? 2 : s.startsWith('NORM') ? 3 : 0, 0.8), 'left', 'top');
    }
    ctx.restore();
    // 오른쪽: 시세 표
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
    // 상태줄: 시장별 수신량 막대
    const sy = TU.y + TU.h - 20;
    ['국장', '미장', '코인'].forEach((nm, m) => {
      const x = TU.x + 14 + m * (TU.w / 3);
      text(nm, x, sy, SANS(fs, 600), col(m, 0.9), 'left', 'middle');
      const bw = TU.w / 3 - 60, v = 0.45 + 0.35 * Math.sin(time * (1.3 + m * 0.4) + m);
      ctx.fillStyle = col(6, 0.8); ctx.fillRect(x + 32, sy - 3, bw, 6);
      ctx.fillStyle = col(m, 0.8); ctx.fillRect(x + 32, sy - 3, bw * v, 6);
    });
    ctx.restore();
  }

  function drawLanes(al: number) {
    if (al < 0.01) return;
    ['국장', '미장', '코인'].forEach((nm, m) => {
      const y = laneY(m);
      ctx.strokeStyle = col(m, 0.35 * al); ctx.beginPath(); ctx.moveTo(V.x, y); ctx.lineTo(V.x + V.w, y); ctx.stroke();
      for (let s = 0; s < SLOTS; s += 5) { ctx.strokeStyle = col(6, al); ctx.beginPath(); ctx.moveTo(chX(s), y - 3); ctx.lineTo(chX(s), y + 3); ctx.stroke(); }
      if (mobile) text(nm, V.x, y - 8, SANS(10, 600), col(m, al)); else text(nm, V.x - 8, y, SANS(11, 600), col(m, al), 'right', 'middle');
    });
    text('1분 정렬', V.x + V.w, laneY(0) - 12, SANS(11), col(10, al), 'right');
  }

  function drawSeries(al: number, reveal = 1) {
    if (al < 0.01) return;
    const zy = chY(0);
    ctx.strokeStyle = col(6, 0.55 * al); ctx.beginPath(); ctx.moveTo(CH.x, zy); ctx.lineTo(CH.x + CH.w, zy); ctx.stroke();
    text('0%', CH.x + CH.w + 6, zy, SANS(11), col(10, al), 'left', 'middle');
    text('등락률', CH.x, CH.y - 12, SANS(11, 600), col(10, al));
    for (let m = 0; m < 3; m++) {
      ctx.strokeStyle = col(m, 0.85 * al); ctx.lineWidth = 1.5; ctx.beginPath();
      const last = Math.floor(reveal * (SLOTS - 1));
      for (let s = 0; s <= last; s++) { const x = chX(s), y = chY(series[m][s]); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.lineWidth = 1;
      if (reveal > 0.98) text(['국장', '미장', '코인'][m], CH.x + CH.w + 6, chY(series[m][SLOTS - 1]), SANS(11, 600), col(m, al), 'left', 'middle');
    }
  }

  function drawEngine(al: number, time: number, grow = 1) {
    if (al < 0.01) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    ctx.strokeStyle = col(3, (0.25 + 0.2 * pulse) * al); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(E.x, E.y, E.r * 1.25 * grow, 0, TAU); ctx.stroke();
    ctx.strokeStyle = col(3, 0.12 * al); ctx.beginPath(); ctx.arc(E.x, E.y, E.r * (1.35 + 0.12 * pulse) * grow, 0, TAU); ctx.stroke();
    ctx.font = `700 11px "Archivo", ${SANS(11)}`; ctx.fillStyle = col(3, al); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('TERDIEN', E.x, E.y + E.r * 1.25 * grow + 22);
  }

  function ring(r: number, label: string, al: number, color = 7) {
    if (al < 0.01) return;
    ctx.strokeStyle = col(color, 0.5 * al); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(D.x, D.y, r, 0, TAU); ctx.stroke(); ctx.lineWidth = 1;
    text(label, D.x, D.y - r - 10, SANS(12, 600), col(color, al), 'center');
  }

  function drawCandles(from: number, to: number, al: number) {
    const cw = Math.max(2, PC.w / CN * 0.58);
    for (let k = Math.max(0, from); k <= Math.min(CN - 1, to); k++) {
      const c = C[k], up = c.c >= c.o, x = cx(k), cc = up ? 4 : 5;
      ctx.strokeStyle = col(cc, 0.75 * al); ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, cy(c.h)); ctx.lineTo(Math.round(x) + 0.5, cy(c.l)); ctx.stroke();
      const y1 = cy(Math.max(c.o, c.c)), y2 = cy(Math.min(c.o, c.c));
      ctx.fillStyle = col(cc, (up ? 0.85 : 0.7) * al); ctx.fillRect(x - cw / 2, y1, cw, Math.max(1, y2 - y1));
    }
  }

  function strokePath(pts: number[][], u: number, color: number, al: number, glow = true) {
    if (u <= 0 || al < 0.01) return;
    const steps = 80;
    const trace = () => { ctx.beginPath(); for (let s = 0; s <= steps * u; s++) { const [x, y] = pathPt(pts, s / steps); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } };
    if (glow) { ctx.strokeStyle = col(color, 0.12 * al); ctx.lineWidth = 12; ctx.lineCap = 'round'; trace(); ctx.stroke(); }
    { // 앞으로의 시나리오: 점선 대신 끝으로 갈수록 옅어지는 선(아직 오지 않은 구간)
      const [ax, ay] = pathPt(pts, 0), [bx, by2] = pathPt(pts, 1), lg = ctx.createLinearGradient(ax, ay, bx, by2);
      lg.addColorStop(0, col(color, 0.95 * al)); lg.addColorStop(1, col(color, 0.3 * al));
      ctx.strokeStyle = lg; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; trace(); ctx.stroke(); ctx.lineWidth = 1; }
  }

  // 가격 차트 전체(TR-3 ~ TR-4): 진행 상태를 묶어서 받는다
  function drawPriceChart(st: { al: number; hist: number; live: number; paths: number; cards: number; match: number; fills: number; done: number; time: number }) {
    const { al } = st;
    if (al < 0.01) return;
    ctx.lineWidth = 1;
    for (let v = 96; v <= 114; v += 4) {
      const y = Math.round(cy(v)) + 0.5;
      ctx.strokeStyle = col(6, 0.5 * al); ctx.beginPath(); ctx.moveTo(PC.x, y); ctx.lineTo(PC.x + PC.w, y); ctx.stroke();
    }
    const histEnd = Math.floor(st.hist * (NOW - 1));
    drawCandles(0, histEnd, al);
    // 저항선
    const ry = Math.round(cy(RES)) + 0.5;
    ctx.strokeStyle = col(7, 0.34 * al); ctx.beginPath(); ctx.moveTo(PC.x, ry); ctx.lineTo(cx(NOW - 1), ry); ctx.stroke();
    if (st.hist > 0.6) text('저항선', PC.x + 4, ry - 7, SANS(11), col(7, 0.6 * al));
    // 지금 선
    const nx = cx(NOW - 0.5), na = al * sm(0.7, 1, st.hist) * (1 - 0.6 * st.done);
    ctx.strokeStyle = col(7, 0.55 * na); ctx.beginPath(); ctx.moveTo(nx, PC.y); ctx.lineTo(nx, PC.y + PC.h); ctx.stroke();
    text('현재가', nx, PC.y - 8, SANS(11, 600), col(7, na), 'center');   // 대표님 2026-10-13: '지금' → '현재가'
    // 시나리오 경로
    PATHS.forEach((p, n) => {
      const vis = n === 0 ? 1 : 1 - st.match;
      const u = clamp(st.paths * 1.25 - n * 0.12, 0, 1);
      strokePath(p.pts, eio(u), p.color, al * vis * (n === 0 ? 1 - 0.55 * st.done : 1));
      if (u > 0.97) { const e = p.pts[p.pts.length - 1]; ctx.fillStyle = col(p.color, al * vis); ctx.beginPath(); ctx.arc(cx(e[0]), cy(e[1]), 3.5, 0, TAU); ctx.fill(); }
    });
    // 카드(물결선 설명)
    if (st.cards > 0.01) PATHS.forEach((p, n) => {
      const a = clamp(st.cards * 1.6 - n * 0.3, 0, 1) * al * (1 - st.match * (n === 0 ? 0.5 : 1));
      if (a < 0.01) return;
      const e = p.pts[p.pts.length - 1], w = mobile ? 96 : 138, h = mobile ? 46 : 60;
      let x = cx(e[0]) - w - 14, y = cy(e[1]) - h / 2 + (n === 1 ? 26 : n === 2 ? 18 : -26);
      x = clamp(x, PC.x + 4, PC.x + PC.w - w); y = clamp(y, PC.y, PC.y + PC.h - h);
      const s = 0.9 + 0.1 * eout(clamp(st.cards * 1.6 - n * 0.3, 0, 1));
      ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-(x + w / 2), -(y + h / 2));
      ctx.globalAlpha = a; rrect(x, y, w, h, 8); ctx.fillStyle = '#eef2f6'; ctx.fill();
      text(p.key, x + 10, y + 18, SANS(mobile ? 12 : 14, 800), col(p.color === 10 ? 6 : p.color, 1), 'left', 'middle');
      text(p.name, x + 26, y + 18, SANS(mobile ? 10 : 12, 700), '#25303d', 'left', 'middle');
      squiggle(x + 10, y + 34, w - 30, 'rgba(37,48,61,0.35)', n + st.time * 0.8);
      if (!mobile) squiggle(x + 10, y + 46, w - 52, 'rgba(37,48,61,0.25)', n * 2 + st.time * 0.8);
      ctx.restore();
    });
    // 실시간 봉
    if (st.live > 0) {
      const last = NOW + Math.floor(st.live * (EXIT + 2 - NOW));
      drawCandles(NOW, last, al);
      const [hx, hy] = [cx(last), cy(C[Math.min(CN - 1, last)].c)];
      ctx.fillStyle = col(7, 0.9 * al); ctx.beginPath(); ctx.arc(hx, hy, 3, 0, TAU); ctx.fill();
    }
    // 시나리오 A 계획선(진입·손절·목표)
    const la = al * Math.max(st.match, st.fills) * (1 - 0.3 * st.done);
    if (la > 0.01) {
      const x0 = nx, x1 = PC.x + PC.w;
      [[E1, 3, '1차 매수'], [E2, 3, '2차 매수'], [STOP, 5, '손절가'], [TARGET, 4, '목표가']].forEach(([v, c, lab], n) => {
        const y = Math.round(cy(v as number)) + 0.5;
        ctx.strokeStyle = col(c as number, 0.42 * la); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        text(lab as string, x1 - 4, y + (n === 0 ? -7 : n === 1 ? 9 : -7), SANS(10, 600), col(c as number, la), 'right', 'middle');
      });
    }
    // 체결 점
    const fill = (k: number, v: number, lab: string, t: number, left: boolean) => {
      if (t <= 0) return;
      const a = al * eout(clamp(t, 0, 1)), x = cx(k), y = cy(v);
      ctx.fillStyle = col(3, a); ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = col(3, 0.45 * a * (1 - clamp(t - 0.2, 0, 1))); ctx.beginPath(); ctx.arc(x, y, 6 + 18 * clamp(t, 0, 1), 0, TAU); ctx.stroke();
      text(lab, x + (left ? -12 : 12), y + (left ? 0 : 14), SANS(11, 700), col(3, a), left ? 'right' : 'left', 'middle');
    };
    fill(ENTRY, E1, '1차 매수', st.fills * 2.2, true);
    fill(RETEST, E2, '2차 매수', st.fills * 2.2 - 1.2, false);
    if (st.done > 0) {
      const a = al * eout(st.done);
      const avg = (E1 + E2) / 2;
      ctx.fillStyle = col(4, 0.12 * a); ctx.fillRect(cx(ENTRY), cy(TARGET), (cx(EXIT) - cx(ENTRY)) * sm(0, 0.8, st.done), cy(avg) - cy(TARGET));
      if (st.done > 0.8) { const x = cx(EXIT), y = cy(TARGET); ctx.fillStyle = col(3, a); ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fill(); text('매도', x - 12, y, SANS(11, 700), col(3, a), 'right', 'middle'); }
    }
  }

  function arc(h1: number, h2: number, r: number, c: number, a: number, w: number) {
    let a1 = hourAng(h1), a2 = hourAng(h2); if (a2 < a1) a2 += TAU;
    ctx.strokeStyle = col(c, a); ctx.lineWidth = w; ctx.beginPath(); ctx.arc(DC.x, DC.y, r, a1, a2); ctx.stroke(); ctx.lineWidth = 1;
  }
  function drawClock(al: number, time: number, scale: number) {
    if (al < 0.01) return;
    ctx.save(); ctx.translate(DC.x, DC.y); ctx.scale(scale, scale); ctx.translate(-DC.x, -DC.y);
    const R1 = DC.r * 1.14;
    ctx.strokeStyle = col(6, al); ctx.beginPath(); ctx.arc(DC.x, DC.y, R1, 0, TAU); ctx.stroke();
    for (let h = 0; h < 24; h++) {
      const a = hourAng(h), r2 = R1 + (h % 3 === 0 ? 8 : 4);
      ctx.strokeStyle = col(7, al * (h % 3 === 0 ? 0.55 : 0.25)); ctx.beginPath();
      ctx.moveTo(DC.x + Math.cos(a) * R1, DC.y + Math.sin(a) * R1); ctx.lineTo(DC.x + Math.cos(a) * r2, DC.y + Math.sin(a) * r2); ctx.stroke();
      if (h % 6 === 0) text(String(h).padStart(2, '0'), DC.x + Math.cos(a) * (r2 + 13), DC.y + Math.sin(a) * (r2 + 13), SANS(10, 600), col(7, al * 0.55), 'center', 'middle');
    }
    const hh = (9 + time / 12 * 24) % 24;
    const on = [hh >= 9 && hh < 15.5, hh >= 22.5 || hh < 5, true];
    arc(9, 15.5, DC.r * 1.07, 0, al * (on[0] ? 0.9 : 0.35), 2.5);
    arc(22.5, 5, DC.r * 1.07, 1, al * (on[1] ? 0.9 : 0.35), 2.5);
    arc(0, 24, DC.r * 0.66, 2, al * 0.4, 1.5);
    const lab = (h: number, r: number, s: string, c: number) => { const a = hourAng(h); text(s, DC.x + Math.cos(a) * r, DC.y + Math.sin(a) * r, SANS(11, 600), col(c, al), 'center', 'middle'); };
    lab(12.25, DC.r * 1.36, '국장', 0); lab(1.75, DC.r * 1.36, '미장', 1); lab(18, DC.r * 0.5, '코인', 2);
    const a = hourAng(hh);
    ctx.strokeStyle = col(3, al); ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(DC.x + Math.cos(a) * DC.r * 0.32, DC.y + Math.sin(a) * DC.r * 0.32); ctx.lineTo(DC.x + Math.cos(a) * DC.r * 1.2, DC.y + Math.sin(a) * DC.r * 1.2); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = col(3, al); ctx.beginPath(); ctx.arc(DC.x + Math.cos(a) * DC.r * 1.2, DC.y + Math.sin(a) * DC.r * 1.2, 3, 0, TAU); ctx.fill();
    const m = Math.floor((hh % 1) * 6) * 10;
    text(`${String(Math.floor(hh)).padStart(2, '0')}:${String(m).padStart(2, '0')}`, DC.x, DC.y - 4, SANS(mobile ? 22 : 30, 700), col(7, al), 'center', 'middle');
    text(['국장', '미장', '코인'].filter((_, n) => on[n]).join(' · '), DC.x, DC.y + 20, SANS(11, 600), col(10, al), 'center', 'middle');
    ctx.restore();
  }

  // ---------------- 입자 배치: 비트별 멈춘 위치 + 전환 ----------------
  let X = 0, Y = 0, A = 0, K = 0, S = 1.6;
  function set(x: number, y: number, a: number, k: number, s = 1.6) { X = x; Y = y; A = a; K = k; S = s; }

  function rest(i: number, b: number, t: number) {
    switch (b) {
      case 0: { const [x, y] = cellPos(i); set(x, y, 0, mk[i]); return; }
      case 1: set(chX(slot[i]) + (j1[i] - 0.5) * 3, chY(series[mk[i]][slot[i]]) + (j2[i] - 0.5) * 4, 0.55 + 0.25 * Math.sin(t * 2 + i), mk[i]); return;
      case 2: { const [x, y] = enginePos(i, t); set(x, y, 0.5 + 0.5 * j1[i], i % 5 === 0 ? 3 : mk[i], i % 5 === 0 ? 2 : 1.6); return; }
      case 3: if (fail[i] === 0) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 14, 0.08, 6); else set(D.x + (discX[i] - D.x) * 0.72, D.y + (discY[i] - D.y) * 0.72, 0.75, mk[i]); return;
      case 4: if (fail[i] < 3) set(D.x + (discX[i] - D.x) * 1.3, discY[i] + 18, fail[i] === 0 ? 0.05 : 0.08, 6); else set(innerX[i], innerY[i], 0.85, mk[i]); return;
      case 5: if (fail[i] < 3) set(D.x, D.y, 0, 6); else if (fail[i] === 4) set(bandX(band[i]), bandY() - rv[i] * BH() - 4, 1, 3, 3); else set(bandX(band[i]), bandY() + 4, 0.25, 6, 1.4); return;
      case 6: if (cand[i] < 0) set(D.x, D.y, 0, 6); else set(rowX(rank[i]), rowY() - votes[i] * BLK() - 7, 1, 3, 3.6); return;
      case 7: if (cand[i] < 0) set(D.x, D.y, 0, 6); else { const [x, y] = stackPos(i); const g = grade[i]; set(x, y, i === chosen ? 0.75 + 0.25 * Math.sin(t * 5) : 1, g === 0 ? 3 : g === 1 ? 7 : 0, cellB * 0.62); } return;
      case 14: { const [x, y, h] = clockPos(i); const hh = (9 + t / 12 * 24) % 24; let dh = Math.abs(h - hh); dh = Math.min(dh, 24 - dh); const g = 1 - sm(0, 1.4, dh); set(x, y, 0.3 + 0.7 * g, mk[i], 1.6 + g * 1.2); return; }
      default: set(PC.x + PC.w / 2, PC.y + PC.h / 2, 0, 7); return;
    }
  }

  function trans(i: number, b: number, k: number, t: number) {
    const q = (lo: number, hi: number) => eio(clamp((k - lo - stg[i] * 0.15) / (hi - lo), 0, 1));
    switch (b) {
      case 1: { // 캡슐 → 레인 → 차트
        const [x0, y0] = cellPos(i), ly = laneY(mk[i]), tx = chX(slot[i]), ty = chY(series[mk[i]][slot[i]]);
        const a1 = q(0, 0.32), a2 = q(0.3, 0.66), a3 = q(0.64, 0.96);
        let x = x0, y = y0;
        if (a1 < 1) { x = lerp(x0, V.x + 6 + j1[i] * 30, a1); y = lerp(y0, ly, a1 * a1); }
        else if (a2 < 1) { x = lerp(V.x + 6 + j1[i] * 30, tx, a2); y = ly + Math.sin(a2 * Math.PI * 3 + i) * 1.5; }
        else { x = tx + (j1[i] - 0.5) * 3 * a3; y = lerp(ly, ty + (j2[i] - 0.5) * 4, a3); }
        set(x, y, 0.85, mk[i], a1 < 1 ? 2.4 : 1.8); return;
      }
      case 2: { // 차트 선이 풀려 세 줄기로 엔진에
        rest(i, 1, t); const x0 = X, y0 = Y; const [ex, ey] = enginePos(i, t);
        const u = eio(clamp((k - (slot[i] / SLOTS) * 0.35 - stg[i] * 0.1) / 0.55, 0, 1));
        const c1x = V.x + V.w * 0.36, c1y = V.y + V.h * (0.28 + mk[i] * 0.2), c2x = V.x + V.w * 0.52, iu = 1 - u;
        const x = iu * iu * iu * x0 + 3 * iu * iu * u * c1x + 3 * iu * u * u * c2x + u * u * u * ex;
        const y = iu * iu * iu * y0 + 3 * iu * iu * u * c1y + 3 * iu * u * u * c1y + u * u * u * ey;
        set(x, y, 0.8, u > 0.9 && i % 5 === 0 ? 3 : mk[i], 1.7); return;
      }
      case 3: { // 엔진이 열려 원판, 첫 고리가 좁혀진다
        const [ex, ey] = enginePos(i, t); const u = q(0, 0.5);
        let x = lerp(ex, discX[i], u), y = lerp(ey, discY[i], u), a = 0.8;
        const v = q(0.5, 0.95);
        rest(i, 3, t);
        x = lerp(x, X, v); y = lerp(y, Y, v); a = lerp(a, A, v);
        set(x, y, a, v > 0.5 ? K : mk[i]); return;
      }
      case 4: { // 품질·거래정지
        rest(i, 3, t); const x0 = X, y0 = Y, a0 = A, k0 = K; rest(i, 4, t);
        const u = q(0.15, 0.85);
        let kk = K;
        if (fail[i] === 1 && k > 0.1 && k < 0.6) kk = 8;
        set(lerp(x0, X, u), lerp(y0, Y, u), fail[i] === 1 ? lerp(a0, A, sm(0.45, 0.8, k)) : fail[i] === 2 ? lerp(a0, A, sm(0.5, 0.9, k)) : lerp(a0, A, u), u < 0.5 ? (fail[i] === 1 && k > 0.1 ? 8 : k0) : kk); return;
      }
      case 5: { // 원판 → 띠, 검색식 빔
        rest(i, 4, t); const x0 = X, y0 = Y, a0 = A;
        if (fail[i] < 3) { set(x0, y0, a0 * (1 - k), 6); return; }
        const u = q(0, 0.4), bx = bandX(band[i]), by = bandY() + 4;
        let x = lerp(x0, bx, u), y = lerp(y0, by, u), a = lerp(a0, 0.7, u), kk = mk[i], s = 1.8;
        const beam = V.x + V.w * (sm(0.45, 0.95, k) * 1.08 - 0.04);
        if (bx < beam) { const w = eout(clamp((beam - bx) / (V.w * 0.1), 0, 1)); if (fail[i] === 4) { y = lerp(by, bandY() - rv[i] * BH() - 4, w); a = 1; s = 1.8 + 1.2 * w; kk = w > 0.4 ? 3 : kk; } else { a = lerp(a, 0.25, w); s = 1.4; kk = w > 0.5 ? 6 : kk; } }
        set(x, y, a, kk, s); return;
      }
      case 6: { // 1차 후보 줄 → 투표 → 재정렬
        rest(i, 5, t); const x0 = X, y0 = Y, a0 = A;
        if (cand[i] < 0) { set(x0, y0, a0 * (1 - sm(0, 0.3, k)), 6); return; }
        const u = q(0, 0.2), r = sm(0.68, 0.98, k);
        const xo = rowX(cand[i]), xs = rowX(rank[i]), ty = rowY() - shownVotes(i, k) * BLK() - 7;
        set(lerp(x0, lerp(xo, xs, eio(r)), u), lerp(y0, ty, u), 1, 3, lerp(3, 3.6, u)); return;
      }
      case 7: { // 줄 → 가운데로 떠올라 A·B·C에 쌓인다
        if (cand[i] < 0) { set(D.x, D.y, 0, 6); return; }
        const [tx, ty] = stackPos(i), x0 = rowX(rank[i]), y0 = rowY() - votes[i] * BLK() - 7;
        const m = eio(clamp((k - 0.08 - Math.min(gRank[i], 40) / 40 * 0.4 - grade[i] * 0.04) / 0.45, 0, 1));
        const g = grade[i];
        set(lerp(x0, tx, m), lerp(y0, ty, m) - Math.sin(Math.PI * m) * V.h * 0.16, 1, m > 0.5 ? (g === 0 ? 3 : g === 1 ? 7 : 0) : mk[i], lerp(3.2, cellB * 0.62, m)); return;
      }
      case 8: { // 최종 후보 하나가 커지며 차트로
        rest(i, 7, t);
        if (i !== chosen) { set(X + (X - D.x) * 0.3 * k, Y + 30 * k, A * (1 - sm(0, 0.4, k)), K, S); return; }
        const u = eio(clamp(k / 0.5, 0, 1)), tx = cx(NOW - 1), ty = cy(P0);
        set(lerp(X, tx, u), lerp(Y, ty, u) - Math.sin(Math.PI * u) * 40, 1, 3, lerp(S, 9, Math.sin(Math.PI * u)) + 3 * (1 - u));
        if (k > 0.55) A = 1 - sm(0.55, 0.8, k);
        return;
      }
      case 14: { // 시계 속으로: 입자가 점에서 호로 퍼진다
        const [x, y] = clockPos(i), u = eio(clamp((k - 0.42 - stg[i] * 0.2) / 0.45, 0, 1));
        set(lerp(DC.x, x, u), lerp(DC.y, y, u), 0.6 * u, mk[i]); return;
      }
      default: rest(i, b, t); A = 0; return;
    }
  }

  // ---------------- 렌더 ----------------
  function render(pos: number, time: number, ptr: Ptr) {
    const last = TRADING.durations.length - 1;
    pos = clamp(pos, 0, last);
    const b = Math.floor(pos), k = pos - b;
    const tb = k > 0 ? b + 1 : b;                 // 지금 진행 중인(또는 머무는) 비트
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = `rgb(${BG.join(',')})`; ctx.fillRect(0, 0, W, H);
    const at = (beat: number) => (pos >= beat ? 1 : pos <= beat - 1 ? 0 : pos - (beat - 1));   // 비트 beat 로 들어오는 진행

    // 가구(배경 요소)
    const tIn1 = at(1);
    drawTerminal(1 - sm(0.15, 0.7, tIn1), time, 1 - 0.12 * eio(tIn1), -40 * eio(tIn1));
    drawLanes(sm(0.15, 0.32, tIn1) * (1 - sm(0.82, 1, tIn1)));
    const sA = sm(0.6, 0.85, tIn1) * (1 - sm(0, 0.35, at(2)));
    drawSeries(sA, sm(0.8, 1, tIn1));
    const eA = sm(0.4, 0.9, at(2)) * (1 - sm(0, 0.35, at(3)));
    drawEngine(eA, time, 0.6 + 0.4 * sm(0.4, 0.9, at(2)));
    // 스캔 고리
    const a3 = at(3), a4 = at(4), a5 = at(5);
    ring(lerp(D.r * 1.08, D.r * 0.72, sm(0.5, 0.95, a3)), '시총 · 거래대금 · 가격', sm(0.4, 0.55, a3) * (1 - sm(0, 0.4, a4)));
    ring(lerp(D.r * 0.82, D.r * 0.66, sm(0.1, 0.8, a4)), '데이터 품질 · 거래정지 제외', sm(0, 0.15, a4) * (1 - sm(0, 0.3, a5)), 8);
    if (a4 > 0 && a4 < 1) {  // 거래정지 × 표시
      const xa = sm(0.45, 0.6, a4) * (1 - sm(0.8, 1, a4));
      for (let i = 0; i < N; i++) if (fail[i] === 2) { const x = lerp(D.x + (discX[i] - D.x) * 0.72, D.x + (discX[i] - D.x) * 1.3, sm(0.15, 0.85, a4)), y = lerp(D.y + (discY[i] - D.y) * 0.72, discY[i] + 18, sm(0.15, 0.85, a4)); ctx.strokeStyle = col(4, xa); ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
    }
    // 검색식 띠: 거래량 막대 + 빔
    const bandA = sm(0.3, 0.5, a5) * (1 - sm(0, 0.3, at(6)));
    if (bandA > 0.01) {
      const by = bandY(), bh = BH(), grow = sm(0.3, 0.5, a5), beam = V.x + V.w * (sm(0.45, 0.95, a5) * 1.08 - 0.04);
      const thY = by - TH * bh;
      ctx.lineWidth = mobile ? 1 : 1.4;
      for (const i of alive) {
        const x = bandX(band[i]), passed = x < beam && a5 > 0.45, win = fail[i] === 4;
        ctx.strokeStyle = !passed ? col(10, 0.35 * bandA) : win ? col(3, 0.9 * bandA) : col(6, 0.5 * bandA);
        ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, by - rv[i] * bh * grow); ctx.stroke();
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = col(6, bandA); ctx.beginPath(); ctx.moveTo(V.x, by + 0.5); ctx.lineTo(V.x + V.w, by + 0.5); ctx.stroke();
      { const ta = bandA * sm(0.35, 0.5, a5); // 기준선: 은은한 빛 띠 + 가는 실선
        ctx.strokeStyle = col(3, 0.12 * ta); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(V.x, thY); ctx.lineTo(V.x + V.w, thY); ctx.stroke();
        ctx.strokeStyle = col(3, 0.7 * ta); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(V.x, thY); ctx.lineTo(V.x + V.w, thY); ctx.stroke(); }
      { const la = bandA * sm(0.35, 0.5, a5), f = SANS(mobile ? 11 : 12, 700); ctx.font = f; const tw = ctx.measureText('검색식 기준선').width;
        ctx.globalAlpha = la; rrect(V.x + V.w - tw - 16, thY - 11, tw + 16, 22, 11); ctx.fillStyle = `rgb(${BG.join(',')})`; ctx.fill(); ctx.strokeStyle = col(3, 0.8); ctx.stroke(); ctx.globalAlpha = 1;
        text('검색식 기준선', V.x + V.w - 8, thY, f, col(3, la), 'right', 'middle'); }
      text('막대 = 거래량 급증 · 지지·저항선 근접', V.x, by + 22, SANS(12, 500), col(10, bandA));
      if (a5 > 0.45 && a5 < 1) { ctx.fillStyle = col(3, 0.07); ctx.fillRect(beam - 22, by - bh - 10, 44, bh + 14); ctx.strokeStyle = col(3, 0.8); ctx.beginPath(); ctx.moveTo(beam, by - bh - 10); ctx.lineTo(beam, by + 4); ctx.stroke(); }
    }
    // 엔진 투표
    const a6 = at(6), voteA = (a6 > 0 ? 1 : 0) * (1 - sm(0, 0.3, at(7)));
    if (voteA > 0.01 && a6 > 0) {
      const ry = rowY(), blk = BLK(), bw = Math.max(3, V.w * 0.9 / cands.length * 0.64), lab = ['돌파', '눌림', 'VWAP', '구조'];
      const ix = iconFront(a6), iy = ry - 4 * blk - 34;
      const engines = [3, 9, 0, 1];
      ctx.strokeStyle = col(6, voteA); ctx.beginPath(); ctx.moveTo(V.x, ry + 0.5); ctx.lineTo(V.x + V.w, ry + 0.5); ctx.stroke();
      for (const i of cands) {
        const x = lerp(rowX(cand[i]), rowX(rank[i]), eio(sm(0.68, 0.98, a6)));
        const n = shownVotes(i, a6);
        for (let v = 0; v < n; v++) {
          const fresh = a6 < 0.64 && v === n - 1 ? clamp(1 - (iconFront(a6) - rowX(cand[i]) - (n - 1) * VOTE_GAP) / VOTE_GAP, 0, 1) : 0;
          ctx.fillStyle = col(engines[v], (0.75 + 0.25 * fresh) * voteA);
          const h = blk - 2, y = ry - (v + 1) * blk + 1;
          ctx.fillRect(x - bw / 2 - fresh * 2, y - fresh * 3, bw + fresh * 4, h);
        }
      }
      if (a6 > 0.16 && a6 < 0.66) lab.forEach((s, n) => {
        const x = ix - n * VOTE_GAP, r = mobile ? 12 : 16;
        ctx.fillStyle = col(engines[n], 0.95); ctx.beginPath(); ctx.arc(x, iy, r, 0, TAU); ctx.fill();
        text(s, x, iy, SANS(mobile ? 8 : 10, 800), 'rgba(16,20,26,1)', 'center', 'middle');
        { const vg = ctx.createLinearGradient(0, iy + r, 0, ry - 4); vg.addColorStop(0, col(engines[n], 0.45)); vg.addColorStop(1, col(engines[n], 0)); ctx.strokeStyle = vg; ctx.beginPath(); ctx.moveTo(x, iy + r); ctx.lineTo(x, ry - 4); ctx.stroke(); }
      });
      text(a6 < 0.68 ? '전문 엔진 투표 — 엔진이 지나갈 때마다 한 칸씩' : '점수 높은 순으로 정렬', V.x, ry + 22, SANS(12, 600), col(10, voteA * sm(0.05, 0.2, a6)));
    }
    // 스캔 단계 표시줄: 지금 단계만 밝게
    const stripA = sm(0, 0.3, at(3)) * (1 - sm(0, 0.3, at(8)));
    if (stripA > 0.01) {
      const steps = ['시총·거래대금', '품질·정지', '검색식', '엔진 투표', '등급'];
      const cur = clamp((k > 0 ? b + 1 : b) - 3, 0, 4);
      const sy = V.y - (mobile ? 8 : 22), f = SANS(mobile ? 10 : 13, 700);
      ctx.font = f; let x = V.x;
      steps.forEach((s, n) => {
        const w = ctx.measureText(s).width, c = n === cur ? col(3, stripA) : n < cur ? col(7, 0.55 * stripA) : col(10, 0.45 * stripA);
        text(s, x, sy, f, c);
        if (n === cur) { ctx.fillStyle = col(3, stripA); ctx.fillRect(x, sy + 7, w, 2); }
        x += w + (mobile ? 6 : 12);
        if (n < steps.length - 1) { text('›', x, sy, SANS(mobile ? 11 : 14, 500), col(10, 0.5 * stripA), 'left'); x += mobile ? 11 : 20; }
      });
    }
    // A·B·C 라벨
    const a7 = at(7), stA = sm(0.55, 0.9, a7) * (1 - sm(0, 0.3, at(8)));
    if (stA > 0.01) ['A', 'B', 'C'].forEach((g, n) => {
      const x = colX[n] + perRow * cellB / 2, cc = n === 0 ? 3 : n === 1 ? 7 : 0;
      ctx.strokeStyle = col(cc, 0.35 * stA); ctx.beginPath(); ctx.moveTo(colX[n] - 6, colBase + cellB); ctx.lineTo(colX[n] + perRow * cellB + 6, colBase + cellB); ctx.stroke();
      text(g, x, colBase + cellB + 30, SANS(mobile ? 20 : 26, 800), col(cc, stA), 'center');
    });
    if (stA > 0.01 && pos >= 6.6) {
      const [x, y] = stackPos(chosen), pulse = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.strokeStyle = col(3, stA * (0.5 + 0.5 * pulse)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 10 + 3 * pulse, 0, TAU); ctx.stroke(); ctx.lineWidth = 1;
      ctx.font = SANS(mobile ? 11 : 13, 800); const tw = ctx.measureText('최종 후보').width, ph = mobile ? 22 : 26;
      const lx = colX[0] - (mobile ? 24 : 48) - (tw + 20), ly = y - (mobile ? 34 : 50);
      ctx.strokeStyle = col(3, 0.7 * stA); ctx.beginPath(); ctx.moveTo(x - 9, y - 6); ctx.lineTo(lx + tw + 20, ly + ph / 2); ctx.stroke();
      ctx.globalAlpha = stA; rrect(lx, ly, tw + 20, ph, ph / 2); ctx.fillStyle = col(3, 1); ctx.fill(); ctx.globalAlpha = 1;
      text('최종 후보', lx + 10, ly + ph / 2, SANS(mobile ? 11 : 13, 800), `rgba(16,20,26,${stA})`, 'left', 'middle');
    }

    // 가격 차트 (TR-3 ~ TR-4), TR-5a 에서 줄어들며 점으로
    const a8 = at(8), a9 = at(9), a10 = at(10), a11 = at(11), a12 = at(12), a13 = at(13), a14 = at(14);
    if (a8 > 0) {
      const shrink = eio(sm(0, 0.45, a14));
      ctx.save();
      const ccx = PC.x + PC.w / 2, ccy = PC.y + PC.h / 2;
      const tx = lerp(ccx, DC.x, shrink), ty = lerp(ccy, DC.y, shrink) - Math.sin(Math.PI * shrink) * 60;
      ctx.translate(tx, ty); ctx.scale(1 - 0.97 * shrink, 1 - 0.97 * shrink); ctx.translate(-ccx, -ccy);
      drawPriceChart({ al: sm(0.3, 0.6, a8) * (1 - sm(0.3, 0.5, a14)), hist: sm(0.35, 1, a8), live: sm(0, 1, a11) * 0.1 + sm(0, 1, a12) * 0.25 + sm(0, 1, a13) * 0.65, paths: sm(0, 1, a9), cards: a10 * (1 - sm(0, 0.4, a11)), match: sm(0.2, 0.9, a11), fills: a12, done: a13, time });
      ctx.restore();
      if (a14 > 0.35 && a14 < 0.6) { ctx.fillStyle = col(3, 1 - sm(0.5, 0.6, a14)); ctx.beginPath(); ctx.arc(DC.x, DC.y, 5, 0, TAU); ctx.fill(); }
    }
    // 시계 (TR-5)
    if (a14 > 0.4) drawClock(sm(0.4, 0.7, a14), time, 0.2 + 0.8 * eout(sm(0.4, 1, a14)) + 0.06 * Math.sin(Math.PI * sm(0.4, 1, a14)));

    // 입자
    const pr = mobile ? 60 : 90, pr2 = pr * pr;
    for (let i = 0; i < N; i++) {
      if (k > 0) trans(i, tb, k, time); else rest(i, b, time);
      if (A < 0.03) continue;
      let x = X, y = Y, a = A;
      if (ptr.on) { const dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy; if (d2 < pr2 && d2 > 0.01) { const d = Math.sqrt(d2), f = 1 - d / pr; x += dx / d * f * f * 26; y += dy / d * f * f * 26; a = Math.min(1, a + f * 0.3); } }
      ctx.fillStyle = col(K, a); ctx.fillRect(x - S / 2, y - S / 2, S, S);
    }
    // 스캔 수치는 원리 표시용 최소한만(남은 점의 양으로 보여준다)
    void counts;
  }

  resize();
  return { resize, render, beats: TRADING.durations.length };
}
