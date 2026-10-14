// 휴대폰 — 실제 비행시간 앱(orca/time_count, v0.7) 화면을 같은 배치·색·글꼴로 다시 그린다(가상 1080×2400 좌표 = 실제 캡처 화소).
// 글꼴: 숫자·영문 = B612(앱과 같은 파일), 한글 = Pretendard — 앱의 ChainFont 와 같은 대체 순서.
// 화면: 기록(대기 → 지상·엔진 ON → 비행 중) · 비행 지도(다음 지점·방향·남은 시간·도착) · 저장됨 시트 · 아카이브 상세.
// 시각·거리·주간/야간 = 장면 시각표(route.json)에서 계산 — 지형 위 헬기 위치와 같은 값. 지점 이름은 가상.
import type { RouteData } from './assets';

const C = {
  bg: '#0d1013', text: '#e9ecef', muted: '#a7b0b9', muted2: '#7e8790', line: '#2a323b', panel: '#1d242b', nav: '#111519', navLine: '#191e24',
  mint: '#36cfc0', mintText: '#04201d', amber: '#c08518', day: '#b97e14', night: '#6a82f0', red: '#ee7a6c', green: '#3fd28f', instr: '#b48cf0',
  map: '#1f2020', mapWater: '#2f323b', mapBuilt: '#2b2b2b', mapCrop: '#232323', mapForest: '#1e211f',
};
const SANS = (px: number, w = 500) => `${w} ${px}px "Pretendard Variable", Pretendard, system-ui, sans-serif`;
const NUM = (px: number, w = 400) => `${w} ${px}px B612, "Pretendard Variable", Pretendard, sans-serif`;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pad2 = (n: number) => String(Math.floor(n)).padStart(2, '0');
const hm = (min: number) => `${pad2(Math.floor(min / 60))}:${pad2(Math.floor(min % 60))}`;          // 분 → HH:MM
const clock = (m: number, sec = true) => { const s = Math.floor((17 * 60 + m) * 60); const h = Math.floor(s / 3600) % 24, mm = Math.floor((s % 3600) / 60), ss = s % 60; return sec ? `${pad2(h)}:${pad2(mm)}:${pad2(ss)}` : `${pad2(h)}:${pad2(mm)}`; };

/** 앱 계획의 지점(장주 점은 빼고, 능선 헬기장은 마지막 접지 자리로 한 번) + 앱식 ID(HB 기지 · HP 헬기장 · CP 체크포인트). */
export type PlanWp = { id: string; name: string; x: number; z: number; i: number };
let PLAN_CACHE: PlanWp[] | null = null;
export function planOf(R: RouteData): PlanWp[] {
  if (PLAN_CACHE) return PLAN_CACHE;
  const out: PlanWp[] = []; let cp = 0;
  for (const w of R.waypoints) {
    if (w.name.startsWith('장주')) continue;
    if (w.name === '능선 헬기장') { const ex = out.find((o) => o.name === w.name); if (ex) { ex.i = w.i; continue; } out.push({ id: 'HP01', name: w.name, x: w.x, z: w.z, i: w.i }); continue; }
    out.push({ id: w.name === '기지' ? 'HB00' : `CP${String(++cp).padStart(2, '0')}`, name: w.name, x: w.x, z: w.z, i: w.i });
  }
  PLAN_CACHE = out; return out;
}
export const SAVED = [   // 저장 포인트(지도 ▲) — 가상
  { id: 'HB00', name: '기지 헬기장', kind: 'H' },
  { id: 'HP01', name: '능선 헬기장', kind: 'H' },
  { id: 'HP02', name: '골짜기 헬기장', kind: 'H', x: 2600, z: 5400 },
  { id: 'PK01', name: '큰봉', kind: 'M' },
];

export function phoneLayout(W: number, H: number) {
  const sh = H * 0.80, sw = sh * (1080 / 2400), bez = sh * 0.0105;
  const bw = sw + bez * 2, bh = sh + bez * 2;
  const bx = W - bw - W * 0.072, by = (H - bh) / 2 + H * 0.004;
  return { bx, by, bw, bh, sx: bx + bez, sy: by + bez, sw, sh, k: sw / 1080 };
}

// ---------- 앱 상태(장면 시각에서)
export interface AppState {
  view: 'record' | 'map' | 'saved' | 'archive'; mode: 'idle' | 'ground' | 'flight' | 'landed' | 'stopped';
  m: number; total: number; real: number; day: number; night: number; instr: number; instrOn: boolean; km: number; approaches: number; landings: number;
  press: { which: string; k: number } | null; nightNow: boolean;
}

