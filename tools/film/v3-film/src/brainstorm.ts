// 팀 브레인스토밍 툴 장면 — plan/screens.md §5-10 (BS-1a … BS-4b). 캔버스 2D, 시연 데이터.
// 축 원리: 아이디어 하나가 가지를 치고, 저장해 두면 팀이 이어서 넓힌다.
// 실제 앱(brainstorm-web, React Flow) 생김새: 다크 페이퍼 보드 + 점 격자, 덩어리 카드(가지 많을수록 크게), 앰버 곡선 연결선(가까운 면에 붙음), 파스텔 메모지, 왼쪽 도구, 팀 보드 목록.
// render(pos, time): pos = 비트 b + 전환 진행 k. 실시간 동시 편집은 앱에 없으므로 4b 는 "나중에 열어 이어 붙임"으로만 그린다.
import { BRAINSTORM } from './brainstorm.meta';
import { makeAnnot } from './_annot';

type Ptr = { x: number; y: number; on: boolean };
const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
const eback = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
type R = { x: number; y: number; w: number; h: number };
const lerpR = (a: R, b: R, t: number): R => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });

// 앱 다크 팔레트(brainstorm-web globals.css)
const C = { bg: '#0d141c', surface: '#161f29', surface2: '#1f2a36', border: '#263441', border2: '#33465a', text: '#e8eef4', muted: '#93a2b2', accent: '#ea9b36', accentStrong: '#f5b968', accentSoft: '#2a2013', teal: '#5fc4a8' };
const NOTE_BG = ['#fff3b0', '#ffd7e3', '#cfe6ff'];

// 보드 좌표(앱의 플로우 좌표). t = 2a 진행에서 나타나는 시각, lv = 깊이
type N = { id: string; x: number; y: number; text: string; t: number; lv: number; parent?: string; beat?: number; teal?: boolean };
const NODES: N[] = [
  { id: 'R', x: 0, y: 0, text: '팀 프로젝트 주제', t: -1, lv: 0 },
  { id: 'A', x: -250, y: -120, text: '자료 조사', t: 0.04, lv: 1, parent: 'R' },
  { id: 'B', x: 250, y: -120, text: '역할 분담', t: 0.11, lv: 1, parent: 'R' },
  { id: 'C', x: -250, y: 130, text: '발표 구성', t: 0.18, lv: 1, parent: 'R' },
  { id: 'D', x: 250, y: 130, text: '일정 정리', t: 0.25, lv: 1, parent: 'R' },
  { id: 'A1', x: -470, y: -210, text: '논문 세 편', t: 0.33, lv: 2, parent: 'A' },
  { id: 'A2', x: -480, y: -50, text: '현장 인터뷰', t: 0.39, lv: 2, parent: 'A' },
  { id: 'B1', x: 480, y: -200, text: '조장 · 서기', t: 0.45, lv: 2, parent: 'B' },
  { id: 'C1', x: -470, y: 220, text: '도입 영상', t: 0.51, lv: 2, parent: 'C' },
  { id: 'D1', x: 470, y: 220, text: '중간 점검', t: 0.57, lv: 2, parent: 'D' },
  // 2b 에서 펼쳐지는 셋째 겹
  { id: 'A1a', x: -660, y: -290, text: '요약 공유', t: 0.3, lv: 3, parent: 'A1', beat: 3 },
  { id: 'A2a', x: -680, y: -20, text: '질문지', t: 0.42, lv: 3, parent: 'A2', beat: 3 },
  { id: 'B1a', x: 680, y: -280, text: '회의록', t: 0.36, lv: 3, parent: 'B1', beat: 3 },
  { id: 'C1a', x: -660, y: 300, text: '대본 초안', t: 0.48, lv: 3, parent: 'C1', beat: 3 },
  { id: 'D1a', x: 660, y: 300, text: '피드백 반영', t: 0.54, lv: 3, parent: 'D1', beat: 3 },
  { id: 'D2', x: 470, y: 60, text: '마감일', t: 0.6, lv: 2, parent: 'D', beat: 3 },
  // 4b: 다른 팀원이 이어 붙인 가지
  { id: 'T1', x: 330, y: 340, text: '리허설', t: 0.5, lv: 2, parent: 'D', beat: 6, teal: true },
  { id: 'T2', x: 110, y: 320, text: '장비 대여', t: 0.6, lv: 2, parent: 'D', beat: 6, teal: true },
];
const byId: Record<string, N> = Object.fromEntries(NODES.map(n => [n.id, n]));
const kids = (id: string) => NODES.filter(n => n.parent === id).length;
const B_MOVED = { x: 190, y: -300 };   // 2a 끝에 끌어 옮긴 자리
const NOTE = { x: -150, y: -330 };       // 3a 메모지 자리(보드 좌표, 왼쪽 위 모서리)

