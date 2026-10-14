// v3 장면 실시간 재생기 — 기존 홈페이지(v3) 장면 코드(createScene(canvas) → resize · render(pos, t) · ready)를
// 영상으로 굽지 않고 사례 페이지 안에서 시각(초)으로 그린다. 트레이딩·녹조·비행 실시간 장면과 같은 약속:
// 화면 칸 × 기기 배율로 그림(장면이 최대 2배로 맞춤), 시각은 고정 박자로 흐르고 반복, 이음매는 검은 막으로 접었다 엶,
// 화면 밖·탭 숨김·영상 멈춤이면 멈춤(부르는 쪽이 play/pause), 장 이름을 누르면 그 시각으로(seek).
import { ease, seg } from './motion';

export type Ptr = { x: number; y: number; on: boolean };
export interface V3Scene { resize(): void; render(pos: number, time: number, ptr: Ptr): void; ready: Promise<unknown>; dispose?(): void }
export interface V3Film {
  create(canvas: HTMLCanvasElement, opts: { lite: boolean }): V3Scene | Promise<V3Scene>;
  keys: [number, number][];   // [시각(초), 장면 위치(비트 + 진행)] — 사이는 ease.move
  dur: number;                 // 한 바퀴(초)
  fps?: number;                // 그리기 박자(2D 장면 60, 3D 장면 30)
  start?: number;              // 처음 그릴 시각(검은 막이 걷힌 뒤 — 포스터와 이어지는 첫 장)
  dips?: number[];             // 이 시각을 가운데로 검은 막을 살짝 접었다 편다(건너뛰는 비트)
  stage?: number;              // 가상 무대 폭(CSS px, 16:9). 장면 글자 크기가 맞춰진 폭 — 2D 장면 1376(PC 화면 칸), 영상용 3D 1920
}
export interface LiveOpts { lite?: boolean; onTime?: (t: number) => void; onLost?: () => void }
export interface LivePlayer { time(): number; duration: number; play(): void; pause(): void; seek(t: number): void; destroy(): void; stats(): { n: number; p50: number; p95: number; level: number } }

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const VEIL_IN = 0.45, VEIL_OUT = 0.5;   // 처음 열림 · 끝 접힘(초)

/** 비트 차례 → 시간표. move = 그 비트로 들어오는 전환(초), hold = 들어온 뒤 머묾(기본 1.1초 — 트레이딩에서 대표님이 고른 속도),
 *  cut = 그 위치로 건너뜀(검은 막 0.45초). 돌려주는 cues = 장 이름이 바뀌는 시각(전환이 시작되는 때). */
export type Step = { to: number; move: number; hold?: number } | { cut: number };
export function timeline(start: number, steps: Step[], o: { lead?: number; tail?: number; hold?: number; scale?: number } = {}) {
  const HOLD = o.hold ?? 1.1, SC = o.scale ?? 1, keys: [number, number][] = [[0, start]], dips: number[] = [], cues: number[] = [0];
  let t = o.lead ?? 1.6;
  keys.push([t, start]);
  for (const s of steps) {
    if ('cut' in s) { dips.push(t); keys.push([t + 0.001, s.cut]); t += 0.25; keys.push([t, s.cut]); continue; }
    cues.push(t);
    t += s.move * SC; keys.push([t, s.to]);
    t += s.hold ?? HOLD; keys.push([t, s.to]);
  }
  return { keys, dips, cues, dur: t + (o.tail ?? 0.9) };
}

export function posAt(keys: [number, number][], t: number) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0] = keys[i], [t1, p1] = keys[i + 1];
    if (t < t1) return lerp(p0, p1, ease.move(seg(t, t0, t1 - t0)));
  }
  return keys[keys.length - 1][1];
}

