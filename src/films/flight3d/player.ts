// @ts-nocheck — three.js 타입 패키지 없이 쓰는 실시간 재생기.
// 비행 대표 장면을 영상 대신 페이지 안에서 그린다(트레이딩·녹조와 같은 방식): 화면 칸 × 기기 배율로 그리고, 30fps 고정 시계로 반복,
// 화면 밖·탭 숨김·영상 멈춤이면 멈춤, 기기가 못 따라오면 품질 단계를 한 칸씩 내린다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createFlightScene } from './scene';
import { generateRaw, canopyTex } from './gen';
import { computeTables } from './atmtables';
import { loadTerrain, loadFar, loadBitmap, getBuffer, gunzip, BASE_URL } from './assets';
import { DUR, POS, CH, chStart } from './timeline';
import { ease, seg } from './motion';

export interface LiveOpts { lite?: boolean; inline?: boolean; onTime?: (t: number) => void; onLost?: () => void }
export interface LivePlayer { time(): number; duration: number; play(): void; pause(): void; seek(t: number): void; destroy(): void; stats(): { n: number; p50: number; p95: number; level: number } }

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const FPS = 30;
const SUN_AZ: [number, number] = [253, 262];       // 지평선(산 그림자) 지도 두 방위 — 17:35~17:52 해 방위 범위

// 일꾼 일 하나 = 일꾼 하나(대기 표·지형 생성이 나란히 돈다). 입력은 복사해 넘긴다(옮기지 않음) — 일꾼을 못 띄우면 같은 입력으로 여기서 계산
function job(msg, local: () => unknown, inline: boolean) {
  if (inline || typeof Worker === 'undefined') return Promise.resolve(local());
  return new Promise((res) => {
    let w: Worker, done = false;
    const here = () => { if (done) return; done = true; try { w?.terminate(); } catch {} res(local()); };
    try { w = new Worker(new URL('./gen.worker.ts', import.meta.url), { type: 'module' }); } catch { here(); return; }
    w.onmessage = (e) => { done = true; res(e.data); w.terminate(); };
    w.onerror = (e) => { e.preventDefault?.(); here(); };
    w.postMessage(msg);
  });
}

export const duration = DUR;

