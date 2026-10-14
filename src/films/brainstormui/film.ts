// 팀 브레인스토밍 툴 대표 장면 — 실제 앱(orca/brainstorm-web, Next.js + React Flow) 어두운 테마 화면을 HTML/SVG 로 그대로 다시 지은 제품 영상.
// 화면·문구·색·크기 = 앱 소스(app/globals.css · Editor.tsx · MindNode.tsx · NoteNode.tsx · FloatingEdge.tsx · page.tsx) 그대로.
// 앱에 없는 것(왼쪽 도구판·오른쪽 팀 목록 패널·끌어서 잇기·화살표)은 그리지 않는다. 데이터 = 시연용(지어낸 팀 과제).
// 이야기(기존 v3 비트): 빈 화이트보드 → 첫 덩어리 → 가지가 퍼짐 → 겹겹 지도 → 메모 → 가지 연결 → 작성자 이름으로 저장 → 팀 목록.
import { clamp01, lerp, seg, soft, outExpo, camAt, camCss, clampCam, typed, ptrAt, type CamKey, type PtrKey, type UiFilm } from '../uifilm/player';

// ---------- 앱 토큰(어두운 테마, app/globals.css L8–45) ----------
const C = { bg: '#0d141c', surface: '#161f29', surface2: '#1f2a36', border: '#263441', border2: '#33465a', text: '#e8eef4', muted: '#93a2b2', accent: '#ea9b36', accentStrong: '#f5b968', accentSoft: '#2a2013', onAccent: '#1b1204', danger: '#f0736c', canvas: '#141414', dot: '#555' };
const SH = '0 1px 2px rgba(0,0,0,.4), 0 16px 34px -18px rgba(0,0,0,.6)', SHL = '0 2px 6px rgba(0,0,0,.5), 0 32px 64px -24px rgba(0,0,0,.7)';
const SANS = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const MONO = '"Geist Mono", "IBM Plex Mono", ui-monospace, monospace';

// ---------- 시간표(초) — 머묾 ≈ 1.1초, 전환은 서두르지 않는다 ----------
const DUR = 36;
// 덩어리: 보드 좌표(React Flow 위치 = 왼쪽 위), 나타나는 시각, 타자 끝, 부모, 크기 배율(--ns, MindNode.tsx: 뿌리 1.3 · 자식≥3 1.16 · 자식 1–2 1.06 · 잎 1)
type N = { id: string; x: number; y: number; text: string; t0: number; t1: number; parent?: string };
const NODES: N[] = [
  { id: 'R', x: 380, y: 0, text: '팀 프로젝트 주제', t0: 3.4, t1: 5.2 },
  { id: 'A', x: -20, y: 195, text: '자료 조사', t0: 7.6, t1: 8.5, parent: 'R' },
  { id: 'B', x: 260, y: 195, text: '역할 분담', t0: 9.0, t1: 9.8, parent: 'R' },
  { id: 'C', x: 540, y: 195, text: '발표 구성', t0: 10.2, t1: 11.0, parent: 'R' },
  { id: 'D', x: 820, y: 195, text: '일정 정리', t0: 11.4, t1: 12.2, parent: 'R' },
  { id: 'A1', x: -300, y: 390, text: '논문 세 편 요약', t0: 13.4, t1: 14.0, parent: 'A' },
  { id: 'A2', x: -40, y: 390, text: '현장 인터뷰', t0: 13.8, t1: 14.4, parent: 'A' },
  { id: 'B1', x: 220, y: 390, text: '조장 · 서기', t0: 14.2, t1: 14.8, parent: 'B' },
  { id: 'C1', x: 480, y: 390, text: '도입 영상 30초', t0: 14.6, t1: 15.2, parent: 'C' },
  { id: 'C2', x: 740, y: 390, text: '질의응답 대비', t0: 15.0, t1: 15.6, parent: 'C' },
  { id: 'D1', x: 1000, y: 390, text: '중간 점검 10/24', t0: 15.4, t1: 16.0, parent: 'D' },
  { id: 'A11', x: -300, y: 580, text: '공유 폴더에 PDF', t0: 16.0, t1: 16.6, parent: 'A1' },
  { id: 'D11', x: 1000, y: 580, text: '최종 발표 11/7', t0: 16.3, t1: 16.9, parent: 'D1' },
];
const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
const kidsOf = (id: string) => NODES.filter((n) => n.parent === id);
// 가지 연결(🔗): 현장 인터뷰 → 발표 구성(서로 다른 가지를 잇는다)
const LINK = { from: 'A2', to: 'C', t: 24.6 };
// 메모(포스트잇): 팔레트에서 끌어다 놓음
const NOTE = { x: 1060, y: -10, w: 190, h: 150, t: 19.6, text: '중간 발표 10/24 · 자료는 공유 폴더에' };

// 선택된 덩어리(도구 막대가 뜬다): [시작, 끝, id] — 가지가 생기면 선택은 새 덩어리로 넘어가고(편집), 형제를 더하려면 뿌리를 다시 누른다
const SEL: [number, number, string][] = [[5.32, 7.6, 'R'], [8.6, 9.0, 'R'], [9.9, 10.2, 'R'], [11.1, 11.4, 'R'], [21.6, 25.2, 'A2']];
// 덩어리 크기 배율(시각 t 기준 자식 수)
function nsAt(n: N, t: number) {
  if (!n.parent) return 1.3;
  const k = kidsOf(n.id).filter((c) => t >= c.t0).length;
  return k >= 3 ? 1.16 : k >= 1 ? 1.06 : 1;
}

