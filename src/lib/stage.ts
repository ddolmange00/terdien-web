// 장면 무대: 캔버스 렌더 루프 + 스텝 컨트롤러 + 장 문구·레일 DOM. plan/screens.md §4-4·§4-5.
// 휴대폰(굵은 포인터·좁은 화면)은 3D를 돌리지 않고 미리 렌더한 영상을 비트 구간만큼 재생한다(§4-4 영상 대체).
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

/** 휴대폰용 영상 크기(CSS px) — scripts/capture-mobile-video.mjs 와 같아야 한다 */
export const VIDEO_W = 390, VIDEO_H = 720;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = () => new URLSearchParams(location.search);
export const videoMode = () => !params().has('capture') && !params().has('webgl') && matchMedia('(pointer: coarse)').matches && innerWidth < 820;

/** 페이지 진입점: 휴대폰이면 영상, 아니면 장면 모듈을 불러와 WebGL/캔버스로 */
export function mountScene(section: HTMLElement, meta: Meta, load: (() => Promise<SceneModule>) | undefined, fallback: (why: unknown) => void) {
  const name = section.dataset.scene ?? '';
  if (videoMode()) { mountVideo(section, name, meta.chapters, meta.durations, fallback); return; }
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

  // 휴대폰 영상 캡처용: 루프·컨트롤러 없이 그리기 함수와 캔버스만 내보낸다(scripts/capture-mobile-video.mjs)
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
export function debugPanel() {
  if (!params().has('debug')) return undefined;
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:6px;right:6px;bottom:6px;z-index:99;margin:0;padding:8px 10px;max-height:46vh;overflow:hidden;background:rgba(0,0,0,.82);color:#9fe;font:10px/1.4 ui-monospace,Menlo,monospace;white-space:pre-wrap;border-radius:8px;pointer-events:none';
  document.body.append(el);
  const kv = new Map<string, string>(), log: string[] = [];
  const set = (k: string, v: unknown) => { kv.set(k, String(v)); };
  const push = (m: string) => { log.unshift(`${(performance.now() / 1000).toFixed(1)} ${m}`); log.length = Math.min(log.length, 8); };
  addEventListener('error', e => push(`ERR ${e.message}`));
  addEventListener('unhandledrejection', e => push(`REJ ${String((e as PromiseRejectionEvent).reason).slice(0, 120)}`));
  set('ua', navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 110));
  set('env', `coarse=${matchMedia('(pointer: coarse)').matches} w=${innerWidth} h=${innerHeight} dpr=${devicePixelRatio} reduce=${reduceMotion()} video=${videoMode()}`);
  const NL = String.fromCharCode(10);
  setInterval(() => { el.textContent = [...kv].map(([k, v]) => `${k}: ${v}`).join(NL) + NL + log.join(NL); }, 250);
  return { set, push };
}

