// 장면 무대: 캔버스 렌더 루프 + 스텝 컨트롤러 + 장 문구·레일 DOM. plan/screens.md §4-4·§4-5.
// 휴대폰(굵은 포인터·좁은 화면)은 스크롤을 가로채지 않는다(애플 제품 페이지 방식): 장면을 그 자리에서 그리되 위치는 스크롤에서 읽고, 실시간이 안 되면 미리 그린 프레임으로.
import { createStep } from './step';

export interface SceneInstance {
  resize(): void;
  render(pos: number, time: number, ptr: { x: number; y: number; on: boolean }): void;
  beats: number;
  /** 자산(모델·텍스처)을 다 불러오면 풀린다. 없으면 바로 준비된 것으로 본다. 풀리기 전엔 무대에 '불러오는 중'. */
  ready?: Promise<void>;
  /** 정지 화면 캡처 — WebGL 은 그린 직후 같은 작업 안에서 읽어야 하므로 장면이 직접 그리고 읽는다. 없으면 render 후 canvas 를 읽는다. */
  still?(pos: number): string;
}
export interface SceneModule { createScene(canvas: HTMLCanvasElement): SceneInstance }
interface Chapter { first: number }
interface Meta { chapters: Chapter[]; durations: number[] }

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = () => new URLSearchParams(location.search);
// 터치 기기(굵은 포인터)는 크기와 상관없이 스크롤을 가로채지 않는 방식 — 아이패드도 아이폰과 같은 이유로(손가락 입력 가로채기는 iOS와 싸운다)
export const phoneMode = () => !params().has('capture') && !params().has('webgl') && matchMedia('(pointer: coarse)').matches;
const NARROW = 820;

/** 페이지 진입점: 휴대폰이면 실시간 장면 + 브라우저 스크롤(안 되면 미리 그린 프레임), 아니면 스텝 컨트롤러 */
export function mountScene(section: HTMLElement, meta: Meta, load: (() => Promise<SceneModule>) | undefined, fallback: (why: unknown) => void) {
  const name = section.dataset.scene ?? '';
  if (phoneMode()) {
    const seq = () => mountSequence(section, name, meta.chapters, meta.durations, fallback);
    if (!load || params().has('seq')) { seq(); return; }   // ?seq = 프레임 방식 강제(진단용)
    load().then(mod => mountScroll(section, mod, meta.chapters, meta.durations, seq)).catch(seq);
    return;
  }
  if (!load) { fallback('장면 모듈 없음'); return; }
  load().then(mod => mountStage(section, mod, meta.chapters, meta.durations)).catch(fallback);
}

// 장 문구·노트·요약·레일 갱신(두 경로 공용)
function makeUI(section: HTMLElement, chapters: Chapter[], N: number) {
  const chs = [...section.querySelectorAll<HTMLElement>('[data-ch]')];
  const rails = [...section.querySelectorAll<HTMLButtonElement>('[data-rail]')];
  const hint = section.querySelector<HTMLElement>('[data-hint]');
  const notes = [...section.querySelectorAll<HTMLElement>('[data-note]')];
  const sumEl = section.querySelector<HTMLElement>('[data-summary]');
  const chapterOf = (b: number) => { let c = 0; chapters.forEach((ch, n) => { if (b >= ch.first) c = n; }); return c; };
  const ui = (p: number) => {
    const b = Math.round(p * 1000) / 1000;
    const c = chapterOf(Math.floor(b + 0.5));
    const nb = Math.floor(b + 0.5), last = !!sumEl && nb >= N - 1;   // 마지막 비트: 장 문구 대신 한 줄 요약
    chs.forEach((el, n) => el.classList.toggle('on', n === c && !last));
    sumEl?.classList.toggle('on', last); notes.forEach(el => el.classList.toggle('on', Number(el.dataset.note) === nb));
    section.classList.toggle('at-end', last);   // 마지막 비트: 건너뛰기 숨김(요약·문의 자리)
    rails.forEach((el, n) => {
      const first = chapters[n].first, end = n + 1 < chapters.length ? chapters[n + 1].first : N;
      el.style.setProperty('--fill', String(Math.max(0, Math.min(1, (p - first + 1) / (end - first)))));
      if (n === c) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
    });
    if (hint) hint.style.opacity = p > 0.2 ? '0' : '1';
  };
  return { ui, chs, rails, notes };
}
const endBeatOf = (chapters: Chapter[], n: number, N: number) => (n + 1 < chapters.length ? chapters[n + 1].first - 1 : N - 1);
function stillsList(section: HTMLElement, chapters: Chapter[], N: number, src: (endBeat: number, n: number) => string) {
  const { chs, notes } = makeUI(section, chapters, N);
  const holder = section.querySelector<HTMLElement>('[data-stills]')!;
  chapters.forEach((_, n) => {
    const endBeat = endBeatOf(chapters, n, N);
    const img = new Image(); img.src = src(endBeat, n); img.alt = ''; img.decoding = 'async';
    const cap = chs[n]?.querySelector('h2')?.textContent ?? chs[n]?.querySelector('.eyebrow')?.textContent ?? '';
    const note = notes.find(el => Number(el.dataset.note) === endBeat)?.textContent ?? '';
    const fig = document.createElement('figure'); fig.append(img, Object.assign(document.createElement('figcaption'), { textContent: note ? `${cap} — ${note}` : cap }));
    holder.append(fig);
  });
  section.classList.add('still');   // 캡처가 끝난 뒤 무대를 숨긴다(숨긴 캔버스는 크기 0)
}

