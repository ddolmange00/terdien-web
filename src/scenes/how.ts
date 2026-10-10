// 일하는 방식 장면 — plan/screens.md §5-11 (HW-1a … HW-4a). 캔버스 2D.
// 축 원리: 일이 들어오면 먼저 기획하고 명세서를 쓴 뒤, 명세에 맞춰 역할을 나눠 만들고 검수하며, 배운 것은 데이터베이스에 쌓여 다음 일에 쓰인다.
// render(pos, time): pos = 비트 b + 전환 진행 k, k = 0 이면 비트 b 의 멈춘 화면.
import { HOW } from './how.meta';
import { makeAnnot } from './_annot';

type Ptr = { x: number; y: number; on: boolean };
const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
const eback = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createScene(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  const css = getComputedStyle(document.documentElement);
  const cv = (v: string, fb: string) => css.getPropertyValue(v).trim() || fb;
  const BG = cv('--bg', '#0c1016'), FG = cv('--fg', '#e6ebf1'), MUTED = cv('--muted', '#8796a8'), ACC = cv('--accent', '#e2b45c');
  const TEAL = '#5fc4a8', RED = '#f0605a', SKY = '#7fb4e6', VIO = '#b48cf0';
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const rgba = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };
  const A = makeAnnot(g, { sans: SANS, fg: FG, muted: MUTED });

  let W = 1, H = 1, DPR = 1, mobile = false;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height); mobile = W < 820; DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    if (mobile) { V.x = 16; V.y = H * 0.14; V.w = W - 32; V.h = H * 0.42; } else { V.x = W * 0.38; V.y = H * 0.14; V.w = W * 0.56; V.h = H * 0.72; }
  }

  // ---------- 그리기 도우미 ----------
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function glass(x: number, y: number, w: number, h: number, r: number, a: number, edge = 'rgba(255,255,255,.11)', glow?: string) {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a;
    g.shadowColor = glow ?? 'rgba(0,0,0,.5)'; g.shadowBlur = glow ? 26 : 22; g.shadowOffsetY = glow ? 0 : 8;
    g.fillStyle = 'rgba(15,21,29,.9)'; rr(x, y, w, h, r); g.fill();
    g.shadowColor = 'transparent';
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(0.4, 'rgba(255,255,255,0)'); g.fillStyle = gr; rr(x, y, w, h, r); g.fill();
    g.strokeStyle = edge; g.lineWidth = 1; rr(x + 0.5, y + 0.5, w - 1, h - 1, r); g.stroke();
    g.restore();
  }
  const squig = (x: number, y: number, w: number, a: number, seed: number, col = FG) => {
    g.save(); g.globalAlpha = a; g.strokeStyle = rgba(col, 0.36); g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i <= 36; i++) { const t = i / 36, xx = x + t * w, yy = y + Math.sin(t * 20 + seed) * 1.5 + Math.sin(t * 7 + seed * 2) * 0.8; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
    g.stroke(); g.restore();
  };
  const glowDot = (x: number, y: number, r: number, col: string, a: number) => { if (a <= 0.01) return; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.35, rgba(col, a * 0.35)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  // 역할 아이콘
  function icon(kind: number, x: number, y: number, s: number, col: string) {
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1.4, s * 0.12); g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 0) { g.beginPath(); g.arc(x - s * 0.1, y - s * 0.1, s * 0.32, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(x + s * 0.13, y + s * 0.13); g.lineTo(x + s * 0.42, y + s * 0.42); g.stroke(); }
    else if (kind === 1) { g.beginPath(); g.moveTo(x - s * 0.4, y + s * 0.38); g.lineTo(x, y - s * 0.42); g.lineTo(x + s * 0.4, y + s * 0.38); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.22, y + s * 0.02); g.lineTo(x + s * 0.22, y + s * 0.02); g.stroke(); }
    else if (kind === 2) { g.beginPath(); g.moveTo(x - s * 0.18, y - s * 0.3); g.lineTo(x - s * 0.42, y); g.lineTo(x - s * 0.18, y + s * 0.3); g.moveTo(x + s * 0.18, y - s * 0.3); g.lineTo(x + s * 0.42, y); g.lineTo(x + s * 0.18, y + s * 0.3); g.stroke(); }
    else { g.beginPath(); g.moveTo(x, y - s * 0.44); g.lineTo(x + s * 0.36, y - s * 0.28); g.lineTo(x + s * 0.32, y + s * 0.12); g.quadraticCurveTo(x + s * 0.22, y + s * 0.36, x, y + s * 0.46); g.quadraticCurveTo(x - s * 0.22, y + s * 0.36, x - s * 0.32, y + s * 0.12); g.lineTo(x - s * 0.36, y - s * 0.28); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.14, y + 0.0); g.lineTo(x - s * 0.02, y + s * 0.13); g.lineTo(x + s * 0.18, y - s * 0.1); g.stroke(); }
    g.restore();
  }
  const ROLES = [{ name: '조사', col: SKY }, { name: '설계', col: VIO }, { name: '구현', col: ACC }, { name: '검수', col: TEAL }];

  // ---------- 데이터(시드 고정) ----------
  const R = rng(1010);
  const SHELF = 3, PER = 11;
  const books = Array.from({ length: SHELF * PER }, (_, i) => ({ s: Math.floor(i / PER), i: i % PER, h: 0.62 + R() * 0.34, w: 0.7 + R() * 0.5, hue: [SKY, VIO, ACC, TEAL, '#d98a6a', '#8fb3c9'][Math.floor(R() * 6)], tilt: R() < 0.12 ? (R() - 0.5) * 0.16 : 0 }));
  const links: [number, number][] = []; for (let n = 0; n < 26; n++) { const a = Math.floor(R() * books.length); let b = Math.floor(R() * books.length); if (b === a) b = (b + 7) % books.length; links.push([a, b]); }
  const RELATED = [3, 15, 26];   // 3b 에서 뽑혀 나오는 기록
  const PROJECTS = [
    { name: '트레이딩', col: ACC, r: 0.34, sp: 0.16, ph: 0.2, sz: 1.2 }, { name: '녹조누리', col: TEAL, r: 0.52, sp: 0.11, ph: 1.4, sz: 1 }, { name: '비행 기록', col: SKY, r: 0.7, sp: 0.08, ph: 2.5, sz: 0.95 },
    { name: '문명', col: '#c9a26b', r: 0.88, sp: 0.06, ph: 4.1, sz: 1.05 }, { name: 'OptiFrame', col: '#e07a5f', r: 0.62, sp: 0.095, ph: 5.2, sz: 0.85 }, { name: '노무사 AI', col: VIO, r: 0.43, sp: 0.13, ph: 3.3, sz: 0.8 }, { name: '브레인스토밍', col: '#8fb3c9', r: 0.8, sp: 0.07, ph: 0.9, sz: 0.8 },
  ];
  const stars = Array.from({ length: 160 }, () => [R(), R(), R()]);

  const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);

  function render(pos: number, time: number, ptr: Ptr) {
    void ptr;
    const p1 = P(pos, 1), p2 = P(pos, 2), p3 = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = BG; g.fillRect(0, 0, W, H);
    const cx = V.x + V.w / 2, cy = V.y + V.h / 2, s = mobile ? 0.72 : 1, fs = mobile ? 10 : 12;
    // 바탕: 아주 옅은 별·격자
    g.save(); for (const [x, y, z] of stars) { g.globalAlpha = 0.12 + 0.25 * z * (0.6 + 0.4 * Math.sin(time * 0.8 + z * 9)); g.fillStyle = FG; g.fillRect(V.x - 60 + x * (V.w + 120), y * H, 1.2, 1.2); } g.restore();

    // ---------- 카드 배치(상태 사이를 보간) ----------
    const cw = Math.min(V.w * 0.22, 200 * s), ch = cw * 0.78;
    const rowY = cy - ch / 2, gap = (V.w - cw * 4) / 5;
    const L1 = ROLES.map((_, i) => ({ x: V.x + gap + i * (cw + gap), y: rowY, sc: 1, a: 1 }));
    const L2 = ROLES.map((_, i) => i === 2 ? { x: V.x + V.w * 0.02, y: cy - ch / 2, sc: 1, a: 1 } : i === 3 ? { x: V.x + V.w * 0.4, y: cy - ch / 2, sc: 1, a: 1 } : { x: V.x + V.w * 0.02 + i * (cw * 0.62), y: V.y - 6, sc: 0.55, a: 0.45 });
    const L3 = ROLES.map((_, i) => ({ x: V.x + i * (cw * 0.62 + 8), y: V.y - 6, sc: 0.55, a: 0.0 }));
    const L4 = ROLES.map((_, i) => ({ x: V.x + gap * 0.5 + i * (V.w - gap) / 4, y: V.y + 2, sc: 0.78, a: 1 }));
    const k12 = eio(sm(0, 0.35, p2)), k23 = eio(sm(0, 0.3, p3)), k34 = eio(sm(0, 0.35, p4)), k45 = eio(sm(0, 0.3, p5));
    const lay = ROLES.map((_, i) => {
      let o = { ...L1[i] };
      const mix = (b: typeof o, t: number) => { o = { x: lerp(o.x, b.x, t), y: lerp(o.y, b.y, t), sc: lerp(o.sc, b.sc, t), a: lerp(o.a, b.a, t) }; };
      mix(L2[i], k12); mix(L3[i], k23); mix(L4[i], k34); mix({ ...L4[i], a: 0 }, k45);
      return o;
    });
    const appear = (i: number) => p1 > 0 ? eback(clamp((p1 - 0.5 - i * 0.08) / 0.3, 0, 1)) : 0;   // 명세가 다 쓰인 뒤 역할이 나뉜다

    // ---------- HW-1: 빛점 + 메시지(지시) → 명세서(기획) → 명세에 맞춰 역할 카드 ----------
    const orbA = 1 - sm(0.12, 0.32, p1);
    const dw = 220 * s, dh = 92 * s, dx = cx - dw / 2, dy = V.y + V.h * 0.06;   // 명세서 자리
    if (orbA > 0.01) {
      // 0단계: 빛점과 지시 한 줄. 1b 초반에 명세서 자리로 접혀 올라간다
      const k = sm(0.12, 0.32, p1), ox = lerp(cx, cx, k), oy = lerp(cy - 18 * s, dy + dh / 2, k);
      glowDot(ox, oy, 70 * s * (1 + 0.08 * Math.sin(time * 2)) * (1 - 0.5 * k), ACC, 0.55 * orbA); glowDot(ox, oy, 12 * s, '#fff6dc', orbA);
      const mw = 230 * s, mh = 36 * s, my0 = oy + 34 * s * (1 - k); glass(ox - mw / 2, my0, mw, mh, mh / 2, orbA);
      g.save(); g.globalAlpha = orbA; g.fillStyle = ACC; g.beginPath(); g.arc(ox - mw / 2 + 18 * s, my0 + mh / 2, 3.2 * s, 0, TAU); g.fill(); g.restore();
      squig(ox - mw / 2 + 30 * s, my0 + mh / 2, mw * (0.62 + 0.04 * Math.sin(time)), orbA, 1.3);
      if (Math.floor(time * 1.6) % 2 === 0) { g.save(); g.globalAlpha = orbA; g.fillStyle = FG; g.fillRect(ox - mw / 2 + 30 * s + mw * 0.66, my0 + mh / 2 - 8 * s, 1.6, 16 * s); g.restore(); }
    }
    // 명세서: 항목이 하나씩 채워지고 체크된다(기획) → 다 쓰이면 명세에서 역할 카드로 빛이 나간다
    const docA = sm(0.2, 0.36, p1) * (1 - k12);
    if (docA > 0.01) {
      const ready = sm(0.42, 0.5, p1);
      // 명세 → 역할 연결선(명세가 끝난 뒤)
      if (ready > 0) ROLES.forEach((r, i) => { const L = lay[i], tx = L.x + cw / 2; g.save(); g.globalAlpha = docA * ready * 0.4; g.strokeStyle = rgba(r.col, 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(cx, dy + dh); g.bezierCurveTo(cx, dy + dh + 40, tx, L.y - 40, tx, L.y); g.stroke(); g.restore(); A.comet([[cx, dy + dh], [lerp(cx, tx, 0.5), lerp(dy + dh, L.y, 0.5)], [tx, L.y]], (time * 0.35 + i * 0.25) % 1, { col: r.col, tail: 30, w: 1.6, a: docA * ready * 0.8 }); });
      glass(dx, dy, dw, dh, 12 * s, docA, 'rgba(226,180,92,.42)');
      g.save(); g.globalAlpha = docA;
      // 머리: 문서 아이콘 + '명세서'
      const ix = dx + 14 * s, iy = dy + 12 * s, iw = 12 * s, ih = 15 * s;
      g.strokeStyle = ACC; g.lineWidth = 1.4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(ix, iy); g.lineTo(ix + iw * 0.65, iy); g.lineTo(ix + iw, iy + ih * 0.28); g.lineTo(ix + iw, iy + ih); g.lineTo(ix, iy + ih); g.closePath(); g.stroke();
      g.fillStyle = FG; g.font = SANS(fs + 1, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('명세서', ix + iw + 8 * s, iy + ih / 2);
      // 항목 셋: 쓰이고(물결이 자라고) 체크된다
      for (let n = 0; n < 3; n++) {
        const ry = dy + 40 * s + n * 17 * s, w0 = sm(0.22 + n * 0.06, 0.32 + n * 0.06, p1), ck = sm(0.3 + n * 0.06, 0.36 + n * 0.06, p1), bx = dx + 16 * s, bs = 9 * s;
        if (w0 <= 0) continue;
        g.globalAlpha = docA * w0;
        g.strokeStyle = ck > 0.5 ? ACC : 'rgba(230,235,241,.45)'; g.lineWidth = 1.2; rr(bx, ry - bs / 2, bs, bs, 2); g.stroke();
        if (ck > 0) { g.strokeStyle = ACC; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bx + bs * 0.2, ry); g.lineTo(bx + bs * 0.42, ry + bs * 0.24); g.lineTo(bx + bs * 0.2 + (bs * 0.62) * ck, ry - bs * 0.28 * ck); g.stroke(); }
        g.restore(); squig(bx + bs + 8 * s, ry, (dw - 50 * s) * (n === 2 ? 0.6 : 0.85) * w0, docA * w0, n * 1.7); g.save(); g.globalAlpha = docA;
      }
      g.restore();
      A.chip(dx + dw - 4, dy - 6, '기획 · 명세', { a: docA * sm(0.24, 0.34, p1), dot: ACC, align: 'right', size: fs, sub: '계획부터' });
      if (ready > 0) A.chip(cx, dy + dh + (mobile ? 16 : 22), '명세에 맞춰 역할 분담', { a: docA * ready * sm(0.5, 0.62, p1), size: fs - 1 });
    }

    // 역할 카드(HW-1b ~ HW-2a, 4a 직전에 다시)
    const cardsVisible = p1 > 0.2 && k45 < 1;
    if (cardsVisible) ROLES.forEach((r, i) => {
      const L = lay[i], ap = Math.min(appear(i), 1) * L.a; if (ap <= 0.01) return;
      const w = cw * L.sc, h = ch * L.sc, x = L.x, y = L.y + (1 - Math.min(1, appear(i))) * 14;
      const working = pos >= 1 && pos < 2.2;
      glass(x, y, w, h, 12 * L.sc, ap, rgba(r.col, 0.38), working && (i === 2 || i === 3) ? rgba(r.col, 0.0) : undefined);
      g.save(); g.globalAlpha = ap;
      // 머리: 아이콘 + 이름
      const isz = 22 * s * L.sc; g.fillStyle = rgba(r.col, 0.14); rr(x + 12 * L.sc, y + 12 * L.sc, isz + 10 * L.sc, isz + 10 * L.sc, 8 * L.sc); g.fill();
      icon(i, x + 12 * L.sc + (isz + 10 * L.sc) / 2, y + 12 * L.sc + (isz + 10 * L.sc) / 2, isz * 0.9, r.col);
      g.fillStyle = FG; g.font = SANS((mobile ? 12 : 15) * L.sc, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(r.name, x + isz + 30 * L.sc, y + 12 * L.sc + (isz + 10 * L.sc) / 2);
      if (L.sc > 0.7) {
        // 일하는 표시: 물결 두 줄 + 진행 막대(대기 루프)
        squig(x + 14, y + h * 0.58, w - 28, ap * 0.9, i * 2.1); if (!mobile) squig(x + 14, y + h * 0.58 + 14, (w - 28) * 0.62, ap * 0.7, i * 3.3);
        const prog = (time * (0.12 + i * 0.03) + i * 0.27) % 1;
        g.fillStyle = 'rgba(255,255,255,.08)'; rr(x + 14, y + h - 18, w - 28, 4, 2); g.fill();
        g.fillStyle = r.col; rr(x + 14, y + h - 18, (w - 28) * (pos >= 1 && pos < 1.98 ? prog : 0.35 + 0.65 * sm(0, 1, p1)), 4, 2); g.fill();
      }
      g.restore();
    });

    // ---------- HW-2a: 조각 → 확인 빛 → 통과는 완료 칸, 걸린 것은 되돌아감 ----------
    const pipeA = sm(0.25, 0.5, p2) * (1 - sm(0, 0.25, p3));
    if (pipeA > 0.01) {
      const src = lay[2], chk = lay[3];
      const bx = V.x + V.w * 0.78, by = cy - ch * 0.7, bw = V.w * 0.2, bh = ch * 1.4;
      glass(bx, by, bw, bh, 12, pipeA, 'rgba(95,196,168,.32)');
      g.save(); g.globalAlpha = pipeA; g.fillStyle = MUTED; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('완료', bx + 12, by + 10); g.restore();
      // 확인 빛
      const scanX = chk.x + cw * 0.15 + (cw * 0.7) * (0.5 + 0.5 * Math.sin(time * 3.2));
      g.save(); g.globalAlpha = pipeA * 0.9; const sg = g.createLinearGradient(scanX - 16, 0, scanX + 16, 0); sg.addColorStop(0, 'rgba(95,196,168,0)'); sg.addColorStop(0.5, 'rgba(160,255,225,.55)'); sg.addColorStop(1, 'rgba(95,196,168,0)'); g.fillStyle = sg; g.fillRect(scanX - 16, chk.y + 8, 32, ch - 16); g.restore();
      // 조각: 시간으로 흐름(머무는 동안도 계속), 5개 중 1개는 걸림
      const tile = 26 * s, done = Math.floor(sm(0.3, 1, p2) * 5 + (pos >= 2 && pos < 2.9 ? time * 0.4 : 0));
      for (let n = 0; n < 4; n++) {
        const t = ((time * 0.32 + n / 4) % 1), fail = n === 2;
        const ax = src.x + cw - 8, ay = cy - tile / 2, kx = chk.x + cw / 2 - tile / 2, kxe = bx + bw / 2 - tile / 2;
        let x = 0, y = ay, edge = 'rgba(255,255,255,.18)', fillA = 0.9;
        if (t < 0.4) { x = lerp(ax, kx, eio(t / 0.4)); }
        else if (t < 0.55) { x = kx; if (fail && t > 0.48) edge = rgba(RED, 0.9); }
        else if (!fail) { x = lerp(kx, kxe, eio((t - 0.55) / 0.45)); edge = rgba(TEAL, 0.95); y = lerp(ay, by + bh * 0.55, eio((t - 0.55) / 0.45)); fillA = 1 - sm(0.92, 1, t); }
        else { const u = eio((t - 0.55) / 0.45); x = lerp(kx, ax - tile, u); y = ay + Math.sin(u * Math.PI) * 46 * s; edge = rgba(RED, 0.9 * (1 - u)); fillA = 1 - sm(0.9, 1, t); }
        g.save(); g.globalAlpha = pipeA * fillA; g.fillStyle = 'rgba(226,180,92,.16)'; rr(x, y, tile, tile, 6); g.fill(); g.strokeStyle = edge; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = rgba(ACC, 0.7); g.fillRect(x + 7, y + 9, tile - 14, 2); g.fillRect(x + 7, y + 15, (tile - 14) * 0.6, 2); g.restore();
        if (fail && t > 0.5 && t < 0.62) A.chip(kx + tile / 2, y - 10, '다시', { a: pipeA, tone: 'warn', size: fs - 1 });
      }
      // 완료 칸에 쌓인 조각
      for (let n = 0; n < Math.min(9, 3 + done); n++) { const c = n % 3, r2 = Math.floor(n / 3), tx = bx + 14 + c * (tile * 0.8 + 6), ty = by + bh - 16 - (r2 + 1) * (tile * 0.8 + 6); g.save(); g.globalAlpha = pipeA; g.fillStyle = 'rgba(95,196,168,.12)'; rr(tx, ty, tile * 0.8, tile * 0.8, 5); g.fill(); g.strokeStyle = rgba(TEAL, 0.8); g.lineWidth = 1.2; g.stroke(); g.restore(); }
      A.chip(chk.x + cw / 2, chk.y - 12, '검수', { a: pipeA * sm(0.4, 0.7, p2), tone: 'ok', size: fs });
    }

    // ---------- HW-3: 데이터베이스(표 3개 × 기록 11칸, 기록끼리 관계선) ----------
    const shelfA = sm(0.1, 0.45, p3) * (1 - sm(0.05, 0.4, p5));
    const shelfDim = 1 - 0.6 * sm(0, 0.4, p5);
    const sx0 = V.x + V.w * (mobile ? 0.04 : 0.08), sw = V.w * (mobile ? 0.92 : 0.84), sy0 = V.y + V.h * 0.16, shH = V.h * 0.22;
    const unit = sw / (PER + 1.5);
    const bookRect = (b: (typeof books)[number]) => { const bwid = unit * 0.74, x = sx0 + unit * 0.62 + b.i * unit, y1 = sy0 + (b.s + 1) * shH + b.s * 10, hh = shH * 0.58; return { x, y: y1 - shH * 0.43 - hh / 2, w: bwid, h: hh }; };
    if (shelfA > 0.01) {
      g.save(); g.globalAlpha = shelfA * shelfDim;
      for (let s2 = 0; s2 < SHELF; s2++) { const y = sy0 + (s2 + 1) * shH + s2 * 10, top = y - shH * 0.86; g.fillStyle = 'rgba(255,255,255,.028)'; rr(sx0, top, sw, shH * 0.86, 10); g.fill(); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(sx0 + unit * 0.3, top + 8, 2, shH * 0.86 - 16); }
      const rise = eout(sm(0.1, 0.55, p3));
      books.forEach((b, n) => {
        const q = bookRect(b), k = clamp(rise * 1.4 - (n % PER) * 0.035, 0, 1); if (k <= 0) return;
        const pulled = RELATED.includes(n) ? eio(sm(0.25, 0.75, p4)) : 0; if (pulled > 0.98) return;
        // 기록 한 칸: 색 띠(종류) + 필드 줄
        g.save(); g.translate(q.x + q.w / 2, q.y + q.h / 2 + (1 - k) * 14); g.globalAlpha = shelfA * shelfDim * k * (1 - pulled);
        const hw = q.w / 2, hh = q.h / 2;
        g.fillStyle = rgba(b.hue, 0.13); rr(-hw, -hh, q.w, q.h, 4); g.fill(); g.strokeStyle = rgba(b.hue, 0.5); g.lineWidth = 1; g.stroke();
        g.fillStyle = rgba(b.hue, 0.85); rr(-hw + 3, -hh + 3, q.w - 6, 3, 1.5); g.fill();
        g.fillStyle = 'rgba(230,235,241,.28)'; for (let f = 0; f < 3; f++) g.fillRect(-hw + 4, -hh + q.h * (0.36 + f * 0.2), (q.w - 8) * (f === 2 ? 0.55 * b.w : 0.9 * b.h + 0.1), 1.5);
        g.restore();
      });
      g.restore();
      // 날아와 꽂히는 종잇조각
      if (p3 > 0.3 && p3 < 1) for (let n = 0; n < 7; n++) {
        const u = sm(0.3 + n * 0.06, 0.62 + n * 0.06, p3); if (u <= 0 || u >= 1) continue;
        const b = books[(n * 5 + 2) % books.length], q = bookRect(b), fx = V.x + V.w * 0.95, fy = V.y + V.h * 0.2;
        const x = lerp(fx, q.x + q.w / 2, eio(u)), y = lerp(fy, q.y + 4, eio(u)) - Math.sin(u * Math.PI) * 70 * s;
        g.save(); g.translate(x, y); g.rotate((1 - u) * 1.2 + n); g.globalAlpha = shelfA * (1 - sm(0.85, 1, u)); g.fillStyle = '#f3ead6'; g.fillRect(-7, -9, 14, 18); g.fillStyle = 'rgba(80,60,30,.5)'; g.fillRect(-4, -5, 8, 1.2); g.fillRect(-4, -1, 8, 1.2); g.fillRect(-4, 3, 5, 1.2); g.restore();
        if (u > 0.8) glowDot(q.x + q.w / 2, q.y + 4, 22, ACC, (1 - u) * 4);
      }
      // 기록을 잇는 관계선
      const net = sm(0.55, 1, p3);
      if (net > 0) { g.save(); links.forEach(([a, b2], n) => { const t = clamp(net * 1.6 - (n / links.length) * 0.6, 0, 1); if (t <= 0) return; const qa = bookRect(books[a]), qb = bookRect(books[b2]); const ax = qa.x + qa.w / 2, ay = qa.y + qa.h * 0.3, bxx = qb.x + qb.w / 2, byy = qb.y + qb.h * 0.3, mx = (ax + bxx) / 2, my = Math.min(ay, byy) - 30 - Math.abs(ax - bxx) * 0.12; g.globalAlpha = shelfA * shelfDim * 0.55 * t; g.strokeStyle = rgba(ACC, 0.8); g.lineWidth = 1; g.beginPath(); g.moveTo(ax, ay); const steps = 18; for (let q = 1; q <= Math.ceil(steps * t); q++) { const e = q / steps; g.lineTo((1 - e) * (1 - e) * ax + 2 * e * (1 - e) * mx + e * e * bxx, (1 - e) * (1 - e) * ay + 2 * e * (1 - e) * my + e * e * byy); } g.stroke(); g.fillStyle = rgba(ACC, 0.9); g.beginPath(); g.arc(ax, ay, 1.8, 0, TAU); g.fill(); }); g.restore(); }
      A.chip(sx0 + sw - 4, sy0 - 4, '데이터베이스', { a: shelfA * shelfDim * sm(0.4, 0.7, p3) * (1 - sm(0, 0.2, p4)), align: 'right', sub: '기록끼리 연결', size: fs });
    }
    // HW-3b: 새 지시 → 관련 기록이 뽑혀 작업 카드에 붙음
    if (p4 > 0 && k45 < 1) {
      const nA = sm(0, 0.2, p4) * (1 - k45);
      const ox = V.x + V.w * 0.5, oy = V.y + V.h * 0.06;
      void ox; void oy;
      RELATED.forEach((bi, n) => {
        const u = eio(sm(0.25 + n * 0.08, 0.7 + n * 0.08, p4)); if (u <= 0) return;
        const q = bookRect(books[bi]), L = lay[[0, 1, 2][n]], tx = L.x + cw * L.sc - 18, ty = L.y + 10;
        const x = lerp(q.x + q.w / 2, tx, u), y = lerp(q.y + q.h / 2, ty, u) - Math.sin(u * Math.PI) * 50 * s, w = lerp(q.w, 12, u), h = lerp(q.h, 16, u);
        glowDot(x, y, 30 * s, books[bi].hue, 0.5 * nA * (1 - u * 0.5));
        g.save(); g.globalAlpha = nA; g.fillStyle = rgba(books[bi].hue, 0.5); rr(x - w / 2, y - h / 2, w, h, 3); g.fill(); g.strokeStyle = books[bi].hue; g.lineWidth = 1.4; g.stroke(); g.restore();
      });
      A.chip(V.x + V.w / 2, V.y + V.h * 0.98, '새 일은 관련 기록부터 꺼내 시작', { a: nA * sm(0.6, 0.85, p4), size: fs, dot: ACC });
    }

    // ---------- HW-4a: 관제 — 프로젝트 궤도와 가운데 관제판 ----------
    const ctl = sm(0.2, 0.7, p5);
    if (ctl > 0.01) {
      const ocx = cx, ocy = cy + V.h * 0.02, R0 = Math.min(V.w * 0.52, V.h * 0.95), squash = 0.4;
      // 궤도
      g.save(); g.globalAlpha = ctl * 0.6; PROJECTS.forEach(pj => { g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; g.beginPath(); g.ellipse(ocx, ocy, R0 * pj.r, R0 * pj.r * squash, 0, 0, TAU); g.stroke(); }); g.restore();
      // 관제판
      const pw = Math.min(V.w * 0.3, 260 * s), ph = pw * 0.62, px = ocx - pw / 2, py = ocy - ph / 2;
      const pos2 = PROJECTS.map(pj => { const a = pj.ph + time * pj.sp * (0.6 + 0.4 * ctl) + (1 - ctl) * 2; return { x: ocx + Math.cos(a) * R0 * pj.r * lerp(1.6, 1, eout(ctl)), y: ocy + Math.sin(a) * R0 * pj.r * squash * lerp(1.6, 1, eout(ctl)), back: Math.sin(a) < 0 }; });
      // 뒤쪽 행성 먼저
      const drawPlanet = (n: number) => { const pj = PROJECTS[n], q = pos2[n], r = 13 * s * pj.sz * (q.back ? 0.85 : 1); glowDot(q.x, q.y, r * 3.2, pj.col, 0.45 * ctl); g.save(); g.globalAlpha = ctl * (q.back ? 0.75 : 1); const gr = g.createRadialGradient(q.x - r * 0.35, q.y - r * 0.4, r * 0.1, q.x, q.y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, pj.col); gr.addColorStop(1, rgba(pj.col, 0.35)); g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill(); g.restore(); };
      PROJECTS.forEach((_, n) => pos2[n].back && drawPlanet(n));
      glass(px, py, pw, ph, 14, ctl, 'rgba(226,180,92,.35)', 'rgba(226,180,92,.16)');
      g.save(); g.globalAlpha = ctl;
      g.fillStyle = FG; g.font = SANS(mobile ? 11 : 13, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('관제', px + 14, py + 12);
      const live = Math.floor(time * 1.2) % 2 === 0; g.fillStyle = live ? TEAL : rgba(TEAL, 0.4); g.beginPath(); g.arc(px + pw - 16, py + 18, 3.5, 0, TAU); g.fill();
      // 프로젝트별 상태 줄
      const rowsN = PROJECTS.length, rh = (ph - 40) / rowsN;
      PROJECTS.forEach((pj, n) => {
        const y = py + 34 + n * rh + rh / 2, flash = Math.max(0, 1 - (((time * 0.55 + n * 0.37) % 1) * 3));
        g.fillStyle = pj.col; g.beginPath(); g.arc(px + 18, y, 3, 0, TAU); g.fill();
        if (!mobile) { g.fillStyle = rgba(FG, 0.85); g.font = SANS(fs - 2, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(pj.name, px + 28, y); }
        const bx2 = px + (mobile ? 28 : pw * 0.42), bw2 = px + pw - 14 - bx2;
        g.fillStyle = 'rgba(255,255,255,.07)'; rr(bx2, y - 2, bw2, 4, 2); g.fill();
        g.fillStyle = rgba(pj.col, 0.55 + 0.45 * flash); rr(bx2, y - 2, bw2 * (0.3 + 0.6 * ((n * 0.37 + 0.2) % 1)), 4, 2); g.fill();
      });
      g.restore();
      // 행성 → 관제판 신호
      PROJECTS.forEach((pj, n) => { const q = pos2[n], t = ((time * 0.5 + n * 0.29) % 1); const tx = px + 18, ty = py + 34 + n * rh + rh / 2; const pts: [number, number][] = []; for (let k = 0; k <= 14; k++) { const e = k / 14; pts.push([lerp(q.x, tx, e), lerp(q.y, ty, e) - Math.sin(e * Math.PI) * 24]); } A.comet(pts, t, { col: pj.col, tail: 40, w: 1.8, a: ctl * sm(0, 0.15, t) * (1 - sm(0.9, 1, t)) }); });
      PROJECTS.forEach((_, n) => !pos2[n].back && drawPlanet(n));
      // 이름 칩(앞쪽 행성만, 겹침 줄이기)
      if (!mobile) PROJECTS.forEach((pj, n) => { const q = pos2[n]; if (q.x > px - 60 && q.x < px + pw + 60 && q.y > py - 40 && q.y < py + ph + 30) return; A.chip(q.x, q.y - 18, pj.name, { a: ctl * (q.back ? 0.6 : 0.95), dot: pj.col, size: fs - 1 }); });
    }
  }

  function still(pos: number) { render(pos, 0, { x: 0, y: 0, on: false }); return canvas.toDataURL('image/webp', 0.85); }
  resize();
  return { resize, render, still, ready: (document.fonts?.ready ?? Promise.resolve()).then(() => undefined), beats: HOW.durations.length };
}
