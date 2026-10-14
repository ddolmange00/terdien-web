// 1인 노무사 마케팅 AI 장면 — plan/screens.md §5-9 (LB-1a … LB-4b). 캔버스 2D, 시연 데이터(시드 고정), 사무소·고객 정보 없음.
// 축 원리: 고객의 말이 키워드가 되고, 광고가 되고, 문의가 되어 다시 데이터로 돌아온다.
// render(pos, time, pointer): pos = 비트 b + 전환 진행 k. k = 0 이면 비트 b 의 멈춘 화면(대기 루프는 time 으로만 움직인다).
import { LABOR } from './labor-office.meta';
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
  const ctx = canvas.getContext('2d')!;
  const g = ctx;
  const css = getComputedStyle(document.documentElement);
  const cssv = (v: string, fb: string) => css.getPropertyValue(v).trim() || fb;
  const BGC = cssv('--bg', '#0c1016'), FG = cssv('--fg', '#e6ebf1'), MUTED = cssv('--muted', '#8796a8'), LINE = cssv('--line', '#223042');
  const VIO = '#9d8df1', TEAL = '#5fc4a8', RED = '#f0605a', AMB = '#e2b45c';
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s: number, w = 600) => `${w} ${s}px ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, monospace`;
  const alpha = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };
  const A = makeAnnot(g, { sans: SANS, fg: FG, muted: MUTED });

  // ---------------- 화면 기하 ----------------
  let W = 1, H = 1, DPR = 1, mobile = false, S = 100;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  const X = (u: number) => V.x + u * V.w, Y = (v: number) => V.y + v * V.h;
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height); DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    mobile = W < 820;
    if (mobile) { V.x = 16; V.y = H * 0.14; V.w = W - 32; V.h = H * 0.44; }
    else { V.x = W * 0.06; V.y = H * 0.08; V.w = W * 0.88; V.h = H * 0.84; }   // 영상: 화면 전체 구도
    S = Math.min(V.w, V.h);
    photo = makePhoto();
  }

  // ---------------- 데이터(시드 고정) ----------------
  const R = rng(20261011);
  const CL = [
    { label: '허리 산재', u: 0.3, v: 0.4, f: 1, words: ['허리', '디스크', '산재 신청', '요추', '무거운 짐', '허리 통증'] },
    { label: '어깨 통증', u: 0.58, v: 0.27, f: 0.78, words: ['어깨', '회전근개', '팔 저림', '통증'] },
    { label: '출퇴근 사고', u: 0.72, v: 0.56, f: 0.62, words: ['퇴근길', '교통사고', '출퇴근', '오토바이'] },
    { label: '요양보호사', u: 0.46, v: 0.7, f: 0.5, words: ['요양보호사', '돌봄', '야간 근무'] },
    { label: '승인 여부', u: 0.17, v: 0.66, f: 0.42, words: ['승인', '불승인', '신청 방법'] },
  ];
  const CARDS = [
    { kind: 'search', u: 0.04, v: 0.06, w: 0.46, h: 0.15, d: 0.9 },
    { kind: 'board', u: 0.54, v: 0.18, w: 0.42, h: 0.38, d: 1.2 },
    { kind: 'news', u: 0.06, v: 0.38, w: 0.4, h: 0.36, d: 0.7 },
  ];
  type Pill = { t: string; c: number; ou: number; ov: number; t0: number; ang: number; rad: number };
  const pills: Pill[] = [];
  CL.forEach((c, ci) => {
    const n = Math.round(4 + c.f * 7);
    for (let k = 0; k < n; k++) {
      const card = CARDS[(ci + k) % 3];
      pills.push({ t: c.words[k % c.words.length], c: ci, ou: card.u + 0.06 + R() * (card.w - 0.16), ov: card.v + 0.05 + R() * (card.h - 0.1), t0: R() * 0.24, ang: R() * TAU, rad: 0.5 + R() * 0.6 });
    }
  });
  const PRIV = ['김○○', '010-●●●●', '○○동 ○○번지', '이○○', '주민번호 ●●●', '연락처'].map((t, i) => ({ t, v: 0.22 + i * 0.11, t0: 0.12 + i * 0.07 }));
  // 지도(가상 도시)
  const MAP = (() => {
    const r = rng(77), blocks: { u: number; v: number; w: number; h: number; s: number }[] = [];
    const xs = [0, 0.11, 0.2, 0.33, 0.41, 0.55, 0.63, 0.78, 0.86, 1], ys = [0, 0.13, 0.27, 0.36, 0.52, 0.62, 0.78, 0.88, 1];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const u0 = xs[i] + 0.012, v0 = ys[j] + 0.016, w = xs[i + 1] - xs[i] - 0.024, h = ys[j + 1] - ys[j] - 0.032;
      if (r() < 0.2) { blocks.push({ u: u0, v: v0, w: w / 2 - 0.004, h, s: r() }); blocks.push({ u: u0 + w / 2 + 0.004, v: v0, w: w / 2 - 0.004, h, s: r() }); }
      else blocks.push({ u: u0, v: v0, w, h, s: r() });
    }
    const pins: { u: number; v: number; ok: number; t0: number }[] = [];
    const okSet = [{ u: 0.555, v: 0.505, ok: 1 }, { u: 0.32, v: 0.54, ok: 2 }, { u: 0.8, v: 0.5, ok: 3 }];
    for (let i = 0; i < 22; i++) pins.push({ u: 0.06 + r() * 0.88, v: 0.08 + r() * 0.84, ok: 0, t0: r() });
    okSet.forEach((p, i) => { pins[i * 7 + 3] = { ...p, t0: pins[i * 7 + 3].t0 }; });
    return { blocks, xs, ys, pins };
  })();
  const DOTS = Array.from({ length: 64 }, (_, i) => { const r = R(); return { ph: i / 64, r, src: R() < 0.55 ? 0 : 1, j: R() }; });
  const PASS = [1, 0.5, 0.26];

  // 흐림 처리한 거리 사진(가상)
  let photo: HTMLCanvasElement | null = null;
  function makePhoto() {
    const c = document.createElement('canvas'), w = 360, h = 220; c.width = w; c.height = h;
    const x = c.getContext('2d')!, r = rng(9);
    const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2b3550'); sky.addColorStop(0.55, '#6d6a8a'); sky.addColorStop(1, '#3a3a44'); x.fillStyle = sky; x.fillRect(0, 0, w, h);
    x.filter = 'blur(5px)';
    for (let i = 0; i < 9; i++) { const bx = i * 44 - 10 + r() * 10, bw = 30 + r() * 26, bh = 70 + r() * 90; x.fillStyle = `hsl(${220 + r() * 30},${10 + r() * 12}%,${16 + r() * 14}%)`; x.fillRect(bx, h * 0.72 - bh, bw, bh); for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(255,${200 + r() * 40},${120 + r() * 60},${0.35 + r() * 0.4})`; x.fillRect(bx + 4 + (k % 3) * (bw / 3.4), h * 0.72 - bh + 8 + Math.floor(k / 3) * 14, 5, 6); } }
    x.fillStyle = '#26262c'; x.fillRect(0, h * 0.72, w, h); x.fillStyle = 'rgba(255,220,150,.5)'; for (let i = 0; i < 8; i++) x.fillRect(i * 48, h * 0.83, 22, 3);
    x.fillStyle = 'rgba(157,141,241,.55)'; x.fillRect(w * 0.44, h * 0.38, w * 0.2, h * 0.09);   // 게시대 자리
    x.filter = 'none';
    return c;
  }

  // ---------------- 그리기 도우미 ----------------
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const glass = (x: number, y: number, w: number, h: number, a: number, r = 12, edge = 'rgba(255,255,255,.1)') => {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a;
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 28; g.shadowOffsetY = 10;
    const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, 'rgba(26,32,46,.94)'); gr.addColorStop(1, 'rgba(15,19,28,.94)');
    g.fillStyle = gr; rr(x, y, w, h, r); g.fill();
    g.shadowColor = 'transparent'; g.strokeStyle = edge; g.lineWidth = 1; g.stroke();
    const hl = g.createLinearGradient(x, y, x, y + 24); hl.addColorStop(0, 'rgba(255,255,255,.06)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; rr(x + 1, y + 1, w - 2, 24, r); g.fill();
    g.restore();
  };
  const squig = (x: number, y: number, w: number, col: string, lw = 1.6, prog = 1, amp = 1.6, seed = 0) => {
    if (prog <= 0.001 || w <= 1) return;
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath();
    const n = Math.max(6, Math.round(w / 5));
    for (let i = 0; i <= n * prog; i++) { const t = i / n, xx = x + t * w, yy = y + Math.sin(t * w * 0.21 + seed) * amp + Math.sin(t * w * 0.07 + seed * 2) * amp * 0.5; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
    g.stroke();
  };
  const pillAt = (x: number, y: number, t: string, a: number, col = VIO, fs = 11, fill = 0.16) => {
    if (a <= 0.01) return; g.save(); g.globalAlpha = a; g.font = SANS(fs, 600); const w = g.measureText(t).width + fs * 1.3, h = fs * 1.9;
    g.fillStyle = alpha(col, fill); rr(x - w / 2, y - h / 2, w, h, h / 2); g.fill(); g.strokeStyle = alpha(col, 0.55); g.lineWidth = 1; g.stroke();
    g.fillStyle = FG; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 0.5); g.restore();
  };
  const orb = (x: number, y: number, r: number, a: number, label: string, time: number, ci: number) => {
    if (a <= 0.01 || r < 1) return;
    g.save(); g.globalAlpha = a;
    const halo = g.createRadialGradient(x, y, r * 0.2, x, y, r * 2.1); halo.addColorStop(0, alpha(VIO, 0.35)); halo.addColorStop(1, alpha(VIO, 0)); g.fillStyle = halo; g.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    const body = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); body.addColorStop(0, '#d9d2ff'); body.addColorStop(0.35, '#9d8df1'); body.addColorStop(1, '#3d3478'); g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke();
    for (let k = 0; k < 7; k++) { const an = time * (0.5 + ci * 0.07) + k * (TAU / 7), rx = r * 1.35, ry = r * 0.45; g.fillStyle = `rgba(230,225,255,${0.55 + 0.3 * Math.sin(an * 2)})`; g.beginPath(); g.arc(x + Math.cos(an) * rx, y + Math.sin(an) * ry, 1.6, 0, TAU); g.fill(); }
    g.fillStyle = '#16122e'; g.font = SANS(Math.max(9, Math.min(15, r * 0.38)), 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x, y + 1);
    g.restore();
  };
  const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);

  // AI 창
  function aiWindow(x: number, y: number, w: number, h: number, a: number, time: number) {
    glass(x, y, w, h, a, 14, alpha(VIO, 0.45));
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a;
    const glow = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.7); glow.addColorStop(0, alpha(VIO, 0.12)); glow.addColorStop(1, alpha(VIO, 0)); g.fillStyle = glow; rr(x, y, w, h, 14); g.fill();
    g.fillStyle = alpha(VIO, 0.9); g.beginPath(); const cx = x + 18, cy = y + 19; for (let k = 0; k < 4; k++) { const an = time * 1.2 + (k * TAU) / 4; g.moveTo(cx, cy); g.arc(cx, cy, 6, an, an + 0.9); } g.fill();
    g.fillStyle = FG; g.font = SANS(mobile ? 11 : 13, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('AI 마케팅 분석', x + 32, y + 19);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x + 12, y + 36); g.lineTo(x + w - 12, y + 36); g.stroke();
    g.restore();
  }

  // ---------------- 렌더 ----------------
  function render(pos: number, time: number, ptr: Ptr) {
    const p1 = P(pos, 1), p2 = P(pos, 2), p3 = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5), p6 = P(pos, 6);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    // 바탕: 밤 → 새벽빛
    const dawn = sm(0, 1, p1) * (1 - sm(0, 0.6, p4)) * 0.6;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, BGC); bg.addColorStop(1, `rgb(${12 + dawn * 22},${16 + dawn * 12},${22 + dawn * 30})`); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const halo = g.createRadialGradient(X(0.55), Y(0.45), 0, X(0.55), Y(0.45), V.w * 0.75); halo.addColorStop(0, alpha(VIO, 0.08 + dawn * 0.06)); halo.addColorStop(1, alpha(VIO, 0)); g.fillStyle = halo; g.fillRect(0, 0, W, H);
    { const r = rng(3); g.fillStyle = 'rgba(200,210,240,.5)'; for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H * 0.9, tw = 0.3 + 0.7 * Math.abs(Math.sin(time * 0.6 + i)); g.globalAlpha = tw * 0.35 * (1 - sm(0, 0.5, p4)); g.fillRect(x, y, 1.2, 1.2); } g.globalAlpha = 1; }
    const px = ptr.on && pos < 2 ? (ptr.x / W - 0.5) : 0, py = ptr.on && pos < 2 ? (ptr.y / H - 0.5) : 0;
    const fs = mobile ? 9 : 11, csz = mobile ? 10 : 12;

    // ===== LB-1: 떠 있는 카드 → 단어 조각 → 키워드 구슬 =====
    const cardsA = 1 - sm(0.5, 0.9, p1) * 0.85 - sm(0, 0.3, p2) * 0.15;
    if (cardsA > 0.01 && p3 < 1) CARDS.forEach((c, ci) => {
      const bob = Math.sin(time * 0.8 + ci * 1.7) * 4, ox = -px * 18 * c.d, oy = -py * 12 * c.d + bob;
      const x = X(c.u) + ox, y = Y(c.v) + oy, w = c.w * V.w, h = c.h * V.h;
      glass(x, y, w, h, cardsA, 12);
      g.save(); g.globalAlpha = cardsA;
      if (c.kind === 'search') {
        g.strokeStyle = alpha(FG, 0.7); g.lineWidth = 1.8; g.beginPath(); g.arc(x + 22, y + h / 2 - 2, 7, 0, TAU); g.moveTo(x + 27, y + h / 2 + 3); g.lineTo(x + 32, y + h / 2 + 8); g.stroke();
        const q = '허리 디스크 산재 신청 방법', n = p1 > 0 ? q.length : 3 + Math.floor((time * 5) % (q.length + 10));
        g.fillStyle = FG; g.font = SANS(mobile ? 10 : 13, 500); g.textAlign = 'left'; g.textBaseline = 'middle'; const shown = q.slice(0, Math.min(n, q.length)); g.fillText(shown, x + 44, y + h / 2);
        if (Math.sin(time * 6) > 0) { const tw = g.measureText(shown).width; g.fillStyle = VIO; g.fillRect(x + 46 + tw, y + h / 2 - 8, 1.5, 16); }
      } else if (c.kind === 'board') {
        g.fillStyle = MUTED; g.font = SANS(fs, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('질문 게시판', x + 14, y + 12);
        for (let k = 0; k < 4; k++) { const ry = y + 38 + k * ((h - 50) / 4); g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(x + 22, ry + 10, 8, 0, TAU); g.fill(); const lift = k < 3 ? sm(0.02 + k * 0.05, 0.25 + k * 0.05, p1) : 0; g.globalAlpha = cardsA * (1 - lift); squig(x + 38, ry + 7, w * 0.62 - k * 8, alpha(FG, 0.55), 1.5, 1, 1.4, k); squig(x + 38, ry + 17, w * 0.38, alpha(FG, 0.3), 1.3, 1, 1.2, k + 3); g.globalAlpha = cardsA; g.fillStyle = alpha(VIO, 0.2); rr(x + w - 36, ry + 3, 24, 14, 7); g.fill(); g.fillStyle = VIO; g.font = MONO(fs - 2, 700); g.textAlign = 'center'; g.fillText(String(3 + k * 2), x + w - 24, ry + 5); g.textAlign = 'left'; }
      } else {
        const th = h * 0.42; const gr = g.createLinearGradient(x, y, x + w, y + th); gr.addColorStop(0, '#2b2f45'); gr.addColorStop(1, '#46406e'); g.fillStyle = gr; rr(x + 10, y + 10, w - 20, th, 8); g.fill();
        g.fillStyle = 'rgba(255,255,255,.08)'; for (let k = 0; k < 5; k++) g.fillRect(x + 22 + k * (w - 44) / 5, y + 10 + th * (0.45 + (k % 2) * 0.12), (w - 44) / 6, th * 0.55 - (k % 2) * th * 0.12);
        g.fillStyle = MUTED; g.font = SANS(fs, 700); g.textBaseline = 'top'; g.fillText('뉴스', x + 14, y + th + 18);
        squig(x + 14, y + th + 40, w * 0.78, alpha(FG, 0.7), 2.2, 1, 1.6, 4); squig(x + 14, y + th + 56, w * 0.6, alpha(FG, 0.35), 1.4, 1, 1.3, 6); if (!mobile) squig(x + 14, y + th + 70, w * 0.66, alpha(FG, 0.3), 1.4, 1, 1.3, 8);
      }
      g.restore();
    });
    // 새벽 시계
    if (p3 < 1) {
      const ca = 1 - sm(0, 0.4, p2);
      if (ca > 0.01) {
        const mins = p1 > 0 ? lerp(23 * 60 + 40 + ((time * 18) % 240), 4 * 60 + 10 + 24 * 60, sm(0, 0.6, p1)) : 23 * 60 + 40 + ((time * 18) % 250);
        const m = Math.floor(mins) % (24 * 60), hh = Math.floor(m / 60), mm = m % 60;
        const cx = X(0.94) - 20, cy = Y(0.0) - (mobile ? -6 : 4), r = mobile ? 10 : 13;
        g.save(); g.globalAlpha = ca; g.strokeStyle = alpha(FG, 0.5); g.lineWidth = 1.3; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
        const ah = ((hh % 12) / 12 + mm / 720) * TAU - Math.PI / 2, am = (mm / 60) * TAU - Math.PI / 2;
        g.strokeStyle = FG; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ah) * r * 0.5, cy + Math.sin(ah) * r * 0.5); g.stroke();
        g.strokeStyle = VIO; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(am) * r * 0.8, cy + Math.sin(am) * r * 0.8); g.stroke(); g.restore();
        A.chip(cx - r - 8, cy + 12, p1 > 0.1 ? '새벽 자동 수집' : '밤사이 쌓이는 글', { a: ca, align: 'right', dot: VIO, sub: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, size: csz });
      }
    }
    // 단어 조각
    const orbR = (ci: number) => S * (mobile ? 0.09 : 0.085) * (0.62 + 0.55 * Math.sqrt(CL[ci].f));
    if (p1 > 0 && p2 < 0.6) {
      pills.forEach((pl, i) => {
        const c = CL[pl.c], lift = sm(pl.t0, pl.t0 + 0.18, p1), fly = eio(sm(pl.t0 + 0.2, pl.t0 + 0.7, p1)), conv = sm(0.72, 0.98, p1);
        const sx = X(pl.ou), sy = Y(pl.ov) - lift * 22;
        const rad = orbR(pl.c) * (1.7 + pl.rad) * (1 - conv * 0.55), an = pl.ang + time * 0.25 * (i % 2 ? 1 : -1);
        const tx = X(c.u) + Math.cos(an) * rad, ty = Y(c.v) + Math.sin(an) * rad * 0.6;
        const x = lerp(sx, tx, fly), y = lerp(sy, ty, fly);
        const a = lift * (1 - conv * 0.75) * (1 - sm(0, 0.4, p2));
        if (conv < 0.98) pillAt(x, y, pl.t, a, VIO, mobile ? 8 : 10, 0.18);
        else { g.fillStyle = `rgba(220,214,255,${a})`; g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); }
      });
    }
    // 키워드 구슬(→ 2a 방패를 지나며 집계 막대가 된다)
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
    // ===== LB-2a: 방패 + AI 창(집계 막대) =====
    if (winA > 0.01) {
      const wx = X(win.u), wy = Y(win.v), ww = win.w * V.w, wh = win.h * V.h;
      aiWindow(wx, wy, ww, wh, winA, time);
      g.save(); g.globalAlpha = winA;
      // 집계 막대(유형별 건수) — 2b 에서 위쪽 띠로 줄어듦
      const chTop = wy + 52, chH = lerp(wh * 0.5, wh * 0.2, sm(0.1, 0.4, p3)), bw = (ww - 48) / CL.length;
      g.fillStyle = MUTED; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('유형별 집계', wx + 16, chTop - 8);
      CL.forEach((c, ci) => {
        const k = eout(sm(0.45 + ci * 0.06, 0.62 + ci * 0.06, p2)) + (p3 > 0 ? 1 : 0), kk = clamp(k, 0, 1);
        const bx = wx + 24 + ci * bw + bw * 0.2, bh = (chH - 30) * c.f * kk, by = chTop + 14 + (chH - 30) - bh;
        const gr = g.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, '#c9bfff'); gr.addColorStop(1, alpha(VIO, 0.5)); g.fillStyle = gr; rr(bx, by, bw * 0.6, Math.max(bh, 0.1), 4); g.fill();
        if (!mobile && chH > 90) { g.fillStyle = MUTED; g.font = SANS(fs - 1, 500); g.textAlign = 'center'; g.textBaseline = 'top'; g.globalAlpha = winA * kk; g.fillText(c.label, bx + bw * 0.3, chTop + chH - 10); g.globalAlpha = winA; }
      });
      // 집계 기준(상병·업종·경로) — 2b 에서 걷힘
      const dimA = sm(0.55, 0.85, p2) * (1 - sm(0.05, 0.22, p3));
      if (dimA > 0.01) {
        const rows: [string, string[]][] = [['상병', ['허리', '어깨', '무릎']], ['업종', ['돌봄', '물류', '건설']], ['경로', ['작업 중', '출퇴근']]];
        const ry0 = chTop + chH + 26, rh = Math.min(34, (wy + wh - ry0 - 14) / 3);
        g.globalAlpha = winA * dimA; g.fillStyle = MUTED; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('묶는 기준', wx + 16, ry0 - 16);
        rows.forEach(([lab, tags], k) => {
          const ry = ry0 + 10 + k * rh;
          g.fillStyle = 'rgba(255,255,255,.035)'; rr(wx + 14, ry - 2, ww - 28, rh - 6, 7); g.fill();
          g.fillStyle = FG; g.font = SANS(fs, 700); g.textBaseline = 'middle'; g.fillText(lab, wx + 24, ry + (rh - 8) / 2);
          let tx2 = wx + (mobile ? 58 : 72);
          tags.forEach(t => { g.font = SANS(fs - 1, 600); const tw2 = g.measureText(t).width + 14; g.fillStyle = alpha(VIO, 0.14); rr(tx2, ry + (rh - 8) / 2 - 8, tw2, 16, 8); g.fill(); g.fillStyle = '#cfc7ff'; g.fillText(t, tx2 + 7, ry + (rh - 8) / 2 + 0.5); tx2 += tw2 + 5; });
          const bx2 = wx + ww - 24 - (mobile ? 40 : 70), bw3 = mobile ? 40 : 70, fk = [0.82, 0.6, 0.44][k];
          g.fillStyle = 'rgba(255,255,255,.08)'; rr(bx2, ry + (rh - 8) / 2 - 2, bw3, 4, 2); g.fill(); g.fillStyle = alpha(VIO, 0.8); rr(bx2, ry + (rh - 8) / 2 - 2, bw3 * fk * (0.9 + 0.1 * Math.sin(time + k)), 4, 2); g.fill();
        });
        g.globalAlpha = winA;
      }
      g.restore();
      // 2b: 답 쓰기 + 초안 카드
      if (p3 > 0) {
        const ay = chTop + chH + 18, lines = [0.86, 0.72, 0.8, 0.5];
        g.save(); g.globalAlpha = winA;
        g.fillStyle = MUTED; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'top'; g.globalAlpha = winA * sm(0.2, 0.3, p3); g.fillText('요즘 많이 묻는 것', wx + 16, ay); g.globalAlpha = winA;
        let caret: [number, number] | null = null;
        lines.forEach((l, i) => { const k = sm(0.28 + i * 0.12, 0.42 + i * 0.12, p3); if (k <= 0) return; const ly = ay + 26 + i * (mobile ? 13 : 20); squig(wx + 16, ly, (ww - 32) * l, alpha(FG, i === 0 ? 0.8 : 0.5), i === 0 ? 2 : 1.5, k, 1.4, i * 3); if (k < 1 || i === lines.length - 1) caret = [wx + 16 + (ww - 32) * l * k + 4, ly]; });
        if (caret && Math.sin(time * 7) > -0.2) { g.fillStyle = VIO; g.fillRect(caret[0], caret[1] - 7, 1.6, 14); }
        const kA = sm(0.7, 0.9, p3);
        if (kA > 0.01) {
          const ky = Math.min(wy + wh - 34, ay + 26 + lines.length * (mobile ? 13 : 20) + 22);
          g.globalAlpha = winA * kA; g.fillStyle = MUTED; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('추천 키워드', wx + 16, ky);
          let kx = wx + 16; const kw = ['허리 디스크 산재', '어깨 산재 승인', '퇴근길 사고', '요양보호사 산재'];
          kw.forEach((t, i) => { g.font = SANS(fs - 1, 600); const w2 = g.measureText(t).width + 16; if (kx + w2 > wx + ww - 12) return; const k2 = sm(0.72 + i * 0.05, 0.85 + i * 0.05, p3); g.globalAlpha = winA * k2; g.fillStyle = alpha(VIO, 0.16); rr(kx, ky + 20, w2, 20, 10); g.fill(); g.strokeStyle = alpha(VIO, 0.45); g.stroke(); g.fillStyle = FG; g.textBaseline = 'middle'; g.fillText(t, kx + 8, ky + 30.5); kx += w2 + 6; });
          // 최근 관심 변화(유형별 선)
          const sy0 = ky + 58, sh2 = wy + wh - 16 - sy0;
          if (sh2 > 50 && !mobile) {
            g.globalAlpha = winA * kA; g.fillStyle = MUTED; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('최근 4주 관심 변화', wx + 16, sy0);
            const gx0 = wx + 16, gx1 = wx + ww - 16, gy0 = sy0 + 22, gy1 = sy0 + sh2 - 6;
            g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; for (let q = 0; q < 3; q++) { const yy = lerp(gy0, gy1, q / 2); g.beginPath(); g.moveTo(gx0, yy); g.lineTo(gx1, yy); g.stroke(); }
            CL.slice(0, 3).forEach((c, ci) => { const pr = sm(0.75 + ci * 0.05, 1, p3); g.strokeStyle = ci === 0 ? '#cfc7ff' : alpha(VIO, 0.5 - ci * 0.12); g.lineWidth = ci === 0 ? 2.2 : 1.5; g.beginPath(); for (let q = 0; q <= 28 * pr; q++) { const t2 = q / 28, v2 = 0.3 + c.f * 0.5 * t2 + Math.sin(t2 * 9 + ci * 2) * 0.06 - ci * 0.08; const xx = lerp(gx0, gx1, t2), yy = lerp(gy1, gy0, clamp(v2, 0, 1)); q ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); });
          }
        }
        g.restore();
        const dA = 1 - sm(0, 0.25, p4);
        ['초안 A', '초안 B', '초안 C'].forEach((lab, i) => {
          const k = eout(sm(0.38 + i * 0.12, 0.66 + i * 0.12, p3)); if (k <= 0.01) return;
          const cx = X(0.57), cw = V.w * 0.41, ch = V.h * (mobile ? 0.25 : 0.24), cy = Y(0.1) + i * (ch + V.h * 0.04) + (mobile ? 0 : 0);
          g.save(); rr(cx - 2, cy - 2, cw + 4, (ch + 4) * k, 14); g.clip();
          glass(cx, cy - (1 - k) * 18, cw, ch, dA, 12, alpha(VIO, i === 0 ? 0.55 : 0.22));
          g.globalAlpha = dA; const ty2 = cy - (1 - k) * 18;
          g.fillStyle = alpha(VIO, 0.2); rr(cx + 12, ty2 + 12, 46, 18, 9); g.fill(); g.fillStyle = VIO; g.font = SANS(fs - 1, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, cx + 35, ty2 + 21.5);
          squig(cx + 14, ty2 + ch * 0.42, cw * 0.72, alpha(FG, 0.85), mobile ? 2 : 2.8, 1, 1.8, i * 5);
          squig(cx + 14, ty2 + ch * 0.57, cw * 0.56, alpha(FG, 0.4), 1.4, 1, 1.3, i * 5 + 2);
          if (!mobile) squig(cx + 14, ty2 + ch * 0.69, cw * 0.62, alpha(FG, 0.3), 1.4, 1, 1.3, i * 5 + 4);
          pillAt(cx + cw - 50, ty2 + 21, CL[i].label, dA, VIO, fs - 1, 0.1);
          { const kind = ['검색 광고', '블로그 글', '현수막 문구'][i]; g.font = SANS(fs - 1, 600); const kw2 = g.measureText(kind).width + 14; g.fillStyle = 'rgba(255,255,255,.06)'; rr(cx + 12, ty2 + ch - 28, kw2, 18, 9); g.fill(); g.fillStyle = MUTED; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(kind, cx + 19, ty2 + ch - 18.5);
            g.strokeStyle = alpha(FG, 0.45); g.lineWidth = 1.3; const ix2 = cx + cw - 26, iy2 = ty2 + ch - 26; rr(ix2, iy2, 10, 12, 2); g.stroke(); rr(ix2 + 4, iy2 + 3, 10, 12, 2); g.stroke(); }
          g.restore();
        });
      }
    }
    // 방패
    const shA = sm(0.1, 0.3, p2) * (1 - sm(0, 0.3, p3));
    if (shA > 0.01) {
      const sx = X(SH.u), y0 = Y(0.16), y1 = Y(0.84);
      g.save(); g.globalAlpha = shA;
      const gr = g.createLinearGradient(sx - 14, 0, sx + 14, 0); gr.addColorStop(0, alpha(TEAL, 0)); gr.addColorStop(0.5, alpha(TEAL, 0.32)); gr.addColorStop(1, alpha(TEAL, 0)); g.fillStyle = gr; g.fillRect(sx - 14, y0, 28, y1 - y0);
      g.strokeStyle = alpha(TEAL, 0.85); g.lineWidth = 1.4; g.beginPath(); g.moveTo(sx, y0); g.lineTo(sx, y1); g.stroke();
      for (let k = 0; k < 9; k++) { const yy = lerp(y0, y1, (k + 0.5) / 9), hx = 7; g.strokeStyle = alpha(TEAL, 0.28); g.beginPath(); for (let q = 0; q < 6; q++) { const an = (q / 6) * TAU + Math.PI / 6; const px2 = sx + Math.cos(an) * hx, py2 = yy + Math.sin(an) * hx; q ? g.lineTo(px2, py2) : g.moveTo(px2, py2); } g.closePath(); g.stroke(); }
      g.restore();
      // 개인정보 조각: 방패에 부딪혀 튕겨 남
      PRIV.forEach((pv, i) => {
        const t = (p2 - pv.t0) / 0.32; if (t <= 0 || t >= 1.4) return;
        const hitT = 0.55, y = Y(pv.v);
        let x, a = 1;
        if (t < hitT) x = lerp(X(0.08), sx - 28, eio(t / hitT)); else { const b = (t - hitT) / 0.85; x = sx - 28 - eout(clamp(b, 0, 1)) * V.w * 0.18; a = 1 - clamp(b, 0, 1); }
        pillAt(x, y + (t > hitT ? (t - hitT) * 30 * (i % 2 ? 1 : -1) : 0), pv.t, shA * a, RED, mobile ? 8 : 10, 0.14);
        if (t > hitT - 0.05 && t < hitT + 0.35) { const k = (t - hitT + 0.05) / 0.4; g.strokeStyle = alpha(RED, (1 - k) * 0.9 * shA); g.lineWidth = 1.5; g.beginPath(); g.ellipse(sx, y, 6 + k * 10, 10 + k * 24, 0, 0, TAU); g.stroke(); }
      });
      const loopA = sm(0.9, 1, p2) * (1 - sm(0, 0.25, p3));
      if (loopA > 0.01) for (let k = 0; k < 10; k++) {
        const ph = (time * 0.2 + k / 10) % 1, y = Y(0.2 + ((k * 37) % 10) * 0.065);
        if (k % 2 === 0) {   // 집계 막대: 방패를 지나 창으로
          const x = lerp(X(0.06), X(win.u) + 18, eio(ph)), a = loopA * Math.min(1, ph * 5) * (1 - sm(0.85, 1, ph));
          g.save(); g.globalAlpha = a; for (let q = 0; q < 3; q++) { g.fillStyle = q === 2 ? '#d9d2ff' : alpha(VIO, 0.85); g.fillRect(x - 7 + q * 5, y + 4 - (q + 1) * 4, 3.5, (q + 1) * 4); } g.restore();
        } else {   // 개인 정보: 방패에 튕김
          const t = ph / 0.6, nm = PRIV[k % PRIV.length].t;
          let x, a = loopA;
          if (t < 1) x = lerp(X(0.06), sx - 26, eio(t)); else { const b = (ph - 0.6) / 0.4; x = sx - 26 - eout(b) * V.w * 0.12; a *= 1 - b; }
          pillAt(x, y + (t > 1 ? (ph - 0.6) * 40 : 0), nm, a, RED, mobile ? 8 : 10, 0.14);
          if (t > 0.95 && t < 1.4) { const kk = (t - 0.95) / 0.45; g.strokeStyle = alpha(RED, (1 - kk) * 0.8 * loopA); g.lineWidth = 1.4; g.beginPath(); g.ellipse(sx, y, 5 + kk * 9, 9 + kk * 20, 0, 0, TAU); g.stroke(); }
        }
      }
      A.callout(sx, Y(0.84), '개인정보 차단', { a: shA * sm(0.45, 0.6, p2), tone: 'warn', sub: '이름·연락처', size: csz, dir: -1, rise: -26 });
      A.chip(X(win.u) + win.w * V.w - 12, Y(win.v) + 30, '집계만 읽음', { a: shA * sm(0.6, 0.75, p2), tone: 'ok', align: 'right', size: csz - 1 });
    }

    // ===== LB-3a: 지도 펼침 → 핀 → 걸러짐 → 1순위 =====
    const mapA = sm(0, 0.15, p4) * 1;
    if (p4 > 0 && p6 < 1) {
      const fold = eio(sm(0, 0.32, p4)), tile = eio(sm(0, 0.32, p5));
      const MF = { u: 0.02, v: 0.02, w: 0.96, h: 0.94 }, MT = { u: 0.0, v: 0.06, w: 0.36, h: 0.4 };
      const mu = lerp(MF.u, MT.u, tile), mv = lerp(MF.v, MT.v, tile), mw = lerp(MF.w, MT.w, tile), mh = lerp(MF.h, MT.h, tile);
      const mx = X(mu), my0 = Y(mv), mW = mw * V.w, mH0 = mh * V.h, mH = mH0 * fold, my = my0 + (mH0 - mH) / 2;
      const ma = mapA * (1 - sm(0, 0.3, p6));
      g.save(); g.globalAlpha = ma;
      glass(mx, my, mW, Math.max(mH, 2), 1, 14);
      rr(mx, my, mW, Math.max(mH, 2), 14); g.clip();
      g.fillStyle = '#121925'; g.fillRect(mx, my, mW, mH);
      const MX = (u: number) => mx + u * mW, MY = (v: number) => my + v * mH;
      // 블록·공원·강
      MAP.blocks.forEach(b => { const park = b.s > 0.9, bx = MX(b.u), by = MY(b.v), bw = b.w * mW, bh = b.h * mH; if (park) { g.fillStyle = 'rgba(52,96,80,.45)'; rr(bx, by, bw, bh, 3); g.fill(); return; } const lift = 2 + b.s * 4; g.fillStyle = 'rgba(0,0,0,.35)'; rr(bx + lift, by + lift, bw, bh, 2); g.fill(); const gr = g.createLinearGradient(bx, by, bx, by + bh); gr.addColorStop(0, `rgb(${40 + b.s * 18},${48 + b.s * 18},${66 + b.s * 20})`); gr.addColorStop(1, `rgb(${28 + b.s * 12},${34 + b.s * 12},${48 + b.s * 14})`); g.fillStyle = gr; rr(bx, by, bw, bh, 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1; g.stroke(); });
      g.strokeStyle = 'rgba(70,110,170,.35)'; g.lineWidth = mW * 0.03; g.beginPath(); g.moveTo(MX(0), MY(0.93)); g.bezierCurveTo(MX(0.3), MY(0.86), MX(0.6), MY(1.0), MX(1), MY(0.9)); g.stroke();
      // 큰길(통근축) 강조
      const axis = sm(0.4, 0.55, p4) * (1 - tile);
      g.strokeStyle = 'rgba(200,210,230,.16)'; g.lineWidth = 3; g.beginPath(); g.moveTo(MX(0), MY(0.52)); g.lineTo(MX(1), MY(0.52)); g.moveTo(MX(0.55), MY(0)); g.lineTo(MX(0.55), MY(1)); g.stroke();
      if (axis > 0) { const gr = g.createLinearGradient(0, MY(0.45), 0, MY(0.59)); gr.addColorStop(0, alpha(AMB, 0)); gr.addColorStop(0.5, alpha(AMB, 0.22 * axis)); gr.addColorStop(1, alpha(AMB, 0)); g.fillStyle = gr; g.fillRect(MX(0), MY(0.45), mW, mH * 0.14); }
      // 지하철 노선
      g.strokeStyle = alpha(VIO, 0.75); g.lineWidth = 3; g.beginPath(); g.moveTo(MX(0.02), MY(0.2)); g.bezierCurveTo(MX(0.3), MY(0.25), MX(0.42), MY(0.55), MX(0.6), MY(0.5)); g.bezierCurveTo(MX(0.75), MY(0.46), MX(0.85), MY(0.7), MX(0.98), MY(0.74)); g.stroke();
      [[0.16, 0.22], [0.42, 0.47], [0.6, 0.5], [0.86, 0.66]].forEach(([u, v]) => { g.fillStyle = '#121925'; g.beginPath(); g.arc(MX(u), MY(v), 4.5, 0, TAU); g.fill(); g.strokeStyle = VIO; g.lineWidth = 2; g.stroke(); });
      g.restore();
      // 핀
      if (fold > 0.95) MAP.pins.forEach((pn, i) => {
        const t0 = 0.3 + pn.t0 * 0.18, drop = sm(t0, t0 + 0.08, p4); if (drop <= 0) return;
        const out = pn.ok ? 0 : sm(0.55 + pn.t0 * 0.06, 0.66 + pn.t0 * 0.06, p4);
        const top1 = pn.ok === 1 ? eback(sm(0.66, 0.8, p4)) : 0;
        const x = MX(pn.u), yb = MY(pn.v), y = yb - (1 - eout(drop)) * 60 - Math.abs(Math.sin(drop * Math.PI)) * 6 * (1 - drop);
        const s = (mobile ? 0.7 : 1) * (1 - out * 0.6) * (1 + top1 * 0.7) * (tile > 0 ? lerp(1, 0.55, tile) : 1);
        const col = out > 0.2 ? '#566175' : pn.ok === 1 ? AMB : pn.ok ? VIO : '#c7cee0';
        const a = ma * (1 - out);
        if (a <= 0.01) return;
        g.save(); g.globalAlpha = a;
        if (top1 > 0) { const gr = g.createLinearGradient(0, y - 90 * top1 * s, 0, y); gr.addColorStop(0, alpha(AMB, 0)); gr.addColorStop(1, alpha(AMB, 0.4 * top1)); g.fillStyle = gr; g.fillRect(x - 6 * s, y - 90 * top1 * s, 12 * s, 90 * top1 * s); }
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, yb + 1, 5 * s, 2 * s, 0, 0, TAU); g.fill();
        g.fillStyle = col; g.beginPath(); g.arc(x, y - 13 * s, 7 * s, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(x, y); g.closePath(); g.fill();
        g.fillStyle = '#121925'; g.beginPath(); g.arc(x, y - 13 * s, 2.6 * s, 0, TAU); g.fill();
        g.restore();
        if (pn.ok >= 2 && tile < 0.5) A.chip(x, yb + 32, pn.ok === 2 ? '예비 A' : '예비 B', { a: a * sm(0.7, 0.82, p4) * (1 - tile * 2), dot: VIO, size: csz - 2 });
        if (pn.ok === 1 && tile < 0.5) {
          const ca = sm(0.76, 0.92, p4) * (1 - tile * 2);
          if (ca > 0.01 && photo) {
            const pw = Math.min(V.w * 0.34, 240), phh = pw * 0.61, cx = x + (mobile ? -pw / 2 : 18), cy = y - phh - (mobile ? 74 : 92);
            g.save(); g.globalAlpha = ca; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 24; rr(cx, cy + (1 - ca) * 12, pw, phh, 10); g.fillStyle = '#000'; g.fill(); g.shadowColor = 'transparent';
            g.save(); rr(cx, cy + (1 - ca) * 12, pw, phh, 10); g.clip(); g.drawImage(photo, cx, cy + (1 - ca) * 12, pw, phh); g.restore();
            g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; rr(cx, cy + (1 - ca) * 12, pw, phh, 10); g.stroke(); g.restore();
            g.save(); g.globalAlpha = ca; g.strokeStyle = alpha(AMB, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 24 * 1.7); g.lineTo(cx + 10, cy + phh); g.stroke(); g.restore();
            A.chip(cx + pw, cy - 6 + (1 - ca) * 12, '1순위', { a: ca, align: 'right', dot: AMB, sub: '통근길 · 게시대 자리', size: csz });
          }
        }
      });
      if (tile < 0.5) A.chip(MX(0.04), MY(0.43), '통근축', { a: axis * sm(0.45, 0.55, p4), align: 'left', dot: AMB, size: csz - 1 });
    }

    // ===== LB-4a: 광고·글 → 사무소 → 접수 → 상담 → 수임 =====
    const fA = sm(0.15, 0.4, p5) * (1 - sm(0, 0.3, p6));
    if (fA > 0.01) {
      // 글 타일(광고 문구)
      const tx = X(0.0), ty = Y(0.52), tw = V.w * 0.36, th = V.h * 0.4;
      glass(tx, ty, tw, th, fA * sm(0.1, 0.35, p5), 12, alpha(VIO, 0.35));
      g.save(); g.globalAlpha = fA * sm(0.1, 0.35, p5);
      g.fillStyle = alpha(VIO, 0.2); rr(tx + 12, ty + 12, 46, 18, 9); g.fill(); g.fillStyle = VIO; g.font = SANS(fs - 1, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('글·광고', tx + 35, ty + 21.5);
      { const gr = g.createLinearGradient(tx, ty + 38, tx + tw, ty + th * 0.5); gr.addColorStop(0, '#2c2950'); gr.addColorStop(1, '#4a3f86'); g.fillStyle = gr; rr(tx + 12, ty + 38, tw - 24, th * 0.32, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.font = SANS(mobile ? 10 : 14, 800); g.textAlign = 'left'; g.textBaseline = 'middle'; squig(tx + 24, ty + 38 + th * 0.16, (tw - 48) * 0.6, 'rgba(255,255,255,.85)', mobile ? 2.2 : 3, 1, 1.8, 9); }
      squig(tx + 14, ty + th * 0.62, tw * 0.72, alpha(FG, 0.7), 2, 1, 1.5, 2); squig(tx + 14, ty + th * 0.75, tw * 0.55, alpha(FG, 0.35), 1.4, 1, 1.3, 4); squig(tx + 14, ty + th * 0.87, tw * 0.62, alpha(FG, 0.3), 1.4, 1, 1.3, 7);
      g.restore();
      const off = { x: X(0.5), y: Y(0.26) };
      // 사무소
      g.save(); g.globalAlpha = fA;
      const bw2 = S * 0.11, bh2 = S * 0.13;
      const og = g.createRadialGradient(off.x, off.y, 0, off.x, off.y, S * 0.2); og.addColorStop(0, alpha(VIO, 0.25)); og.addColorStop(1, alpha(VIO, 0)); g.fillStyle = og; g.fillRect(off.x - S * 0.2, off.y - S * 0.2, S * 0.4, S * 0.4);
      const bgd = g.createLinearGradient(0, off.y - bh2 / 2, 0, off.y + bh2 / 2); bgd.addColorStop(0, '#3a3466'); bgd.addColorStop(1, '#1d1a36'); g.fillStyle = bgd; rr(off.x - bw2 / 2, off.y - bh2 / 2, bw2, bh2, 4); g.fill(); g.strokeStyle = alpha(VIO, 0.6); g.lineWidth = 1; g.stroke();
      for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(255,220,150,${0.45 + 0.4 * Math.abs(Math.sin(time * 0.7 + k))})`; g.fillRect(off.x - bw2 / 2 + 7 + (k % 2) * (bw2 / 2 - 4), off.y - bh2 / 2 + 8 + Math.floor(k / 2) * (bh2 / 4), bw2 / 2 - 12, bh2 / 7); }
      g.fillStyle = '#100e1e'; g.fillRect(off.x - 5, off.y + bh2 / 2 - 12, 10, 12);
      g.restore();
      // 전화 울림
      const ring = (time * 0.9) % 1, phx = mobile ? off.x - bw2 / 2 - 18 : off.x + bw2 / 2 + 22, phy = off.y - bh2 / 2 + (mobile ? 30 : 4);
      g.save(); g.globalAlpha = fA; g.translate(phx, phy); g.rotate(Math.sin(time * 30) * 0.18 * (ring < 0.3 ? 1 : 0));
      g.fillStyle = TEAL; g.beginPath(); g.roundRect(-7, -4, 14, 8, 4); g.fill(); g.fillRect(-2, 2, 4, 6); g.beginPath(); g.roundRect(-8, 7, 16, 6, 3); g.fill(); g.restore();
      for (let k = 0; k < 2; k++) { const rp = (ring + k * 0.5) % 1; g.strokeStyle = alpha(TEAL, (1 - rp) * 0.8 * fA); g.lineWidth = 1.4; g.beginPath(); g.arc(phx, phy + 4, 10 + rp * 14, -1.2, 0.2); g.stroke(); }
      // 접수 카드(내용은 가림)
      const ix = X(0.62), iy = Y(0.04), iw = V.w * 0.36, ih = V.h * 0.38;
      glass(ix, iy, iw, ih, fA, 12);
      g.save(); g.globalAlpha = fA; g.fillStyle = FG; g.font = SANS(mobile ? 10 : 12, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('문의 접수', ix + 14, iy + 12);
      const fields = ['유형', '사고 시기', '연락', '내용'];
      fields.forEach((f, k) => { const fy = iy + 40 + k * ((ih - 52) / 4); g.fillStyle = MUTED; g.font = SANS(fs - 1, 600); g.fillText(f, ix + 14, fy); const fk = sm(0.35 + k * 0.08, 0.5 + k * 0.08, p5) + (p6 > 0 ? 1 : 0); g.fillStyle = 'rgba(255,255,255,.06)'; rr(ix + (mobile ? 54 : 74), fy - 2, iw - (mobile ? 66 : 88), 14, 4); g.fill(); g.fillStyle = k === 0 ? alpha(VIO, 0.7) : 'rgba(200,205,220,.35)'; rr(ix + (mobile ? 54 : 74), fy - 2, (iw - (mobile ? 66 : 88)) * clamp(fk, 0, 1) * (k === 0 ? 0.42 : 0.75 - k * 0.08), 14, 4); g.fill(); });
      g.restore();
      // 깔때기 문 셋
      const gates = [{ u: 0.52, h: 0.3, lab: '접수' }, { u: 0.7, h: 0.2, lab: '상담' }, { u: 0.88, h: 0.12, lab: '수임' }], gy = Y(0.74);
      g.save(); g.globalAlpha = fA;
      g.fillStyle = alpha(VIO, 0.06); g.beginPath(); g.moveTo(X(0.46), gy - V.h * 0.17); g.lineTo(X(0.95), gy - V.h * 0.06); g.lineTo(X(0.95), gy + V.h * 0.06); g.lineTo(X(0.46), gy + V.h * 0.17); g.closePath(); g.fill();
      gates.forEach(gt => { const hh = gt.h * V.h, x = X(gt.u); const gr = g.createLinearGradient(x - 4, 0, x + 4, 0); gr.addColorStop(0, alpha(VIO, 0)); gr.addColorStop(0.5, alpha(VIO, 0.5)); gr.addColorStop(1, alpha(VIO, 0)); g.fillStyle = gr; g.fillRect(x - 4, gy - hh / 2, 8, hh); g.strokeStyle = alpha(VIO, 0.9); g.lineWidth = 2; g.beginPath(); g.moveTo(x, gy - hh / 2); g.lineTo(x, gy - hh / 2 + 8); g.moveTo(x, gy + hh / 2 - 8); g.lineTo(x, gy + hh / 2); g.stroke(); });
      g.restore();
      gates.forEach(gt => A.chip(X(gt.u), gy + gt.h * V.h / 2 + 30, gt.lab, { a: fA * sm(0.3, 0.5, p5), dot: gt.lab === '수임' ? TEAL : VIO, size: csz - 1 }));
      // 사람 점
      const srcPts = [{ x: X(0.18), y: Y(0.26) }, { x: tx + tw * 0.6, y: ty + 10 }];
      DOTS.forEach((d, i) => {
        const ph = (time * 0.075 + d.ph) % 1, src = srcPts[d.src];
        let x = 0, y = 0, a = fA * sm(0.25, 0.5, p5);
        const stopAt = d.r < PASS[2] ? 3 : d.r < PASS[1] ? 2 : 1;
        if (ph < 0.32) { const t = eio(ph / 0.32), mx2 = lerp(src.x, off.x, 0.5), my2 = Math.min(src.y, off.y) - 50; x = (1 - t) * (1 - t) * src.x + 2 * t * (1 - t) * mx2 + t * t * off.x; y = (1 - t) * (1 - t) * src.y + 2 * t * (1 - t) * my2 + t * t * (off.y + bh2 / 2); }
        else if (ph < 0.45) { const t = eio((ph - 0.32) / 0.13); x = lerp(off.x, X(0.47), t); y = lerp(off.y + bh2 / 2, gy + (d.j - 0.5) * V.h * 0.2, t); }
        else {
          const t = (ph - 0.45) / 0.55, gu = [0.47, 0.52, 0.7, 0.88, 0.95], segT = t * 4, si = Math.min(3, Math.floor(segT)), lt = segT - si;
          const stopGate = stopAt; // 1: 접수에서 멈춤 … 3: 끝까지
          const lim = stopGate === 1 ? 1.0 : stopGate === 2 ? 2.0 : 4;
          const tt = Math.min(segT, lim), sj = Math.min(3, Math.floor(tt)), lt2 = tt - sj;
          x = lerp(X(gu[sj]), X(gu[sj + 1]), lt2); const spread = [0.2, 0.16, 0.1, 0.05, 0.03];
          y = gy + (d.j - 0.5) * V.h * lerp(spread[sj], spread[sj + 1], lt2);
          if (segT > lim) a *= 1 - clamp((segT - lim) / 0.6, 0, 1);
          void si; void lt;
        }
        if (a <= 0.01) return;
        const col = d.r < PASS[2] && ph > 0.8 ? TEAL : '#e6e2ff';
        g.fillStyle = alpha(col === TEAL ? TEAL : '#e6e2ff', a); g.beginPath(); g.arc(x, y, mobile ? 1.8 : 2.4, 0, TAU); g.fill();
      });
      A.callout(off.x - bw2 / 2, off.y - bh2 / 2, '문의 전화', { a: fA * sm(0.3, 0.45, p5), tone: 'ok', size: csz - 1, dir: -1, rise: 22, run: 10 });
    }

    // ===== LB-4b: 다시 데이터로 — 한 바퀴 도는 순환 =====
    if (p6 > 0) {
      const la = sm(0.1, 0.4, p6);
      const cx = X(0.5), cy = Y(0.5), rx = V.w * (mobile ? 0.36 : 0.34), ry = V.h * 0.34;
      const ell = (t: number) => [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry] as const;
      const draw = eio(sm(0.15, 0.7, p6));
      // 고리
      const pts: [number, number][] = []; for (let k = 0; k <= 120; k++) { const t = -Math.PI / 2 + (k / 120) * TAU; pts.push(ell(t) as [number, number]); }
      g.save(); g.globalAlpha = la * 0.9; g.strokeStyle = alpha(VIO, 0.35); g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 120 * draw; k++) { const [x, y] = pts[k]; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.restore();
      // 문의 → 수집 구간(다시 데이터로) 강조
      const back: [number, number][] = pts.slice(90, 121);
      if (draw > 0.95) { A.flow(back, time, { col: TEAL, a: la, n: 3, speed: 0.35, w: 2.4 }); A.flow(pts.slice(0, 91), time, { col: VIO, a: la, n: 6, speed: 0.18, w: 2 }); }
      // 노드
      const nodes = [
        { t: -Math.PI / 2, lab: '새벽 수집', sub: '고객의 말', icon: 'moon' },
        { t: 0, lab: 'AI 분석', sub: '집계만', icon: 'ai' },
        { t: Math.PI / 2, lab: '광고·글', sub: '자리·문구', icon: 'pin' },
        { t: Math.PI, lab: '문의·수임', sub: '한 흐름', icon: 'phone' },
      ];
      nodes.forEach((n, i) => {
        const k = eback(sm(0.25 + i * 0.1, 0.5 + i * 0.1, p6)); if (k <= 0.01) return;
        const [x, y] = ell(n.t), w = mobile ? 92 : Math.min(150, V.w * 0.24), h = mobile ? 50 : 66;
        g.save(); g.translate(x, y); g.scale(k, k);
        glass(-w / 2, -h / 2, w, h, la, 12, alpha(i === 3 ? TEAL : VIO, 0.5));
        g.globalAlpha = la;
        const ix = -w / 2 + (mobile ? 18 : 24), iy = 0, ic = i === 3 ? TEAL : VIO;
        const ig = g.createRadialGradient(ix, iy, 0, ix, iy, 18); ig.addColorStop(0, alpha(ic, 0.35)); ig.addColorStop(1, alpha(ic, 0)); g.fillStyle = ig; g.fillRect(ix - 18, iy - 18, 36, 36);
        g.fillStyle = ic; g.strokeStyle = ic; g.lineWidth = 1.8;
        if (n.icon === 'moon') { g.beginPath(); g.arc(ix, iy, 8, 0, TAU); g.fill(); g.fillStyle = '#1a1f2e'; g.beginPath(); g.arc(ix + 4, iy - 3, 7, 0, TAU); g.fill(); }
        else if (n.icon === 'ai') { for (let q = 0; q < 3; q++) { g.fillRect(ix - 8 + q * 6, iy + 6 - (q + 1) * 4, 4, (q + 1) * 4); } }
        else if (n.icon === 'pin') { g.beginPath(); g.arc(ix, iy - 3, 6, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(ix, iy + 7); g.closePath(); g.fill(); g.fillStyle = '#1a1f2e'; g.beginPath(); g.arc(ix, iy - 3, 2.2, 0, TAU); g.fill(); }
        else { g.beginPath(); g.roundRect(ix - 7, iy - 6, 14, 7, 3.5); g.fill(); g.fillRect(ix - 2, iy, 4, 4); g.beginPath(); g.roundRect(ix - 8, iy + 3, 16, 5, 2.5); g.fill(); }
        g.fillStyle = FG; g.font = SANS(mobile ? 10 : 13, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(n.lab, ix + (mobile ? 14 : 20), iy - (mobile ? 6 : 8));
        g.fillStyle = MUTED; g.font = SANS(mobile ? 8.5 : 11, 500); g.fillText(n.sub, ix + (mobile ? 14 : 20), iy + (mobile ? 7 : 10));
        g.restore();
      });
      // 가운데: 순환 속 키워드 구슬(작게) — 다시 쌓이는 데이터
      const ca = sm(0.6, 0.9, p6);
      if (ca > 0.01) CL.forEach((c, ci) => { const an = time * 0.22 + (ci / CL.length) * TAU, r = S * 0.05 * (0.7 + 0.5 * Math.sqrt(c.f)); orb(cx + Math.cos(an) * rx * 0.36, cy + Math.sin(an) * ry * 0.36, r, ca, mobile ? '' : c.label, time, ci); });
      const [bx, by] = pts[105];
      A.chip(bx - 10, by - 14, '다시 데이터로', { a: la * sm(0.7, 0.9, p6), tone: 'ok', align: 'right', size: csz - 1 });
    }

    // 문구 열·레일 가독성
    if (!mobile) { const gr = g.createLinearGradient(0, 0, V.x, 0); gr.addColorStop(0, alpha(BGC, 0.95)); gr.addColorStop(0.62, alpha(BGC, 0.6)); gr.addColorStop(1, alpha(BGC, 0)); g.fillStyle = gr; g.fillRect(0, 0, V.x, H); }
    else { const gr = g.createLinearGradient(0, H * 0.58, 0, H); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(0.3, alpha(BGC, 0.92)); gr.addColorStop(1, alpha(BGC, 1)); g.fillStyle = gr; g.fillRect(0, H * 0.58, W, H * 0.42); }
    { const gr = g.createLinearGradient(0, H - 110, 0, H); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(1, alpha(BGC, 0.8)); g.fillStyle = gr; g.fillRect(0, H - 110, W, 110); }
    void LINE; void mapA;
  }

  function still(pos: number) { render(pos, 0, { x: 0, y: 0, on: false }); return canvas.toDataURL('image/webp', 0.85); }
  resize();
  const ready = (document.fonts?.ready ?? Promise.resolve()).then(() => undefined);
  return { resize, render, still, ready, beats: LABOR.durations.length };
}