// ---------- 글자 폭(카드 크기를 미리 정해 매 장 같은 모양) ----------
let mctx: CanvasRenderingContext2D | null = null;
const textW = (s: string, px: number, w = 400) => { mctx ??= document.createElement('canvas').getContext('2d')!; mctx.font = `${w} ${px}px ${SANS}`; return mctx.measureText(s).width; };
function cardSize(n: N, ns: number, text: string, editing: boolean) {
  const pad = 15 * ns, fs = 14 * ns;
  let w = Math.min(300 * ns, Math.max(148 * ns, textW(text || ' ', fs) + pad * 2 + 2));
  if (editing) w = Math.max(w, 240 * ns + 2);
  const h = Math.round(12 * ns * 2 + fs * 1.5 + 2);
  return { w, h };
}

// ---------- 화면 짓기 ----------
const CSS = `
.bs { position:absolute; inset:0; background:${C.canvas}; font-family:${SANS}; color:${C.text}; letter-spacing:-0.006em; -webkit-font-smoothing:antialiased; overflow:hidden; }
.bs * { box-sizing:border-box; }
.bs-world { position:absolute; inset:0; transform-origin:0 0; }
.bs-top { position:absolute; left:0; right:0; top:0; height:56px; display:flex; align-items:center; gap:12px; padding:0 16px; background:${C.surface}; border-bottom:1px solid ${C.border}; z-index:5; }
.bs-btn { display:inline-flex; align-items:center; gap:7px; height:35px; padding:0 15px; border-radius:10px; border:1px solid transparent; font:600 14px/1 ${SANS}; color:${C.text}; white-space:nowrap; }
.bs-ghost { color:${C.muted}; background:transparent; }
.bs-sec { background:${C.surface}; border-color:${C.border2}; }
.bs-pri { background:${C.accent}; color:${C.onAccent}; box-shadow:0 1px 0 rgba(0,0,0,.04), ${SH}; }
.bs-pri.hov { background:${C.accentStrong}; color:#fff; }
.bs-eyebrow { font:600 12px ${MONO}; letter-spacing:.16em; color:${C.accentStrong}; text-transform:uppercase; }
.bs-div { width:1px; height:20px; background:${C.border}; }
.bs-title { flex:1; min-width:0; height:36px; display:flex; align-items:center; padding:0 6px; border-radius:8px; font:600 15px ${SANS}; }
.bs-title .ph { color:${C.muted}; font-weight:400; }
.bs-canvas { position:absolute; left:0; right:0; top:56px; bottom:0; overflow:hidden; background:${C.canvas}; }
.bs-dots { position:absolute; inset:0; }
.bs-layer { position:absolute; left:0; top:0; transform-origin:0 0; }
.bs-edges { position:absolute; left:0; top:0; overflow:visible; }
.bs-card { position:absolute; display:flex; align-items:center; background:${C.surface}; border:1px solid ${C.border2}; border-radius:12px; box-shadow:${SH}; line-height:1.5; white-space:nowrap; }
.bs-card.sel { border-color:${C.accent}; box-shadow:0 0 0 2px ${C.accent}, ${SH}; }
.bs-card.edit { border-color:${C.accent}; box-shadow:0 0 0 2px ${C.accentSoft}, ${SH}; }
.bs-card.dash { border-style:dashed; border-color:${C.accent}; }
.bs-card .caret { display:inline-block; width:1.5px; height:1.1em; background:${C.text}; margin-left:1px; vertical-align:-0.18em; }
.bs-tb { position:absolute; display:flex; gap:6px; padding:4px; background:${C.surface}; border:1px solid ${C.border}; border-radius:12px; box-shadow:${SHL}; white-space:nowrap; transform-origin:50% 100%; }
.bs-mb { font:600 12.5px ${SANS}; padding:6px 10px; border-radius:8px; color:${C.text}; }
.bs-mb.acc { background:${C.accent}; color:${C.onAccent}; }
.bs-mb.acc.hov { background:${C.accentStrong}; color:#fff; }
.bs-mb.dng { color:${C.danger}; }
.bs-size { position:absolute; display:flex; flex-direction:column; gap:4px; padding:4px; background:${C.surface}; border:1px solid ${C.border}; border-radius:10px; box-shadow:${SHL}; }
.bs-size b { width:26px; height:26px; display:grid; place-items:center; border-radius:7px; font:700 15px ${SANS}; color:${C.text}; }
.bs-note { position:absolute; border-radius:3px; background:#fff3b0 linear-gradient(180deg, rgba(255,255,255,.38), rgba(0,0,0,.035)); color:#1f2430; box-shadow:0 1px 1px rgba(30,30,50,.1), 0 6px 14px -6px rgba(30,30,50,.28), 0 16px 34px -14px rgba(30,30,50,.22); overflow:hidden; }
.bs-note .grip { height:16px; background:rgba(0,0,0,.045); border-bottom:1px solid rgba(0,0,0,.05); }
.bs-note .body { padding:10px 12px; font:400 14px/1.5 ${SANS}; white-space:normal; word-break:keep-all; }
.bs-note.sel { box-shadow:0 0 0 2px ${C.accent}, 0 10px 26px -10px rgba(30,30,50,.38); }
.bs-palette { position:absolute; right:16px; top:16px; display:flex; flex-direction:column; align-items:center; gap:6px; z-index:4; }
.bs-pal { position:relative; width:48px; height:48px; border-radius:4px; background:#fff3b0 linear-gradient(180deg, rgba(255,255,255,.42), rgba(0,0,0,.04)); box-shadow:0 1px 1px rgba(30,30,50,.12), 0 7px 16px -6px rgba(30,30,50,.32); transform:rotate(-4deg); display:flex; align-items:flex-end; justify-content:center; padding-bottom:6px; font:700 11px ${SANS}; color:#6a5410; }
.bs-pal::after { content:''; position:absolute; right:0; top:0; border-style:solid; border-width:0 13px 13px 0; border-color:transparent rgba(0,0,0,.09) transparent transparent; }
.bs-meta { font:400 11px ${MONO}; color:${C.muted}; letter-spacing:.01em; }
.bs-ctrl { position:absolute; left:15px; bottom:15px; display:flex; flex-direction:column; border-radius:10px; overflow:hidden; box-shadow:${SH}; z-index:4; }
.bs-ctrl i { width:26px; height:26px; display:grid; place-items:center; background:#2b2b2b; border-bottom:1px solid #5b5b5b; }
.bs-ctrl i:last-child { border-bottom:0; }
.bs-ctrl svg { width:12px; height:12px; fill:#f8f8f8; }
.bs-mini { position:absolute; right:15px; bottom:15px; width:200px; height:150px; background:#141414; border:1px solid ${C.border}; border-radius:10px; overflow:hidden; z-index:4; }
.bs-attr { position:absolute; right:2px; bottom:0; font:10px ${SANS}; color:#999; padding:2px 3px; z-index:4; }
.bs-banner { position:absolute; left:50%; top:16px; transform:translateX(-50%); padding:8px 16px; border-radius:999px; border:1px solid ${C.accent}; background:${C.surface}; font:500 14px ${SANS}; box-shadow:${SHL}; white-space:nowrap; z-index:6; }
.bs-banner span { color:${C.muted}; }
.bs-empty { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); display:flex; flex-direction:column; align-items:center; gap:20px; text-align:center; }
.bs-empty p { font:400 15px ${SANS}; color:${C.muted}; }
.bs-empty b { color:${C.text}; font-weight:700; }
.bs-btn-lg { height:43px; padding:0 21px; border-radius:12px; font-size:15px; }
.bs-ov { position:absolute; inset:0; background:rgba(0,0,0,.45); display:grid; place-items:center; z-index:20; }
.bs-dlg { width:384px; border-radius:16px; border:1px solid ${C.border}; background:${C.surface}; padding:24px; box-shadow:${SHL}; }
.bs-dlg h4 { margin:12px 0 0; font:700 18px ${SANS}; }
.bs-dlg p { margin:4px 0 0; font:400 14px/1.5 ${SANS}; color:${C.muted}; }
.bs-dlg label { display:block; margin-top:16px; font:500 14px ${SANS}; }
.bs-dlg label em { font-style:normal; color:${C.danger}; }
.bs-in { margin-top:6px; height:38px; display:flex; align-items:center; padding:0 12px; border-radius:8px; border:1px solid ${C.border2}; background:${C.bg}; font:400 14px ${SANS}; }
.bs-in.foc { border-color:${C.accent}; }
.bs-in .ph { color:${C.muted}; }
.bs-dlg .acts { display:flex; justify-content:flex-end; gap:8px; margin-top:24px; }
.bs-toast { position:absolute; left:50%; bottom:24px; transform:translateX(-50%); display:flex; align-items:center; gap:10px; padding:10px 16px; border-radius:999px; border:1px solid ${C.border}; background:${C.surface}; font:600 14px ${SANS}; box-shadow:${SHL}; z-index:21; white-space:nowrap; }
.bs-toast i { width:8px; height:8px; border-radius:50%; background:${C.accent}; }
.bs-home { position:absolute; inset:0; z-index:10; background:${C.bg}; color:${C.text}; font-family:${SANS}; letter-spacing:-0.006em; -webkit-font-smoothing:antialiased; overflow:hidden; }
.bs-home .wrapc { position:absolute; left:50%; top:0; width:1024px; margin-left:-512px; padding:56px 24px 0; }
.bs-home h1 { margin:24px 0 0; font:800 48px/1.08 ${SANS}; letter-spacing:-0.025em; }
.bs-home .lead { margin-top:16px; max-width:672px; font:400 15px/1.625 ${SANS}; color:${C.muted}; }
.bs-home .sec { margin-top:56px; padding-top:20px; border-top:1px solid ${C.border}; display:flex; align-items:baseline; gap:10px; }
.bs-home .sec b { font:600 14px ${SANS}; }
.bs-grid { margin-top:20px; display:grid; grid-template-columns:repeat(3, 1fr); gap:16px; }
.bs-bc { border-radius:16px; border:1px solid ${C.border2}; background:${C.surface}; box-shadow:${SH}; overflow:hidden; }
.bs-bc .hd { display:flex; justify-content:space-between; align-items:center; padding:8px 16px; border-bottom:1px solid ${C.border}; }
.bs-bc .hd i { width:6px; height:6px; border-radius:50%; background:${C.accent}; }
.bs-bc .bd { padding:16px; }
.bs-bc .tt { font:600 15px/1.375 ${SANS}; padding-right:24px; }
.bs-bc .ft { display:flex; align-items:center; gap:8px; margin-top:20px; }
.bs-chip { font:600 11px ${MONO}; padding:4px 8px; border-radius:6px; background:${C.accentSoft}; color:${C.accentStrong}; }
.bs-bc.new { border-color:${C.accent}; box-shadow:${SHL}; }
.bs-ptr { position:absolute; left:0; top:0; width:22px; height:22px; z-index:40; pointer-events:none; }
`;
const GLYPH = (w: number) => `<svg width="${w}" height="${(w * 20) / 52}" viewBox="0 0 52 20"><path d="M6 14 C 16 14, 16 6, 26 6 S 36 14, 46 14" fill="none" stroke="${C.accent}" stroke-width="2" stroke-linecap="round"/><circle cx="6" cy="14" r="3.4" fill="${C.surface}" stroke="${C.text}" stroke-width="2"/><circle cx="46" cy="14" r="3.4" fill="${C.surface}" stroke="${C.text}" stroke-width="2"/><circle cx="26" cy="6" r="3.6" fill="${C.accent}" stroke="${C.surface}" stroke-width="1.5"/></svg>`;
const PTR = `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2 L3 18 L7.6 13.9 L10.6 20.4 L13.4 19.1 L10.5 12.7 L16.6 12.7 Z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

// 보드 시점(React Flow 뷰포트): [시각, x, y, 확대] — 보드 원점이 캔버스의 (x, y)에, 확대 z
type VP = [number, number, number, number];
const VPK: VP[] = [
  [0, 250, 347, 1], [7.6, 250, 347, 1], [9.0, 240, 252, 1], [12.8, 240, 252, 1], [17.4, 330, 70, 0.82], [30, 330, 70, 0.82],
];
const vpAt = (t: number) => {
  if (t <= VPK[0][0]) return VPK[0].slice(1);
  for (let i = 0; i < VPK.length - 1; i++) { const a = VPK[i], b = VPK[i + 1]; if (t < b[0]) { const k = soft((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)]; } }
  return VPK[VPK.length - 1].slice(1);
};

// 보드 좌표 → 무대 좌표(캔버스는 위 56px 아래부터)
const toStage = (bx: number, by: number, t: number) => { const [vx, vy, vz] = vpAt(t); return [vx + bx * vz, 56 + vy + by * vz] as [number, number]; };
function rectAt(id: string, t: number) {
  const n = byId[id], ns = nsAt(n, t), { w, h } = cardSize(n, ns, n.text, false);
  const [x, y] = toStage(n.x, n.y, t), z = vpAt(t)[2];
  return { x, y, w: w * z, h: h * z, cx: x + (w * z) / 2, cy: y + (h * z) / 2 };
}
// 도구 막대(화면 크기 고정): '＋ 가지 추가' 단추 가운데, '🔗 가지 연결' 단추 가운데
const btnW = (s: string) => textW(s, 12.5, 600) + 20;
function addBtnAt(id: string, t: number) {
  const r = rectAt(id, t), wAll = 8 + btnW('＋ 가지 추가') + btnW('수정') + btnW('삭제') + 12 + 2;
  return [r.cx - wAll / 2 + 5 + btnW('＋ 가지 추가') / 2, r.y - 10 - 19] as [number, number];
}
const linkBtnAt = (id: string, t: number) => { const r = rectAt(id, t); return [r.cx, r.y + r.h + 10 + 19] as [number, number]; };
let CAMK: CamKey[] = [], NCAMK: CamKey[] = [], PTRK: PtrKey[] = [];
function planKeys() {
  const root = (t: number) => { const r = rectAt('R', t); return [r.cx, r.cy] as [number, number]; };
  const c = (id: string, t: number) => { const r = rectAt(id, t); return [r.cx, r.cy] as [number, number]; };
  const [r5x, r5y] = root(5);
  const a2 = c('A2', 24), cc = c('C', 24), drop = toStage(NOTE.x + NOTE.w / 2, NOTE.y + 60, 20);
  CAMK = [
    [0, 720, 405, 1.0, -1.20], [2.0, 720, 405, 1.0, -1.15], [3.6, r5x, r5y - 10, 1.24, -1.00], [6.6, r5x, r5y - 10, 1.24, -0.85],
    [8.4, 720, 386, 1.05, -0.65], [12.8, 720, 386, 1.05, -0.40], [17.2, 720, 405, 1.0, -0.20],
    [18.6, (1400 + drop[0]) / 2, 230, 1.18, 0.00], [22.0, (1400 + drop[0]) / 2, 230, 1.18, 0.15],
    [23.2, (a2[0] + cc[0]) / 2, (a2[1] + cc[1]) / 2, 1.1, 0.30], [25.6, (a2[0] + cc[0]) / 2, (a2[1] + cc[1]) / 2, 1.1, 0.45],
    [26.8, 720, 405, 1.04, 0.50], [29.6, 720, 405, 1.04, 0.60], [31.0, 720, 405, 1.0, 0.70], [36, 720, 405, 1.0, 1.10],
  ];
  // 좁은 화면(휴대폰, 칸 폭 ≈ 360px → 무대 배율 ≈ 0.25): 지금 일이 벌어지는 곳만 가까이 — 덩어리 글자·메모·대화상자가 읽히게
  const nk = (t: number, x: number, y: number, z: number): CamKey => [t, x, y, z, 0];
  const [ax, ay] = c('A', 9.0), [bx, by] = c('B', 10.2), [cx2, cy2] = c('C', 11.4), [dx, dy] = c('D', 12.6);
  NCAMK = [
    nk(0, 720, 470, 2.2), nk(2.6, 720, 470, 2.2), nk(3.6, r5x, r5y, 2.6), nk(7.4, r5x, r5y, 2.6),
    nk(8.8, (r5x + ax) / 2, (r5y + ay) / 2, 2.0), nk(9.6, (r5x + bx) / 2, (r5y + by) / 2, 2.0), nk(10.8, (r5x + cx2) / 2, (r5y + cy2) / 2, 2.0), nk(12.0, (r5x + dx) / 2, (r5y + dy) / 2, 2.0),
    nk(13.6, 720, 360, 1.45), nk(17.2, 720, 380, 1.3), nk(18.8, drop[0], drop[1] - 20, 2.4), nk(21.8, drop[0], drop[1] - 20, 2.4),
    nk(23.0, (a2[0] + cc[0]) / 2, (a2[1] + cc[1]) / 2 - 30, 1.7), nk(25.6, (a2[0] + cc[0]) / 2, (a2[1] + cc[1]) / 2 - 30, 1.7),
    nk(26.7, 720, 392, 2.0), nk(28.3, 720, 392, 2.0), nk(29.0, 720, 640, 1.8), nk(30.3, 720, 640, 1.8), nk(31.2, 560, 300, 1.7), nk(36, 520, 420, 1.6),
  ];
  const btn = [720, 500] as [number, number];
  const ad = (t: number) => addBtnAt('R', t);
  PTRK = [
    [0, 1060, 690], [1.4, 1060, 690], [2.5, btn[0], btn[1]], [2.9, btn[0], btn[1], 1], [3.1, btn[0], btn[1]],
    [5.6, r5x + 60, r5y + 70], [6.8, ...ad(7.2)], [7.2, ...ad(7.2), 1], [7.4, ...ad(7.4)],
    [8.4, ...root(8.6)], [8.6, ...root(8.6), 1], [8.75, ...ad(9.0)], [9.0, ...ad(9.0), 1], [9.15, ...ad(9.15)],
    [9.75, ...root(9.9)], [9.9, ...root(9.9), 1], [10.05, ...ad(10.2)], [10.2, ...ad(10.2), 1], [10.35, ...ad(10.35)],
    [10.95, ...root(11.1)], [11.1, ...root(11.1), 1], [11.25, ...ad(11.4)], [11.4, ...ad(11.4), 1], [11.6, ...ad(11.6)],
    [14.2, ...c('C1', 14.6)], [16.9, ...c('D11', 16.9)],
    [18.2, 1400, 96], [18.5, 1400, 96, 1], [19.5, drop[0], drop[1], 1], [19.65, drop[0], drop[1]],
    [21.2, ...c('A2', 21.6)], [21.6, ...c('A2', 21.6), 1], [21.8, ...c('A2', 21.8)], [22.2, ...linkBtnAt('A2', 22.4)], [22.4, ...linkBtnAt('A2', 22.4), 1], [22.6, ...linkBtnAt('A2', 22.6)],
    [24.2, cc[0] + 10, cc[1] + 4], [24.6, cc[0] + 10, cc[1] + 4, 1], [24.8, cc[0] + 10, cc[1] + 4],
    [25.8, 1395, 28], [26.2, 1395, 28, 1], [26.4, 1395, 28], [26.9, 780, 469], [27.0, 780, 469, 1], [27.15, 780, 469], [27.8, 859, 558], [28.0, 859, 558, 1], [28.2, 859, 558],
    [29.9, 60, 28], [30.3, 60, 28, 1], [30.5, 60, 28], [31.4, 380, 620], [36, 380, 620],
  ];
}

export function createBrainstormFilm(): UiFilm {
  let el: Record<string, HTMLElement> = {};
  let cards: Record<string, { box: HTMLElement; txt: HTMLElement }> = {};
  let edgeSvg: SVGSVGElement, edgePaths: Record<string, SVGPathElement> = {}, mini: HTMLElement;
  const q = (root: HTMLElement, s: string) => root.querySelector(s) as HTMLElement;
  return {
    stage: [1440, 810],   // 1440 폭(PC 화면 칸 1376 과 거의 1:1) — 앱 글자가 실제 크기에 가깝게 읽힌다
    dur: DUR,
    build(stage) {
      stage.style.perspective = '2400px';
      stage.innerHTML = `<style>${CSS}</style>
