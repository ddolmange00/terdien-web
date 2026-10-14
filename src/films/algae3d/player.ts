// @ts-nocheck — three.js 타입 패키지 없이 쓰는 실시간 재생기.
// 녹조누리 대표 장면을 영상 대신 페이지 안에서 그린다(대표님 2026-10-13 "영상 말고 홈페이지 안에서, 화질 안 낮추고" — 트레이딩과 같은 방식).
// 화면 칸 × 기기 배율로 그리고(압축 없음), 30fps 고정 시계로 반복. 기기가 못 따라오면 품질 단계를 한 칸씩 내린다.
import * as THREE from 'three';
import { createAlgaeScene } from './scene';
import { generate } from './gen';
import { DUR, POS, CH, chStart } from './timeline';
import { ease, seg } from './motion';

export interface LiveOpts { lite?: boolean; inline?: boolean; onTime?: (t: number) => void; onLost?: () => void }
export interface LivePlayer { time(): number; duration: number; play(): void; pause(): void; seek(t: number): void; destroy(): void; stats(): { n: number; p50: number; p95: number; level: number } }

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const FPS = 30, MAX_TREES = 68000;

// 지형·숲·그림자 계산은 일꾼 스레드에서(안 되면 여기서)
function genData(maxTrees: number, inline: boolean) {
  if (inline || typeof Worker === 'undefined') return Promise.resolve(generate(maxTrees));
  return new Promise((res) => {
    let w: Worker;
    const local = () => { try { w?.terminate(); } catch {} res(generate(maxTrees)); };
    try { w = new Worker(new URL('./gen.worker.ts', import.meta.url), { type: 'module' }); } catch { local(); return; }
    w.onmessage = (e) => { res(e.data); w.terminate(); };
    w.onerror = (e) => { e.preventDefault?.(); local(); };
    w.postMessage({ maxTrees });
  });
}

export const duration = DUR;

