// 제품 화면 영상 재생기 — 실제 앱 화면을 HTML/CSS 로 그대로 다시 짓고(글자가 기기 해상도로 선명), 시각(초)의 순수 함수로 움직인다.
// 노무사(치유)·브레인스토밍·OptiFrame 대표 장면이 쓴다. 약속은 다른 실시간 장면과 같다:
//   가상 무대(기본 1600×900)를 칸 폭에 CSS 배율로 맞춤 · 고정 박자 반복 · 화면 밖·탭 숨김·영상 멈춤이면 멈춤(부르는 쪽) · seek
//   카메라 = 거의 정면, 좌우 ±5° 이내 한 방향, 기울기 0, 천천히 다가감(대표님 2026-10-13 "약간 2.5D, 멀미 없게, 너무 빠르지 않게")
// 영화 모듈은 build(stage) 로 화면을 짓고 render(t) 로 그 시각의 모습을 정한다(같은 t = 같은 화면 → 대체 영상·포스터가 실시간과 같다).
export interface UiFilm {
  stage?: [number, number];                     // 가상 무대 크기(CSS px)
  dur: number;                                  // 한 바퀴(초)
  fps?: number;                                 // 그리는 박자(기본 60 — 3D 칸이 있는 영화는 30)
  build(stage: HTMLElement): Promise<void> | void;
  render(t: number, narrow: boolean): void;      // narrow = 칸 폭이 좁다(휴대폰) — 영화가 더 가까운 카메라를 고를 수 있다
}
export interface LiveOpts { lite?: boolean; narrow?: boolean; onTime?: (t: number) => void; onLost?: () => void }
export interface LivePlayer { time(): number; duration: number; play(): void; pause(): void; seek(t: number): void; destroy(): void; stats(): { n: number; p50: number; p95: number; level: number } }

const VEIL_IN = 0.45, VEIL_OUT = 0.5;
const seg = (t: number, a: number, d: number) => Math.min(1, Math.max(0, (t - a) / d));

export async function mountUi(root: HTMLElement, opts: LiveOpts, film: UiFilm): Promise<LivePlayer> {
  const [VW, VH] = film.stage ?? [1600, 900];
  root.insertAdjacentHTML('beforeend', `<div class="uf-host" aria-hidden="true"><div class="uf-stage" style="width:${VW}px;height:${VH}px"></div></div><div class="v3-veil uf-veil" aria-hidden="true"></div>`);
  const host = root.querySelector<HTMLElement>('.uf-host')!, stage = host.querySelector<HTMLElement>('.uf-stage')!, veil = root.querySelector<HTMLElement>('.uf-veil')!;
  let narrow = false;
  const fit = () => { const k = Math.max(1, root.clientWidth) / VW; narrow = opts.narrow ?? root.clientWidth < 720; stage.style.transform = `scale(${k.toFixed(5)})`; };
  fit();
  await Promise.all(['400 14px "Pretendard Variable"', '600 14px "Pretendard Variable"', '700 14px "Pretendard Variable"', '500 13px "Geist Mono"'].map((f) => document.fonts.load(f).catch(() => null)));
  await film.build(stage);
  const DUR = film.dur, FPS = film.fps ?? 60;
  let t = VEIL_IN + 0.15, playing = false, dead = false, raf = 0, last = 0, acc = 0;
  const times: number[] = [];
  function draw() {
    if (dead) return;
    const s = performance.now();
    film.render(t, narrow);
    veil.style.opacity = Math.max(1 - seg(t, 0, VEIL_IN), seg(t, DUR - VEIL_OUT, VEIL_OUT)).toFixed(3);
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
  let rw = 0;
  const ro = new ResizeObserver(() => { const w = root.clientWidth; if (w === rw) return; rw = w; fit(); if (!playing) draw(); });
  ro.observe(root);
  draw();
  return {
    duration: DUR,
    time: () => t,
    play() { if (playing || dead) return; playing = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(loop); },
    pause() { playing = false; cancelAnimationFrame(raf); },
    seek(x: number) { t = ((x % DUR) + DUR) % DUR; draw(); },
    destroy() { playing = false; dead = true; cancelAnimationFrame(raf); ro.disconnect(); host.remove(); veil.remove(); root.classList.remove('fl-on'); },
    stats() { const s = [...times].sort((a, b) => a - b), at = (p: number) => s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; return { n: s.length, p50: at(0.5), p95: at(0.95), level: 0 }; },
  };
}

// ---------- 영화 모듈이 같이 쓰는 도구 ----------
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export { seg };
/** 들고 남(smootherstep) — 카메라·창 이동 */
export const soft = (k: number) => { k = clamp01(k); return k * k * k * (k * (k * 6 - 15) + 10); };
/** 등장(ease-out-expo 근사) — 줄·카드가 나타날 때 */
export const outExpo = (k: number) => { k = clamp01(k); return k >= 1 ? 1 : 1 - Math.pow(2, -10 * k); };
/** 카메라 열쇠 [시각, x, y, 배율, 좌우 기울기°] 사이를 soft 로. x·y = 무대 위 바라보는 점(가운데 기준 px) */
export type CamKey = [number, number, number, number, number];
export function camAt(keys: CamKey[], t: number) {
  if (t <= keys[0][0]) return keys[0].slice(1) as [number, number, number, number];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t < b[0]) { const k = soft((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k), lerp(a[4], b[4], k)] as [number, number, number, number]; }
  }
  return keys[keys.length - 1].slice(1) as [number, number, number, number];
}
/** 카메라가 무대 밖(빈 어둠)을 보이지 않게: 바라보는 점을 [W/2s, W−W/2s] × [H/2s, H−H/2s] 안으로(배율 < 1 이면 가운데) */
export function clampCam([x, y, s, yaw]: [number, number, number, number], W = 1600, H = 900): [number, number, number, number] {
  const hx = W / 2 / s, hy = H / 2 / s;
  return [s >= 1 ? Math.min(W - hx, Math.max(hx, x)) : W / 2, s >= 1 ? Math.min(H - hy, Math.max(hy, y)) : H / 2, s, yaw];
}
/** 카메라 → CSS 변환('세상' 요소, transform-origin 0 0): 바라보는 점 (x, y)를 무대 가운데 (cx, cy)에 두고 배율 s, 좌우 기울기 yaw. 원근은 무대에 둔다 */
export function camCss([x, y, s, yaw]: [number, number, number, number], cx = 800, cy = 450) {
  return `translate(${cx}px, ${cy}px) rotateY(${yaw.toFixed(3)}deg) scale(${s.toFixed(4)}) translate(${(-x).toFixed(2)}px, ${(-y).toFixed(2)}px)`;
}
/** 글자 타자: 진행 k 만큼 앞부분 */
export const typed = (s: string, k: number) => s.slice(0, Math.round(s.length * clamp01(k)));
/** 마우스 포인터 경로: 열쇠 [시각, x, y, 누름(0/1)] 사이를 soft 로 */
export type PtrKey = [number, number, number, number?];
export function ptrAt(keys: PtrKey[], t: number) {
  if (t <= keys[0][0]) return { x: keys[0][1], y: keys[0][2], down: keys[0][3] ?? 0 };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t < b[0]) { const k = soft((t - a[0]) / (b[0] - a[0])); return { x: lerp(a[1], b[1], k), y: lerp(a[2], b[2], k), down: k > 0.5 ? (b[3] ?? 0) : (a[3] ?? 0) }; }
  }
  const z = keys[keys.length - 1]; return { x: z[1], y: z[2], down: z[3] ?? 0 };
}