export function appState(pos: number, m: number, R: RouteData, sKm: number): AppState {
  const T = R.times;
  const engineOn = m >= T.start && m < T.stop;
  const stopped = m >= T.stop;
  const tEnd = Math.min(m, T.stop);
  const total = m >= T.start ? tEnd - T.start : 0;
  const onRidge = m >= T.train_touch && m < T.train_lift;
  let real = 0;
  if (m >= T.takeoff) {
    real = Math.min(m, T.land) - T.takeoff;
    if (m > T.train_touch) real -= Math.min(m, T.train_lift) - T.train_touch;
  }
  const day = m >= T.start ? Math.min(tEnd, T.sunset) - T.start : 0;
  const night = m >= T.sunset && m >= T.start ? tEnd - T.sunset : 0;
  const instr = m > T.instr_on ? Math.min(m, T.instr_off) - T.instr_on : 0;
  const tgo = ((T as unknown as { tgo?: number[] }).tgo ?? []);
  const approaches = tgo.filter((x) => m >= x).length + (m >= T.train_touch ? 1 : 0) + (m >= T.land ? 1 : 0);
  const landings = approaches;            // 장주 접지도 착륙 버튼을 누른다(접지 횟수 = 착륙)
  let mode: AppState['mode'] = 'idle';
  if (engineOn) mode = m < T.takeoff ? 'ground' : onRidge || m >= T.land ? 'landed' : 'flight';
  if (stopped) mode = 'stopped';
  // 화면: 기록 → (이륙 뒤) 지도 → 능선 착륙·일몰 = 기록 → 주변 지점 = 지도 → 착륙 = 기록 → 저장됨 → 아카이브
  let view: AppState['view'] = 'record';
  if (pos >= 2.25 && pos < 4.72) view = 'map';
  if (pos >= 5.72 && pos < 6.72) view = 'map';
  if (pos >= 7.32) view = 'saved';
  if (pos >= 7.78) view = 'archive';
  // 누르는 순간(물결): 시동·이륙·착륙·시동종료
  const presses: [string, number][] = [['start', T.start], ['takeoff', T.takeoff], ['land', T.train_touch], ['takeoff', T.train_lift], ['land', T.land], ['stop', T.stop], ['instr', T.instr_on]];
  let press: AppState['press'] = null;
  for (const [w, tm] of presses) { const d = (m - tm) * 60; if (d > -0.4 && d < 1.6) press = { which: w, k: clamp((d + 0.4) / 2.0, 0, 1) }; }
  return { view, mode, m, total, real: Math.max(0, real), day: Math.max(0, day), night: Math.max(0, night), instr: Math.max(0, instr), instrOn: m > T.instr_on && m < T.instr_off, km: sKm, approaches, landings, press, nightNow: m >= T.sunset };
}