<div class="bs-world">
  <div class="bs" data-k="app">
    <div class="bs-top">
      <span class="bs-btn bs-ghost">← 목록</span>
      ${GLYPH(40)}<span class="bs-eyebrow">팀 브레인스토밍 툴</span><span class="bs-div"></span>
      <div class="bs-title" data-k="title"><span class="ph">브레인스토밍 제목</span></div>
      <span class="bs-btn bs-sec">＋ 덩어리 추가</span><span class="bs-btn bs-pri" data-k="save">저장</span>
    </div>
    <div class="bs-canvas" data-k="canvas">
      <div class="bs-dots" data-k="dots"></div>
      <div class="bs-layer" data-k="layer"><svg class="bs-edges" data-k="edges" width="10" height="10"></svg></div>
      <div class="bs-empty" data-k="empty">${GLYPH(96).replace('<svg', '<svg style="opacity:.8"')}<span class="bs-eyebrow">빈 캔버스</span><p>첫 <b>덩어리</b>를 추가해 아이디어를 시작하세요.</p><span class="bs-btn bs-pri bs-btn-lg" data-k="emptyBtn">＋ 덩어리 추가</span></div>
      <div class="bs-palette"><div class="bs-pal" data-k="pal">메모</div><span class="bs-meta">끌어서 붙이기</span></div>
      <div class="bs-ctrl"><i><svg viewBox="0 0 32 32"><path d="M32 18.133H18.133V32h-4.266V18.133H0v-4.266h13.867V0h4.266v13.867H32z"/></svg></i><i><svg viewBox="0 0 32 5"><path d="M0 0h32v4.2H0z"/></svg></i><i><svg viewBox="0 0 32 30"><path d="M3.692 4.63c0-.53.4-.938.939-.938h5.215V0H4.708C2.13 0 0 2.054 0 4.63v5.216h3.692V4.631zM27.354 0h-5.2v3.692h5.17c.53 0 .984.4.984.939v5.215H32V4.631A4.624 4.624 0 0027.354 0zm.954 24.83c0 .532-.4.94-.939.94h-5.215v3.768h5.215c2.577 0 4.631-2.13 4.631-4.707v-5.139h-3.692v5.139zm-23.677.94c-.531 0-.939-.4-.939-.94v-5.138H0v5.139c0 2.577 2.13 4.707 4.708 4.707h5.138V25.77H4.631z"/></svg></i></div>
      <div class="bs-mini" data-k="mini"></div><span class="bs-attr">React Flow</span>
      <div class="bs-banner" data-k="banner">🔗 이을 다른 덩어리를 클릭하세요 <span>(빈 곳 클릭 시 취소)</span></div>
    </div>
    <div class="bs-ov" data-k="ov"><div class="bs-dlg">
      <div style="display:flex;align-items:center;gap:10px">${GLYPH(38)}<span class="bs-eyebrow">저장</span></div>
      <h4>브레인스토밍 저장</h4><p>저장하면 팀 목록에 올라가고, 누가 만들었는지 함께 표시됩니다.</p>
      <label>제목</label><div class="bs-in" data-k="inTitle"></div>
      <label>작성자 이름 <em>*</em></label><div class="bs-in foc" data-k="inName"></div>
      <div class="acts"><span class="bs-btn bs-sec">취소</span><span class="bs-btn bs-pri" data-k="dlgSave">저장</span></div>
    </div></div>
    <div class="bs-toast" data-k="toast"><i></i>저장되었습니다</div>
  </div>
  <div class="bs-home" data-k="home"><div class="wrapc">
    <div style="display:flex;align-items:center;gap:10px">${GLYPH(52)}<span class="bs-eyebrow">팀 브레인스토밍 툴</span></div>
    <h1>생각을 잇는<br>브레인스토밍 네트워크</h1>
    <p class="lead">덩어리(생각)를 놓고 가지로 이어 아이디어를 라우팅하세요. 저장하면 팀원 모두가 같은 보드를 봅니다.</p>
    <div style="margin-top:28px"><span class="bs-btn bs-pri bs-btn-lg">＋ 새 페이지 생성</span></div>
    <div class="sec"><b>저장된 브레인스토밍</b><span class="bs-meta">04</span></div>
    <div class="bs-grid" data-k="grid"></div>
  </div></div>
  <div class="bs-ptr" data-k="ptr">${PTR}</div>