export async function mountV3(root: HTMLElement, opts: LiveOpts, film: V3Film): Promise<LivePlayer> {
  // 가상 무대: 장면은 늘 같은 크기(기본 1920×1080 — 영상과 같은 구도·글자)로 그리고 CSS 배율로 화면 칸에 맞춘다.
  // 그림판 해상도 = 화면에 실제로 보이는 화소(칸 폭 × 기기 배율, 최대 2배 · 휴대폰·저사양 1.5배) — 흐리지도, 쓸데없이 크지도 않게
  root.insertAdjacentHTML('beforeend', '<canvas class="v3-cv" aria-hidden="true"></canvas><div class="v3-veil" aria-hidden="true"></div>');
  const canvas = root.querySelector<HTMLCanvasElement>('.v3-cv')!, veil = root.querySelector<HTMLElement>('.v3-veil')!;
  const VW = film.stage ?? 1920, VH = Math.round((VW * 9) / 16), CAP = opts.lite ? 1.5 : 2;
  canvas.style.width = `${VW}px`; canvas.style.height = `${VH}px`;
  const G = globalThis as { __v3DPR?: number };
  const fit = () => {
    const w = Math.max(1, root.clientWidth), k = w / VW;
    canvas.style.transform = `scale(${k.toFixed(5)})`;
    G.__v3DPR = Math.max(0.5, Math.min(CAP, k * (devicePixelRatio || 1)));
  };
  fit();
  const fontsReady = Promise.all(['500 12px "Pretendard Variable"', '600 14px "Pretendard Variable"', '700 16px "Pretendard Variable"'].map((f) => document.fonts.load(f).catch(() => null)));
  await fontsReady;
  const sc = await film.create(canvas, { lite: !!opts.lite });
  await sc.ready;
  sc.resize();
  const FPS = film.fps ?? 60, DUR = film.dur, ptr: Ptr = { x: 0, y: 0, on: false };
  let t = film.start ?? VEIL_IN + 0.15, playing = false, dead = false, raf = 0, last = 0, acc = 0;
  const times: number[] = [];
  function draw() {
    if (dead) return;
    const s = performance.now();
    sc.render(posAt(film.keys, t), t, ptr);
    let dip = 0;
    for (const d of film.dips ?? []) dip = Math.max(dip, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - d + 0.25) / 0.5))));
    veil.style.opacity = Math.max(1 - seg(t, 0, VEIL_IN), seg(t, DUR - VEIL_OUT, VEIL_OUT), dip).toFixed(3);
    times.push(performance.now() - s); if (times.length > 2400) times.splice(0, 600);
    opts.onTime?.(t);
    root.classList.add('fl-on');
  }
  function loop(now: number) {
    if (!playing) return;
    raf = requestAnimationFrame(loop);
    acc += Math.min(0.25, (now - last) / 1000); last = now;
    if (acc < 1 / FPS - 0.004) return;
    t += acc; acc = 0;
    if (t >= DUR) t -= DUR;
    draw();
  }
  let rw = 0, rh = 0;
  const ro = new ResizeObserver(() => {
    const w = root.clientWidth, h = root.clientHeight;
    if (w === rw && h === rh) return;
    rw = w; rh = h; fit(); sc.resize(); if (!playing) draw();
  });
  ro.observe(root);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); playing = false; cancelAnimationFrame(raf); dead = true; opts.onLost?.(); });
  draw();
  return {
    duration: DUR,
    time: () => t,
    play() { if (playing || dead) return; playing = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(loop); },
    pause() { playing = false; cancelAnimationFrame(raf); },
    seek(x: number) { t = ((x % DUR) + DUR) % DUR; draw(); },
    destroy() { playing = false; dead = true; cancelAnimationFrame(raf); ro.disconnect(); sc.dispose?.(); canvas.remove(); veil.remove(); root.classList.remove('fl-on'); },
    stats() { const s = [...times].sort((a, b) => a - b), at = (p: number) => s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; return { n: s.length, p50: at(0.5), p95: at(0.95), level: 0 }; },
  };
}