// ---------- 그리기 도우미
type G = CanvasRenderingContext2D;
function rr(g: G, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function text(g: G, s: string, x: number, y: number, font: string, col: string, align: CanvasTextAlign = 'left', base: CanvasTextBaseline = 'alphabetic', ls = 0) {
  g.font = font; g.fillStyle = col; g.textAlign = align; g.textBaseline = base;
  if (ls) { (g as unknown as { letterSpacing: string }).letterSpacing = `${ls}px`; }
  g.fillText(s, x, y);
  if (ls) (g as unknown as { letterSpacing: string }).letterSpacing = '0px';
  return g.measureText(s).width;
}

function statusBar(g: G, m: number) {
  text(g, clock(m, false).replace(/^0/, ''), 79, 82, NUM(40, 400), '#e8e8e8');
  // 오른쪽 아이콘: 위치 · 와이파이 · 신호 · 배터리
  g.strokeStyle = '#e8e8e8'; g.fillStyle = '#e8e8e8'; g.lineWidth = 4;
  g.beginPath(); g.arc(852, 60, 11, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(852, 86); g.closePath(); g.stroke();
  g.beginPath(); g.arc(852, 60, 3.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(888, 54); g.lineTo(926, 54); g.lineTo(907, 82); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(938, 84); g.lineTo(966, 84); g.lineTo(966, 52); g.closePath(); g.fill();
  rr(g, 984, 50, 17, 36, 3); g.fill(); rr(g, 988, 45, 9, 6, 1); g.fill();
}

function navBar(g: G, active: number) {
  g.fillStyle = C.nav; g.fillRect(0, 2160, 1080, 240);
  g.fillStyle = C.navLine; g.fillRect(0, 2158, 1080, 3);
  const labels = ['계획', '기록', '아카이브', '통계', '자격', '설정'];
  labels.forEach((lab, i) => {
    const cx = 90 + i * 180, on = i === active, col = on ? C.mint : C.muted;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 4.5; g.lineCap = 'round'; g.lineJoin = 'round';
    const y = 2214;
    if (i === 0) { g.beginPath(); g.moveTo(cx - 20, y + 18); g.lineTo(cx + 20, y - 18); g.stroke(); [-20, 0, 20].forEach((d, j) => { g.beginPath(); g.arc(cx + d, y - d * 0.9 + (j === 1 ? 0 : 0), 6, 0, Math.PI * 2); g.fillStyle = C.nav; g.fill(); g.stroke(); }); }
    if (i === 1) { g.beginPath(); g.moveTo(cx - 20, y - 2); g.lineTo(cx, y - 20); g.lineTo(cx + 20, y - 2); g.lineTo(cx + 20, y + 20); g.lineTo(cx - 20, y + 20); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(cx - 6, y + 20); g.lineTo(cx - 6, y + 6); g.lineTo(cx + 6, y + 6); g.lineTo(cx + 6, y + 20); g.stroke(); }
    if (i === 2) { rr(g, cx - 21, y - 18, 42, 12, 2); g.stroke(); rr(g, cx - 18, y - 6, 36, 26, 2); g.stroke(); g.beginPath(); g.moveTo(cx - 7, y + 4); g.lineTo(cx + 7, y + 4); g.stroke(); }
    if (i === 3) { [[-14, 8], [0, -16], [14, -2]].forEach(([dx, top]) => { g.beginPath(); g.moveTo(cx + dx, y + 20); g.lineTo(cx + dx, y + top); g.stroke(); }); }
    if (i === 4) { g.beginPath(); g.moveTo(cx, y - 21); g.lineTo(cx + 18, y - 14); g.lineTo(cx + 18, y + 2); g.quadraticCurveTo(cx + 16, y + 16, cx, y + 22); g.quadraticCurveTo(cx - 16, y + 16, cx - 18, y + 2); g.lineTo(cx - 18, y - 14); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(cx - 8, y); g.lineTo(cx - 2, y + 6); g.lineTo(cx + 9, y - 6); g.stroke(); }
    if (i === 5) { g.beginPath(); g.arc(cx, y, 8, 0, Math.PI * 2); g.stroke(); for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(t) * 13, y + Math.sin(t) * 13); g.lineTo(cx + Math.cos(t) * 20, y + Math.sin(t) * 20); g.stroke(); } }
    text(g, lab, cx, 2290, SANS(34, on ? 600 : 500), col, 'center');
  });
  g.fillStyle = '#eceded'; rr(g, 400, 2362, 280, 10, 5); g.fill();
}

function ripple(g: G, cx: number, cy: number, k: number, w: number) {
  if (k <= 0 || k >= 1) return;
  g.save(); g.globalAlpha = (1 - k) * 0.55; g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(cx, cy, 30 + k * w, 0, Math.PI * 2); g.fill(); g.restore();
}

// ---------- 기록 화면
function drawRecord(g: G, S: AppState, R: RouteData) {
  g.fillStyle = C.bg; g.fillRect(0, 0, 1080, 2400);
  statusBar(g, S.m);
  text(g, `${R.date.slice(5).replace('-', '.')} (${R.weekday})`, 46, 262, SANS(60, 700), C.text);
  text(g, clock(S.m), 326, 262, NUM(48, 400), C.muted2, 'left', 'alphabetic', 4);
  g.lineWidth = 3.5; g.strokeStyle = '#353e47';
  rr(g, 623, 170, 257, 130, 36); g.stroke(); text(g, 'SFTS 입력', 751, 251, SANS(40, 700), C.text, 'center');
  g.beginPath(); g.arc(969, 235, 64, 0, Math.PI * 2); g.stroke(); text(g, '?', 969, 252, SANS(46, 700), C.text, 'center');
  // 날씨 줄(해/달 + 기온)
  const nightIcon = S.nightNow;
  g.strokeStyle = C.muted; g.lineWidth = 4;
  if (nightIcon) { g.beginPath(); g.arc(70, 357, 20, Math.PI * 0.35, Math.PI * 1.65, false); g.arc(80, 350, 15, Math.PI * 1.45, Math.PI * 0.55, true); g.stroke(); }
  else { g.beginPath(); g.arc(70, 356, 11, 0, Math.PI * 2); g.stroke(); for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2; g.beginPath(); g.moveTo(70 + Math.cos(t) * 17, 356 + Math.sin(t) * 17); g.lineTo(70 + Math.cos(t) * 24, 356 + Math.sin(t) * 24); g.stroke(); } }
  text(g, `${nightIcon ? 9 : 12}°`, 116, 372, NUM(42, 400), C.text);
  // 계획 줄
  g.strokeStyle = C.mint; g.lineWidth = 4.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(56, 506); g.lineTo(90, 472); g.stroke(); [[56, 506], [73, 489], [90, 472]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fillStyle = C.bg; g.fill(); g.stroke(); });
  text(g, '오후 순찰 10.13', 116, 474, SANS(44, 700), C.text);
  text(g, `HB00 → HB00 · ${(R.length_m / 1852).toFixed(1)} NM`, 116, 541, SANS(38, 500), C.muted2);
  g.strokeStyle = C.muted; g.lineWidth = 4; g.beginPath(); g.moveTo(832, 480); g.lineTo(848, 496); g.lineTo(864, 480); g.stroke();
  g.beginPath(); g.arc(970, 488, 32, 0, Math.PI * 2); g.stroke(); text(g, 'i', 970, 505, SANS(40, 600), C.muted, 'center');
  g.fillStyle = C.line; g.fillRect(44, 573, 990, 3);
  // 상태 줄
  const st = S.mode === 'idle' || S.mode === 'stopped' ? ['대기 중', '#a0a7ae'] : S.mode === 'flight' ? ['비행 중', C.green] : ['지상 · 엔진 ON', C.amber];
  g.fillStyle = st[1]; g.beginPath(); g.arc(64, 681, 14, 0, Math.PI * 2); g.fill();
  text(g, st[0], 108, 703, SANS(60, 700), C.text);
  const wR = text(g, `${S.landings}회`, 1026, 703, SANS(48, 700), C.text, 'right');
  text(g, '오늘 착륙', 1026 - wR - 22, 703, SANS(40, 500), C.muted, 'right');
  if (S.instrOn) { g.fillStyle = 'rgba(180,140,240,.16)'; rr(g, 520, 652, 210, 62, 31); g.fill(); text(g, '계기비행 중', 625, 694, SANS(34, 700), C.instr, 'center'); }
  // 큰 시간
  const running = S.mode !== 'idle' && S.mode !== 'stopped';
  text(g, running ? `전체 비행시간 · 시동 ${clock(R.times.start)}` : '오늘 비행시간', 50, 811, SANS(38, 500), C.muted);
  const totS = S.total * 60;
  const big = `${pad2(totS / 3600)}:${pad2((totS % 3600) / 60)}`;
  const wb = text(g, big, 46, 960, NUM(150, 700), C.text, 'left', 'alphabetic', 2);
  if (running) text(g, `:${pad2(totS % 60)}`, 46 + wb + 8, 960, NUM(60, 400), C.muted2);
  // 6칸
  const cells: [string, string, string | null, string?][] = [
    ['실 비행시간', hm(S.real), null], ['주간', hm(S.day), C.day], ['야간', hm(S.night), C.night],
    ['계기비행', hm(S.instr), null], ['거리', S.mode === 'idle' && S.km <= 0 ? '—' : S.km.toFixed(1), null, S.mode === 'idle' && S.km <= 0 ? '' : 'km'], ['접근', String(S.approaches), null, '회'],
  ];
  cells.forEach(([lab, val, sq, unit], i) => {
    const x = [52, 388, 726][i % 3], y = i < 3 ? 1056 : 1224;
    let lx = x;
    if (sq) { g.fillStyle = sq; rr(g, x, y - 26, 18, 18, 3); g.fill(); lx += 34; }
    const liveNight = (lab === '야간' && S.nightNow && running) || (lab === '주간' && !S.nightNow && running);
    text(g, lab, lx, y, SANS(37, 500), liveNight ? C.text : C.muted);
    const w = text(g, val, x, y + 76, NUM(62, 400), C.text, 'left', 'alphabetic', 3);
    if (unit) text(g, unit, x + w + 10, y + 76, SANS(36, 500), C.muted);
  });
  g.fillStyle = C.line; g.fillRect(44, 1367, 990, 3);
  // 아래 고정 버튼
  if (S.mode === 'idle' || S.mode === 'stopped') {
    g.fillStyle = C.line; g.fillRect(44, 1529, 990, 3);
    text(g, '오늘', 50, 1652, SANS(40, 500), C.muted);
    text(g, S.mode === 'stopped' ? `회차 1 · 비행 1` : '비행 기록 없음', 158, 1652, SANS(44, 700), C.text);
    text(g, '아카이브 ›', 1016, 1652, SANS(42, 600), C.mint, 'right');
    g.fillStyle = C.line; g.fillRect(0, 1913, 1080, 3);
    g.fillStyle = C.mint; rr(g, 44, 1948, 992, 174, 18); g.fill();
    text(g, '시동', 540, 2062, SANS(76, 700), C.mintText, 'center');
    if (S.press?.which === 'start') ripple(g, 540, 2035, S.press.k, 520);
    return;
  }
  g.fillStyle = C.line; g.fillRect(0, 1383, 1080, 3);
  const flying = S.mode === 'flight';
  g.fillStyle = C.mint; rr(g, 44, 1418, 992, 176, 18); g.fill();
  text(g, flying ? '착륙' : '이륙', 540, 1514, SANS(74, 700), C.mintText, 'center');
  if (S.mode === 'landed') text(g, clock(R.times.takeoff), 540, 1574, NUM(40, 400), C.mintText, 'center', 'alphabetic', 4);
  g.fillStyle = C.panel; g.strokeStyle = C.line; g.lineWidth = 3;
  rr(g, 44, 1618, 484, 163, 14); g.fill(); g.stroke();
  rr(g, 551, 1618, 485, 163, 14); g.fill(); g.stroke();
  text(g, '체크포인트', 286, 1690, SANS(46, 700), C.text, 'center');
  text(g, S.instrOn ? '계기 종료' : '계기 시작', 793, 1690, SANS(46, 700), S.instrOn ? C.instr : C.text, 'center');
  text(g, hm(S.instr), 793, 1752, NUM(40, 400), C.muted, 'center', 'alphabetic', 4);
  if (flying) { g.strokeStyle = '#4a535c'; g.lineWidth = 4; rr(g, 44, 1806, 992, 152, 18); g.stroke(); text(g, '임무전환', 540, 1900, SANS(50, 700), C.muted, 'center'); }
  else { g.strokeStyle = C.red; g.lineWidth = 4.5; rr(g, 44, 1806, 992, 152, 18); g.stroke(); text(g, '시동종료', 540, 1872, SANS(50, 700), C.red, 'center'); }
  if (S.press?.which === 'takeoff' || S.press?.which === 'land') ripple(g, 540, 1500, S.press.k, 520);
  if (S.press?.which === 'stop') ripple(g, 540, 1880, S.press.k, 520);
  if (S.press?.which === 'instr') ripple(g, 793, 1700, S.press.k, 260);
}