export async function mountFlight3d(root: HTMLElement, opts: LiveOpts): Promise<LivePlayer> {
  const TUNE = (globalThis as any).__liveTune || {};
  root.insertAdjacentHTML('beforeend', `
    <canvas class="fl-gl" aria-hidden="true"></canvas>
    <canvas class="fl-2d" aria-hidden="true"></canvas>
    <div class="fl-ov" aria-hidden="true">
      <div class="fl-cap"><i class="fl-bar"></i><span class="no"></span><span class="t"></span><span class="d"></span></div>
      <div class="fl-credit">지형 Copernicus DEM · 위성 Copernicus Sentinel-2(2025) · 덮개 ESA WorldCover · 헬기장·경로·지명은 가상</div>
      <div class="fl-veil"></div>
    </div>`);
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  const canvas = q('.fl-gl') as HTMLCanvasElement, ov2d = q('.fl-2d') as HTMLCanvasElement, ov = q('.fl-ov'), cap = q('.fl-cap'), capBar = q('.fl-bar');
  const capNo = q('.fl-cap .no'), capT = q('.fl-cap .t'), capD = q('.fl-cap .d'), veil = q('.fl-veil');

  const fontsReady = Promise.all(['500 11px "Pretendard Variable"', '600 12px "Pretendard Variable"', '700 15px "Pretendard Variable"', '650 34px "Pretendard Variable"', '500 11px "Geist Mono"', '400 20px "B612"', '700 20px "B612"']
    .map((f) => document.fonts.load(f).catch(() => null)));
  const gl = new GLTFLoader();
  const T0 = performance.now(), mark = (k: string) => (((globalThis as any).__flT ??= []) as [string, number][]).push([k, Math.round(performance.now() - T0)]);   // 시작 단계 시간(검수용)
  // 지형 생성(일꾼)에 드는 것 = 고도·덮개·경로 — 먼저 받아(우선순위 높음) 바로 생성을 시작하고, 그동안 색 지도·먼 산·모형을 받는다
  // 입력 없는 계산(대기 표·숲 지붕 무늬)은 바로 일꾼에서 — 자산 받는 동안 끝난다. __flMie(점검용 값)는 이 창에서만 보여 여기서 계산
  const pre = () => ({ ...computeTables(), can: canopyTex() });
  const preP = (globalThis as any).__flMie === undefined ? job({ k: 'pre' }, pre, !!opts.inline) : Promise.resolve(pre());
  const terrP = loadTerrain();
  const genP = terrP.then((TD) => {
    mark('terrain');
    const { meta, route } = TD, B = route.waypoints[0], TR = route.waypoints.find((w) => w.name === '능선 헬기장');
    const AZr = (285 * Math.PI) / 180, [LW, LH] = meta.lc?.size ?? meta.tex;
    const d = {
      hRaw: TD.hRaw, hLo: meta.h_lo, hStep: meta.h_step, lcRaw: TD.lcRaw, W: meta.size[0], H: meta.size[1], SP: meta.spacing, LW, LH,
      base: { x: B.x, z: B.z, bearing: (25 * Math.PI) / 180, L: 236, Wd: 104 }, ridge: { x: TR.x, z: TR.z }, sunAz: SUN_AZ,
      treeSpots: [{ x: B.x, z: B.z, r: 1300, n: opts.lite ? 22000 : 38000 }, { x: B.x + Math.sin(AZr) * 2100, z: B.z - Math.cos(AZr) * 2100, r: 950, n: opts.lite ? 9000 : 17000 }, { x: TR.x, z: TR.z, r: 650, n: opts.lite ? 7000 : 13000 }],
      maxTrees: 70000, skipCanopy: true,
    };
    return job({ k: 'gen', d }, () => generateRaw(d), !!opts.inline).then((G) => (mark('gen'), G));
  });
  // 나머지(먼 산·색 지도·모형)는 지형 자산을 다 받은 뒤에 받는다 — 좁은 회선에서 대역을 나눠 쓰지 않아 지형 생성이 먼저 시작되고, 그동안 받는다
  const later = <T,>(f: (TD: Awaited<typeof terrP>) => Promise<T>) => terrP.then(f);
  const [TD, G0, P, far, colorBmp, heliG, baseG] = await Promise.all([
    terrP, genP, preP, later((d) => loadFar(d.meta)),
    later(() => loadBitmap(opts.lite ? 'terrain-c-2k.webp' : 'terrain-c.webp', undefined, 'low')),   // 휴대폰·약한 기기 = 지형 색 절반 해상도(2048, 1.5 MB → 0.6 MB)
    // 모형은 미리 gzip 해 둔 판을 받아 푼다(정적 호스팅이 glb 를 압축해 보내지 않음: 1.57 → 0.78 MB, 같은 파일) — 원본 = tools/flight3d/build_h225.py 출력
    later(() => getBuffer(BASE_URL + 'h225.glb.gz', undefined, 'low')).then(gunzip).then((b) => gl.parseAsync(b, BASE_URL)),
    later(() => getBuffer(BASE_URL + 'base.glb.gz', undefined, 'low')).then(gunzip).then((b) => gl.parseAsync(b, BASE_URL)), fontsReady,
  ]);
  const { meta, route } = TD, G = { ...G0, ...P.can }, atm = { trans: P.trans, ms: P.ms };
  mark('assets');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;   // r186: PCFSoft 는 없어져 PCF 로 바뀐다(같은 그림, 경고만 없앰)
  const sc = createFlightScene(renderer, ov2d, { meta, G, atm, route, colorBmp, far, heli: heliG.scene, base: baseG.scene }, { sunAz: SUN_AZ });
  const makeRT = (samples: number) => { const r = new THREE.WebGLRenderTarget(2, 2, { samples, type: THREE.HalfFloatType, depthBuffer: true }); r.texture.minFilter = THREE.LinearFilter; r.texture.magFilter = THREE.LinearFilter; r.texture.generateMipmaps = false; return r; };
  let rt = makeRT(4);
  // 마무리: 노출·흰색 맞춤(일부) → 필름 톤(ACES 근사) → 가장자리 살짝 어둡게 → sRGB → 띠 무늬 막는 잡음
  const post = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: rt.texture }, uExp: { value: 1 }, uWB: { value: new THREE.Vector3(1, 1, 1) }, uVig: { value: 0.22 }, uTM: { value: (globalThis as any).__flTM ?? 0.65 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tSrc; uniform float uExp, uVig; uniform vec3 uWB; varying vec2 vUv;
      vec3 aces(vec3 x){ const float a = 2.51, b = .03, c = 2.43, d = .59, e = .14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0., 1.); }
      float acesS(float x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      // 색 비율을 지키는 톤: 곡선은 가장 밝은 성분에만 — 노을·햇빛 안개가 노랗게·하얗게 바래지 않는다. 아주 밝은 곳만 흰빛으로 조금
      vec3 tmHue(vec3 x){ float m = max(max(x.r, x.g), x.b); float t = acesS(m); vec3 c = x * (t / max(m, 1e-6)); return mix(c, vec3(t), smoothstep(0.82, 1.0, t) * 0.55); }
      uniform float uTM;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main(){
        vec3 c = max(texture2D(tSrc, vUv).rgb, 0.) * uExp * uWB;
        c = mix(aces(c * 0.9), tmHue(c * 0.9), uTM);   // 색 비율 지키는 톤 65% + 성분별 ACES 35% — 노을빛은 살리고 아주 밝은 곳은 조금 바래게
        vec2 q = vUv - .5; q.x *= 1.25;
        c *= 1. - uVig * smoothstep(.3, .85, length(q));
        c = toSRGB(c);
        c += (hs(gl_FragCoord.xy) - .5) / 255.;
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  mark('scene');
  const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // 품질 단계: 0 전부 · 1 그림자 작게 · 2 안티에일리어싱 2×, 나무 75% · 3 배율 1.5, 그림자 끔 · 4 배율 1, 나무 50%
  const LEVELS = [
    { samples: 4, dpr: 2, shadows: true, trees: 1, detail: 1 },
    { samples: 4, dpr: 2, shadows: true, trees: 0.85, detail: 0.85 },
    { samples: 2, dpr: 2, shadows: true, trees: 0.7, detail: 0.75 },
    { samples: 2, dpr: 1.5, shadows: false, trees: 0.6, detail: 0.65 },
    { samples: 0, dpr: 1, shadows: false, trees: 0.45, detail: 0.55 },
  ];
  let level = TUNE.level ?? (opts.lite ? 3 : 0);
  let cw = 0, chh = 0;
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
  try { if (renderer.compileAsync) await renderer.compileAsync(sc.scene, sc.camera); } catch {}
  mark('compile');

  function frame(t: number) {
    const pos = POS(t);
    const st = sc.render(pos, t, rt);
    post.uniforms.uExp.value = st.exposure; post.uniforms.uWB.value.set(st.wb[0], st.wb[1], st.wb[2]);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    sc.overlay(pos, t, st);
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
