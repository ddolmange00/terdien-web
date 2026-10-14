// @ts-nocheck — three.js 타입 패키지 없이 쓰는 실시간 재생기.
// 트레이딩 대표 장면을 영상 대신 페이지 안에서 그대로 그린다(대표님 2026-10-13 "영상 말고 홈페이지 안에서 모션이 이어지게, 화질 안 낮추고").
// 그림·카메라·시간표 = tools/film/v3-film/trading3d.html(승인본)과 같다. 다른 점: 화면 크기·기기 배율에 맞춰 그리고(압축 없음), 30fps 고정 시계로 반복 재생.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createScene } from './scene';
import { ease, seg } from './motion';

export interface LiveOpts { lite?: boolean; onTime?: (t: number) => void; onLost?: () => void }
export interface LivePlayer { time(): number; duration: number; play(): void; pause(): void; seek(t: number): void; destroy(): void; stats(): { n: number; p50: number; p95: number; level: number } }

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const LW = 1280, LH = 720, U = 0.01, FPS = 30;

// ---------- 시간표(승인본과 같음): 기존 전환 ×1.3, 비트마다 1.1초 머묾 ----------
const DURS = [0, 2.8, 2.6, 2.4, 2.2, 2.6, 2.8, 2.6, 2.2, 2.8, 1.8, 3.2, 2.4, 2.8, 3.0].map((d) => d * 1.3);
const HOLD = 1.1, FIRST = 2.0, LAST = 2.8;
const T: number[][] = []; let acc0 = FIRST;
for (let b = 1; b < DURS.length; b++) { T[b] = [acc0, acc0 + DURS[b]]; acc0 += DURS[b] + HOLD; }
// 끝 = 24시간 시계에서 머문 뒤 검은 막으로 접고 처음부터(실제 화면은 장면에 넣지 않는다 — 사례 페이지 아래 '주요 기능'에)
const T_END = T[DURS.length - 1][1] + LAST;
const DUR = T_END + 0.6;
function POS(t: number) {
  for (let b = DURS.length - 1; b >= 1; b--) { const [a, e] = T[b]; if (t >= a) return t >= e ? b : (b - 1) + ease.move(clamp01((t - a) / (e - a))); }
  return 0;
}
const CH = [
  { b: 0, no: '01', t: '수집', d: '국내·미국 주식과 코인 데이터를 실시간으로' },
  { b: 3, no: '02', t: '스캔', d: '같은 기준으로 전 종목을 거른다' },
  { b: 8, no: '03', t: '시나리오', d: '사기 전에 경로를 먼저 세운다' },
  { b: 11, no: '04', t: '매매', d: '세운 시나리오 그대로 사고판다' },
  { b: 14, no: '05', t: '24시간', d: '시장이 바뀌어도 끊기지 않는다' },
];
const chStart = (c: { b: number }) => (c.b === 0 ? 0 : T[c.b][0]);
// 카메라 키: [시각, 바라보는 점 x, y, z(논리 px), 좌우°, 위아래°, 거리(×기본), 기울기°, 멈춤]
const CAMK = [
  [0, 640, 345, 0, -5.0, 4, 0.93, 0, 1],
  [T[2][0], 640, 345, 0, -3.8, 4, 0.98, 0, 0],
  [T[2][1] + 0.3, 835, 340, 0, -3.2, 6, 0.64, 0, 0],
  [T[3][1] + 0.6, 640, 345, 0, -2.6, 14, 1.0, 0, 0],
  [T[5][1] + 0.4, 640, 365, 0, -1.0, 5, 0.98, 0, 0],
  [T[7][1] + 0.4, 645, 395, 0, 0.6, 6, 0.9, 0, 0],
  [T[9][1] + 0.4, 630, 345, 0, 2.2, 4, 0.95, 0, 0],
  [T[13][1] + 0.4, 640, 345, 0, 3.8, 3, 0.93, 0, 0],
  [T[14][1] + 0.4, 640, 350, 0, 5.0, 15, 0.98, 0, 0],
  [DUR, 640, 350, 0, 5.6, 15, 0.96, 0, 1],
];
const TG: number[][] = [];
for (let j = 1; j < 8; j++) {
  const n = CAMK.length, d: number[] = [], m = new Array(n).fill(0);
  for (let k = 0; k < n - 1; k++) d.push((CAMK[k + 1][j] - CAMK[k][j]) / (CAMK[k + 1][0] - CAMK[k][0]));
  for (let k = 1; k < n - 1; k++) {
    if (CAMK[k][8] || d[k - 1] * d[k] <= 0) continue;
    const h0 = CAMK[k][0] - CAMK[k - 1][0], h1 = CAMK[k + 1][0] - CAMK[k][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
  }
  TG.push(m);
}
function camAt(t: number) {
  const n = CAMK.length;
  if (t <= CAMK[0][0]) return CAMK[0].slice(1, 8);
  if (t >= CAMK[n - 1][0]) return CAMK[n - 1].slice(1, 8);
  let i = 0; while (t > CAMK[i + 1][0]) i++;
  const p1 = CAMK[i], p2 = CAMK[i + 1];
  const h = p2[0] - p1[0], s = (t - p1[0]) / h, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const out: number[] = [];
  for (let j = 1; j < 8; j++) out.push(h00 * p1[j] + h10 * TG[j - 1][i] * h + h01 * p2[j] + h11 * TG[j - 1][i + 1] * h);
  return out;
}

export const duration = DUR;

export async function mountTrading3d(root: HTMLElement, opts: LiveOpts): Promise<LivePlayer> {
  const TUNE = (globalThis as any).__liveTune || {};   // 성능 측정용: { level } 로 품질 단계를 고정(평소엔 비어 있음)
  root.insertAdjacentHTML('beforeend', `
    <canvas class="fl-gl" aria-hidden="true"></canvas>
    <div class="fl-ov" aria-hidden="true">
      <div class="fl-strip"><span>시총·거래대금</span><b>›</b><span>품질·정지</span><b>›</b><span>검색식</span><b>›</b><span>엔진 투표</span><b>›</b><span>등급</span></div>
      <div class="fl-cap"><i class="fl-bar"></i><span class="no"></span><span class="t"></span><span class="d"></span></div>
      <div class="fl-veil"></div>
    </div>`);
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  const canvas = q('.fl-gl') as HTMLCanvasElement, ov = q('.fl-ov'), cap = q('.fl-cap'), capBar = q('.fl-bar');
  const capNo = q('.fl-cap .no'), capT = q('.fl-cap .t'), capD = q('.fl-cap .d'), strip = q('.fl-strip');
  const stripItems = [...strip.querySelectorAll('span')] as HTMLElement[], veil = q('.fl-veil');   // '시연 데이터' 표기는 필름 칩에

  // 글꼴이 준비되기 전에 그리면 첫 몇 초가 대체 글꼴로 구워진다
  await Promise.all(['500 11px "Pretendard Variable"', '600 11px "Pretendard Variable"', '700 13px "Pretendard Variable"', '800 26px "Pretendard Variable"', '500 19px "Geist Mono"']
    .map((f) => document.fonts.load(f).catch(() => null)));

  // ---------- three.js ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(1);
  const makeRT = (samples: number) => { const r = new THREE.WebGLRenderTarget(2, 2, { samples, type: THREE.HalfFloatType, depthBuffer: true }); r.texture.minFilter = THREE.LinearFilter; r.texture.magFilter = THREE.LinearFilter; r.texture.generateMipmaps = false; return r; };
  let rt = makeRT(4);
  const ANISO = renderer.capabilities.getMaxAnisotropy();
  const FOV = 30, D0 = (LH * U / 2) / Math.tan(FOV / 2 * DEG);
  const comp = (zw: number) => (D0 - zw) / D0;
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 200);
  const scene = new THREE.Scene();
  const BG = new THREE.Color().setRGB(12 / 255, 16 / 255, 22 / 255, THREE.SRGBColorSpace);
  {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    const g = c.getContext('2d'), rg = g.createRadialGradient(640, 330, 0, 640, 330, 820);
    rg.addColorStop(0, '#121a25'); rg.addColorStop(0.5, '#0d1218'); rg.addColorStop(1, '#080b0f');
    g.fillStyle = rg; g.fillRect(0, 0, 1280, 720);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
  }
  scene.fog = new THREE.Fog(BG, D0, D0 + 10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(-5, 7, 9); scene.add(key);
  const fill = new THREE.DirectionalLight(0xa9bbe0, 0.7); fill.position.set(7, -3, 5); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.0); rim.position.set(1.5, 7, -9); rim.target.position.set(0, -1, 2); scene.add(rim, rim.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  rim.castShadow = !opts.lite; rim.shadow.mapSize.set(2048, 2048); rim.shadow.bias = -0.0004; rim.shadow.normalBias = 0.012;
  Object.assign(rim.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); rim.shadow.camera.updateProjectionMatrix();
  scene.add(new THREE.HemisphereLight(0xc4d2ea, 0x0b0e13, 0.35));
  const floor = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const rg = g.createRadialGradient(256, 256, 0, 256, 256, 256); rg.addColorStop(0, '#d0d0d0'); rg.addColorStop(0.4, '#6a6a6a'); rg.addColorStop(1, '#000');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
    const am = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.MeshStandardMaterial({ color: 0x0e131a, roughness: 0.8, metalness: 0, transparent: true, alphaMap: am, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.renderOrder = 0; scene.add(m); return m;
  })();
  const FLOOR_Y = [556, 556, 509.8, 509.8, 509.8, 509.8, 509.8, 478.5, 478.5, 478.5, 567, 567, 567, 567, 567];
  const FLOOR_A = [1, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
  const backGrid = (() => {
    const c = document.createElement('canvas'); c.width = 2560; c.height = 1440; const g = c.getContext('2d');
    g.strokeStyle = 'rgba(120,140,170,0.042)'; g.lineWidth = 1.5;
    for (let x = 0; x <= 2560; x += 64) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, 1440); g.stroke(); }
    for (let y = 0; y <= 1440; y += 64) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(2560, y + 0.5); g.stroke(); }
    g.fillStyle = 'rgba(150,170,200,0.075)'; for (let x = 0; x <= 2560; x += 64) for (let y = 0; y <= 1440; y += 64) g.fillRect(x - 1.5, y - 1.5, 3, 3);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const zw = -2.5, f = (D0 - zw) / D0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12.8 * f * 1.5, 7.2 * f * 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    m.position.z = zw; m.renderOrder = -1; scene.add(m); return m;
  })();

  function instMat({ glass = false, emit = 0.5, rough = 0.38, metal = 0.0 } = {}) {
    const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, transparent: glass, depthWrite: !glass });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uEmit = { value: emit }; sh.uniforms.uBg = { value: new THREE.Vector3(BG.r, BG.g, BG.b) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float iAlpha;\nvarying float vIA;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIA = iAlpha;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIA;\nuniform float uEmit;\nuniform vec3 uBg;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uEmit;')
        .replace('#include <fog_fragment>', glass ? '#include <fog_fragment>\ngl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.)); gl_FragColor.a *= vIA;' : '#include <fog_fragment>\ngl_FragColor.rgb = mix(uBg, gl_FragColor.rgb, vIA);');
    };
    m.customProgramCacheKey = () => (glass ? 'g' : 'o') + emit + rough;
    return m;
  }
  const M4 = new THREE.Matrix4(), QI = new THREE.Quaternion(), QR = new THREE.Quaternion(), VP = new THREE.Vector3(), VS = new THREE.Vector3(), ZAX = new THREE.Vector3(0, 0, 1);
  class Inst {
    constructor(geo, mat, cap, order = 0) {
      this.cap = cap; this.n = 0;
      this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); this.alpha.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iAlpha', this.alpha);
      this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
    }
    begin() { this.n = 0; }
    add(p, qq, s, c, a) { if (this.n >= this.cap) return; const i = this.n++; M4.compose(p, qq, s); this.mesh.setMatrixAt(i, M4); this.mesh.setColorAt(i, c); this.alpha.array[i] = a; }
    end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.alpha.needsUpdate = true; }
  }
  const parts = new Inst(new RoundedBoxGeometry(1, 1, 1, 2, 0.16), instMat({ emit: 0.5 }), 2400);
  const boxO = new Inst(new THREE.BoxGeometry(1, 1, 1), instMat({ emit: 0.5, rough: 0.42 }), 6000);
  const boxG = new Inst(new THREE.BoxGeometry(1, 1, 1), instMat({ glass: true, emit: 0.7 }), 64, 4);
  const dots = new Inst(new THREE.SphereGeometry(1, 28, 18), instMat({ emit: 0.55, rough: 0.3 }), 128);
  for (const I of [parts, boxO, dots]) I.mesh.castShadow = !opts.lite;
  const trailMat = new THREE.ShaderMaterial({
    vertexShader: `attribute float iAlpha; varying float vA; varying vec3 vC;
      void main(){ vA = clamp(position.x + 0.5, 0., 1.); vA = vA * vA * iAlpha; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * 1.15, vA); }`,
    transparent: true, depthWrite: false,
  });
  const trails = new Inst(new THREE.BoxGeometry(1, 1, 1), trailMat, 2400, 5);
  const T_X = new THREE.Vector3(1, 0, 0), VA = new THREE.Vector3(), VB = new THREE.Vector3(), QT = new THREE.Quaternion();

  const ringPool = [];
  const ringMesh = (i) => {
    if (!ringPool[i]) { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.0, transparent: true })); m.renderOrder = 3; m.userData.key = ''; scene.add(m); ringPool[i] = m; }
    return ringPool[i];
  };
  const tubeMap = new Map(), wallMap = new Map(), panelMap = new Map();
  const fadeTex = (() => { const n = 256, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const v = Math.round(255 * lerp(1, 0.32, i / (n - 1))); d.set([v, v, v, 255], i * 4); } const t = new THREE.DataTexture(d, n, 1); t.needsUpdate = true; t.magFilter = THREE.LinearFilter; return t; })();
  function panelGeo(w, h, r, d) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: Math.min(0.005, d * 0.3), bevelSize: 0.004, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, -d); return g;
  }

  // 글자·가는 선 판 — 크기는 화면 폭 × 기기 배율에 맞춘다(아래 size)
  const LN = ['term', 'flat', 'card', 'label'];
  const LC = { term: document.createElement('canvas'), flat: document.createElement('canvas'), label: document.createElement('canvas'), card: document.createElement('canvas') };
  const sc = createScene(LC, { width: LW, height: LH, dpr: 1 });
  const layers = {};
  {
    const LZ = { term: 0.3, flat: 0, card: sc.CARDZ + 1.4, label: 40 };
    const ORDER = { term: 6, flat: 7, card: 10, label: 20 };
    for (const nm of LN) {
      // sRGB 텍스처 형식으로 올리면 내장 GPU 에서 매 프레임 변환이 걸려 느리다(측정: 2배 화면 18 → 29 fps) — 그대로 올리고 셰이더에서 sRGB 를 푼다
      const tex = new THREE.CanvasTexture(LC[nm]); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = ANISO; tex.premultiplyAlpha = true;
      tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: nm !== 'label', toneMapped: false, fog: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
      const zw = LZ[nm] * U, f = comp(zw);
      mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb / 12.92, pow( ( sampledDiffuseColor.rgb + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, sampledDiffuseColor.rgb ) );
  diffuseColor *= sampledDiffuseColor;
#endif`);
      };
      mat.customProgramCacheKey = () => 'layer-srgb';
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(LW * U * f, LH * U * f), mat); mesh.position.set(0, 0, zw); mesh.renderOrder = ORDER[nm];
      scene.add(mesh); layers[nm] = { tex, mesh };
    }
  }
  const PAL = sc.RGB.map((c) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace));

  // 줄이기 없이 하이라이트 누르기 + sRGB
  const post = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: rt.texture } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tSrc; varying vec2 vUv;
      vec3 soft(vec3 c){ float p = max(c.r, max(c.g, c.b)); const float s = 0.82; if (p <= s) return c; float np = s + (1. - s) * (1. - exp(-(p - s) / (1. - s))); return c * (np / p); }
      vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - 0.055, step(0.0031308, c)); }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb; c = enc(clamp(soft(c), 0., 1.)); c += (hs(gl_FragCoord.xy) - 0.5) / 255.; gl_FragColor = vec4(c, 1.); }`,
    depthTest: false, depthWrite: false,
  });
  const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const W3 = (x, y, z) => { const zw = z * U, f = comp(zw); VP.set((x - LW / 2) * U * f, -(y - LH / 2) * U * f, zw); return f; };

  // ---------- 크기: 그림 = 화면 칸 × 기기 배율(휴대폰 등 가벼운 단계는 1.5배까지), 글자 판도 같은 선명도 ----------
  // 품질 단계(기기가 30fps 를 못 지키면 한 단계씩 내린다): 0 전부 · 1 안티에일리어싱 2× · 2 그림자 끔 · 3 배율 1.5 · 4 배율 1
  const LEVELS = [{ samples: 4, shadow: true, dpr: 2 }, { samples: 2, shadow: true, dpr: 2 }, { samples: 2, shadow: false, dpr: 2 }, { samples: 2, shadow: false, dpr: 1.5 }, { samples: 0, shadow: false, dpr: 1 }];
  let level = TUNE.level ?? (opts.lite ? 3 : 0);
  let cw = 0, chh = 0;
  function size() {
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight);
    if (w === cw && h === chh) return;
    cw = w; chh = h;
    const dpr = Math.min(devicePixelRatio || 1, LEVELS[level].dpr);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    renderer.setSize(bw, bh, false); rt.setSize(bw, bh);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    sc.resize(Math.min(2.25, Math.max(1, (w * dpr) / LW)));
    for (const nm of LN) { const L = layers[nm]; L.tex.dispose(); L.tex.needsUpdate = true; }
    ov.style.transform = `scale(${(w / 1920).toFixed(5)})`;
  }
  function applyLevel() {
    const L = LEVELS[level];
    if (rt.samples !== L.samples) { const old = rt; rt = makeRT(L.samples); post.uniforms.tSrc.value = rt.texture; old.dispose(); }
    rim.castShadow = L.shadow; for (const I of [parts, boxO, dots]) I.mesh.castShadow = L.shadow; for (const m of panelMap.values()) m.castShadow = L.shadow;
    cw = 0; size();
  }
  applyLevel();
  const ro = new ResizeObserver(() => { size(); if (!playing) draw(); });
  ro.observe(root);

  function frame(t: number) {
    const pos = POS(t);
    const gA = 1;
    const F = sc.render(pos, t, POS(t - 2 / 30), t - 2 / 30);
    for (const nm of LN) { const L = layers[nm], u = F.used[nm]; if (u) L.tex.needsUpdate = true; L.mesh.material.color.setScalar(gA); L.mesh.material.opacity = gA; L.mesh.visible = u && gA > 0.002; }
    parts.begin();
    const Pp = F.P;
    for (let i = 0; i < F.N; i++) {
      const o = i * 6, a = Pp[o + 3] * gA; if (a < 0.03) continue;
      const f = W3(Pp[o], Pp[o + 1], Pp[o + 2]), s = Pp[o + 4] * U * f;
      VS.set(s, s, s); parts.add(VP, QI, VS, PAL[Pp[o + 5]], a);
    }
    parts.end();
    trails.begin();
    if (F.hasPrev) {
      const P2 = F.P2;
      for (let i = 0; i < F.N; i++) {
        const o = i * 6, a = Pp[o + 3] * gA; if (a < 0.1) continue;
        W3(Pp[o], Pp[o + 1], Pp[o + 2]); VA.copy(VP);
        const f2 = W3(P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]); VB.copy(VP);
        const d = VA.distanceTo(VB); if (d < 0.035) continue;
        const w = Pp[o + 4] * U * f2 * 0.62;
        VP.addVectors(VA, VB).multiplyScalar(0.5); VB.subVectors(VA, VB).normalize(); QT.setFromUnitVectors(T_X, VB);
        VS.set(d, w, w); trails.add(VP, QT, VS, PAL[Pp[o + 5]], Math.min(1, a) * 0.6 * Math.min(1, (d - 0.035) / 0.05));
      }
    }
    trails.end();
    boxO.begin(); boxG.begin();
    const B = F.boxes;
    for (let j = 0; j < B.length; j += 10) {
      const a = B[j + 8] * gA; if (a < 0.01) continue;
      const f = W3(B[j], B[j + 1], B[j + 2]);
      VS.set(Math.max(1e-4, B[j + 3] * U * f), Math.max(1e-4, B[j + 4] * U * f), Math.max(1e-4, B[j + 5] * U * f));
      QR.setFromAxisAngle(ZAX, -B[j + 6]);
      (B[j + 9] ? boxG : boxO).add(VP, QR, VS, PAL[B[j + 7]], a);
    }
    boxO.end(); boxG.end();
    dots.begin();
    const Dd = F.dots;
    for (let j = 0; j < Dd.length; j += 6) {
      const a = Dd[j + 5] * gA; if (a < 0.01) continue;
      const f = W3(Dd[j], Dd[j + 1], Dd[j + 2]), r = Dd[j + 3] * U * f;
      VS.set(r, r, r); dots.add(VP, QI, VS, PAL[Dd[j + 4]], a);
    }
    dots.end();
    // 고리: 반지름이 변하는 동안은 0.25px 단위로만 다시 만든다(매 프레임 새 형상을 만들지 않게)
    let ri = 0;
    const Rg = F.rings;
    for (let j = 0; j < Rg.length; j += 11) {
      const a = Rg[j + 6] * gA; if (a < 0.01) continue;
      const f = W3(Rg[j], Rg[j + 1], Rg[j + 2]);
      const rq = Math.round(Rg[j + 3] * 4) / 4, rad = rq * U * f, tube = Math.max(0.0035, Rg[j + 4] * U * f), a0 = Rg[j + 7], a1 = Rg[j + 8], arc = Math.min(TAU, a1 - a0);
      const m = ringMesh(ri++);
      const k = rad.toFixed(4) + '|' + tube.toFixed(4) + '|' + arc.toFixed(3);
      if (m.userData.key !== k) { m.geometry.dispose(); m.geometry = new THREE.TorusGeometry(rad, tube, 10, Math.max(48, Math.ceil(arc / TAU * 260)), arc); m.userData.key = k; }
      m.position.copy(VP); m.rotation.set(Rg[j + 9], Rg[j + 10], arc >= TAU - 1e-3 ? 0 : -a1);
      const c = PAL[Rg[j + 5]]; m.material.color.copy(c); m.material.emissive.copy(c).multiplyScalar(0.62); m.material.opacity = a; m.visible = true;
    }
    for (; ri < ringPool.length; ri++) ringPool[ri].visible = false;
    // 관: 모양은 기본 좌표로 한 번만 만들고, 차트가 줄어드는 비트는 위치·크기만 바꾼다
    for (const m of tubeMap.values()) m.visible = false;
    for (const tb of F.tubes) {
      const s = Math.hypot(tb.m[0], tb.m[1]);
      let m = tubeMap.get(tb.id);
      if (!m) {
        const pts = [], zb = tb.z, fb = comp(zb * U);
        for (let j = 0; j < tb.pts.length; j += 2) pts.push(new THREE.Vector3((tb.pts[j] - LW / 2) * U * fb, -(tb.pts[j + 1] - LH / 2) * U * fb, zb * U));
        m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 300, Math.max(0.004, tb.w * U * fb), 8, false),
          new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0, transparent: true, alphaMap: tb.fade ? fadeTex : null }));
        m.renderOrder = 2; scene.add(m); tubeMap.set(tb.id, m);
      }
      // 논리 좌표 변환 p' = s·p + (e, f) → 3D 에서는 크기 s 와 이동으로
      m.scale.setScalar(s);
      m.position.set(((tb.m[4] + s * LW / 2) - LW / 2) * U, -((tb.m[5] + s * LH / 2) - LH / 2) * U, 0);
      m.geometry.setDrawRange(0, Math.floor(clamp01(tb.u) * 300) * 8 * 6);
      const c = PAL[tb.k]; m.material.color.copy(c); m.material.emissive.copy(c).multiplyScalar(0.7); m.material.opacity = tb.a * gA; m.visible = tb.a * gA > 0.01;
    }
    for (const m of wallMap.values()) m.visible = false;
    for (const tb of F.tubes) {
      if (!(tb.base === tb.base)) continue;
      const s = Math.hypot(tb.m[0], tb.m[1]), np = tb.pts.length / 2;
      let m = wallMap.get(tb.id);
      if (!m) {
        const zb = tb.z, fb = comp(zb * U);
        const pos = new Float32Array(np * 2 * 3), colr = new Float32Array(np * 2 * 4), idx = [];
        const c = PAL[tb.k];
        for (let j = 0; j < np; j++) {
          const x = tb.pts[j * 2], y = tb.pts[j * 2 + 1], yb = tb.base;
          pos.set([(x - LW / 2) * U * fb, -(y - LH / 2) * U * fb, zb * U, (x - LW / 2) * U * fb, -(yb - LH / 2) * U * fb, zb * U], j * 6);
          colr.set([c.r, c.g, c.b, 0.22, c.r, c.g, c.b, 0.0], j * 8);
          if (j < np - 1) { const a0 = j * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 4)); g.setIndex(idx);
        m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
        m.renderOrder = 1; scene.add(m); wallMap.set(tb.id, m);
      }
      m.scale.setScalar(s);
      m.position.set(((tb.m[4] + s * LW / 2) - LW / 2) * U, -((tb.m[5] + s * LH / 2) - LH / 2) * U, 0);
      m.geometry.setDrawRange(0, Math.floor(clamp01(tb.u) * (np - 1)) * 6);
      m.material.opacity = tb.a * gA; m.visible = tb.a * gA > 0.01;
    }
    for (const m of panelMap.values()) m.visible = false;
    for (const p of F.panels) {
      let m = panelMap.get(p.id);
      const dB = p.d / p.s, k = [p.w, p.h, p.r, dB].map((v) => v.toFixed(2)).join('|');
      if (!m) { m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.25, transparent: true })); m.renderOrder = 1; m.castShadow = !opts.lite; m.userData.key = ''; scene.add(m); panelMap.set(p.id, m); }
      if (m.userData.key !== k) { m.geometry.dispose(); m.geometry = panelGeo(p.w * U, p.h * U, p.r * U, dB * U); m.userData.key = k; }
      const f = W3(p.x, p.y, p.z); m.position.copy(VP); m.scale.setScalar(p.s * f);
      m.material.color.setRGB(p.rgb[0] / 255, p.rgb[1] / 255, p.rgb[2] / 255, THREE.SRGBColorSpace);
      const a = p.a * gA; m.material.opacity = a; m.material.depthWrite = a > 0.98; m.visible = a > 0.01;
    }
    { const b0 = Math.min(13, Math.floor(pos)), f = pos - b0, fy = lerp(FLOOR_Y[b0], FLOOR_Y[b0 + 1], f), fa = lerp(FLOOR_A[b0], FLOOR_A[b0 + 1], f) * gA;
      W3(640, fy, 0); floor.position.set(0, VP.y, 3); floor.material.opacity = fa; floor.visible = fa > 0.01; }
    backGrid.material.opacity = gA;
    const [tx, ty, tz, yaw, pitch, dist, roll] = camAt(t);
    W3(tx, ty, tz);
    const d = dist * D0;
    camera.position.set(VP.x + d * Math.sin(yaw * DEG) * Math.cos(pitch * DEG), VP.y + d * Math.sin(pitch * DEG), VP.z + d * Math.cos(yaw * DEG) * Math.cos(pitch * DEG));
    camera.up.set(Math.sin(roll * DEG), Math.cos(roll * DEG), 0);
    camera.lookAt(VP);
    scene.fog.near = d; scene.fog.far = d + 10;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    // 글(화면 고정)
    let cur = null; for (const c of CH) if (t >= chStart(c)) cur = c;
    if (cur) {
      const s0 = chStart(cur) + (cur.b === 0 ? 0.6 : 0.2), k2 = ease.enter(clamp01((t - s0) / 0.6)), o2 = clamp01((t - s0 - 3.6) / 0.5);
      if (capNo.textContent !== cur.no) { capNo.textContent = cur.no; capT.textContent = cur.t; capD.textContent = cur.d; }
      cap.style.opacity = (k2 * (1 - o2) * gA).toFixed(3);
      cap.style.transform = `translateY(${(14 * (1 - k2)).toFixed(1)}px)`;
      capBar.style.transform = `scaleY(${k2.toFixed(3)})`;
    }
    strip.style.opacity = (F.strip[0] * gA).toFixed(3);
    stripItems.forEach((el, n) => { const c = n === F.strip[1] ? 'cur' : n < F.strip[1] ? 'done' : ''; if (el.className !== c) el.className = c; });
    veil.style.opacity = Math.max(1 - seg(t, 0, 0.5), seg(t, DUR - 0.55, 0.55)).toFixed(3);
  }

  // ---------- 재생: 30fps 고정 시계(영상과 같은 움직임), 끝나면 처음으로(검은 막이 이음새를 덮는다) ----------
  let playing = false, t = 0, raf = 0, last = 0, acc = 0, dead = false, sSum = 0, sN = 0, warm = 30;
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
  draw();

  return {
    duration: DUR,
    time: () => t,
    play() { if (playing || dead) return; playing = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(loop); },
    pause() { playing = false; cancelAnimationFrame(raf); },
    seek(x: number) { t = ((x % DUR) + DUR) % DUR; draw(); },
    destroy() { playing = false; dead = true; cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); rt.dispose(); root.querySelectorAll('.fl-gl, .fl-ov').forEach((n) => n.remove()); root.classList.remove('fl-on'); },
    stats() { const s = [...times].sort((a, b) => a - b), at = (p: number) => s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; return { n: s.length, p50: at(0.5), p95: at(0.95), level }; },
  };
}
