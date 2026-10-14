// 장면 위 2D 주석의 공통 양식 — 라벨 칩·지시선 콜아웃·흐름(빛 꼬리)·맥박 고리.
// 점선·맨글씨 대신 같은 모양의 작은 유리 칩과 빛 꼬리만 쓴다(대표님 2026-10-10: 점선·설명 글씨가 화면 품질을 떨어뜨림).
type Tone = 'default' | 'warn' | 'ok';
export interface ChipOpt { a?: number; dot?: string; tone?: Tone; align?: 'left' | 'center' | 'right'; sub?: string; gauge?: number; gaugeCol?: string; size?: number }
type Pt = readonly [number, number, ...number[]];

export function makeAnnot(g: CanvasRenderingContext2D, o: { sans: (s: number, w?: number) => string; fg: string; muted: string }) {
  const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
  const TONE = {
    default: { bd: 'rgba(255,255,255,.13)', tx: o.fg, dot: '#e2b45c' },
    warn: { bd: 'rgba(240,96,90,.6)', tx: '#ffd9d6', dot: '#f0605a' },
    ok: { bd: 'rgba(95,196,168,.6)', tx: '#d8f5ec', dot: '#5fc4a8' },
  };
  /** 칩의 기준점(x, y) = 칩 아래 가운데(align 에 따라 왼쪽·오른쪽 끝). 반환: 칩 사각형 */
  function chip(x: number, y: number, text: string, c: ChipOpt = {}) {
    const a = c.a ?? 1; if (a <= 0.01) return null;
    const t = TONE[c.tone ?? 'default'], fs = c.size ?? 12, h = Math.round(fs * 2.1), padX = fs * 0.85;
    g.save(); g.globalAlpha = a;
    g.font = o.sans(fs, 600); const tw = g.measureText(text).width;
    g.font = o.sans(fs - 1, 500); const sw = c.sub ? g.measureText(c.sub).width + fs * 1.1 : 0;
    const dotW = fs * 0.95, gw = c.gauge != null ? fs * 3.4 : 0;
    const w = padX * 2 + dotW + tw + sw + (gw ? gw + fs * 0.8 : 0);
    const cw = g.canvas.width / (g.getTransform().a || 1);   // 화면 밖으로 잘리지 않게
    const x0 = clamp(c.align === 'left' ? x : c.align === 'right' ? x - w : x - w / 2, 8, Math.max(8, cw - w - 8)), y0 = y - h;
    g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 16; g.shadowOffsetY = 4;
    g.fillStyle = 'rgba(9,13,19,.84)'; g.beginPath(); g.roundRect(x0, y0, w, h, 7); g.fill();
    g.shadowColor = 'transparent'; g.strokeStyle = t.bd; g.lineWidth = 1; g.stroke();
    let cx = x0 + padX;
    g.fillStyle = c.dot ?? t.dot; g.beginPath(); g.arc(cx + fs * 0.28, y0 + h / 2, fs * 0.28, 0, Math.PI * 2); g.fill();
    cx += dotW;
    g.fillStyle = t.tx; g.font = o.sans(fs, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, cx, y0 + h / 2 + 0.5); cx += tw;
    if (c.sub) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(cx + fs * 0.5, y0 + h * 0.3, 1, h * 0.4); g.fillStyle = c.tone === 'warn' ? '#ff9d96' : o.muted; g.font = o.sans(fs - 1, 500); g.fillText(c.sub, cx + fs * 1.1, y0 + h / 2 + 0.5); cx += sw; }
    if (gw) {
      const gx = cx + fs * 0.8, gy = y0 + h / 2 - 2;
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(gx, gy, gw, 4, 2); g.fill();
      g.fillStyle = c.gaugeCol ?? t.dot; g.beginPath(); g.roundRect(gx, gy, Math.max(2, gw * clamp(c.gauge!, 0, 1)), 4, 2); g.fill();
    }
    g.restore();
    return { x: x0, y: y0, w, h };
  }
  /** 대상점(ax, ay)에 고리를 찍고 비스듬히 올라간 지시선 끝에 칩 */
  function callout(ax: number, ay: number, text: string, c: ChipOpt & { dir?: 1 | -1; rise?: number; run?: number } = {}) {
    const a = c.a ?? 1; if (a <= 0.01) return;
    const t = TONE[c.tone ?? 'default'], dir = c.dir ?? 1, rise = c.rise ?? 34, run = c.run ?? 18;
    const ex = ax + dir * rise * 0.7, ey = ay - rise, hx = ex + dir * run;
    g.save(); g.globalAlpha = a;
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ex, ey); g.lineTo(hx, ey); g.stroke();
    g.fillStyle = c.dot ?? t.dot; g.beginPath(); g.arc(ax, ay, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = c.dot ?? t.dot; g.globalAlpha = a * 0.45; g.beginPath(); g.arc(ax, ay, 6.5, 0, Math.PI * 2); g.stroke();
    g.restore();
    const fs = c.size ?? 12;
    chip(hx, ey + fs * 1.05, text, { ...c, align: dir > 0 ? 'left' : 'right' });
  }
  // 꺾은선(화면 좌표) 위 길이 s 지점
  function lens(pts: Pt[]) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return L; }
  function at(pts: Pt[], L: number[], s: number): [number, number] {
    s = clamp(s, 0, L[L.length - 1]); let i = 1; while (i < pts.length - 1 && L[i] < s) i++;
    const k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
  }
  /** 빛 꼬리 하나: 머리 위치 head(0~1), 꼬리 길이 tail(px) */
  function comet(pts: Pt[], head: number, c: { col: string; a?: number; tail?: number; w?: number; L?: number[] }) {
    if (pts.length < 2) return; const L = c.L ?? lens(pts), tot = L[L.length - 1]; if (tot < 1) return;
    const a = c.a ?? 1, tail = c.tail ?? 40, hs = head * tot, n = 14;
    g.save(); g.lineCap = 'round'; g.strokeStyle = c.col; g.shadowColor = c.col; g.shadowBlur = 10;
    let prev = at(pts, L, hs - tail);
    for (let k = 1; k <= n; k++) {
      const p = at(pts, L, hs - tail + (tail * k) / n);
      g.globalAlpha = a * (k / n) * (k / n); g.lineWidth = (c.w ?? 2.2) * (0.4 + 0.6 * (k / n));
      g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); g.stroke(); prev = p;
    }
    g.globalAlpha = a; g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(prev[0], prev[1], (c.w ?? 2.2) * 1.1, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  /** 같은 길을 따라 흐르는 빛 꼬리 n개 — 물자·보급의 흐름. upTo(0~1)까지만 흐른다(끊긴 길) */
  function flow(pts: Pt[], time: number, c: { col: string; a?: number; n?: number; speed?: number; tail?: number; w?: number; upTo?: number }) {
    if (pts.length < 2 || (c.a ?? 1) <= 0.01) return;
    const L = lens(pts), n = c.n ?? 4, up = c.upTo ?? 1;
    g.save(); g.globalAlpha = (c.a ?? 1) * 0.16; g.strokeStyle = c.col; g.lineWidth = 1.2; g.beginPath();
    const tot = L[L.length - 1]; let first = true;
    for (let s = 0; s <= tot * up; s += Math.max(4, tot / 60)) { const p = at(pts, L, s); if (first) { g.moveTo(p[0], p[1]); first = false; } else g.lineTo(p[0], p[1]); }
    g.stroke(); g.restore();
    for (let i = 0; i < n; i++) {
      const h = ((time * (c.speed ?? 0.35) + i / n) % 1) * up;
      comet(pts, h, { col: c.col, a: (c.a ?? 1) * Math.min(1, h * 6), tail: c.tail ?? 26, w: c.w ?? 2, L });
    }
  }
  function pulse(x: number, y: number, t: number, col: string, r = 14, a = 1) {
    const ph = t % 1; g.save(); g.strokeStyle = col; g.globalAlpha = a * (1 - ph); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 3 + ph * r, 0, Math.PI * 2); g.stroke(); g.restore();
  }
  return { chip, callout, comet, flow, pulse };
}