export async function mountAlgae3d(root: HTMLElement, opts: LiveOpts): Promise<LivePlayer> {
  const TUNE = (globalThis as any).__liveTune || {};   // 성능 측정용: { level } 로 품질 단계를 고정(평소엔 비어 있음)
  root.insertAdjacentHTML('beforeend', `
    <canvas class="fl-gl" aria-hidden="true"></canvas>
    <canvas class="fl-2d" aria-hidden="true"></canvas>
    <div class="fl-ov" aria-hidden="true">
      <div class="fl-cap"><i class="fl-bar"></i><span class="no"></span><span class="t"></span><span class="d"></span></div>
      <div class="fl-veil"></div>
    </div>`);
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  const canvas = q('.fl-gl') as HTMLCanvasElement, ov2d = q('.fl-2d') as HTMLCanvasElement, ov = q('.fl-ov'), cap = q('.fl-cap'), capBar = q('.fl-bar');
  const capNo = q('.fl-cap .no'), capT = q('.fl-cap .t'), capD = q('.fl-cap .d'), veil = q('.fl-veil');

  // 글꼴이 준비되기 전에 그리면 첫 몇 초가 대체 글꼴로 구워진다
  const fontsReady = Promise.all(['500 11px "Pretendard Variable"', '600 12px "Pretendard Variable"', '700 15px "Pretendard Variable"', '650 34px "Pretendard Variable"', '500 11px "Geist Mono"', '500 19px "Geist Mono"']
    .map((f) => document.fonts.load(f).catch(() => null)));
  const nTrees = opts.lite ? 40000 : MAX_TREES;   // 휴대폰·저사양은 숲 계산·그리기를 줄인다
  const [G] = await Promise.all([genData(nTrees, !!opts.inline), fontsReady]);

  // ---------- three.js ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0x0c1016, 1);
  const sc = createAlgaeScene(renderer, ov2d, G, { trees: nTrees });
  const makeRT = (samples: number) => { const r = new THREE.WebGLRenderTarget(2, 2, { samples, type: THREE.HalfFloatType, depthBuffer: true }); r.texture.minFilter = THREE.LinearFilter; r.texture.magFilter = THREE.LinearFilter; r.texture.generateMipmaps = false; return r; };
  let rt = makeRT(4);
  // 마무리: 밝은 곳 부드럽게 누르기 + 가장자리 어둡게(첫 장면은 스타일 프레임처럼 짙게, 지도 단계는 옅게) + 띠 무늬 막는 잡음
  const post = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: rt.texture }, uVig: { value: 0.3 }, uExp: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tSrc; uniform float uVig; uniform float uExp; varying vec2 vUv;
      vec3 soft(vec3 c){ float p = max(c.r, max(c.g, c.b)); const float s = .86; if (p <= s) return c; float np = s + (1. - s) * (1. - exp(-(p - s) / (1. - s))); return c * (np / p); }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = soft(max(texture2D(tSrc, vUv).rgb * uExp, 0.));
        vec2 q = vUv - .5; q.x *= 1.3;
        c *= 1. - uVig * smoothstep(.22, .8, length(q));
        c += (hs(gl_FragCoord.xy) - .5) / 255.;
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // ---------- 크기·품질 단계 ----------
  // 0 전부 · 1 반사에 숲 일부 · 2 안티에일리어싱 2× · 반사 숲 없음 · 숲 75% · 3 배율 1.5 · 4 배율 1, 안티에일리어싱 없음
  const LEVELS = [
    { samples: 4, dpr: 2, refl: 0.5, reflTrees: 1, trees: 1 },
    { samples: 4, dpr: 2, refl: 0.5, reflTrees: 0.4, trees: 1 },
    { samples: 2, dpr: 2, refl: 0.4, reflTrees: 0, trees: 0.75 },
    { samples: 2, dpr: 1.5, refl: 0.35, reflTrees: 0, trees: 0.6 },
    { samples: 0, dpr: 1, refl: 0.3, reflTrees: 0, trees: 0.45 },
  ];
  let level = TUNE.level ?? (opts.lite ? 3 : 0);
  let cw = 0, chh = 0;
  // 재생 상태(크기 관찰자가 셰이더 준비 중에 불려도 쓸 수 있게 먼저 둔다)
  // 처음 재생은 검은 막이 걷힌 뒤(0.6초)부터 — 포스터(같은 첫 장면)에서 바로 이어진다. 반복 이음새는 검은 막이 덮는다
  let playing = false, t = 0.6, raf = 0, last = 0, acc = 0, dead = false, sSum = 0, sN = 0, warm = 30, ready = false;
  function size() {
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight);
    if (w === cw && h === chh) return;
    cw = w; chh = h;
    const dpr = Math.min(devicePixelRatio || 1, LEVELS[level].dpr);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    renderer.setSize(bw, bh, false); rt.setSize(bw, bh);
    sc.resize(bw, bh);
    ov.style.transform = `scale(${(w / 1920).toFixed(5)})`;
  }
  function applyLevel() {
    const L = LEVELS[level];
    if (rt.samples !== L.samples) { const old = rt; rt = makeRT(L.samples); post.uniforms.tSrc.value = rt.texture; old.dispose(); }
    sc.setQuality(L);
    cw = 0; size();
  }
  applyLevel();
  const ro = new ResizeObserver(() => { size(); if (ready && !playing) draw(); });
  ro.observe(root);

  // 셰이더를 미리(가능하면 병렬로) 준비한 뒤 정사영상을 한 번 굽는다
  try { if (renderer.compileAsync) await renderer.compileAsync(sc.scene, sc.camera); } catch {}
  sc.bakePhoto();

  function frame(t: number) {
    const pos = POS(t);
    const st = sc.render(pos, t, rt);
    if (st.needGL) {
      post.uniforms.uVig.value = 0.34 - 0.2 * Math.min(1, Math.max(0, (pos - 1.4) / 1.2));
      const ss = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
      post.uniforms.uExp.value = 1 + 0.4 * ss(1.08, 1.6, pos) - 0.4 * ss(3.0, 3.6, pos);
      renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    }
    sc.overlay(pos, t, st, canvas);
    // 글(화면 고정)
    let cur = null; for (const c of CH) if (t >= chStart(c)) cur = c;
    if (cur) {
      const s0 = chStart(cur) + (cur.b === 0 ? 0.9 : 0.2), k2 = ease.enter(clamp01((t - s0) / 0.6)), o2 = clamp01((t - s0 - 3.8) / 0.5);
      if (capNo.textContent !== cur.no) { capNo.textContent = cur.no; capT.textContent = cur.t; capD.textContent = cur.d; }
      cap.style.opacity = (k2 * (1 - o2)).toFixed(3);
      cap.style.transform = `translateY(${(14 * (1 - k2)).toFixed(1)}px)`;
      capBar.style.transform = `scaleY(${k2.toFixed(3)})`;
    }
    veil.style.opacity = Math.max(1 - seg(t, 0, 0.6), seg(t, DUR - 0.55, 0.55)).toFixed(3);
  }

  // ---------- 재생: 30fps 고정 시계(영상과 같은 움직임), 끝나면 처음으로(검은 막이 이음새를 덮는다) ----------
  const times: number[] = [];
  function draw() {
    if (dead) return;
    const tq = Math.round(t * FPS) / FPS, s = performance.now();
    frame(tq);
    times.push(performance.now() - s); if (times.length > 2400) times.splice(0, 600);
    opts.onTime?.(tq);
    root.classList.add('fl-on');
  }
  function loop(now: number) {
    if (!playing) return;
    raf = requestAnimationFrame(loop);
    acc += Math.min(0.25, (now - last) / 1000); last = now;
    if (acc < 1 / FPS - 0.004) return;
    const steps = Math.min(3, Math.max(1, Math.floor(acc * FPS + 0.12)));
    acc = Math.max(0, acc - steps / FPS); if (acc > 1 / FPS) acc = 0;
    t += steps / FPS; if (t >= DUR) t -= DUR;
    draw();
    // 45장마다 평균 걸음이 1.2 를 넘으면(= 30fps 를 못 지킴) 한 단계 내린다. 바꾼 직후 30장은 재지 않는다
    if (warm > 0) warm--; else { sSum += steps; sN++; if (sN >= 45) { if (sSum / sN > 1.2 && level < LEVELS.length - 1 && TUNE.level === undefined) { level++; applyLevel(); warm = 30; } sSum = 0; sN = 0; } }
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); playing = false; cancelAnimationFrame(raf); dead = true; opts.onLost?.(); });
  ready = true;
  draw();

  return {
    duration: DUR,
    time: () => t,
    play() { if (playing || dead) return; playing = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(loop); },
    pause() { playing = false; cancelAnimationFrame(raf); },
    seek(x: number) { t = ((x % DUR) + DUR) % DUR; draw(); },
    destroy() { playing = false; dead = true; cancelAnimationFrame(raf); ro.disconnect(); sc.dispose(); renderer.dispose(); rt.dispose(); root.querySelectorAll('.fl-gl, .fl-2d, .fl-ov').forEach((n) => n.remove()); root.classList.remove('fl-on'); },
    stats() { const s = [...times].sort((a, b) => a - b), at = (p: number) => s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; return { n: s.length, p50: at(0.5), p95: at(0.95), level }; },
  };
}