export async function mountStage(section: HTMLElement, mod: SceneModule, chapters: Chapter[], durations: number[]) {
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const canvas = section.querySelector<HTMLCanvasElement>('canvas')!;
  const capture = params().has('capture');
  if (capture) (window as unknown as { __capDPR: number }).__capDPR = 2;
  const scene = mod.createScene(canvas);
  const N = durations.length;
  if (scene.beats !== N) console.warn(`[scene] 비트 수 불일치: 장면 ${scene.beats} · 명세 ${N}`);
  await scene.ready;
  stage.classList.remove('loading');
  const shot = (b: number) => {
    if (scene.still) return scene.still(b);
    scene.render(b, 0, { x: 0, y: 0, on: false });
    return canvas.toDataURL('image/webp', 0.85);
  };

  // 휴대폰 프레임 캡처용: 루프·컨트롤러 없이 그리기 함수와 캔버스만 내보낸다(scripts/capture-mobile-seq.mjs)
  if (capture) {
    const ptr0 = { x: 0, y: 0, on: false };
    (window as unknown as { __cap: unknown }).__cap = { N, durations, firsts: chapters.map(c => c.first), canvases: [...stage.querySelectorAll('canvas')], render: (p: number, t: number) => scene.render(p, t, ptr0) };
    return;
  }

  // 모션 줄이기: 컨트롤러를 끄고 장마다 마지막 비트의 멈춘 화면을 세로로 나열(GLB-RM-001)
  if (reduceMotion()) { stillsList(section, chapters, N, b => shot(b)); return; }

  let pos = 0, visible = true;
  const ptr = { x: 0, y: 0, on: false };
  canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true; });
  canvas.addEventListener('pointerleave', () => { ptr.on = false; });
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') ptr.on = false; });

  const { ui, rails } = makeUI(section, chapters, N);
  const step = createStep({ section, stage, durations, onPos: p => { pos = p; ui(p); } });
  rails.forEach((el, n) => el.addEventListener('click', () => step.goTo(chapters[n].first)));
  section.querySelector('[data-skip]')?.addEventListener('click', () => step.skip());

  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '200% 0px' }).observe(section);
  addEventListener('resize', () => scene.resize());
  let t0 = performance.now();
  function frame(now: number) {
    if (visible && !document.hidden) scene.render(pos, (now - t0) / 1000, ptr);
    requestAnimationFrame(frame);
  }
  ui(0);
  requestAnimationFrame(frame);
}

// ---------- 진단 패널(?debug) — 실기기에서 화면 캡처 한 장으로 상태를 보려고 ----------
let dbgOne: ReturnType<typeof makeDebug> | undefined;
export function debugPanel() { if (!params().has('debug')) return undefined; return (dbgOne ??= makeDebug()); }
function makeDebug() {
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:6px;right:6px;bottom:6px;z-index:99;margin:0;padding:8px 10px;max-height:46vh;overflow:hidden;background:rgba(0,0,0,.82);color:#9fe;font:10px/1.4 ui-monospace,Menlo,monospace;white-space:pre-wrap;border-radius:8px;pointer-events:none';
  document.body.append(el);
  const kv = new Map<string, string>(), log: string[] = [];
  const set = (k: string, v: unknown) => { kv.set(k, String(v)); };
  const push = (m: string) => { log.unshift(`${(performance.now() / 1000).toFixed(1)} ${m}`); log.length = Math.min(log.length, 8); };
  addEventListener('error', e => push(`ERR ${e.message}`));
  addEventListener('unhandledrejection', e => push(`REJ ${String((e as PromiseRejectionEvent).reason).slice(0, 120)}`));
  set('ua', navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 110));
  set('env', `coarse=${matchMedia('(pointer: coarse)').matches} w=${innerWidth} h=${innerHeight} dpr=${devicePixelRatio} reduce=${reduceMotion()} phone=${phoneMode()}`);
  const NL = String.fromCharCode(10);
  setInterval(() => { el.textContent = [...kv].map(([k, v]) => `${k}: ${v}`).join(NL) + NL + log.join(NL); }, 250);
  return { set, push };
}