// ---------- 휴대폰: 미리 렌더한 영상 ----------
// 영상 시간 T(b) = 전환 길이 누적합. 앞으로 넘길 때는 그 구간을 재생(브라우저가 직접 디코딩해 부드럽다), 되감기·장 이동은 해당 시각으로 바로 이동.
export function mountVideo(section: HTMLElement, name: string, chapters: Chapter[], durations: number[], fallback: (why: unknown) => void = () => {}) {
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const N = durations.length, T = durations.map((_, b) => durations.slice(1, b + 1).reduce((a, x) => a + x, 0));
  const base = `/scenes/video/${name}`;
  const dbg = debugPanel();
  section.classList.add('video');
  if (reduceMotion()) { stillsList(section, chapters, N, (_, n) => `${base}-c${n}.jpg`); return; }

  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto', poster: `${base}.jpg`, disableRemotePlayback: true });
  video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
  video.src = `${base}.mp4`;
  stage.querySelector('canvas')!.replaceWith(video);
  // 위·아래 가장자리를 배경색 그라데이션으로 덮는다(영상 마스크는 iOS에서 프레임 갱신을 막을 수 있어 쓰지 않는다)
  const fadeT = document.createElement('div'), fadeB = document.createElement('div');
  fadeT.className = 'vfade vfade-t'; fadeB.className = 'vfade vfade-b'; video.after(fadeT, fadeB);
  // 영상의 시각화 띠(위 13~55%) 가운데를 무대의 같은 자리에 맞춘다 — 폭 맞춤, 남는 아래는 영상에 구워 둔 배경 그라데이션이 이어진다
  const place = () => { const w = stage.clientWidth, h = stage.clientHeight, vh = (VIDEO_H * w) / VIDEO_W; const top = Math.round(0.34 * h - 0.34 * vh); video.style.top = `${top}px`; video.style.height = `${Math.round(vh)}px`; fadeT.style.top = `${top}px`; fadeB.style.top = `${Math.round(top + vh * 0.72)}px`; fadeB.style.height = `${Math.round(h - top - vh * 0.72 + 2)}px`; };
  place(); addEventListener('resize', place);
  const ready = () => stage.classList.remove('loading');
  video.addEventListener('loadeddata', ready, { once: true });
  video.addEventListener('error', () => { dbg?.push(`video error ${video.error?.code} ${video.error?.message ?? ''}`); fallback('영상 없음'); }, { once: true });
  if (dbg) for (const ev of ['loadedmetadata', 'loadeddata', 'canplay', 'playing', 'pause', 'waiting', 'stalled', 'seeked']) video.addEventListener(ev, () => dbg.push(`v:${ev} t=${video.currentTime.toFixed(2)}`));
  setTimeout(ready, 2500);   // 포스터라도 보이게

  // 저전력 모드 등에서 재생이 막히지 않게 첫 터치 때 한 번 재생 권한을 얻는다
  let unlocked = false;
  const unlock = () => { if (unlocked) return; unlocked = true; const t = video.currentTime; video.play().then(() => { if (!fwd) { video.pause(); video.currentTime = t; } }).catch(() => { unlocked = false; }); };
  addEventListener('touchstart', unlock, { passive: true });
  addEventListener('touchend', unlock, { passive: true });

  const timeOf = (p: number) => { const b = Math.min(N - 1, Math.max(0, Math.floor(p))), k = p - b; return b >= N - 1 ? T[N - 1] : T[b] + k * (T[b + 1] - T[b]); };
  let last = 0, fwd = false, lastSeek = 0;
  const seek = (t: number) => { if (Math.abs(video.currentTime - t) > 0.03) { try { video.currentTime = t; } catch { /* 메타데이터 전 */ } } };
  const sync = (p: number) => {
    const d = p - last; last = p;
    const t = timeOf(p), now = performance.now();
    const settled = Math.abs(p - Math.round(p)) < 1e-6;
    if (d > 0 && !settled) {                                   // 앞으로 전환 중 → 재생
      fwd = true;
      if (video.paused) { seek(t); video.play().catch(e => dbg?.push(`play() 거부: ${e?.name}`)); }
      else if (Math.abs(video.currentTime - t) > 0.35) seek(t);  // 크게 어긋날 때만 보정
    } else {
      fwd = false;
      if (!video.paused) video.pause();
      if (settled || now - lastSeek > 120) { lastSeek = now; seek(t); }   // 멈춤·되감기: 해당 시각으로
    }
  };

  const { ui, rails } = makeUI(section, chapters, N);
  // 터치 몸짓 안에서 바로 재생을 건다(저전력 모드에서도 허용되게). 이후 프레임 동기화가 위치를 맞춘다.
  const onGesture = (dir: 1 | -1) => { if (dir > 0 && video.paused) video.play().then(() => { if (!fwd) video.pause(); }).catch(e => dbg?.push(`gesture play() 거부: ${e?.name}`)); };
  const step = createStep({ section, stage, durations, onPos: p => { ui(p); sync(p); }, onGesture, debug: dbg ? (k, v) => dbg.set(k, v) : undefined });
  rails.forEach((el, n) => el.addEventListener('click', () => step.goTo(chapters[n].first)));
  section.querySelector('[data-skip]')?.addEventListener('click', () => step.skip());
  if (dbg) setInterval(() => dbg.set('video', `rs=${video.readyState} ns=${video.networkState} paused=${video.paused} t=${video.currentTime.toFixed(2)} buf=${video.buffered.length ? video.buffered.end(video.buffered.length - 1).toFixed(1) : 0} beat=${step.beat}`), 250);
  // 화면 밖이면 내려 둔다
  new IntersectionObserver(es => { if (!es[0].isIntersecting && !video.paused) video.pause(); }).observe(section);
  ui(0);
}
