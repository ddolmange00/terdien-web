// @ts-nocheck — 땅 위 표시(2D 덧그림): 헬기가 작게 보일 때의 기체 표시, 체크포인트 핀·이름(비행 비트), 주변 지점 아이콘·직행 안내선(주변 비트).
// 앱 지도와 같은 ID·이름·강조색(민트). 자리 = 실제 장면 좌표를 카메라로 비춘 곳 — 핀은 실제 땅 높이, 산 정상은 실제 꼭대기에 선다.
import { planOf, SAVED } from './phone';

const MINT = '#36cfc0', INK = 'rgba(8,12,16,.72)', FG = '#eef2f5', MUTED = '#aab4be';
const SANS = (px: number, w = 600) => `${w} ${px}px "Pretendard Variable", Pretendard, system-ui, sans-serif`;
const NUM = (px: number, w = 400) => `${w} ${px}px B612, "Pretendard Variable", sans-serif`;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const MAGVAR = 8.9;   // 앱과 같은 자편차(서편)

function chip(g, x: number, y: number, parts: { s: string; f: string; c: string; gap?: number }[], a: number) {
  let w = 0; for (const p of parts) { g.font = p.f; w += g.measureText(p.s).width + (p.gap ?? 0); }
  const H = 34, px = 12;
  g.globalAlpha = a;
  g.fillStyle = INK; g.beginPath(); g.roundRect(x, y - H, w + px * 2, H, 7); g.fill();
  let cx = x + px;
  for (const p of parts) { g.font = p.f; g.fillStyle = p.c; g.textBaseline = 'middle'; g.fillText(p.s, cx, y - H / 2 + 1); cx += g.measureText(p.s).width + (p.gap ?? 0); }
  g.textBaseline = 'alphabetic';
  return w + px * 2;
}

function chipW(g, parts: { s: string; f: string; gap?: number }[]) { let w = 0; for (const p of parts) { g.font = p.f; w += g.measureText(p.s).width + (p.gap ?? 0); } return w + 24; }

