// 장면 무대: 캔버스 렌더 루프 + 스텝 컨트롤러 + 장 문구·레일 DOM. plan/screens.md §4-4·§4-5.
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

export async function mountStage(section: HTMLElement, mod: SceneModule, chapters: Chapter[], durations: number[]) {
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const canvas = section.querySelector<HTMLCanvasElement>('canvas')!;
  const chs = [...section.querySelectorAll<HTMLElement>('[data-ch]')];
  const rails = [...section.querySelectorAll<HTMLButtonElement>('[data-rail]')];
  const hint = section.querySelector<HTMLElement>('[data-hint]');
  const notes = [...section.querySelectorAll<HTMLElement>('[data-note]')];
  const sumEl = section.querySelector<HTMLElement>('[data-summary]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  const chapterOf = (b: number) => { let c = 0; chapters.forEach((ch, n) => { if (b >= ch.first) c = n; }); return c; };

  // 모션 줄이기: 컨트롤러를 끄고 장마다 마지막 비트의 멈춘 화면을 세로로 나열(GLB-RM-001)
  if (reduce) {
    const holder = section.querySelector<HTMLElement>('[data-stills]')!;
    chapters.forEach((ch, n) => {
      const endBeat = n + 1 < chapters.length ? chapters[n + 1].first - 1 : N - 1;
      const img = new Image(); img.src = shot(endBeat); img.alt = '';
      const cap = chs[n]?.querySelector('h2')?.textContent ?? chs[n]?.querySelector('.eyebrow')?.textContent ?? '';
      const note = notes.find(el => Number(el.dataset.note) === endBeat)?.textContent ?? '';
      const fig = document.createElement('figure'); fig.append(img, Object.assign(document.createElement('figcaption'), { textContent: note ? `${cap} — ${note}` : cap }));
      holder.append(fig);
    });
    section.classList.add('still');   // 캡처가 끝난 뒤 무대를 숨긴다(숨긴 캔버스는 크기 0)
    return;
  }

  let pos = 0, visible = true;
  const ptr = { x: 0, y: 0, on: false };
  canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true; });
  canvas.addEventListener('pointerleave', () => { ptr.on = false; });
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') ptr.on = false; });

  function ui(p: number) {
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
  }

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
