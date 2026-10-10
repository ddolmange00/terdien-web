// 장면 무대: 캔버스 렌더 루프 + 스텝 컨트롤러 + 장 문구·레일 DOM. plan/screens.md §4-4·§4-5.
import { createStep } from './step';

export interface SceneModule {
  createScene(canvas: HTMLCanvasElement): { resize(): void; render(pos: number, time: number, ptr: { x: number; y: number; on: boolean }): void; beats: number };
}
interface Chapter { first: number }

export function mountStage(section: HTMLElement, mod: SceneModule, chapters: Chapter[], durations: number[]) {
  const stage = section.querySelector<HTMLElement>('[data-stage]')!;
  const canvas = section.querySelector<HTMLCanvasElement>('canvas')!;
  const chs = [...section.querySelectorAll<HTMLElement>('[data-ch]')];
  const rails = [...section.querySelectorAll<HTMLButtonElement>('[data-rail]')];
  const hint = section.querySelector<HTMLElement>('[data-hint]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = mod.createScene(canvas);
  const N = durations.length;
  const chapterOf = (b: number) => { let c = 0; chapters.forEach((ch, n) => { if (b >= ch.first) c = n; }); return c; };

  // 모션 줄이기: 컨트롤러를 끄고 장마다 마지막 비트의 멈춘 화면을 세로로 나열(GLB-RM-001)
  if (reduce) {
    section.classList.add('still');
    const holder = section.querySelector<HTMLElement>('[data-stills]')!;
    chapters.forEach((ch, n) => {
      const endBeat = n + 1 < chapters.length ? chapters[n + 1].first - 1 : N - 1;
      scene.render(endBeat, 0, { x: 0, y: 0, on: false });
      const img = new Image(); img.src = canvas.toDataURL('image/webp', 0.85); img.alt = '';
      const fig = document.createElement('figure'); fig.append(img, Object.assign(document.createElement('figcaption'), { textContent: chs[n]?.querySelector('h2')?.textContent ?? '' }));
      holder.append(fig);
    });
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
    chs.forEach((el, n) => el.classList.toggle('on', n === c));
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