// ---------- 비행 지도
export interface MapCtx { img: HTMLCanvasElement; x0: number; z0: number; mpp: number }
export function buildMapImage(lc: Uint8Array, w: number, h: number, x0: number, z0: number, mpp: number): MapCtx {   // lc = 덮개 번호 0..7
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!;
  const im = g.createImageData(w, h);
  const hex = (s: string) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const pal = [C.map, C.mapForest, C.map, C.mapCrop, C.mapBuilt, C.mapCrop, C.mapWater, C.mapWater].map(hex);
  for (let i = 0; i < w * h; i++) {
    const cls = lc[i];
    const c = pal[Math.min(7, cls)] || pal[0];
    im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return { img: cv, x0, z0, mpp };
}

function heliIcon(g: G, x: number, y: number, headDeg: number, s: number) {
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(54,207,192,.22)'; g.strokeStyle = 'rgba(54,207,192,.9)'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 62 * s, 0, Math.PI * 2); g.fill(); g.stroke();
  g.rotate((headDeg * Math.PI) / 180);
  g.fillStyle = '#f4f6f8'; g.strokeStyle = '#0d1013'; g.lineWidth = 2;
  // 위에서 본 H225: 동체·꼬리·수평안정판(좌현)·꼬리로터
  g.beginPath(); g.ellipse(0, -8 * s, 13 * s, 34 * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillRect(-4 * s, 20 * s, 8 * s, 46 * s); g.fillRect(-20 * s, 58 * s, 16 * s, 6 * s);
  g.strokeStyle = '#f4f6f8'; g.lineWidth = 3 * s;
  for (let k = 0; k < 5; k++) { const t = (k / 5) * Math.PI * 2 + 0.3; g.beginPath(); g.moveTo(0, -10 * s); g.lineTo(Math.cos(t) * 56 * s, -10 * s + Math.sin(t) * 56 * s); g.stroke(); }
  g.restore();
}

function drawMap(g: G, S: AppState, R: RouteData, MC: MapCtx, heli: { x: number; z: number; head: number; kt: number; i: number; lat: number; lon: number }, nearby: number) {
  g.fillStyle = C.map; g.fillRect(0, 0, 1080, 2400);
  // 지도: 북쪽 위, 헬기를 (540, 900)에, 1 화소 = 11 m
  const MPP = 11, cx = 540, cy = 900;
  const toS = (x: number, z: number) => [cx + (x - heli.x) / MPP, cy + (z - heli.z) / MPP];
  g.save(); g.beginPath(); g.rect(0, 0, 1080, 2160); g.clip();
  const s = MC.mpp / MPP;
  g.imageSmoothingEnabled = true;
  g.drawImage(MC.img, cx + (MC.x0 - heli.x) / MPP, cy + (MC.z0 - heli.z) / MPP, MC.img.width * s, MC.img.height * s);
  // 계획 경로(청록 실선 = 지난 다리·현재 다리, 점선 = 앞 다리)
  const W = planOf(R), P = R.path;
  const cur = W.findIndex((w) => w.i > heli.i);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let k = 0; k < W.length - 1; k++) {
    const [ax, ay] = toS(W[k].x, W[k].z), [bx, by] = toS(W[k + 1].x, W[k + 1].z);
    g.strokeStyle = C.mint; g.lineWidth = k + 1 === cur ? 10 : 7;
    g.setLineDash(k + 1 > cur ? [26, 22] : []); g.globalAlpha = k + 1 < cur ? 0.55 : 1;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  g.setLineDash([]); g.globalAlpha = 1;
  // 비행 궤적(실제 지나온 GPS 선, 흰색 가늘게)
  g.strokeStyle = 'rgba(240,244,248,.75)'; g.lineWidth = 4; g.beginPath();
  for (let k = 0; k <= Math.floor(heli.i); k += 3) { const [x, y] = toS(P.x[k], P.z[k]); if (k) g.lineTo(x, y); else g.moveTo(x, y); }
  g.lineTo(cx, cy); g.stroke();
  // 경로 지점
  W.forEach((w, k) => {
    if (k === W.length - 1) return;
    const [x, y] = toS(w.x, w.z);
    g.fillStyle = '#0b1116'; g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.strokeStyle = k === cur ? C.mint : '#f0f2f4'; g.stroke();
    if (nearby > 0.01 && (w.id === 'HB00' || w.id === 'HP01')) return;   // 주변 지점 표(▲ + 이름)가 같은 자리에 선다
    text(g, w.id, x + 30, y + 14, NUM(36, 700), '#f0f2f4');
  });
  // 저장 포인트(주변 지점) — ▲ + 이름
  if (nearby > 0.01) {
    g.globalAlpha = nearby;
    const pts = [
      { ...SAVED[0], x: W[0].x, z: W[0].z }, { ...SAVED[1], x: W.find((w) => w.id === 'HP01')!.x, z: W.find((w) => w.id === 'HP01')!.z }, { ...SAVED[2] }, { ...SAVED[3], x: R.peak.x, z: R.peak.z },
    ];
    const sel = pts[0];
    const [sx, sy] = toS(sel.x!, sel.z!);
    g.strokeStyle = C.mint; g.lineWidth = 7; g.setLineDash([18, 16]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(sx, sy); g.stroke(); g.setLineDash([]);
    pts.forEach((p) => {
      const [x, y] = toS(p.x!, p.z!);
      g.fillStyle = p === sel ? C.mint : '#e9ecef'; g.strokeStyle = '#0b1116'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 21, y + 13); g.lineTo(x - 21, y + 13); g.closePath(); g.fill(); g.stroke();
      text(g, p.id, x + 28, y + 2, NUM(34, 700), p === sel ? C.mint : '#e9ecef');
      text(g, p.name, x + 28, y + 42, SANS(32, 500), '#c5ccd3');
    });
    g.globalAlpha = 1;
  }
  heliIcon(g, cx, cy, heli.head, 1);
  g.restore();
  // 위 판
  g.fillStyle = 'rgba(13,16,19,.94)'; g.fillRect(32, 157, 1014, 238);
  text(g, '비행중', 67, 239, SANS(46, 700), C.mint);
  text(g, 'GPS 정상 · ±5m', 210, 237, SANS(40, 500), C.text);
  const totS = S.total * 60;
  const ws = text(g, `:${pad2(totS % 60)}`, 1012, 240, NUM(44, 400), C.text, 'right');
  text(g, `${pad2(totS / 3600)}:${pad2((totS % 3600) / 60)}`, 1012 - ws - 4, 240, NUM(78, 700), C.text, 'right', 'alphabetic', 2);
  const dm = (v: number, w: number) => { const d = Math.floor(Math.abs(v)), mm = (Math.abs(v) - d) * 60; return `${String(d).padStart(w, '0')}${mm.toFixed(2).padStart(5, '0')}`; };
  text(g, `N${dm(heli.lat, 2)}E${dm(heli.lon, 3)}`, 66, 305, NUM(40, 400), C.text, 'left', 'alphabetic', 4);
  text(g, clock(S.m, false), 1012, 305, NUM(46, 400), C.text, 'right', 'alphabetic', 3);
  text(g, `맑음 ${S.nightNow ? 9 : 11}° · 바람 270°/6kt`, 66, 362, SANS(40, 500), C.text);
  text(g, '예보 17:00 · 수신 9분 전', 1012, 360, SANS(36, 500), C.muted, 'right');
  // 아래 판: 다음 지점(주변 지점 비트에서는 선택 지점 방향·거리)
  g.fillStyle = 'rgba(13,16,19,.95)'; rr(g, 32, 1578, 1014, 544, 10); g.fill(); g.strokeStyle = '#22282e'; g.lineWidth = 3; g.stroke();
  const P_ = R.path;
  const MAGVAR = 8.9;      // 자편차(서편) → 자방위 = 진방위 + 8.9
  const bearing = (x: number, z: number) => ((Math.atan2(x - heli.x, -(z - heli.z)) * 180) / Math.PI + 360 + MAGVAR) % 360;
  if (nearby > 0.5) {
    const sel = W[0];
    const dNM = Math.hypot(sel.x - heli.x, sel.z - heli.z) / 1852;
    text(g, '방향', 72, 1650, SANS(40, 500), C.muted); text(g, '거리', 560, 1650, SANS(40, 500), C.muted);
    const wb2 = text(g, String(Math.round(bearing(sel.x, sel.z))).padStart(3, '0'), 66, 1790, NUM(108, 700), C.text, 'left', 'alphabetic', 4);
    text(g, '°M', 66 + wb2 + 6, 1790, NUM(70, 700), C.text);
    const wd = text(g, dNM.toFixed(1), 556, 1790, NUM(108, 700), C.text, 'left', 'alphabetic', 4);
    text(g, 'NM', 556 + wd + 22, 1790, NUM(70, 700), C.text);
    text(g, 'HB00', 72, 1906, NUM(46, 400), C.mint, 'left', 'alphabetic', 4);
    text(g, '기지 헬기장', 250, 1906, SANS(42, 500), C.text);
    g.fillStyle = C.mint; rr(g, 690, 1852, 310, 92, 14); g.fill(); text(g, '직행', 845, 1914, SANS(42, 700), C.mintText, 'center');
    const eta = S.m + (dNM * 1852) / Math.max(25, heli.kt * 0.5144) / 60;
    text(g, `HB00 도착 ${clock(eta, false)}`, 72, 2072, NUM(40, 400), C.text, 'left', 'alphabetic', 4);
    return;
  }
  const nx = Math.max(1, cur), next = W[Math.min(nx, W.length - 1)];
  const dNext = Math.hypot(next.x - heli.x, next.z - heli.z);
  let remain = dNext; for (let k = nx; k < W.length - 1; k++) remain += Math.hypot(W[k + 1].x - W[k].x, W[k + 1].z - W[k].z);
  const gs = Math.max(30, heli.kt) * 0.5144;
  text(g, '다음 지점', 72, 1645, SANS(40, 500), C.muted);
  const wid = text(g, next.id, 66, 1735, NUM(74, 700), C.text, 'left', 'alphabetic', 4);
  text(g, next.name, 66 + wid + 26, 1733, SANS(42, 500), C.text);
  const wnm = text(g, 'NM', 1008, 1733, NUM(42, 400), C.text, 'right');
  text(g, (dNext / 1852).toFixed(1), 1008 - wnm - 22, 1735, NUM(96, 700), C.text, 'right', 'alphabetic', 4);
  [['방향', 72], ['남은 시간', 300], ['도착', 528], ['전체 남음', 786]].forEach(([l, x]) => text(g, l as string, x as number, 1795, SANS(38, 500), C.muted));
  const wb = text(g, String(Math.round(bearing(next.x, next.z))).padStart(3, '0'), 66, 1868, NUM(62, 700), C.text, 'left', 'alphabetic', 3);
  text(g, '°M', 66 + wb + 4, 1866, NUM(34, 400), C.text);
  text(g, `${Math.max(1, Math.round(dNext / gs / 60))}분`, 300, 1868, SANS(58, 700), C.text);
  text(g, clock(S.m + dNext / gs / 60, false), 528, 1868, NUM(62, 400), C.text, 'left', 'alphabetic', 3);
  const wr = text(g, (remain / 1852).toFixed(1), 780, 1868, NUM(62, 400), C.text, 'left', 'alphabetic', 3);
  text(g, 'NM', 780 + wr + 4, 1866, NUM(34, 400), C.text);
  // 경로 칩
  let x = 72; const y = 1922;
  const chips = [-1, nx - 1, nx, nx + 1].filter((k) => k < W.length - 1);
  chips.forEach((k, j) => {
    if (k < 0) { x += text(g, '출발', x + 24, y + 70, SANS(40, 500), C.muted) + 48; }
    else {
      const on = k === nx, label = W[k].id;
      g.font = NUM(42, 400); const w = g.measureText(label).width + 56;
      g.fillStyle = on ? C.mint : '#1d242b'; rr(g, x, y + 8, w, 104, 10); g.fill();
      text(g, label, x + w / 2, y + 76, NUM(42, 400), on ? C.mintText : C.text, 'center', 'alphabetic', 3);
      x += w + 18;
    }
    if (j < chips.length - 1) { x += text(g, '›', x + 4, y + 72, SANS(40, 500), C.muted) + 22; }
  });
  const fin = S.m + remain / gs / 60;
  text(g, `HB00 도착 ${clock(fin, false)}`, 72, 2086, NUM(40, 400), C.text, 'left', 'alphabetic', 4);
}

// ---------- 저장됨 시트
function drawSaved(g: G, S: AppState, R: RouteData, k: number) {
  g.fillStyle = `rgba(0,0,0,${0.55 * k})`; g.fillRect(0, 0, 1080, 2160);
  const y0 = 1030 + (1 - k) * 1100;
  g.fillStyle = '#181d22'; rr(g, 0, y0, 1080, 1400, 48); g.fill();
  g.fillStyle = '#3a434c'; rr(g, 474, y0 + 33, 134, 10, 5); g.fill();
  g.fillStyle = C.mint; rr(g, 55, y0 + 90, 226, 100, 50); g.fill();
  text(g, '✓ 저장됨', 168, y0 + 158, SANS(46, 700), C.mintText, 'center');
  text(g, `${clock(R.times.start, false)}–${clock(R.times.stop, false)}`, 1024, y0 + 160, NUM(46, 400), C.muted, 'right', 'alphabetic', 4);
  text(g, '전체 비행시간', 55, y0 + 272, SANS(40, 500), C.muted);
  const tot = (R.times.stop - R.times.start) * 60;
  text(g, `${pad2(tot / 3600)}:${pad2((tot % 3600) / 60)}`, 50, y0 + 430, NUM(140, 700), C.text, 'left', 'alphabetic', 2);
  const real = (R.times.land - R.times.takeoff) - (R.times.train_lift - R.times.train_touch);
  const nLand = (((R.times as unknown as { tgo?: number[] }).tgo ?? []).length) + 2;
  const grid: [string, string, string?][] = [['실 비행시간', hm(real)], ['거리', (R.length_m / 1000).toFixed(1), 'km'], ['착륙', String(nLand), '회'], ['야간', hm(R.times.stop - R.times.sunset)], ['계기', hm(R.times.instr_off - R.times.instr_on)]];
  grid.forEach(([l, v, u], i) => {
    const x = [55, 378, 700][i % 3], y = y0 + (i < 3 ? 533 : 708);
    text(g, l, x, y, SANS(40, 500), C.muted);
    const w = text(g, v, x, y + 70, NUM(64, 400), C.text, 'left', 'alphabetic', 3);
    if (u) text(g, u, x + w + 10, y + 70, SANS(38, 500), C.muted);
  });
  g.strokeStyle = '#353e47'; g.lineWidth = 4; rr(g, 55, y0 + 854, 469, 164, 40); g.stroke();
  text(g, '상세 보기', 290, y0 + 956, SANS(48, 700), C.text, 'center');
  g.fillStyle = C.mint; rr(g, 554, y0 + 854, 470, 164, 40); g.fill();
  text(g, '확인', 789, y0 + 956, SANS(48, 700), C.mintText, 'center');
  g.fillStyle = '#2a323b'; rr(g, 55, y0 + 1062, 969, 8, 4); g.fill();
  g.fillStyle = C.mint; rr(g, 55, y0 + 1062, 969 * clamp(1 - k * 0.95, 0.06, 1), 8, 4); g.fill();
}

// ---------- 아카이브 상세(주간 주황·야간 파랑 궤적)
function drawArchive(g: G, S: AppState, R: RouteData, MC: MapCtx, k: number) {
  g.fillStyle = C.bg; g.fillRect(0, 0, 1080, 2400);
  statusBar(g, S.m);
  text(g, '‹ 뒤로', 52, 238, SANS(52, 700), C.mint);
  g.strokeStyle = '#353e47'; g.lineWidth = 4; rr(g, 880, 160, 154, 118, 30); g.stroke(); text(g, '수정', 957, 238, SANS(44, 700), C.text, 'center');
  text(g, '기지 헬기장 → 기지 헬기장', 44, 384, SANS(60, 700), C.text);
  text(g, `1회차 · 2026.10.13 (화) · ${clock(R.times.start)} – ${clock(R.times.stop)} · 주간·야간`, 44, 456, SANS(36, 500), C.muted);
  // 지도 카드
  const mx = 44, my = 511, mw = 992, mh = 884;
  g.save(); rr(g, mx, my, mw, mh, 24); g.clip();
  g.fillStyle = C.map; g.fillRect(mx, my, mw, mh);
  const P = R.path, n = P.x.length;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, P.x[i]); x1 = Math.max(x1, P.x[i]); z0 = Math.min(z0, P.z[i]); z1 = Math.max(z1, P.z[i]); }
  const mpp = Math.max((x1 - x0) / (mw - 160), (z1 - z0) / (mh - 200));
  const ox = mx + mw / 2 - ((x0 + x1) / 2) / mpp, oz = my + mh / 2 - ((z0 + z1) / 2) / mpp;
  const sc = MC.mpp / mpp;
  g.drawImage(MC.img, ox + MC.x0 / mpp, oz + MC.z0 / mpp, MC.img.width * sc, MC.img.height * sc);
  const shown = Math.floor(n * clamp(k * 1.4, 0, 1));
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const pass of [0, 1]) {
    g.lineWidth = pass ? 9 : 15; g.strokeStyle = pass ? '' : '#0b0d10';
    let prev: number[] | null = null;
    for (let i = 0; i < shown; i += 2) {
      const p = [ox + P.x[i] / mpp, oz + P.z[i] / mpp];
      if (prev) { if (pass) g.strokeStyle = P.t[i] < R.times.sunset ? C.day : C.night; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); g.stroke(); }
      prev = p;
    }
  }
  const [bx, bz] = [ox + P.x[0] / mpp, oz + P.z[0] / mpp];
  g.fillStyle = '#f0f2f4'; g.beginPath(); g.arc(bx, bz, 20, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#0b0d10'; g.lineWidth = 6; g.stroke();
  text(g, '시동 · 이륙 · 착륙 · 시동종료', bx - 30, bz - 40, SANS(36, 700), '#f0f2f4', 'right');
  const tr = planOf(R).find((w) => w.id === 'HP01')!; const [tx, tz] = [ox + tr.x / mpp, oz + tr.z / mpp];
  g.fillStyle = '#f0f2f4'; g.beginPath(); g.arc(tx, tz, 14, 0, Math.PI * 2); g.fill();
  text(g, '착륙 · 이륙', tx + 26, tz - 22, SANS(34, 700), '#f0f2f4');   // 2026-10-14 장주 접지를 뺀 경로 — 능선 헬기장은 한 번 내려앉음
  g.restore();
  g.strokeStyle = '#353e47'; g.lineWidth = 4; rr(g, 800, 1420, 236, 118, 30); g.stroke(); text(g, '내보내기', 918, 1494, SANS(42, 700), C.text, 'center');
  g.fillStyle = C.day; g.fillRect(44, 1592, 46, 8); text(g, '주간', 108, 1610, SANS(38, 500), C.muted);
  g.fillStyle = C.night; g.fillRect(226, 1592, 46, 8); text(g, '야간', 290, 1610, SANS(38, 500), C.muted);
  text(g, '점선 · 계획 오후 순찰 10.13', 404, 1610, SANS(36, 500), C.muted);
  // 요약 카드
  g.fillStyle = '#181d22'; rr(g, 44, 1662, 992, 600, 40); g.fill();
  text(g, '요약', 90, 1745, SANS(48, 700), C.text);
  text(g, '전체 비행시간', 90, 1858, SANS(40, 500), C.muted);
  const tot = (R.times.stop - R.times.start) * 60;
  text(g, `${pad2(tot / 3600)}:${pad2((tot % 3600) / 60)}:${pad2(tot % 60)}`, 86, 1988, NUM(112, 700), C.text, 'left', 'alphabetic', 2);
  const fd = (R.times.sunset - R.times.start) / (R.times.stop - R.times.start);
  g.fillStyle = C.day; rr(g, 90, 2038, 900 * fd, 28, 14); g.fill();
  g.fillStyle = C.night; rr(g, 90 + 900 * fd + 6, 2038, 900 * (1 - fd) - 6, 28, 14); g.fill();
  const dd = (R.times.sunset - R.times.start) * 60, nn = (R.times.stop - R.times.sunset) * 60;
  text(g, `주간  ${pad2(dd / 3600)}:${pad2((dd % 3600) / 60)}:${pad2(dd % 60)}`, 90, 2130, NUM(38, 400), C.muted, 'left', 'alphabetic', 2);
  text(g, `야간  ${pad2(nn / 3600)}:${pad2((nn % 3600) / 60)}:${pad2(nn % 60)}`, 990, 2130, NUM(38, 400), C.muted, 'right', 'alphabetic', 2);
  navBar(g, 2);
}