</div>`;
      el = Object.fromEntries([...stage.querySelectorAll<HTMLElement>('[data-k]')].map((n) => [n.dataset.k!, n]));
      el.world = q(stage, '.bs-world');
      edgeSvg = el.edges as unknown as SVGSVGElement;
      // 덩어리 카드
      for (const n of NODES) {
        const box = document.createElement('div'); box.className = 'bs-card';
        const txt = document.createElement('span'); box.appendChild(txt);
        el.layer.appendChild(box); cards[n.id] = { box, txt };
        if (n.parent) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', C.accent); p.setAttribute('stroke-width', '2'); edgeSvg.appendChild(p); edgePaths[n.id] = p; }
      }
      { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', C.accent); p.setAttribute('stroke-width', '2'); edgeSvg.appendChild(p); edgePaths.LINK = p; }
      // 메모·덩어리 위 도구 막대
      el.layer.insertAdjacentHTML('beforeend', `<div class="bs-note" data-k="note"><div class="grip"></div><div class="body"></div></div>
        <div class="bs-tb" data-k="tb"><span class="bs-mb acc" data-k="tbAdd">＋ 가지 추가</span><span class="bs-mb">수정</span><span class="bs-mb dng">삭제</span></div>
        <div class="bs-size" data-k="sz"><b>＋</b><b>−</b></div>
        <div class="bs-tb" data-k="tbLink"><span class="bs-mb" data-k="linkBtn">🔗 가지 연결</span></div>`);
      for (const k of ['note', 'tb', 'tbAdd', 'sz', 'tbLink', 'linkBtn']) el[k] = q(stage, `[data-k="${k}"]`);
      mini = el.mini;
      // 팀 목록 카드(시연용 지어낸 보드)
      const boards: [string, string, string][] = [['팀 프로젝트 브레인스토밍', '서윤', '2026. 10. 14. 오후 3:42'], ['동아리 축제 부스 아이디어', '도윤', '2026. 10. 9. 오후 9:15'], ['발표 피드백 정리', '하린', '2026. 10. 2. 오후 4:03'], ['여름 캠프 일정', '지후', '2026. 9. 27. 오전 11:20']];
      planKeys();
      el.grid.innerHTML = boards.map((b, i) => `<div class="bs-bc${i === 0 ? ' new' : ''}" data-b="${i}"><div class="hd"><span class="bs-meta">보드 0${4 - i}</span><i></i></div><div class="bd"><div class="tt">${b[0]}</div><div class="ft"><span class="bs-chip">${b[1]}</span><span class="bs-meta">${b[2]}</span></div></div></div>`).join('');
    },
    render(t, narrow) {
      // ---- 영화 카메라 ----
      { const c = camAt(narrow ? NCAMK : CAMK, t) as [number, number, number, number]; c[2] *= 1.015; el.world.style.transform = camCss(clampCam(c, 1440, 810), 720, 405); }
      // ---- 보드 뷰포트 ----
      const [vx, vy, vz] = vpAt(t);
      el.layer.style.transform = `translate(${vx}px, ${vy}px) scale(${vz})`;
      const gap = 26 * vz, r = Math.max(0.6, 0.6 * vz);
      el.dots.style.background = `radial-gradient(circle at ${r}px ${r}px, ${C.dot} ${r}px, transparent ${r + 0.4}px) ${((vx - 1 - 13 * vz) % gap + gap) % gap}px ${((vy - 1 - 13 * vz) % gap + gap) % gap}px / ${gap}px ${gap}px`;
      // ---- 빈 캔버스 → 첫 덩어리 ----
      const emptyA = 1 - seg(t, 3.0, 0.35);
      el.empty.style.opacity = emptyA.toFixed(3); el.empty.style.visibility = emptyA > 0.01 ? 'visible' : 'hidden';
      el.emptyBtn.classList.toggle('hov', t > 2.2 && t < 3.1);
      // ---- 덩어리 ----
      const rect: Record<string, { x: number; y: number; w: number; h: number }> = {};
      let editing: string | null = null, selected: string | null = null;
      for (const n of NODES) {
        const { box, txt } = cards[n.id];
        const on = t >= n.t0;
        box.style.display = on ? 'flex' : 'none';
        if (!on) continue;
        const ns = nsAt(n, t), typingK = clamp01((t - n.t0 - 0.25) / Math.max(0.2, n.t1 - n.t0 - 0.25));
        const isEdit = t < n.t1 + 0.12;
        const shown = typed(n.text, typingK);
        const { w, h } = cardSize(n, ns, isEdit ? shown : n.text, isEdit);
        const pop = outExpo((t - n.t0) / 0.45);
        // 같은 자리에서 살짝 커지며 나타남(앱의 새 덩어리는 그 자리에 생긴다)
        box.style.left = `${n.x}px`; box.style.top = `${n.y}px`; box.style.width = `${w}px`; box.style.height = `${h}px`;
        box.style.padding = `0 ${15 * ns}px`; box.style.fontSize = `${14 * ns}px`;
        box.style.opacity = pop.toFixed(3); box.style.transform = `scale(${(0.94 + 0.06 * pop).toFixed(4)})`;
        txt.innerHTML = isEdit ? `${shown}<i class="caret" style="opacity:${Math.sin(t * 9) > -0.3 ? 1 : 0}"></i>` : n.text;
        if (isEdit) editing = n.id;
        rect[n.id] = { x: n.x, y: n.y, w, h };
      }
      // 선택: 타자 직후 그 덩어리(가지 추가 직전까지), 연결 모드에서는 출발 덩어리
      const R = byId.R;
      for (const [a, b, id] of SEL) if (t >= a && t < b) selected = id;
      const linkMode = t >= 22.45 && t < LINK.t + 0.2;
      for (const n of NODES) {
        const b = cards[n.id].box;
        b.classList.toggle('edit', editing === n.id);
        b.classList.toggle('sel', selected === n.id && editing !== n.id);
        b.classList.toggle('dash', linkMode && n.id !== LINK.from && t >= n.t0);
      }
      // ---- 가지(떠 있는 베지어, FloatingEdge.tsx: 두 중심을 잇는 선이 상자와 만나는 점에서, 굽힘 0.35) ----
      const center = (r: { x: number; y: number; w: number; h: number }) => [r.x + r.w / 2, r.y + r.h / 2];
      const port = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => {
        const [ax, ay] = center(a), [bx, by] = center(b), dx = bx - ax, dy = by - ay;
        const sx = Math.abs(dx) > 1e-6 ? (a.w / 2) / Math.abs(dx) : Infinity, sy = Math.abs(dy) > 1e-6 ? (a.h / 2) / Math.abs(dy) : Infinity;
        const s = Math.min(sx, sy), px = ax + dx * s, py = ay + dy * s;
        const side = sx < sy ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'b' : 't');
        return { px, py, side };
      };
      const ctrl = (p: { px: number; py: number; side: string }, ox: number, oy: number) => {
        const dir = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] }[p.side as 'l']!;
        const d = (ox - p.px) * dir[0] + (oy - p.py) * dir[1];
        const off = d >= 0 ? 0.5 * d : 0.35 * 25 * Math.sqrt(-d);
        return [p.px + dir[0] * off, p.py + dir[1] * off];
      };
      const edgePath = (ra: typeof rect[string], rb: typeof rect[string]) => {
        const s = port(ra, rb), e = port(rb, ra);
        const [c1x, c1y] = ctrl(s, e.px, e.py), [c2x, c2y] = ctrl(e, s.px, s.py);
        return `M${s.px},${s.py} C${c1x},${c1y} ${c2x},${c2y} ${e.px},${e.py}`;
      };
      for (const n of NODES) {
        if (!n.parent) continue;
        const p = edgePaths[n.id], a = rect[n.parent], b = rect[n.id];
        if (!a || !b) { p.style.display = 'none'; continue; }
        p.style.display = '';
        p.setAttribute('d', edgePath(a, b));
        const L = 600, k = outExpo((t - n.t0) / 0.6);   // 가지가 그려지듯
        p.setAttribute('stroke-dasharray', `${L}`); p.setAttribute('stroke-dashoffset', `${(L * (1 - k)).toFixed(1)}`);
      }
      { const p = edgePaths.LINK, a = rect[LINK.from], b = rect[LINK.to];
        if (t >= LINK.t && a && b) { p.style.display = ''; p.setAttribute('d', edgePath(a, b)); const L = 900, k = outExpo((t - LINK.t) / 0.8); p.setAttribute('stroke-dasharray', `${L}`); p.setAttribute('stroke-dashoffset', `${(L * (1 - k)).toFixed(1)}`); } else p.style.display = 'none'; }
      // ---- 덩어리 위 도구 막대(선택된 덩어리, 화면 크기 그대로 — 보드 확대의 역수) ----
      const tbOn = selected && !editing ? rect[selected] : null;
      for (const k of ['tb', 'sz', 'tbLink']) el[k].style.display = tbOn ? 'flex' : 'none';
      if (tbOn) {
        const inv = 1 / vz;
        el.tb.style.left = `${tbOn.x + tbOn.w / 2}px`; el.tb.style.top = `${tbOn.y - 10 * inv}px`; el.tb.style.transform = `translate(-50%, -100%) scale(${inv})`;
        el.sz.style.left = `${tbOn.x + tbOn.w + 8 * inv}px`; el.sz.style.top = `${tbOn.y + tbOn.h / 2}px`; el.sz.style.transform = `translate(0, -50%) scale(${inv})`; el.sz.style.transformOrigin = '0 50%';
        el.tbLink.style.left = `${tbOn.x + tbOn.w / 2}px`; el.tbLink.style.top = `${tbOn.y + tbOn.h + 10 * inv}px`; el.tbLink.style.transform = `translate(-50%, 0) scale(${inv})`; el.tbLink.style.transformOrigin = '50% 0';
      }
      el.tbAdd.classList.toggle('hov', (t > 6.9 && t < 7.6) || (t > 8.85 && t < 9.0) || (t > 10.05 && t < 10.2) || (t > 11.25 && t < 11.4));
      el.linkBtn.classList.toggle('acc', t > 22.3 && t < LINK.t + 0.2);
      el.banner.style.display = linkMode ? 'block' : 'none';
      el.banner.style.opacity = (seg(t, 22.6, 0.25) * (1 - seg(t, LINK.t, 0.25))).toFixed(3);
      // ---- 메모(포스트잇): 팔레트에서 끌어와 놓고 타자 ----
      const noteOn = t >= NOTE.t;
      el.note.style.display = noteOn ? 'block' : 'none';
      if (noteOn) {
        const k = outExpo((t - NOTE.t) / 0.35);
        el.note.style.left = `${NOTE.x}px`; el.note.style.top = `${NOTE.y}px`; el.note.style.width = `${NOTE.w}px`; el.note.style.height = `${NOTE.h}px`;
        el.note.style.transform = `scale(${(0.9 + 0.1 * k).toFixed(4)})`; el.note.style.opacity = k.toFixed(3);
        el.note.classList.toggle('sel', t < 22.0);
        const tk = clamp01((t - NOTE.t - 0.6) / 1.6);
        (el.note.lastElementChild as HTMLElement).innerHTML = typed(NOTE.text, tk) + (tk < 1 && t < 22.0 ? `<i style="display:inline-block;width:1.5px;height:1.1em;background:#1f2430;vertical-align:-0.18em"></i>` : '');
      }
      // ---- 미니맵(덩어리 = 강조색 사각형, 메모 = 노랑) ----
      if (mini) {
        const xs = Object.values(rect); let html = '';
        const ox = 46, oy = 42, ms = 0.105;   // 보드 범위(x −300…1250, y −10…620)가 200×150 칸 가운데 오게
        for (const r2 of xs) html += `<i style="position:absolute;left:${(ox + r2.x * ms).toFixed(1)}px;top:${(oy + r2.y * ms).toFixed(1)}px;width:${(r2.w * ms).toFixed(1)}px;height:${(r2.h * ms).toFixed(1)}px;border-radius:2px;background:${C.accent}"></i>`;
        if (noteOn) html += `<i style="position:absolute;left:${(ox + NOTE.x * ms).toFixed(1)}px;top:${(oy + NOTE.y * ms).toFixed(1)}px;width:${(NOTE.w * ms).toFixed(1)}px;height:${(NOTE.h * ms).toFixed(1)}px;border-radius:2px;background:#e8b04a"></i>`;
        mini.innerHTML = html;
      }
      // ---- 제목·저장 대화상자·알림 ----
      const titleTxt = '팀 프로젝트 브레인스토밍';
      el.title.innerHTML = t >= 28.0 ? titleTxt : '<span class="ph">브레인스토밍 제목</span>';
      el.save.classList.toggle('hov', t > 26.0 && t < 26.5);
      const dlgA = seg(t, 26.5, 0.3) * (1 - seg(t, 28.3, 0.25));
      el.ov.style.display = dlgA > 0.01 ? 'grid' : 'none'; el.ov.style.opacity = dlgA.toFixed(3);
      (el.ov.firstElementChild as HTMLElement).style.transform = `translateY(${(10 * (1 - outExpo((t - 26.5) / 0.4))).toFixed(1)}px)`;
      el.inTitle.innerHTML = t >= 26.5 ? titleTxt : '';
      const nameK = clamp01((t - 27.0) / 0.6);
      el.inName.innerHTML = nameK > 0 ? typed('서윤', nameK) + (t < 27.9 ? '<i style="display:inline-block;width:1.5px;height:1.1em;background:#e8eef4;margin-left:1px;vertical-align:-0.18em"></i>' : '') : '<span class="ph">이름을 입력하세요</span>';
      el.dlgSave.classList.toggle('hov', t > 27.8 && t < 28.3);
      const toastA = seg(t, 28.4, 0.25) * (1 - seg(t, 30.4, 0.3));
      el.toast.style.display = toastA > 0.01 ? 'flex' : 'none'; el.toast.style.opacity = toastA.toFixed(3);
      el.toast.style.transform = `translateX(-50%) translateY(${(8 * (1 - outExpo((t - 28.4) / 0.4))).toFixed(1)}px)`;
      // ---- 목록으로: 팀 보드 목록, 방금 저장한 보드가 맨 앞 ----
      const homeA = seg(t, 30.6, 0.5);
      el.home.style.display = homeA > 0.01 ? 'block' : 'none'; el.home.style.opacity = homeA.toFixed(3);
      const c0 = el.grid.firstElementChild as HTMLElement;
      if (c0) { const k = outExpo((t - 31.0) / 0.6); c0.style.transform = `translateY(${(14 * (1 - k)).toFixed(1)}px)`; c0.style.opacity = k.toFixed(3); }
      // ---- 포인터(무대 좌표) ----
      const ptr = ptrAt(PTRK, t);
      el.ptr.style.transform = `translate(${(ptr.x - 3).toFixed(1)}px, ${(ptr.y - 2).toFixed(1)}px) scale(${ptr.down ? 0.88 : 1})`;
      el.ptr.style.opacity = (seg(t, 0.8, 0.4) * (1 - seg(t, DUR - 1.2, 0.5))).toFixed(3);
    },
  };
}