export function createScene(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  const css = getComputedStyle(document.documentElement);
  const BGC = css.getPropertyValue('--bg').trim() || '#0c1016';
  const FG = css.getPropertyValue('--fg').trim() || '#e6ebf1';
  const MUTED = css.getPropertyValue('--muted').trim() || '#8796a8';
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s: number, w = 600) => `${w} ${s}px ui-monospace, "SFMono-Regular", Consolas, monospace`;
  const A = makeAnnot(g, { sans: SANS, fg: FG, muted: MUTED });
  const alpha = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };

  let W = 1, H = 1, DPR = 1, mobile = false;
  const V: R = { x: 0, y: 0, w: 1, h: 1 };
  let B1: R = V, B2: R = V, L: R = V;   // B1 = 전체 보드 창, B2 = 목록 옆 보드 창, L = 팀 보드 목록
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height); DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    mobile = W < 820;
    if (mobile) { V.x = 16; V.y = H * 0.13; V.w = W - 32; V.h = H * 0.42; }
    else { V.x = W * 0.06; V.y = H * 0.08; V.w = W * 0.88; V.h = H * 0.84; }   // 영상: 화면 전체 구도
    B1 = { ...V };
    if (mobile) { B2 = { x: V.x, y: V.y, w: V.w, h: V.h * 0.6 }; L = { x: V.x, y: V.y + V.h * 0.6 + 8, w: V.w, h: V.h * 0.4 - 8 }; }
    else { const gap = 14, lw = Math.max(220, V.w * 0.32); B2 = { x: V.x, y: V.y, w: V.w - lw - gap, h: V.h }; L = { x: V.x + V.w - lw, y: V.y, w: lw, h: V.h }; }
  }

  // ---------- 보드 → 화면 변환 ----------
  type T = { cx: number; cy: number; z: number; ox: number; oy: number };   // 화면 (ox,oy) 에 보드 (cx,cy) 를 배율 z 로
  const fit = (r: R, bw: number, bh: number) => Math.min((r.w - (mobile ? 24 : 80)) / bw, (r.h - 70) / bh);
  const toS = (t: T, x: number, y: number) => [t.ox + (x - t.cx) * t.z, t.oy + (y - t.cy) * t.z] as const;
  const boardT = (r: R, z: number, cx = 0, cy = 10): T => ({ cx, cy, z, ox: r.x + r.w / 2 + (mobile ? 0 : 22), oy: r.y + 20 + (r.h - 20) / 2 });

  // 덩어리 크기(보드 단위): 루트 1.3, 가지 많은 허브 1.16, 가지 하나 1.06
  const tw = new Map<string, number>();
  const nodeScale = (n: N, extra = 1) => (n.lv === 0 ? 1.3 : kids(n.id) >= 2 ? 1.16 : kids(n.id) >= 1 ? 1.06 : 1) * extra;
  function nodeSize(n: N, ns: number) {
    let w = tw.get(n.text); if (w == null) { g.font = SANS(14, 600); w = g.measureText(n.text).width; tw.set(n.text, w); }
    return { w: Math.max(118, w + 34) * ns, h: 44 * ns };
  }

  // 가까운 면 기준 연결점(React Flow FloatingEdge 와 같은 방식) + 면 방향 베지어
  function edgePts(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
    const dx = bx - ax, dy = by - ay; let s: [number, number, number, number], e: [number, number, number, number];
    if (Math.abs(dx) / (aw + bw) > Math.abs(dy) / (ah + bh)) { const sg = Math.sign(dx) || 1; s = [ax + (sg * aw) / 2, ay, sg, 0]; e = [bx - (sg * bw) / 2, by, -sg, 0]; }
    else { const sg = Math.sign(dy) || 1; s = [ax, ay + (sg * ah) / 2, 0, sg]; e = [bx, by - (sg * bh) / 2, 0, -sg]; }
    const d = Math.hypot(e[0] - s[0], e[1] - s[1]) * 0.45;
    return [s[0], s[1], s[0] + s[2] * d, s[1] + s[3] * d, e[0] + e[2] * d, e[1] + e[3] * d, e[0], e[1]] as const;
  }
  const bez = (p: readonly number[], t: number) => { const u = 1 - t; return [u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6], u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]] as const; };

  // ---------- 보드 상태(비트 진행에 따라) ----------
  type St = { show: (n: N) => number; edge: (n: N) => number; pos: (n: N) => { x: number; y: number }; ring: (n: N) => number; ns: (n: N) => number; typed: (n: N) => string; note: { a: number; col: number; op: number; s: number } | null };
  function state(p: number[]): St {
    const [, p1, p2, p3, p4, p5, p6] = p;
    const reached = (b: number) => p[b] > 0 || b <= 0;
    return {
      show: n => {
        if (n.id === 'R') return p1 > 0 || reached(2) ? (p2 > 0 || p3 > 0 ? 1 : sm(0.6, 0.66, p1)) : 0;
        if (n.beat === 6) return sm(n.t + 0.04, n.t + 0.1, p6);
        if (n.beat === 3) return sm(n.t + 0.04, n.t + 0.1, p3);
        return sm(n.t + 0.04, n.t + 0.1, p2);
      },
      edge: n => { const q = n.beat === 6 ? p6 : n.beat === 3 ? p3 : p2; if (q <= 0) return 0; return sm(n.t - 0.06, n.t + 0.04, q); },
      pos: n => {
        if (n.id !== 'B') return { x: n.x, y: n.y };
        const k = eio(sm(0.7, 0.9, p2));
        return { x: lerp(n.x, B_MOVED.x, k), y: lerp(n.y, B_MOVED.y, k) };
      },
      ring: n => {
        if (n.id === 'R') return p1 > 0.62 && p2 === 0 ? 1 : 0;
        if (n.id === 'B') return p2 > 0.66 && p3 === 0 ? sm(0.66, 0.7, p2) * (1 - sm(0.96, 1, p2)) : 0;
        if (n.id === 'A') return p4 > 0.84 && p5 === 0 ? 1 : 0;
        if (n.id === 'D') return p6 > 0.38 && p6 < 0.75 ? 1 : 0;
        return 0;
      },
      ns: n => nodeScale(n, n.id === 'A' ? lerp(1, 1.4, eout(sm(0.84, 0.98, p4))) : 1),
      typed: n => {
        if (n.id !== 'R' || p2 > 0 || p3 > 0) return n.text;
        const k = sm(0.66, 0.95, p1); return n.text.slice(0, Math.round(k * n.text.length));
      },
      note: p4 > 0 || p5 > 0 || p6 > 0 ? (() => {
        const drop = sm(0.24, 0.3, p4), col = p4 < 0.36 ? 0 : p4 < 0.46 ? 1 : 2;
        return { a: p4 > 0 && p4 < 0.24 ? 0 : 1, col: p5 > 0 || p6 > 0 ? 2 : col, op: lerp(1, 0.82, sm(0.52, 0.62, p4)), s: lerp(1, 1.45, eout(sm(0.64, 0.82, p4))) * (p4 > 0 && p4 < 0.3 ? eback(drop) : 1) };
      })() : null,
    };
  }

  // ---------- 그리기: 지도(연결선 → 메모 → 덩어리) ----------
  function drawMap(t: T, st: St, a: number, mini = false) {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a;
    const geo = new Map<string, { x: number; y: number; w: number; h: number }>();
    for (const n of NODES) { const p = st.pos(n), s = nodeSize(n, st.ns(n)); geo.set(n.id, { x: p.x, y: p.y, w: s.w, h: s.h }); }
    // 연결선: 앰버 실선 곡선(4b 가지는 청록)
    for (const n of NODES) {
      if (!n.parent) continue; const e = st.edge(n); if (e <= 0) continue;
      const pa = geo.get(n.parent)!, pb = geo.get(n.id)!;
      const ep = edgePts(pa.x, pa.y, pa.w, pa.h, pb.x, pb.y, pb.w, pb.h);
      const sp = ep.map((v, i) => (i % 2 === 0 ? t.ox + (v - t.cx) * t.z : t.oy + (v - t.cy) * t.z));
      g.strokeStyle = n.teal ? C.teal : C.accent; g.lineWidth = Math.max(1, 2 * Math.min(1.4, t.z)); g.lineCap = 'round';
      g.beginPath(); g.moveTo(sp[0], sp[1]);
      const steps = 24, end = Math.ceil(steps * e);
      for (let i = 1; i <= end; i++) { const q = bez(sp, Math.min(e, i / steps)); g.lineTo(q[0], q[1]); }
      g.stroke();
      if (!mini && e > 0 && e < 1) { const q = bez(sp, e); g.fillStyle = '#fff6e6'; g.beginPath(); g.arc(q[0], q[1], 2.6, 0, TAU); g.fill(); }
    }
    // 메모지
    if (st.note && st.note.a > 0) {
      const nt = st.note, w0 = 150 * nt.s, h0 = 104 * nt.s;
      const [x, y] = toS(t, NOTE.x, NOTE.y), w = w0 * t.z, h = h0 * t.z;
      g.save(); g.globalAlpha = a * nt.a * nt.op;
      if (!mini) { g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6; }
      g.fillStyle = NOTE_BG[nt.col]; rr(x, y, w, h, 4 * t.z); g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = 'rgba(0,0,0,.06)'; g.beginPath(); g.moveTo(x + w, y + h - 14 * t.z); g.lineTo(x + w - 14 * t.z, y + h); g.lineTo(x + w, y + h); g.fill();
      if (!mini && t.z * 13 > 6) {
        g.fillStyle = '#1a1a1a'; g.font = SANS(13 * t.z * Math.min(1.25, nt.s), 700); g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText('참고 자료', x + 12 * t.z, y + 12 * t.z);
        g.font = SANS(12 * t.z * Math.min(1.25, nt.s), 500); g.fillStyle = '#3a3a3a';
        g.fillText('공유 폴더 링크', x + 12 * t.z, y + 34 * t.z * Math.min(1.25, nt.s));
        g.fillText('인터뷰 녹취 정리', x + 12 * t.z, y + 54 * t.z * Math.min(1.25, nt.s));
      }
      g.restore();
    }
    // 덩어리 카드
    for (const n of NODES) {
      const sh = st.show(n); if (sh <= 0.001) continue;
      const gm = geo.get(n.id)!, k = sh < 1 ? eback(sh) : 1;
      const [cx, cy] = toS(t, gm.x, gm.y), w = gm.w * t.z * k, h = gm.h * t.z * k;
      g.save(); g.globalAlpha = a * Math.min(1, sh * 2);
      if (!mini) { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 22 * t.z; g.shadowOffsetY = 8 * t.z; }
      g.fillStyle = C.surface; rr(cx - w / 2, cy - h / 2, w, h, 12 * t.z * k); g.fill(); g.shadowColor = 'transparent';
      const ring = st.ring(n);
      g.strokeStyle = n.teal ? C.teal : ring > 0 ? C.accent : C.border2; g.lineWidth = n.teal || ring > 0 ? 1.6 : 1; g.stroke();
      if (ring > 0) { g.globalAlpha = a * ring * 0.35; g.lineWidth = 4; g.strokeStyle = n.teal ? C.teal : C.accent; rr(cx - w / 2 - 2, cy - h / 2 - 2, w + 4, h + 4, 13 * t.z); g.stroke(); g.globalAlpha = a * Math.min(1, sh * 2); }
      if (n.lv === 0) { g.fillStyle = C.accent; rr(cx - w / 2 + 10 * t.z, cy - 7 * t.z, 3 * t.z, 14 * t.z, 1.5 * t.z); g.fill(); }
      const fpx0 = 14 * st.ns(n) * t.z * k, fpx = mini ? fpx0 : Math.max(fpx0, Math.min(8, h * 0.42));   // 멀리서 봐도 글자가 읽히게 최소 크기
      if (fpx >= (mini ? 6 : 5)) {
        const txt = st.typed(n);
        g.fillStyle = C.text; g.font = SANS(fpx, n.lv <= 1 ? 700 : 600); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, cx + (n.lv === 0 ? 4 * t.z : 0), cy + 0.5, w * 0.88);
        if (n.id === 'R' && txt.length < n.text.length) { const tw2 = g.measureText(txt).width; g.fillStyle = C.accent; g.fillRect(cx + 4 * t.z + tw2 / 2 + 2, cy - fpx * 0.6, 1.6, fpx * 1.2); }
      } else { g.fillStyle = alpha(C.text, 0.5); rr(cx - w * 0.3, cy - 1.5, w * 0.6, 3, 1.5); g.fill(); }
      g.restore();
    }
    g.restore();
  }

  // 보드 창 틀: 점 격자 바탕, 위 막대(제목·저장), 왼쪽 도구
  function boardFrame(r: R, a: number, opts: { tools?: boolean; saveHi?: number; title?: string; empty?: number } = {}) {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a;
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
    g.fillStyle = C.bg; rr(r.x, r.y, r.w, r.h, 14); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = C.border; g.lineWidth = 1; g.stroke();
    g.save(); rr(r.x, r.y, r.w, r.h, 14); g.clip();
    g.fillStyle = alpha('#93a2b2', 0.16); const step = mobile ? 16 : 22;
    for (let y = r.y + 40 + step / 2; y < r.y + r.h; y += step) for (let x = r.x + step / 2; x < r.x + r.w; x += step) g.fillRect(x, y, 1.2, 1.2);
    g.restore();
    // 위 막대
    g.fillStyle = alpha(C.surface, 0.92); rr(r.x, r.y, r.w, 40, 14); g.fill(); g.fillRect(r.x, r.y + 26, r.w, 14);
    g.strokeStyle = C.border; g.beginPath(); g.moveTo(r.x, r.y + 40); g.lineTo(r.x + r.w, r.y + 40); g.stroke();
    g.fillStyle = C.accent; g.beginPath(); g.arc(r.x + 16, r.y + 20, 3, 0, TAU); g.fill();
    g.fillStyle = C.text; g.font = SANS(mobile ? 11 : 13, 700); g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(opts.title ?? '팀 프로젝트 브레인스토밍', r.x + 28, r.y + 20, r.w - 140);
    const bw = mobile ? 46 : 58, bx = r.x + r.w - bw - 10, by = r.y + 8, hi = opts.saveHi ?? 0;
    g.fillStyle = hi > 0 ? C.accentStrong : C.accent; rr(bx, by, bw, 24, 8); g.fill();
    if (hi > 0) { g.globalAlpha = a * hi; g.strokeStyle = C.accentStrong; g.lineWidth = 3; rr(bx - 3, by - 3, bw + 6, 30, 10); g.stroke(); g.globalAlpha = a; }
    g.fillStyle = '#1b1204'; g.font = SANS(mobile ? 10 : 12, 700); g.textAlign = 'center'; g.fillText('저장', bx + bw / 2, by + 12.5);
    if (!mobile) { g.strokeStyle = C.muted; g.lineWidth = 1.4; const sx = bx - 26; g.beginPath(); g.arc(sx, by + 12, 6, 0, TAU); g.moveTo(sx - 3, by + 12); g.lineTo(sx + 3, by + 12); g.stroke(); }
    g.restore();
  }
  function drawTools(r: R, a: number) {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a;
    {
      const tx = r.x + 10, ty = r.y + 52, tsz = mobile ? 30 : 38;
      g.fillStyle = alpha(C.surface, 0.95); rr(tx, ty, tsz + 8, tsz * 4 + 20, 10); g.fill(); g.strokeStyle = C.border; g.stroke();
      for (let i = 0; i < 4; i++) {
        const ix = tx + 4 + tsz / 2, iy = ty + 6 + i * (tsz + 3) + tsz / 2;
        g.strokeStyle = C.muted; g.fillStyle = C.muted; g.lineWidth = 1.5;
        if (i === 0) { rr(ix - tsz * 0.3, iy - tsz * 0.18, tsz * 0.6, tsz * 0.36, 4); g.stroke(); }
        else if (i === 1) { g.fillStyle = NOTE_BG[0]; g.fillRect(ix - tsz * 0.22, iy - tsz * 0.22, tsz * 0.44, tsz * 0.44); }
        else if (i === 2) { g.font = SANS(tsz * 0.42, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('T', ix, iy + 1); }
        else { g.beginPath(); g.moveTo(ix - tsz * 0.25, iy + tsz * 0.15); g.bezierCurveTo(ix - tsz * 0.05, iy + tsz * 0.15, ix + tsz * 0.05, iy - tsz * 0.15, ix + tsz * 0.25, iy - tsz * 0.15); g.stroke(); }
      }
    }
    g.restore();
  }
  const toolPos = (r: R, i: number) => { const tsz = mobile ? 30 : 38; return [r.x + 10 + 4 + tsz / 2, r.y + 52 + 6 + i * (tsz + 3) + tsz / 2] as const; };

  function cursor(x: number, y: number, a: number, col = '#ffffff', name = '', press = 0) {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; g.translate(x, y); const s = mobile ? 0.85 : 1; g.scale(s, s);
    if (press > 0) { g.strokeStyle = col; g.globalAlpha = a * (1 - press); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 6 + press * 16, 0, TAU); g.stroke(); g.globalAlpha = a; }
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    g.fillStyle = col; g.strokeStyle = '#0c1016'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 17); g.lineTo(4.4, 13.2); g.lineTo(7.6, 20); g.lineTo(10.2, 18.8); g.lineTo(7.2, 12.2); g.lineTo(12.6, 12); g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.stroke();
    if (name) { g.font = SANS(11, 700); const w = g.measureText(name).width + 14; g.fillStyle = col; rr(12, 20, w, 19, 9.5); g.fill(); g.fillStyle = '#0c1016'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(name, 19, 30); }
    g.restore();
  }

  // 팀 보드 목록(앱 BoardCard 모양)
  type Card = { tag: string; title: string; authors: string[]; date: string; mini: number };
  const OLD: Card[] = [
    { tag: '#7C2', title: '동아리 축제 아이디어', authors: ['도윤'], date: '10.06', mini: 1 },
    { tag: '#41A', title: '발표 피드백 정리', authors: ['하린', '지민'], date: '10.02', mini: 2 },
    { tag: '#93F', title: '여름 캠프 일정', authors: ['서연'], date: '09.27', mini: 3 },
  ];
  function miniMap(r: R, seed: number) {
    g.save(); g.strokeStyle = alpha(C.accent, 0.8); g.lineWidth = 1.2; g.fillStyle = C.surface2;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = Math.min(r.w, r.h);
    const pts = [[0, 0], [-0.32, -0.25], [0.32, -0.22], [-0.3, 0.25], [0.34, 0.24]].slice(0, 3 + (seed % 3));
    for (let i = 1; i < pts.length; i++) { g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + pts[i][0] * k * 0.6, cy, cx + pts[i][0] * k * 1.4, cy + pts[i][1] * k); g.stroke(); }
    for (const [px, py] of pts) { rr(cx + px * k * 1.4 - k * 0.14, cy + py * k - k * 0.06, k * 0.28, k * 0.12, 2); g.fill(); g.strokeStyle = C.border2; g.stroke(); g.strokeStyle = alpha(C.accent, 0.8); }
    g.restore();
  }
  function cardRect(i: number) {
    const top = L.y + (mobile ? 30 : 46), gap = mobile ? 6 : 10, n = mobile ? 2 : 3.6;
    const ch = mobile ? (L.h - 36 - gap) / 2 : Math.min(150, (L.h - 56 - gap * 3) / n);
    return { x: L.x + 10, y: top + i * (ch + gap), w: L.w - 20, h: ch };
  }
  const thumbOf = (c: R): R => mobile ? { x: c.x + 6, y: c.y + 6, w: c.h * 1.3, h: c.h - 12 } : { x: c.x + 8, y: c.y + 30, w: c.w - 16, h: c.h - 64 };
  function drawCard(c: R, card: Card, a: number, opts: { glow?: number; mapState?: St | null; authorsPop?: number } = {}) {
    if (a <= 0.01 || c.y > L.y + L.h - 10) return;
    g.save(); g.globalAlpha = a;
    g.fillStyle = C.surface; rr(c.x, c.y, c.w, c.h, 12); g.fill();
    g.strokeStyle = opts.glow ? alpha(C.accent, 0.4 + 0.6 * opts.glow) : C.border2; g.lineWidth = opts.glow ? 1.6 : 1; g.stroke();
    const fs = mobile ? 9 : 11;
    if (!mobile) {
      g.fillStyle = C.muted; g.font = MONO(fs - 1, 500); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`보드 ${card.tag}`, c.x + 12, c.y + 15);
      g.fillStyle = C.accent; g.beginPath(); g.arc(c.x + c.w - 14, c.y + 15, 2.6, 0, TAU); g.fill();
      g.strokeStyle = C.border; g.beginPath(); g.moveTo(c.x, c.y + 26); g.lineTo(c.x + c.w, c.y + 26); g.stroke();
    }
    const th = thumbOf(c);
    g.fillStyle = C.bg; rr(th.x, th.y, th.w, th.h, 6); g.fill();
    if (opts.mapState) { g.save(); rr(th.x, th.y, th.w, th.h, 6); g.clip(); const z = Math.min(th.w / 1500, th.h / 760); drawMap({ cx: 0, cy: 0, z, ox: th.x + th.w / 2, oy: th.y + th.h / 2 }, opts.mapState, 1, true); g.restore(); }
    else miniMap(th, card.mini);
    const tx = mobile ? th.x + th.w + 8 : c.x + 12, ty = mobile ? c.y + 14 : c.y + c.h - 24;
    g.fillStyle = C.text; g.font = SANS(fs + 1, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(card.title, tx, ty, c.x + c.w - tx - 8);
    let ax = tx;
    // 작성자 칩 + 날짜
    const rowY = mobile ? c.y + c.h - 22 : c.y + c.h - 24 + 13;
    card.authors.forEach((au, i) => {
      const pop = i === card.authors.length - 1 && opts.authorsPop != null ? eback(clamp(opts.authorsPop, 0, 1)) : 1;
      g.font = MONO(fs - 1, 700); const w = g.measureText(au).width + 12;
      g.save(); g.translate(ax + w / 2, rowY + 8); g.scale(pop, pop);
      const teal = au === '서연' && opts.authorsPop != null;
      g.fillStyle = teal ? alpha(C.teal, 0.18) : C.accentSoft; rr(-w / 2, -8, w, 16, 4); g.fill();
      g.fillStyle = teal ? C.teal : C.accentStrong; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(au, 0, 0.5); g.restore();
      ax += w * pop + 4;
    });
    g.fillStyle = C.muted; g.font = MONO(fs - 1, 500); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(card.date, c.x + c.w - 10, rowY + 8);
    g.restore();
  }
  function listPanel(a: number, slide: number) {
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; g.translate((1 - slide) * (mobile ? 0 : 60), (1 - slide) * (mobile ? 30 : 0));
    g.fillStyle = alpha(C.bg, 0.96); rr(L.x, L.y, L.w, L.h, 14); g.fill(); g.strokeStyle = C.border; g.lineWidth = 1; g.stroke();
    g.fillStyle = C.accentStrong; g.font = MONO(mobile ? 9 : 11, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('TEAM BOARDS', L.x + 14, L.y + (mobile ? 14 : 22));
    g.fillStyle = C.muted; g.font = SANS(mobile ? 9 : 11, 500); g.textAlign = 'right'; g.fillText('팀 보드', L.x + L.w - 14, L.y + (mobile ? 14 : 22));
    g.restore();
  }

  // ---------- 렌더 ----------
  const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);
  const NEW_CARD = (authors: string[]): Card => ({ tag: '#B07', title: '팀 프로젝트 브레인스토밍', authors, date: '10.10', mini: 0 });

  function render(pos: number, time: number, _ptr: Ptr) {
    const p = [0, 1, 2, 3, 4, 5, 6].map(i => (i === 0 ? 0 : P(pos, i)));
    const [, p1, p2, p3, p4, p5, p6] = p;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = BGC; g.fillRect(0, 0, W, H);
    const st = state(p);
    const fs = mobile ? 10 : 12;

    // 보드 창: 4a 에서 목록 옆으로 좁아짐
    const shrink = eio(sm(0, 0.22, p5));
    const BR = lerpR(B1, B2, shrink);
    // 휴대폰은 글자가 읽히도록 가장자리를 조금 잘라 크게 본다
    const z1 = mobile ? fit(B1, 760, 420) : fit(B1, 1060, 560), zf1 = mobile ? fit(B1, 1060, 560) : fit(B1, 1520, 760), zf2 = mobile ? fit(B2, 1060, 560) : fit(B2, 1520, 760);
    let z = lerp(z1, zf1, eio(sm(0, 0.6, p3)));
    if (p5 > 0) z = lerp(zf1, zf2, shrink);
    let T0 = boardT(BR, z);
    // 3a: 메모를 붙이는 동안 살짝 다가감
    if (p4 > 0 && p5 === 0) { const k = eio(sm(0, 0.25, p4)) * (1 - eio(sm(0.92, 1, p4))); T0 = { ...T0, z: z * lerp(1, 1.18, k), cx: lerp(T0.cx, -150, k), cy: lerp(T0.cy, -150, k) }; }
    // 4b: 펼친 뒤 이어 붙이는 가지 쪽으로 다가감(글자가 읽히는 배율)
    if (p6 > 0) { const k = eio(sm(0.42, 0.62, p6)); T0 = { ...T0, z: lerp(T0.z, mobile ? fit(B2, 700, 420) : fit(B2, 1480, 760), k), cx: lerp(T0.cx, 10, k), cy: lerp(T0.cy, 40, k) }; }

    // 4a 접힘 / 4b 펼침: 지도가 목록 첫 카드 썸네일로
    const fold = eio(sm(0.58, 0.9, p5)), unfold = eio(sm(0.2, 0.45, p6));
    const folded = p5 > 0 ? fold * (1 - unfold) : 0;
    const shift = eio(sm(0.6, 0.8, p5));   // 새 카드 자리를 만들며 기존 카드가 내려감
    const c0 = cardRect(0), th0 = thumbOf(c0);
    const mapR = lerpR(BR, th0, folded);
    const zThumb = Math.min(th0.w / 1500, th0.h / 760);
    const Tm: T = folded > 0 ? { cx: lerp(T0.cx, 0, folded), cy: lerp(T0.cy, 0, folded), z: Math.exp(lerp(Math.log(T0.z), Math.log(zThumb), folded)), ox: lerp(T0.ox, th0.x + th0.w / 2, folded), oy: lerp(T0.oy, th0.y + th0.h / 2, folded) } : T0;

    // 보드 창 틀(접히는 동안 흐려지고, 접힌 뒤엔 빈 보드)
    const frameA = 1;
    boardFrame(BR, frameA, { tools: false, saveHi: (p5 > 0.24 && p5 < 0.34 ? 1 - Math.abs(p5 - 0.29) / 0.05 : 0) + (p6 > 0.74 && p6 < 0.86 ? 1 - Math.abs(p6 - 0.8) / 0.06 : 0) });
    if (folded > 0.6) { g.save(); g.globalAlpha = sm(0.6, 1, folded); g.fillStyle = C.muted; g.font = SANS(fs, 500); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('목록에서 보드를 열면 이어서 작업합니다', BR.x + BR.w / 2, BR.y + BR.h / 2 + 10); g.restore(); }

    // 목록
    const listA = sm(0.04, 0.22, p5);
    listPanel(listA, eout(sm(0.04, 0.24, p5)));
    if (listA > 0) {
      OLD.forEach((cd, i) => { const r0 = cardRect(i), r1 = cardRect(i + 1); drawCard(lerpR(r0, r1, shift), cd, listA * eout(sm(0.1 + i * 0.04, 0.28 + i * 0.04, p5))); });
      const authors = p6 > 0.86 ? ['지민', '서연'] : ['지민'];
      const cardA = sm(0.62, 0.78, p5);
      if (cardA > 0) {
        const glow = (p5 > 0.9 && p6 === 0 ? 1 : 0) + (p6 > 0.86 ? 0.6 + 0.4 * Math.sin(time * 3) : 0);
        drawCard(c0, NEW_CARD(authors), cardA, { glow: Math.min(1, glow), mapState: p5 > 0.9 ? st : null, authorsPop: p6 > 0.86 ? sm(0.86, 0.96, p6) : undefined });
      }
    }

    // 지도
    if (pos >= 1 || p1 > 0.6 || true) {
      const padL = (1 - folded) * ((mobile ? 30 : 38) + 22);   // 왼쪽 도구 칸은 비워 둔다
      g.save(); rr(mapR.x + padL, mapR.y + (folded > 0 ? 0 : 40), mapR.w - padL, mapR.h - (folded > 0 ? 0 : 40), folded > 0 ? lerp(14, 6, folded) : 0); g.clip();
      if (folded < 0.99) drawMap(Tm, st, 1);
      g.restore();
      if (folded > 0.02 && folded < 0.99) { g.save(); g.strokeStyle = alpha(C.accent, 0.6 * (1 - Math.abs(folded - 0.5) * 2) + 0.2); g.lineWidth = 1.5; rr(mapR.x, mapR.y, mapR.w, mapR.h, lerp(14, 6, folded)); g.stroke(); g.restore(); }
    }
    drawTools(BR, 1);

    // ---------- 커서와 장치 ----------
    const center = toS(T0, 0, 0);
    // 1a: 화면 가운데 깜빡이는 커서
    if (pos < 1.02) {
      const blink = 0.55 + 0.45 * Math.round((Math.sin(time * 5) + 1) / 2);
      const cx = lerp(center[0] + 40, center[0] + 40, 0), cy = center[1] + 30;
      if (p1 === 0) { A.pulse(cx, cy, time * 0.7, C.accent, 22, 0.8); cursor(cx, cy, blink); }
    }
    // 1b: 도구 → 끌어 놓기 → 제목 쓰기
    if (p1 > 0 && p2 === 0) {
      const tp = toolPos(BR, 0), drop = [center[0], center[1]] as const;
      const go = eio(sm(0, 0.18, p1)), drag = eio(sm(0.22, 0.58, p1));
      let cx = lerp(center[0] + 40, tp[0], go), cy = lerp(center[1] + 30, tp[1], go);
      if (p1 > 0.2) { cx = lerp(tp[0], drop[0] + 30, drag); cy = lerp(tp[1], drop[1] + 14, drag); }
      if (p1 > 0.2 && p1 < 0.62) {   // 끌려 나오는 덩어리 그림자
        const s = nodeSize(byId.R, 1.3), w = s.w * T0.z * 0.9, h = s.h * T0.z * 0.9;
        g.save(); g.globalAlpha = 0.7; g.fillStyle = C.surface; g.strokeStyle = C.accent; g.lineWidth = 1.4; rr(cx - 30 - w / 2, cy - 14 - h / 2, w, h, 12 * T0.z); g.fill(); g.stroke(); g.restore();
      }
      cursor(cx, cy, 1, '#ffffff', '', p1 > 0.18 && p1 < 0.26 ? sm(0.18, 0.26, p1) : p1 > 0.6 && p1 < 0.7 ? sm(0.6, 0.7, p1) : 0);
      A.callout(tp[0] + 26, tp[1], '덩어리 끌어 놓기', { a: sm(0.14, 0.24, p1) * (1 - sm(0.56, 0.66, p1)), size: fs, dir: 1, rise: 10, run: 12 });
    }
    // 2a: 가지 + 끌어 옮기기
    if (p2 > 0 && p3 === 0) {
      const bOld = toS(T0, byId.B.x, byId.B.y), bNew = toS(T0, B_MOVED.x, B_MOVED.y), k = eio(sm(0.7, 0.9, p2));
      const mx = lerp(bOld[0], bNew[0], k) + 22, my = lerp(bOld[1], bNew[1], k) + 10;
      const arrive = eio(sm(0.6, 0.68, p2));
      const cx = lerp(center[0] + 60, mx, arrive), cy = lerp(center[1] + 40, my, arrive);
      cursor(cx, cy, sm(0.58, 0.62, p2), '#ffffff', '', p2 > 0.66 && p2 < 0.72 ? sm(0.66, 0.72, p2) : 0);
      if (!mobile) A.callout(lerp(bOld[0], bNew[0], k) + 50, lerp(bOld[1], bNew[1], k) - 10, '옮기면 선이 가까운 면으로', { a: sm(0.74, 0.8, p2) * (1 - sm(0.97, 1, p2)), size: fs, dir: 1, rise: 24 });
    }
    // 3a: 메모 끌어 오기 → 색·투명도·크기
    if (p4 > 0 && p5 === 0) {
      const tp = toolPos(BR, 1), np = toS(T0, NOTE.x, NOTE.y), nt = st.note!;
      const go = eio(sm(0, 0.1, p4)), drag = eio(sm(0.1, 0.26, p4));
      const corner = toS(T0, NOTE.x + 150 * nt.s, NOTE.y + 104 * nt.s);
      let cx = lerp(center[0], tp[0], go), cy = lerp(center[1], tp[1], go);
      if (p4 > 0.1) { cx = lerp(tp[0], np[0] + 20, drag); cy = lerp(tp[1], np[1] + 20, drag); }
      if (p4 > 0.1 && p4 < 0.26) { g.save(); g.globalAlpha = 0.8; g.fillStyle = NOTE_BG[0]; g.fillRect(cx - 18, cy - 18, 150 * T0.z * 0.8, 104 * T0.z * 0.8); g.restore(); }
      if (p4 > 0.3 && p4 < 0.64) { cx = np[0] + 150 * nt.s * T0.z * 0.5; cy = np[1] - 18; }   // 위쪽 서식 막대
      if (p4 >= 0.64) { const k2 = sm(0.6, 0.66, p4); cx = lerp(np[0] + 75 * T0.z, corner[0] - 4, k2); cy = lerp(np[1] - 18, corner[1] - 4, k2); }
      if (p4 > 0.84) { const a0 = toS(T0, byId.A.x, byId.A.y); const k3 = sm(0.82, 0.86, p4); cx = lerp(corner[0] - 4, a0[0] + 40, k3); cy = lerp(corner[1] - 4, a0[1] + 12, k3); }
      // 서식 막대(색 점 · 투명도)
      const fbA = sm(0.3, 0.34, p4) * (1 - sm(0.62, 0.66, p4));
      if (fbA > 0) {
        const bx = np[0], by = np[1] - 36, bw = 150;
        g.save(); g.globalAlpha = fbA; g.fillStyle = C.surface; rr(bx, by, bw, 26, 8); g.fill(); g.strokeStyle = C.border2; g.stroke();
        NOTE_BG.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(bx + 16 + i * 20, by + 13, 6, 0, TAU); g.fill(); if (i === nt.col) { g.strokeStyle = C.accent; g.lineWidth = 2; g.beginPath(); g.arc(bx + 16 + i * 20, by + 13, 8.5, 0, TAU); g.stroke(); } });
        g.fillStyle = C.border2; rr(bx + 82, by + 11, 56, 4, 2); g.fill(); g.fillStyle = C.accent; rr(bx + 82, by + 11, 56 * nt.op, 4, 2); g.fill();
        g.restore();
        if (p4 > 0.3 && p4 < 0.64) { cx = bx + 16 + Math.min(2, nt.col + (p4 > 0.52 ? 3 : 0)) * 20 + (p4 > 0.5 ? 70 + 40 * sm(0.52, 0.62, p4) - 2 * 20 : 0); cy = by + 16; }
      }
      cursor(cx, cy, 1, '#ffffff', '', p4 > 0.24 && p4 < 0.3 ? sm(0.24, 0.3, p4) : 0);
      A.chip(corner[0], corner[1] + 30, '색 · 투명도 · 크기', { a: sm(0.4, 0.46, p4) * (1 - sm(0.9, 0.96, p4)), size: fs, align: 'left' });
    }
    // 4a: 저장 → 이름 → 목록으로
    if (p5 > 0 && p6 === 0) {
      const sb = [BR.x + BR.w - (mobile ? 46 : 58) / 2 - 10, BR.y + 20] as const;
      let cx = lerp(center[0], sb[0] + 4, eio(sm(0.14, 0.26, p5))), cy = lerp(center[1], sb[1] + 4, eio(sm(0.14, 0.26, p5)));
      const mA = sm(0.3, 0.36, p5) * (1 - sm(0.56, 0.6, p5));
      if (mA > 0) {
        const mw = mobile ? 200 : 260, mh = 128, mx = BR.x + BR.w / 2 - mw / 2, my = BR.y + BR.h / 2 - mh / 2;
        g.save(); g.globalAlpha = mA * 0.55; g.fillStyle = '#05080c'; rr(BR.x, BR.y, BR.w, BR.h, 14); g.fill(); g.globalAlpha = mA;
        g.translate(0, (1 - mA) * 10); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.fillStyle = C.surface; rr(mx, my, mw, mh, 14); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = C.border2; g.stroke();
        g.fillStyle = C.text; g.font = SANS(fs + 1, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('보드 저장', mx + 16, my + 14);
        g.fillStyle = C.muted; g.font = SANS(fs - 1, 500); g.fillText('작성자 이름', mx + 16, my + 40);
        g.fillStyle = C.bg; rr(mx + 16, my + 58, mw - 32, 28, 7); g.fill(); g.strokeStyle = C.accent; g.stroke();
        const name = '지민'.slice(0, Math.round(sm(0.38, 0.48, p5) * 2));
        g.fillStyle = C.text; g.font = SANS(fs + 1, 600); g.textBaseline = 'middle'; g.fillText(name, mx + 26, my + 72);
        if (p5 < 0.5) { const tw2 = g.measureText(name).width; g.fillStyle = C.accent; g.fillRect(mx + 28 + tw2, my + 64, 1.5, 16); }
        g.fillStyle = C.accent; rr(mx + mw - 76, my + mh - 32, 60, 22, 7); g.fill(); g.fillStyle = '#1b1204'; g.font = SANS(fs - 1, 700); g.textAlign = 'center'; g.fillText('저장', mx + mw - 46, my + mh - 20.5);
        g.restore();
        if (p5 > 0.34) { cx = lerp(sb[0], mx + mw - 46, eio(sm(0.46, 0.54, p5))); cy = lerp(sb[1], my + mh - 20, eio(sm(0.46, 0.54, p5))); }
      }
      cursor(cx, cy, 1 - sm(0.6, 0.66, p5), '#ffffff', '', p5 > 0.26 && p5 < 0.32 ? sm(0.26, 0.32, p5) : p5 > 0.54 && p5 < 0.6 ? sm(0.54, 0.6, p5) : 0);
      if (!mobile) A.callout(c0.x - 2, c0.y + c0.h * 0.5, '링크 하나로 팀 공유', { a: sm(0.9, 0.96, p5), tone: 'ok', size: fs, dir: -1, rise: 26, run: 14 });
    }
    // 4b: 다른 팀원이 나중에 열어 이어 붙임
    if (p6 > 0) {
      const cardC = [c0.x + c0.w * 0.6, c0.y + c0.h * 0.5] as const, dP = toS(T0, byId.D.x, byId.D.y), sb = [BR.x + BR.w - (mobile ? 46 : 58) / 2 - 10, BR.y + 20] as const;
      let cx = lerp(L.x + L.w + 20, cardC[0], eio(sm(0, 0.16, p6))), cy = lerp(L.y + L.h * 0.9, cardC[1], eio(sm(0, 0.16, p6)));
      if (p6 > 0.2) { const k = eio(sm(0.3, 0.42, p6)); cx = lerp(cardC[0], dP[0] + 30, k); cy = lerp(cardC[1], dP[1] + 16, k); }
      if (p6 > 0.7) { const k = eio(sm(0.7, 0.78, p6)); cx = lerp(dP[0] + 30, sb[0] + 4, k); cy = lerp(dP[1] + 16, sb[1] + 4, k); }
      if (p6 > 0.88) { const k = eio(sm(0.88, 1, p6)); cx = lerp(sb[0] + 4, BR.x + BR.w * 0.62, k); cy = lerp(sb[1] + 4, BR.y + BR.h * 0.78, k); }
      cursor(cx, cy, 1, C.teal, '서연', p6 > 0.15 && p6 < 0.22 ? sm(0.15, 0.22, p6) : p6 > 0.78 && p6 < 0.86 ? sm(0.78, 0.86, p6) : 0);
      if (!mobile) A.callout(c0.x - 2, c0.y + c0.h * 0.72, '작성자 2명 기록', { a: sm(0.9, 0.96, p6), tone: 'ok', size: fs, dir: -1, rise: -28, run: 14 });
    }

    // ---------- 가독성 그라데이션(문구 열·레일) ----------
    if (!mobile) { const gr = g.createLinearGradient(0, 0, V.x, 0); gr.addColorStop(0, alpha(BGC, 0.94)); gr.addColorStop(0.62, alpha(BGC, 0.6)); gr.addColorStop(1, alpha(BGC, 0)); g.fillStyle = gr; g.fillRect(0, 0, V.x - 24, H); }
    else { const gr = g.createLinearGradient(0, H * 0.58, 0, H); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(0.3, alpha(BGC, 0.94)); gr.addColorStop(1, alpha(BGC, 1)); g.fillStyle = gr; g.fillRect(0, H * 0.58, W, H * 0.42); }
    { const gr = g.createLinearGradient(0, H - 110, 0, H); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(1, alpha(BGC, 0.8)); g.fillStyle = gr; g.fillRect(0, H - 110, W, 110); }
    void FG;
  }

  resize();
  const ready = (document.fonts?.ready ?? Promise.resolve()).then(() => { tw.clear(); });
  return { resize, render, ready, beats: BRAINSTORM.durations.length };
}