// ---------- 휴대폰 몸체 + 화면(장면이 부른다)
export function drawPhone(g: G, pos: number, t: number, st, R: RouteData, size: { W: number; H: number }, MC: MapCtx, heli) {
  const L = phoneLayout(size.W, size.H);
  const appear = sm(0.0, 0.6, t);
  g.save();
  g.globalAlpha = appear;
  // 그림자·몸체
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 60; g.shadowOffsetY = 26;
  g.fillStyle = '#0a0b0d'; rr(g, L.bx, L.by, L.bw, L.bh, L.bw * 0.11); g.fill(); g.restore();
  const edge = g.createLinearGradient(L.bx, L.by, L.bx + L.bw, L.by + L.bh);
  edge.addColorStop(0, 'rgba(255,255,255,.26)'); edge.addColorStop(0.5, 'rgba(255,255,255,.05)'); edge.addColorStop(1, 'rgba(255,255,255,.18)');
  g.strokeStyle = edge; g.lineWidth = 1.6; rr(g, L.bx + 0.8, L.by + 0.8, L.bw - 1.6, L.bh - 1.6, L.bw * 0.11); g.stroke();
  // 화면(가상 1080×2400)
  g.save();
  rr(g, L.sx, L.sy, L.sw, L.sh, L.sw * 0.085); g.clip();
  g.translate(L.sx, L.sy); g.scale(L.k, L.k);
  const S = appState(pos, st.m, R, st.sKm);
  // 화면 사이 바뀜: 짧게 겹쳐 사라짐(앱 전환처럼)
  const views: [AppState['view'], number][] = [];
  const edges = [2.25, 4.72, 5.72, 6.72, 7.32, 7.78];
  let near = 1; for (const e of edges) near = Math.min(near, Math.abs(pos - e));
  const fade = sm(0, 0.06, near);
  if (S.view === 'record') drawRecord(g, S, R);
  else if (S.view === 'map') { drawMap(g, S, R, MC, heli, sm(5.72, 5.9, pos) * (1 - sm(6.6, 6.72, pos)) * (pos < 6.72 && pos >= 5.72 ? 1 : 0)); navBar(g, 1); }
  else if (S.view === 'saved') { const prev = { ...S, mode: 'stopped' as const }; drawRecord(g, prev, R); drawSaved(g, S, R, sm(7.32, 7.45, pos)); navBar(g, 1); }
  else drawArchive(g, S, R, MC, sm(7.78, 8.6, pos));
  if (S.view === 'record') navBar(g, 1);
  g.fillStyle = `rgba(13,16,19,${(1 - fade) * 0.85})`; g.fillRect(0, 0, 1080, 2400);
  void views;
  g.restore();
  // 전면 카메라 구멍
  g.fillStyle = '#050607'; g.beginPath(); g.arc(L.sx + L.sw / 2, L.sy + L.sh * 0.021, L.sw * 0.018, 0, Math.PI * 2); g.fill();
  g.restore();
}