function hIcon(g, x: number, y: number, sel: boolean, a: number) {
  g.globalAlpha = a;
  g.fillStyle = sel ? MINT : 'rgba(238,242,245,.95)'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(8,12,16,.8)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#0b1116'; g.font = SANS(16, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', x, y + 1);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
function peakIcon(g, x: number, y: number, a: number) {
  g.globalAlpha = a;
  g.fillStyle = 'rgba(238,242,245,.95)'; g.strokeStyle = 'rgba(8,12,16,.8)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 12, y + 8); g.lineTo(x - 12, y + 8); g.closePath(); g.fill(); g.stroke();
}

export function drawHud(g, c) {
  const { pos, proj, heli, heliI, R, hAt, focal, xMax, H } = c;
  const hm = proj(heli.x, heli.y + 1.5, heli.z);     // 기체 표시 자리 — 핀 이름표가 가리지 않게
  const P = R.path;
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  const inView = (p, m = 0) => !p.behind && p.x > -m && p.x < xMax + m && p.y > -m && p.y < H + m;

  // ---------- 체크포인트 핀(비행 비트): 지난 지점 + 다음 지점. 지날 때 솟아오른다. 이름표끼리·기체 표시와 겹치지 않게 자리를 고른다
  const wP = sm(2.35, 2.75, pos) * (1 - sm(4.15, 4.5, pos));
  if (wP > 0.01) {
    const WP = planOf(R), pins = [];
    for (let k = 1; k < WP.length - 1; k++) {
      const w = WP[k];
      const passed = heliI >= w.i, next = !passed && heliI >= WP[k - 1].i;
      if (!passed && !next) continue;
      const gy = hAt(w.x, w.z), p = proj(w.x, gy + 6, w.z);
      if (!inView(p, 40)) continue;
      const pop = passed ? sm(0, 10, heliI - w.i) : 1;
      const parts = [
        { s: w.id, f: NUM(17, 700), c: passed ? MINT : FG, gap: 9 },
        { s: w.name, f: SANS(18, 600), c: FG, gap: 9 },
        { s: `${Math.round(gy)} m`, f: NUM(15, 400), c: MUTED },
      ];
      pins.push({ p, passed, pop, a: wP * (passed ? 1 : 0.7), parts, w: chipW(g, parts), d: p.dist });
    }
    pins.sort((u, v) => u.d - v.d);                        // 가까운 핀이 먼저 자리를 잡는다
    const taken = hm.behind ? [] : [[hm.x - 16, hm.y - 16, 32, 32]];
    const hit = (r) => taken.some((q) => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]);
    for (const pin of pins) {
      const { p } = pin; let best = null;
      for (const stem of [42, 80, 118, 156]) {
        for (const side of [1, -1]) {
          const x = side > 0 ? p.x - 8 : p.x + 8 - pin.w, y = p.y - stem * (pin.passed ? pin.pop : 1) - 6;
          const r = [x, y - 34, pin.w, 34];
          if (!hit(r) && x > 4 && x + pin.w < xMax) { best = { x, y, stem: stem * (pin.passed ? pin.pop : 1), r }; break; }
        }
        if (best) break;
      }
      if (!best) best = { x: p.x - 8, y: p.y - 48, stem: 42, r: [p.x - 8, p.y - 82, pin.w, 34] };
      taken.push(best.r);
      g.globalAlpha = pin.a;
      g.strokeStyle = 'rgba(238,242,245,.85)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - best.stem); g.stroke();
      g.fillStyle = pin.passed ? MINT : 'rgba(8,12,16,.6)'; g.strokeStyle = pin.passed ? 'rgba(8,12,16,.7)' : MINT; g.lineWidth = 2;
      g.beginPath(); g.arc(p.x, p.y, 5, 0, Math.PI * 2); g.fill(); g.stroke();
      chip(g, best.x, best.y, pin.parts, pin.a * (pin.passed ? sm(0.3, 1, pin.pop) : 1));
    }
  }

  // ---------- 주변 지점(주변 비트): 헬기장 H · 산 정상 ▲ — 현재 위치에서 방향·거리, 선택(HB00)까지 직행 안내선
  const wN = sm(5.45, 5.85, pos) * (1 - sm(6.3, 6.6, pos));
  if (wN > 0.01) {
    const WP = planOf(R), ridge = WP.find((w) => w.id === 'HP01');
    const pts = [
      { ...SAVED[0], x: WP[0].x, z: WP[0].z, y: hAt(WP[0].x, WP[0].z) },
      { ...SAVED[1], x: ridge.x, z: ridge.z, y: hAt(ridge.x, ridge.z) },
      { ...SAVED[2], y: hAt(SAVED[2].x, SAVED[2].z) },
      { ...SAVED[3], x: R.peak.x, z: R.peak.z, y: R.peak.elev },
    ];
    const brg = (x: number, z: number) => String(Math.round(((Math.atan2(x - heli.x, -(z - heli.z)) * 180) / Math.PI + 360 + MAGVAR) % 360)).padStart(3, '0');
    const nm = (x: number, z: number) => (Math.hypot(x - heli.x, z - heli.z) / 1852).toFixed(1);
    // 직행 안내선: 헬기 → 기지(헬기 높이에서 기지 위 150 m 로), 화면 밖으로 나가면 가장자리에 표
    const sel = pts[0];
    const hp = proj(heli.x, heli.y, heli.z);
    let last = null, cut = false;
    g.globalAlpha = wN; g.strokeStyle = MINT; g.lineWidth = 3; g.setLineDash([12, 10]); g.beginPath();
    for (let k = 0; k <= 96; k++) {
      const f = k / 96, x = heli.x + (sel.x - heli.x) * f, z = heli.z + (sel.z - heli.z) * f, y = heli.y + (sel.y + 150 - heli.y) * f;
      const p = proj(x, y, z);
      if (!inView(p)) { if (k > 0) cut = true; break; }
      if (k === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      last = p;
    }
    g.stroke(); g.setLineDash([]);
    if (cut && last) {
      const dx = last.x - hp.x, dy = last.y - hp.y, l = Math.hypot(dx, dy) || 1;
      const ax = last.x, ay = last.y;
      g.globalAlpha = wN; g.fillStyle = MINT;
      g.save(); g.translate(ax, ay); g.rotate(Math.atan2(dy, dx)); g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.restore();
      const bx = clamp(ax - (dx / l) * 30 - 150, 24, xMax - 330), by = clamp(ay - (dy / l) * 30 - 8, 60, H - 30);
      chip(g, bx, by, [
        { s: sel.id, f: NUM(17, 700), c: MINT, gap: 9 }, { s: sel.name, f: SANS(18, 600), c: FG, gap: 10 },
        { s: `${brg(sel.x, sel.z)}°`, f: NUM(17, 700), c: FG, gap: 8 }, { s: `${nm(sel.x, sel.z)} NM`, f: NUM(17, 700), c: FG },
      ], wN);
    }
    for (const q of pts) {
      const p = proj(q.x, q.y + (q.kind === 'M' ? 4 : 12), q.z);
      if (!inView(p, 20)) continue;
      const isSel = q === sel;
      if (q.kind === 'M') peakIcon(g, p.x, p.y, wN); else hIcon(g, p.x, p.y, isSel, wN);
      chip(g, p.x + 20, p.y + 17, q.kind === 'M'
        ? [{ s: q.id, f: NUM(16, 700), c: FG, gap: 8 }, { s: q.name, f: SANS(17, 600), c: FG, gap: 8 }, { s: `${Math.round(q.y)} m`, f: NUM(15, 400), c: MUTED }]
        : [{ s: q.id, f: NUM(16, 700), c: isSel ? MINT : FG, gap: 8 }, { s: q.name, f: SANS(17, 600), c: FG, gap: 8 }, { s: `${brg(q.x, q.z)}° ${nm(q.x, q.z)} NM`, f: NUM(15, 400), c: MUTED }], wN);
    }
  }

  // ---------- 작은 기체 표시: 헬기가 화면에서 26 px 보다 작아지면 고리 + 기수 방향 삼각형
  const hp = proj(heli.x, heli.y + 1.5, heli.z);
  if (!hp.behind) {
    const size = (19.5 * focal) / Math.max(hp.dist, 1);
    const aM = sm(26, 14, size) * sm(2.1, 2.5, pos) * (1 - sm(6.75, 6.95, pos));
    if (aM > 0.01 && inView(hp, 30)) {
      const hd = (heli.head * Math.PI) / 180;
      const q = proj(heli.x + Math.sin(hd) * 300, heli.y + 1.5, heli.z - Math.cos(hd) * 300);
      const ang = q.behind ? 0 : Math.atan2(q.y - hp.y, q.x - hp.x);
      g.globalAlpha = aM;
      g.strokeStyle = 'rgba(8,12,16,.55)'; g.lineWidth = 4.5; g.beginPath(); g.arc(hp.x, hp.y, 12, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(244,247,249,.96)'; g.lineWidth = 2; g.beginPath(); g.arc(hp.x, hp.y, 12, 0, Math.PI * 2); g.stroke();
      g.save(); g.translate(hp.x, hp.y); g.rotate(ang);
      g.fillStyle = 'rgba(244,247,249,.98)'; g.strokeStyle = 'rgba(8,12,16,.6)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -4.6); g.lineTo(-2.6, 0); g.lineTo(-5, 4.6); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
  }
  g.globalAlpha = 1;
  g.restore();
}