// ---------- 휴대폰 공용 ----------
// 세로 배치: 레일 → 그림 띠 → 문구. 장면은 휴대폰 배치(390×720 기준)로 그리고, 그중 시각화 띠(BAND_T~BAND_B, 범례 포함)만 보이게 놓는다.
// 남는 높이는 띠 위 30%·아래 70%. 키 작은 화면은 띠를 줄여(가운데) 문구 자리를 지킨다. 문구는 띠 바로 아래에서 시작한다(--copy-top).
const BAND_T = 56, BAND_B = 420, COPY = 290, SKIP = 40, FW = 390, FH = 720;   // COPY = 요약+문의 버튼까지 들어가는 높이
type PhoneL = { s: number; x0: number; top: number; bandT: number; bandB: number; railB: number };
function phoneLayout(stage: HTMLElement, section: HTMLElement): PhoneL {
  const W = stage.clientWidth || innerWidth, H = stage.clientHeight || innerHeight;
  const rail = stage.querySelector<HTMLElement>('.rail');
  const railB = rail ? rail.getBoundingClientRect().bottom - stage.getBoundingClientRect().top : 96;
  const avail = H - railB - SKIP, band = BAND_B - BAND_T;
  const s = Math.max(0.62, Math.min(W / FW, (avail - COPY - 12) / band));
  const extra = Math.max(0, avail - band * s - 12 - COPY);
  const bandT = railB + 8 + extra * 0.3, bandB = bandT + band * s;
  section.style.setProperty('--copy-top', `${Math.round(bandB + 12)}px`);
  return { s, x0: (W - FW * s) / 2, top: bandT - BAND_T * s, bandT, bandB, railB };
}
// 휴대폰에서는 끌어 돌리는 조작을 쓰지 않으니 '드래그…' 안내 문장은 뺀다(PC 전용 안내)
function stripDragNotes(section: HTMLElement) {
  section.querySelectorAll<HTMLElement>('[data-note]').forEach(el => { if (el.textContent?.includes('드래그')) el.textContent = el.textContent.replace(/\s*[^.]*드래그[^.]*\./, ''); });
}
// 스크롤 → 비트 위치. 한 화면 스크롤 = 비트 하나: 앞 72%는 전환, 뒤 28%는 머묾
const HOLD = 0.28;
function scrollPos(section: HTMLElement, vh: number, N: number) {
  const r = section.getBoundingClientRect();
  const s = Math.max(0, Math.min(N - 1, -r.top / vh)), b = Math.min(N - 1, Math.floor(s)), f = s - b;
  return b >= N - 1 ? N - 1 : b + Math.min(1, f / (1 - HOLD));
}

// ---------- 휴대폰: 실시간 장면 + 브라우저 스크롤 ----------
// 장면을 휴대폰에서도 그 자리에서 그린다(녹화가 아니라 PC와 같은 선명도). 스크롤은 가로채지 않고 위치만 읽는다.
// 장면 캔버스는 390×720 비율 상자(box)에 넣어 휴대폰 배치를 그대로 쓰고, 상자를 띠 자리에 놓는다.
// 그림판(WebGL)이 끊기거나 너무 느리면(프레임 간격 중앙값 50ms 넘음) 미리 그린 프레임 방식으로 바꾼다.
export async function mountScroll(section: HTMLElement, mod: SceneModule, chapters: Chapter[], durations: number[], onFail: (why: unknown) => void) {
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const canvas = section.querySelector<HTMLCanvasElement>('canvas')!;
  const N = durations.length, dbg = debugPanel();
  section.classList.add('live');
  stripDragNotes(section);
  (window as unknown as { __capDPR: number }).__capDPR = 2;   // 3D 장면도 휴대폰에서 2배로(글자·선 선명도)
  const bg = getComputedStyle(document.body).backgroundColor || '#0c1016';
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:0;top:0;overflow:hidden';
  canvas.before(box); box.append(canvas);
  const fadeT = document.createElement('div'), fadeB = document.createElement('div');
  for (const f of [fadeB, fadeT]) { f.style.cssText = 'position:absolute;left:0;right:0;pointer-events:none;z-index:1'; box.after(f); }
  let L = phoneLayout(stage, section);
  const layout = () => {
    // 넓은 터치 화면(아이패드 등)은 PC 배치 그대로 — 캔버스가 무대 전체, 문구는 왼쪽. 좁은 화면만 레일 → 띠 → 문구 배치
    const narrow = (stage.clientWidth || innerWidth) < NARROW;
    section.classList.toggle('phone', narrow);
    fadeT.hidden = fadeB.hidden = !narrow;
    if (!narrow) { section.style.removeProperty('--copy-top'); Object.assign(box.style, { left: '0px', top: '0px', width: '100%', height: '100%' }); return; }
    L = phoneLayout(stage, section);
    // 실시간은 폭을 화면 전체로(장면이 상자 크기에 맞춰 다시 배치한다) — 높이만 띠 배치를 따른다. 양옆 검은 띠 없음
    Object.assign(box.style, { left: '0px', top: `${L.top}px`, width: `${stage.clientWidth || innerWidth}px`, height: `${FH * L.s}px` });
    const t0 = Math.max(0, L.railB - 6);
    Object.assign(fadeT.style, { top: '0px', height: `${Math.round(L.bandT + 6)}px`, background: `linear-gradient(${bg} ${Math.round(t0)}px, transparent)` });
    Object.assign(fadeB.style, { top: `${Math.round(L.bandB - 34)}px`, bottom: '0px', background: `linear-gradient(transparent, ${bg} 42px)` });
  };
  layout();
  let dead = false;
  const fail = (why: unknown) => {
    if (dead) return; dead = true;
    dbg?.push(`실시간 → 프레임: ${why}`);
    // 새 캔버스(스코프 속성 복사)로 갈아 끼우고 프레임 방식으로
    const c2 = document.createElement('canvas');
    for (const a of Array.from(canvas.attributes)) if (a.name.startsWith('data-astro-cid') || a.name === 'aria-hidden') c2.setAttribute(a.name, a.value);
    box.replaceWith(c2); fadeT.remove(); fadeB.remove();
    stage.querySelectorAll('canvas').forEach(c => { if (c !== c2) c.remove(); });
    section.classList.remove('live');
    onFail(why);
  };
  let scene: SceneInstance;
  try {
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('그림판 끊김'); });
    scene = mod.createScene(canvas);
    await scene.ready;
  } catch (e) { fail(e); return; }
  if (dead) return;
  stage.classList.remove('loading');

  const { ui, rails } = makeUI(section, chapters, N);
  // target = 스크롤이 가리키는 위치, pos = 그리는 위치. pos 가 target 을 짧게(τ≈90ms) 뒤따라가 스크롤의 덜컥임을 흡수한다
  let target = 0, pos = 0, visible = true;
  const vh = () => stage.clientHeight || innerHeight;
  const measure = () => { if (!dead) target = scrollPos(section, vh(), N); };
  const anchor = (b: number) => section.getBoundingClientRect().top + scrollY + b * vh();
  rails.forEach((el, n) => el.addEventListener('click', () => scrollTo({ top: anchor(chapters[n].first), behavior: 'smooth' })));
  section.querySelector('[data-skip]')?.addEventListener('click', () => scrollTo({ top: anchor(N - 1) + vh(), behavior: 'smooth' }));
  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', () => { if (dead) return; layout(); scene.resize(); measure(); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '100% 0px' }).observe(section);
  measure(); pos = target; ui(pos);
  // 해상도 자동 조절: 보이는 프레임 45장마다 간격 중앙값을 재서 21ms(≈48fps)를 넘으면 한 단계 낮춘다. 가장 낮은 단계에서도 50ms 넘으면 프레임 방식으로
  const DPRS = [2, 1.6, 1.3];
  let dprI = 0, settle = 20;
  const ptr0 = { x: 0, y: 0, on: false }, t0 = performance.now(), dts: number[] = [];
  let last = t0;
  const frame = (now: number) => {
    if (dead) return;
    const dt = Math.min(100, now - last); last = now;
    if (Math.abs(target - pos) > 1e-4) { pos += (target - pos) * (1 - Math.exp(-dt / 90)); if (Math.abs(target - pos) < 1e-4) pos = target; ui(pos); }
    if (visible && !document.hidden) {
      scene.render(pos, (now - t0) / 1000, ptr0);
      if (settle > 0) settle--;
      else {
        dts.push(dt);
        if (dts.length >= 45) {
          const m = dts.sort((a, b) => a - b)[dts.length >> 1]; dts.length = 0;
          if (m > 21 && dprI < DPRS.length - 1) {
            dprI++; (window as unknown as { __capDPR: number }).__capDPR = DPRS[dprI]; scene.resize(); settle = 20;
            dbg?.push(`프레임 ${m.toFixed(0)}ms → 해상도 ${DPRS[dprI]}배`);
          } else if (m > 50) { fail(`느림 ${m.toFixed(0)}ms`); return; }
        }
      }
    }
    if (dbg) dbg.set('pos', `${pos.toFixed(2)}→${target.toFixed(2)} live dt=${dt.toFixed(0)}ms dpr=${DPRS[dprI]}`);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ---------- 휴대폰: 스크롤 위치에 맞춘 프레임(애플 제품 페이지 방식) ----------
// 스크롤은 브라우저에 그대로 맡긴다(가로채지 않는다). 무대가 고정된 동안 내려간 만큼 비트가 진행되고, 그 위치의 미리 그린 프레임을 캔버스에 그린다.
// 한 화면 스크롤 = 비트 하나: 앞 72%는 전환, 뒤 28%는 그 비트에 머문다(글을 읽을 틈).
// 프레임은 압축된 채(Blob)로 모두 받아 두고, 지금 위치 근처만 그림으로 풀어 둔다(아이폰 메모리). 비트 경계 프레임은 늘 풀어 둔다.
export function mountSequence(section: HTMLElement, name: string, chapters: Chapter[], durations: number[], fallback: (why: unknown) => void = () => {}) {
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const canvas = section.querySelector<HTMLCanvasElement>('canvas')!;
  const N = durations.length, base = `/scenes/seq/${name}`;
  const dbg = debugPanel();
  section.classList.add('phone', 'seq');
  stripDragNotes(section);
  // '동작 줄이기'가 켜져 있어도 정지 화면으로 바꾸지 않는다 — 스크롤한 만큼만 움직이는(사용자가 직접 넘기는) 화면이라 저절로 움직이는 모션이 아니다.
  // (아이폰에서 이 설정이 켜진 기기는 계속 정지 사진만 보이던 원인, 2026-10-11)
  const g = canvas.getContext('2d')!;
  const bg = getComputedStyle(document.body).backgroundColor || '#0c1016';
  let W = 1, H = 1, DPR = 1;
  let L = phoneLayout(stage, section);
  const resize = () => {
    W = stage.clientWidth || innerWidth; H = stage.clientHeight || innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    L = phoneLayout(stage, section);
    dirty = true;
  };

  type Idx = { w: number; h: number; per: number; beats: number; count: number };
  let idx: Idx | null = null, dirty = true, shown = -1;
  const blobs: (Blob | undefined)[] = [];
  const bmps = new Map<number, ImageBitmap | HTMLImageElement>(), decoding = new Set<number>();
  const decode = (i: number) => {
    const b = blobs[i]; if (!b || bmps.has(i) || decoding.has(i)) return;
    decoding.add(i);
    const done = (im: ImageBitmap | HTMLImageElement) => { decoding.delete(i); bmps.set(i, im); dirty = true; };
    if ('createImageBitmap' in window) createImageBitmap(b).then(done, () => decoding.delete(i));
    else { const im = new Image(); im.onload = () => done(im); im.src = URL.createObjectURL(b); }
  };
  const isBeat = (i: number) => !!idx && i % idx.per === 0;
  const evict = (c: number) => { for (const [i, im] of bmps) if (!isBeat(i) && Math.abs(i - c) > 30) { if ('close' in im) im.close(); bmps.delete(i); } };

  // 받기: 비트 경계 프레임 먼저, 그다음 앞에서부터. 동시에 6개
  async function load() {
    try { idx = await (await fetch(`${base}/index.json`)).json(); } catch (e) { fallback(e); return; }
    const I = idx!, order: number[] = [];
    for (let i = 0; i < I.count; i += I.per) order.push(i);
    for (let i = 0; i < I.count; i++) if (i % I.per) order.push(i);
    let next = 0, got = 0;
    const worker = async () => {
      while (next < order.length) {
        const i = order[next++];
        try { const r = await fetch(`${base}/${String(i).padStart(4, '0')}.webp`); blobs[i] = await r.blob(); got++; if (isBeat(i) || Math.abs(i - cur()) < 14) decode(i); }
        catch (e) { dbg?.push(`프레임 ${i} 실패 ${e}`); }
        dbg?.set('frames', `${got}/${I.count}`);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  // 스크롤 → 위치
  let pos = 0;
  let target = 0;
  const measure = () => { target = scrollPos(section, H || innerHeight, N); };
  const cur = () => (idx ? pos * idx.per : 0);

  // 그리기: resize 에서 정한 배치대로. 위·아래(·양옆)는 배경으로 녹인다
  function draw() {
    if (!idx) return;
    const f = cur(), i0 = Math.floor(f + 1e-6), fr = f - i0;
    for (let k = -4; k <= 10; k++) { const j = i0 + k; if (j >= 0 && j < idx.count) decode(j); }
    evict(i0);
    // 가장 가까운 풀린 프레임
    let a: number = -1;
    for (let d = 0; d < idx.count; d++) { if (bmps.has(i0 - d)) { a = i0 - d; break; } if (bmps.has(i0 + d)) { a = i0 + d; break; } }
    if (a < 0) return;
    const iw = FW * L.s, ih = FH * L.s, x0 = L.x0, top = L.top;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.globalAlpha = 1; g.drawImage(bmps.get(a)!, x0, top, iw, ih);
    const nb = bmps.get(i0 + 1);
    if (a === i0 && fr > 0.02 && nb) { g.globalAlpha = fr; g.drawImage(nb, x0, top, iw, ih); g.globalAlpha = 1; }   // 사이 프레임은 겹쳐 부드럽게
    // 레일 아래까지는 배경, 띠 위쪽으로 녹아 들어감
    const t0 = Math.max(0, L.railB - 6), gt = g.createLinearGradient(0, t0, 0, L.bandT + 6); gt.addColorStop(0, bg); gt.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bg; g.fillRect(0, 0, W, t0); g.fillStyle = gt; g.fillRect(0, t0, W, L.bandT + 6 - t0);
    // 띠 아래는 배경으로(문구 자리)
    const b0 = L.bandB - 34, gb = g.createLinearGradient(0, b0, 0, L.bandB + 8); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, bg);
    g.fillStyle = gb; g.fillRect(0, b0, W, L.bandB + 8 - b0); g.fillStyle = bg; g.fillRect(0, L.bandB + 8, W, H);
    // 띠를 줄였으면 양옆도 녹인다
    if (x0 > 1) for (const [xa, xb] of [[x0, x0 + 28], [x0 + iw, x0 + iw - 28]]) { const gs = g.createLinearGradient(xa, 0, xb, 0); gs.addColorStop(0, bg); gs.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gs; g.fillRect(Math.min(xa, xb), 0, 28, H); g.fillStyle = bg; g.fillRect(xa < xb ? 0 : x0 + iw, 0, x0, H); }
    if (shown < 0) stage.classList.remove('loading');
    shown = a;
  }

  const { ui, rails } = makeUI(section, chapters, N);
  const anchor = (b: number) => section.getBoundingClientRect().top + scrollY + b * (H || innerHeight);
  rails.forEach((el, n) => el.addEventListener('click', () => scrollTo({ top: anchor(chapters[n].first), behavior: 'smooth' })));
  section.querySelector('[data-skip]')?.addEventListener('click', () => scrollTo({ top: anchor(N - 1) + (H || innerHeight), behavior: 'smooth' }));
  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', () => { resize(); measure(); });
  resize(); measure(); pos = target; ui(pos);
  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '100% 0px' }).observe(section);
  let lastT = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(100, now - lastT); lastT = now;
    if (Math.abs(target - pos) > 1e-4) { pos += (target - pos) * (1 - Math.exp(-dt / 90)); if (Math.abs(target - pos) < 1e-4) pos = target; dirty = true; ui(pos); }   // 실시간 방식과 같은 뒤따름
    if (visible && dirty) { dirty = false; draw(); }
    if (dbg) dbg.set('pos', `${pos.toFixed(2)} frame=${shown} decoded=${bmps.size}`);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  load();
}
