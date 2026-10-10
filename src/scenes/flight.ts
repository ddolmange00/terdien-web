// 헬기 비행시간 기록 앱 장면 — plan/screens.md §5-6 (FL-1a … FL-5b). Three.js(헬기장·헬기·실제 지형) + 2D 덧그림(휴대폰·워치·궤적 핀·누적 막대·주변 지점·보관함).
// 축 원리: 버튼 한 번이면 비행시간이 주간·야간·계기로 저절로 나뉘어 쌓인다.
// 지형 = Copernicus WorldDEM-30 가공물(public/scenes/flight/LICENSES.md). 비행 기록·지명은 모두 시연(가상).
// render(pos, time): pos = 비트 b + 전환 진행 k, k = 0 이면 비트 b 의 멈춘 화면.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { FLIGHT } from './flight.meta';

type Ptr = { x: number; y: number; on: boolean };
// 이 장면은 내장 재질(MeshStandard)·glTF 를 쓰므로 three 기본 색 관리(sRGB 출력)를 그대로 쓴다.
THREE.ColorManagement.enabled = true;

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const BASE = '/scenes/flight/';
const SPAN = 30000, GN = 512, HMIN = 248.7, HMAX = 3438.8, EX = 1.3;   // 지형 30 km, 높이 과장 1.3배

// 비행 시간표(분) — 비트 진행에서 앱 타이머가 나온다(시연)
const T_START = 0.15, T_LIFT = 3.6, T_SUNSET = 85.4, T_INSTR_ON = 70, T_INSTR_OFF = 92, T_LAND = 117, T_END = 119;

export function createScene(canvas: HTMLCanvasElement) {
  const css = getComputedStyle(document.documentElement);
  const cssv = (v: string, fb: string) => css.getPropertyValue(v).trim() || fb;
  const BGC = cssv('--bg', '#0c1016'), FG = cssv('--fg', '#e6ebf1'), MUTED = cssv('--muted', '#8796a8'), LINE = cssv('--line', '#223042');
  const SKYC = '#7fb4e6', DAYC = '#f2c96b', NIGHTC = '#4a68c4', INSTRC = '#b48cf0', AMBER = '#f0a64a', TEALC = '#5fc4a8';
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s: number, w = 600) => `${w} ${s}px ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, monospace`;
  const alpha = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };

  // ---------- 렌더러·덧그림 ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.setClearColor(BGC);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const ov = document.createElement('canvas');
  ov.setAttribute('aria-hidden', 'true');
  ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  canvas.after(ov);
  const g = ov.getContext('2d')!;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 120000);
  const fog = new THREE.FogExp2(0xbfd3e3, 0.000034); scene.fog = fog;
  const sunL = new THREE.DirectionalLight(0xffffff, 2.4); scene.add(sunL, sunL.target);
  const hemi = new THREE.HemisphereLight(0xbcd4ec, 0x3a3a2c, 0.9); scene.add(hemi);

  // 하늘: 해 고도에 따라 낮 → 노을 → 밤
  const skyU = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 }, uSet: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60000, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      uniform vec3 uSun; uniform float uDay, uSet; varying vec3 vD;
      void main(){
        float y = vD.y;
        vec3 dz = vec3(.27,.47,.72), dh = vec3(.74,.84,.92);
        vec3 sz = vec3(.2,.24,.42), sh = vec3(.98,.6,.34);
        vec3 nz = vec3(.012,.02,.045), nh = vec3(.05,.08,.14);
        vec3 zen = mix(mix(nz, sz, uSet), dz, uDay), hor = mix(mix(nh, sh, uSet), dh, uDay);
        float s = max(dot(vD, uSun), 0.);
        hor = mix(hor, hor * vec3(1.15, .85, .7) + vec3(.25, .1, 0.) * uSet, pow(s, 3.) * uSet);
        vec3 c = mix(hor, zen, smoothstep(-.02, .45, y));
        c = mix(c, hor * .5, smoothstep(0., -.25, y));
        float lit = max(uDay, uSet * .8);
        c += vec3(1., .82, .6) * (pow(s, 14.) * .35 + pow(s, 1800.) * 3.) * lit * step(-.05, uSun.y);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  // 별
  const stars = (() => {
    const R = rng(808), n = 1400, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = R() * TAU, v = 0.04 + R() * 0.96, r = 55000; p.set([Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    pts.renderOrder = -9; pts.frustumCulled = false; scene.add(pts); return pts;
  })();

  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,240,210,.7)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

  // ---------- 상태(자산을 다 받은 뒤 채운다) ----------
  let hgrid: Uint16Array | null = null;
  const elevAt = (x: number, z: number) => {
    if (!hgrid) return HMIN;
    const u = clamp(x / SPAN + 0.5, 0, 1) * (GN - 1), v = clamp(z / SPAN + 0.5, 0, 1) * (GN - 1);
    const i = Math.min(GN - 2, Math.floor(u)), j = Math.min(GN - 2, Math.floor(v)), fx = u - i, fz = v - j;
    const a = hgrid[j * GN + i], b = hgrid[j * GN + i + 1], c = hgrid[(j + 1) * GN + i], d = hgrid[(j + 1) * GN + i + 1];
    const raw = a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    return HMIN + (raw / 65535) * (HMAX - HMIN);
  };
  const yOf = (elev: number) => (elev - HMIN) * EX;
  const groundY = (x: number, z: number) => yOf(elevAt(x, z));
  const uvToXZ = (u: number, v: number) => [(u - 0.5) * SPAN, (v - 0.5) * SPAN] as const;

  type CP = { name: string; x: number; z: number; elev: number; r: number };
  let cps: CP[] = [];
  let route: THREE.Vector3[] = [];        // 비행 경로(공중, 고르게 다시 뽑은 점)
  let ground: THREE.Vector3[] = [];       // 같은 경로를 땅에 붙인 GPS 궤적
  let cum: number[] = [], LEN = 1;
  let heli: THREE.Object3D | null = null, rotorM: THREE.Object3D | null = null, rotorT: THREE.Object3D | null = null;
  let blurM: THREE.Mesh | null = null, blurT: THREE.Mesh | null = null;
  const navLights: THREE.Sprite[] = [];
  let pad1 = new THREE.Vector3(), pad2 = new THREE.Vector3();
  let padLights: THREE.Sprite[] = [];
  let sock: THREE.Object3D | null = null;
  let blob: THREE.Mesh | null = null, flood: THREE.PointLight | null = null;
  let villages: THREE.Points | null = null;
  let trackGlow: Line2 | null = null, trackCore: Line2 | null = null;
  let SEGS = 0;
  const POIS: { kind: 'H' | 'R' | 'M'; name: string; x: number; z: number; elev: number; chip: string }[] = [];
  const NR = 600;

  async function build() {
    const [gltf, bin, colorTex] = await Promise.all([
      new GLTFLoader().loadAsync(BASE + 'heli.glb'),
      fetch(BASE + 'terrain-height-512.u16').then(r => { if (!r.ok) throw new Error('고도 파일 없음'); return r.arrayBuffer(); }),
      new THREE.TextureLoader().loadAsync(BASE + 'terrain-color.webp'),
      document.fonts?.ready,
    ]);
    hgrid = new Uint16Array(bin);
    const meta = await fetch(BASE + 'meta.json').then(r => r.json());

    // 체크포인트·패드
    cps = meta.checkpoints.map((c: { name: string; u: number; v: number; elev_m: number }) => { const [x, z] = uvToXZ(c.u, c.v); return { name: c.name, x, z, elev: c.elev_m, r: 0 }; });
    pad1.set(cps[0].x, 0, cps[0].z); pad2.set(cps[4].x, 0, cps[4].z);
    const padE1 = elevAt(pad1.x, pad1.z), padE2 = elevAt(pad2.x, pad2.z);
    pad1.y = yOf(padE1); pad2.y = yOf(padE2);

    // 지형: 512² 정점 = 고도 격자 그대로. 패드 둘레는 평평하게
    const tg = new THREE.PlaneGeometry(SPAN, SPAN, GN - 1, GN - 1); tg.rotateX(-Math.PI / 2);
    const P = tg.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k), z = P.getZ(k);
      let y = yOf(HMIN + (hgrid[k] / 65535) * (HMAX - HMIN));
      for (const pd of [pad1, pad2]) { const d = Math.hypot(x - pd.x, z - pd.z); y = lerp(pd.y - 0.6, y, sm(140, 320, d)); }
      P.setY(k, y);
    }
    tg.computeVertexNormals();
    colorTex.colorSpace = THREE.SRGBColorSpace; colorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const detail = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, R = rng(77);
      x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2600; i++) { const t = R(), r = 2 + R() * 5, px = R() * 256, py = R() * 256; x.fillStyle = `rgba(${t < 0.55 ? '40,48,36' : '190,196,170'},${0.18 + R() * 0.3})`; for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { x.beginPath(); x.arc(px + ox, py + oy, r, 0, TAU); x.fill(); } }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
    })();
    const tmat = new THREE.MeshStandardMaterial({ map: colorTex, roughness: 0.96, metalness: 0 });
    tmat.onBeforeCompile = sh => {
      sh.uniforms.uDetail = { value: detail };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D uDetail;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float dd = length(vWp - cameraPosition);
          float d1 = texture2D(uDetail, vWp.xz / 46.).r, d2 = texture2D(uDetail, vWp.xz / 310.).r;
          float k1 = 1. - smoothstep(150., 900., dd), k2 = 1. - smoothstep(1500., 7000., dd);
          diffuseColor.rgb *= mix(1., .55 + d1 * .9, k1 * .8) * mix(1., .7 + d2 * .6, k2 * .6);`);
    };
    scene.add(new THREE.Mesh(tg, tmat));

    // 헬기장 둘레 잔디(가까운 화면용 고운 질감, 가장자리로 갈수록 지형에 녹아든다)
    const grass = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, R = rng(11);
      x.fillStyle = '#4c5e33'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 9000; i++) { const t = R(); x.fillStyle = `rgba(${60 + t * 50},${80 + t * 45},${40 + t * 20},${0.35 + R() * 0.4})`; x.fillRect(R() * 256, R() * 256, 1 + R() * 2, 1 + R() * 3); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const fade = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const gr = x.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    const hMark = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!;
      x.fillStyle = '#6b6e6f'; x.fillRect(0, 0, 512, 512);
      const R = rng(5); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${R() > 0.5 ? 255 : 0},${R() > 0.5 ? 255 : 0},${R() > 0.5 ? 255 : 0},0.035)`; x.fillRect(R() * 512, R() * 512, 3, 3); }
      x.strokeStyle = '#e8e2d2'; x.lineWidth = 16; x.beginPath(); x.arc(256, 256, 200, 0, TAU); x.stroke();
      x.fillStyle = '#e8e2d2'; x.font = '700 260px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', 256, 268);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    })();
    padLights = [];
    for (const pd of [pad1, pad2]) {
      const gd = new THREE.Mesh(new THREE.CircleGeometry(300, 72), new THREE.MeshStandardMaterial({ map: grass, alphaMap: fade, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      gd.rotation.x = -Math.PI / 2; gd.position.set(pd.x, pd.y - 0.45, pd.z); scene.add(gd);
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 0.5, 64), new THREE.MeshStandardMaterial({ color: 0x77797a, roughness: 0.9 }));
      slab.position.set(pd.x, pd.y - 0.25, pd.z); scene.add(slab);
      const top = new THREE.Mesh(new THREE.CircleGeometry(9.5, 64), new THREE.MeshStandardMaterial({ map: hMark, roughness: 0.85 }));
      top.rotation.x = -Math.PI / 2; top.position.set(pd.x, pd.y + 0.01, pd.z); scene.add(top);
      for (let i = 0; i < 16; i++) {   // 가장자리 등화
        const a = (i / 16) * TAU, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff2c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
        s.position.set(pd.x + Math.cos(a) * 10.3, pd.y + 0.15, pd.z + Math.sin(a) * 10.3); s.scale.setScalar(0.9); scene.add(s); padLights.push(s);
      }
    }
    // 풍향기(헬기장 1)
    {
      const grp = new THREE.Group(); grp.position.set(pad1.x + 16, pad1.y - 0.3, pad1.z - 9);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.6 })); pole.position.y = 3; grp.add(pole);
      const stripe = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d')!; for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#f2f0ea' : '#ef6a2c'; x.fillRect(i * 12.8, 0, 12.8, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      const coneG = new THREE.CylinderGeometry(0.42, 0.18, 2.6, 16, 1, true); coneG.rotateZ(-Math.PI / 2); coneG.translate(1.3, 0, 0);
      const uvs = coneG.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uvs.count; i++) uvs.setXY(i, 1 - uvs.getY(i), uvs.getX(i));
      const cone = new THREE.Mesh(coneG, new THREE.MeshStandardMaterial({ map: stripe, side: THREE.DoubleSide, roughness: 0.8 }));
      const piv = new THREE.Group(); piv.position.y = 5.8; piv.add(cone); grp.add(piv); scene.add(grp); sock = piv;
    }

    // 헬기
    heli = gltf.scene; heli.rotation.order = 'YXZ';
    heli.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { const mat = m.material as THREE.MeshStandardMaterial; if (mat && 'roughness' in mat) { mat.envMapIntensity = 1; } } });
    rotorM = heli.getObjectByName('rotor_main') ?? null; rotorT = heli.getObjectByName('rotor_tail') ?? null;
    const ringAlpha = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#000'); gr.addColorStop(0.12, '#333'); gr.addColorStop(0.6, '#bbb'); gr.addColorStop(0.92, '#fff'); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    const blurMat = (o: number) => new THREE.MeshBasicMaterial({ color: 0xb9c0c8, alphaMap: ringAlpha, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
    if (rotorM) { blurM = new THREE.Mesh(new THREE.CircleGeometry(4.9, 64), blurMat(0)); blurM.rotation.x = -Math.PI / 2; blurM.position.y = 0.05; rotorM.add(blurM); }
    if (rotorT) { blurT = new THREE.Mesh(new THREE.CircleGeometry(0.85, 32), blurMat(0)); blurT.rotation.y = Math.PI / 2; rotorT.add(blurT); }
    for (const [x, y, z, col] of [[0.9, 1.2, 0.2, 0x40ff7a], [-0.9, 1.2, 0.2, 0xff4040], [0, 2.9, -7.6, 0xffffff]] as const) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
      s.position.set(x, y, z); s.scale.setScalar(0.9); heli.add(s); navLights.push(s);
    }
    scene.add(heli);
    // 바닥 그림자(헬기장 가까이에서만)
    {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      blob.rotation.x = -Math.PI / 2; blob.scale.set(9, 11, 1); scene.add(blob);
    }
    flood = new THREE.PointLight(0xffe6c0, 0, 90, 1.6); flood.position.set(pad2.x - 12, pad2.y + 14, pad2.z + 10); scene.add(flood);

    // 경로: route_uv 를 같은 간격으로 다시 뽑고, 땅 궤적과 공중 경로를 만든다
    const raw = (meta.route_uv as [number, number][]).map(([u, v]) => new THREE.Vector2(...uvToXZ(u, v)));
    const rc = [0]; for (let i = 1; i < raw.length; i++) rc.push(rc[i - 1] + raw[i].distanceTo(raw[i - 1]));
    const rl = rc[rc.length - 1];
    const at = (s: number) => { let i = 0; while (i < raw.length - 2 && rc[i + 1] < s) i++; const t = (s - rc[i]) / (rc[i + 1] - rc[i] || 1); return new THREE.Vector2().lerpVectors(raw[i], raw[i + 1], t); };
    const flat: THREE.Vector2[] = []; for (let i = 0; i < NR; i++) flat.push(at((i / (NR - 1)) * rl));
    ground = flat.map(p => new THREE.Vector3(p.x, groundY(p.x, p.y) + 30, p.y));
    const gy = flat.map(p => groundY(p.x, p.y));
    const cruise = gy.map((_, i) => { let m = -1e9; for (let k = Math.max(0, i - 40); k < Math.min(NR, i + 40); k++) m = Math.max(m, gy[k]); return m + 330 * EX; });
    const smooth = cruise.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 25); k < Math.min(NR, i + 25); k++) { s += cruise[k]; n++; } return s / n; });
    route = flat.map((p, i) => {
      const t = i / (NR - 1);
      const up = sm(0, 0.06, t), down = 1 - sm(0.9, 1, t);
      const base0 = pad1.y + 40, base1 = pad2.y + 40;
      const y = t < 0.5 ? lerp(base0, smooth[i], up) : lerp(base1, smooth[i], down);
      return new THREE.Vector3(p.x, y, p.y);
    });
    cum = [0]; for (let i = 1; i < NR; i++) cum.push(cum[i - 1] + Math.hypot(flat[i].x - flat[i - 1].x, flat[i].y - flat[i - 1].y));
    LEN = cum[NR - 1];
    cps.forEach(c => { let best = 0, bd = 1e18; flat.forEach((p, i) => { const d = (p.x - c.x) ** 2 + (p.y - c.z) ** 2; if (d < bd) { bd = d; best = i; } }); c.r = best / (NR - 1); });

    // GPS 궤적(땅에 붙은 빛나는 선) — 두 겹(넓은 빛 + 가는 심)
    const posArr: number[] = []; ground.forEach(p => posArr.push(p.x, p.y, p.z));
    const mkLine = (w: number, col: number, op: number) => {
      const geo = new LineGeometry(); geo.setPositions(posArr);
      const mat = new LineMaterial({ color: col, linewidth: w, transparent: true, opacity: op, depthWrite: false, worldUnits: false });
      const l = new Line2(geo, mat); l.computeLineDistances(); l.renderOrder = 5; scene.add(l); return l;
    };
    trackGlow = mkLine(8, 0x7fb4e6, 0.32); trackCore = mkLine(2.2, 0xeaf6ff, 1);
    SEGS = NR - 1;

    // 마을 불빛: 낮은 골짜기 바닥에 흩어 둔다(밤에 켜짐) — 큰골 마을 둘레는 촘촘히
    {
      const R = rng(303), pts: number[] = [];
      for (let n = 0; n < 40000 && pts.length < 2600 * 3; n++) {
        const x = (R() - 0.5) * SPAN * 0.92, z = (R() - 0.5) * SPAN * 0.92, e = elevAt(x, z);
        const s = Math.abs(elevAt(x + 60, z) - e) + Math.abs(elevAt(x, z + 60) - e);
        const near = Math.hypot(x - cps[3].x, z - cps[3].z);
        if (e > 760 || s > 18) continue;
        if (R() > (near < 1400 ? 0.9 : 0.06)) continue;
        pts.push(x, yOf(e) + 6, z);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      villages = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color: 0xffcf8a, size: 7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      scene.add(villages);
    }

    // 주변 지점(FL-4): 헬기장 2곳 + 비상 착륙장 + 비행장 + 산 정상
    const search = (u0: number, u1: number, v0: number, v1: number, score: (e: number, s: number) => number) => {
      let best = [0, 0], bs = -1e18;
      for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) {
        const [x, z] = uvToXZ(lerp(u0, u1, i / 79), lerp(v0, v1, j / 79)), e = elevAt(x, z);
        const s = Math.abs(elevAt(x + 80, z) - e) + Math.abs(elevAt(x, z + 80) - e) + Math.abs(elevAt(x - 80, z) - e) + Math.abs(elevAt(x, z - 80) - e);
        const sc = score(e, s); if (sc > bs) { bs = sc; best = [x, z]; }
      }
      return best;
    };
    POIS.length = 0;
    POIS.push({ kind: 'H', name: cps[0].name, x: cps[0].x, z: cps[0].z, elev: padE1, chip: '저장 지점' });
    POIS.push({ kind: 'H', name: cps[4].name, x: cps[4].x, z: cps[4].z, elev: padE2, chip: '저장 지점' });
    { const [x, z] = search(0.33, 0.45, 0.47, 0.6, (e, s) => -s * 3 - e * 0.05); POIS.push({ kind: 'H', name: '비상 착륙장', x, z, elev: elevAt(x, z), chip: '비상' }); }
    { const [x, z] = search(0.2, 0.42, 0.64, 0.8, (e, s) => -s * 4 - e * 0.2); POIS.push({ kind: 'R', name: '골짜기 비행장', x, z, elev: elevAt(x, z), chip: '맑음 · 바람 약함' }); }
    { const [x, z] = search(0.2, 0.46, 0.4, 0.62, (e) => e); const e = elevAt(x, z); POIS.push({ kind: 'M', name: '큰봉', x, z, elev: e, chip: `${Math.round(e).toLocaleString('ko-KR')} m` }); }
  }

  // ---------- 화면 배치 ----------
  let W = 1, Hh = 1, DPR = 1, mobile = false;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  const PH = { x: 0, y: 0, w: 1, h: 1 };   // 휴대폰 자리(FL-1)
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); Hh = Math.max(1, r.height); mobile = W < 820;
    DPR = Math.min((globalThis as { __capDPR?: number }).__capDPR ?? (mobile ? 1.5 : 2), devicePixelRatio || 1);   // 터치 기기·프레임 캡처는 lib/stage.ts 가 정한다(해상도 자동 조절)
    renderer.setPixelRatio(DPR); renderer.setSize(W, Hh, false);
    ov.width = Math.round(W * DPR); ov.height = Math.round(Hh * DPR);
    if (mobile) { V.x = 16; V.y = Hh * 0.13; V.w = W - 32; V.h = Hh * 0.42; }
    else { V.x = W * 0.36; V.y = Hh * 0.13; V.w = W * 0.58; V.h = Hh * 0.74; }
    PH.h = mobile ? Math.min(V.h * 0.66, 210) : Math.min(V.h * 0.82, 470); PH.w = PH.h * 0.49;
    PH.x = V.x + V.w - PH.w - (mobile ? 0 : 10); PH.y = mobile ? V.y + V.h - PH.h : V.y + (V.h - PH.h) / 2;
    [trackGlow, trackCore].forEach(l => l && (l.material as LineMaterial).resolution.set(W, Hh));
  }
  // 3D 구도 중심: 휴대폰을 뺀 남은 자리 가운데 → 휴대폰이 작아지면 V 가운데로
  function frame(dock: number) {
    const cxA = mobile ? V.x + V.w * 0.4 : V.x + (V.w - PH.w - 20) / 2, cxB = V.x + V.w / 2;
    const cx = lerp(cxA, cxB, dock), cy = V.y + V.h / 2;
    const FW = 2 * Math.max(cx, W - cx), FH = 2 * Math.max(cy, Hh - cy);
    camera.aspect = FW / FH; camera.setViewOffset(FW, FH, FW / 2 - cx, FH / 2 - cy, W, Hh);
  }

  // ---------- 경로 위치 ----------
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), tmp = new THREE.Vector3();
  const routeAt = (r: number, out: THREE.Vector3) => {
    const f = clamp(r, 0, 1) * (NR - 1), i = Math.min(NR - 2, Math.floor(f));
    return out.lerpVectors(route[i], route[i + 1], f - i);
  };
  const groundAt = (r: number, out: THREE.Vector3) => { const f = clamp(r, 0, 1) * (NR - 1), i = Math.min(NR - 2, Math.floor(f)); return out.lerpVectors(ground[i], ground[i + 1], f - i); };
  const distAt = (r: number) => { const f = clamp(r, 0, 1) * (NR - 1), i = Math.min(NR - 2, Math.floor(f)); return lerp(cum[i], cum[i + 1], f - i); };

  type Cam = { t: THREE.Vector3; az: number; el: number; d: number; fov: number };
  const mixCam = (a: Cam, b: Cam, k: number): Cam => ({ t: new THREE.Vector3().lerpVectors(a.t, b.t, k), az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), k)), fov: lerp(a.fov, b.fov, k) });
  function applyCam(c: Cam) {
    const ce = Math.cos(c.el);
    camera.position.set(c.t.x + c.d * ce * Math.sin(c.az), c.t.y + c.d * Math.sin(c.el), c.t.z + c.d * ce * Math.cos(c.az));
    camera.fov = c.fov; camera.up.set(0, 1, 0); camera.lookAt(c.t); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    sky.position.copy(camera.position); stars.position.copy(camera.position);
  }
  // 점들을 시각화 영역에 담는 대상점·거리
  const fit = (pts: { x: number; z: number }[], k: number) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ext = Math.max(x1 - x0, z1 - z0, 2500);
    const aspect = Math.max(0.6, V.w / V.h);
    return { t: new THREE.Vector3(cx, groundY(cx, cz), cz), d: (ext * k * 1.25 * (Hh / V.h)) / (2 * Math.tan(17 * DEG)) / Math.min(1.35, aspect) * 1.1 };
  };
  const proj = (p: THREE.Vector3) => { tmp.copy(p).project(camera); return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * Hh, tmp.z] as const; };

  // ---------- 2D 도우미 ----------
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const hms = (min: number, sec = true) => { const s = Math.max(0, Math.floor(min * 60)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; const p = (n: number) => String(n).padStart(2, '0'); return sec ? `${p(h)}:${p(m)}:${p(ss)}` : `${p(h)}:${p(m)}`; };
  const squiggle = (x: number, y: number, w: number, a: number, seed: number) => { g.strokeStyle = alpha(FG, 0.3 * a); g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 36; i++) { const t = i / 36, xx = x + t * w, yy = y + Math.sin(t * 20 + seed) * 1.5 + Math.sin(t * 8 + seed * 2) * 0.8; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); };

  // 비트 진행 → 앱 상태
  const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);
  function flightMin(pos: number) {
    const p = [0, P(pos, 1), P(pos, 2), P(pos, 3), P(pos, 4), P(pos, 5), P(pos, 6), P(pos, 7)];
    if (pos <= 0) return 0;
    let t = 3 * sm(T_START, 1, p[1]);
    t += 3 * p[2]; t += 28 * p[3]; t += 24 * p[4]; t += 38 * p[5]; t += 12 * p[6]; t += 13 * p[7];
    return Math.min(t, T_END);
  }
  type App = { status: string; col: string; total: number; maint: number; day: number; night: number; instr: number; instrOn: boolean; next: string; where: string; press: number };

  // ---------- 렌더 ----------
  let restT0 = -1, lastPos = -1;
  function render(pos: number, time: number, ptr: Ptr) {
    if (!heli || !hgrid) return;
    const p1 = P(pos, 1), p2 = P(pos, 2), p3 = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5), p6 = P(pos, 6), p7 = P(pos, 7), p8 = P(pos, 8);
    // 멈춘 비트에서 엔진이 돌면 초가 흐른다(대기 루프)
    if (pos !== lastPos) { restT0 = time; lastPos = pos; }
    const running = pos >= 1 && pos <= 6 && Number.isInteger(pos);
    const tick = running ? (time - restT0) / 60 : 0;

    // 경로 진행 r
    const r = p3 * cps[2].r + p4 * (cps[3].r - cps[2].r) + p5 * (0.86 - cps[3].r) + p6 * (0.93 - 0.86) + sm(0, 0.72, p7) * (1 - 0.93);
    // 헬기 위치
    const H = vA;
    if (pos < 3) { H.copy(pad1); H.y += 40 * eio(p2) + (pos >= 1 ? Math.sin(time * 9) * 0.02 * p1 : 0); }
    else routeAt(r, H);
    if (p7 > 0) { const ld = sm(0.5, 0.86, p7); H.y = lerp(H.y, pad2.y, ld); }
    heli.position.copy(H);
    // 기수 방향
    if (pos >= 2.6) { routeAt(clamp(r + 0.004, 0, 1), vB); const dx = vB.x - H.x, dz = vB.z - H.z; if (dx * dx + dz * dz > 1) heli.rotation.y = Math.atan2(dx, dz); }
    else { routeAt(0.03, vB); const yr = Math.atan2(vB.x - pad1.x, vB.z - pad1.z); heli.rotation.y = lerp(0.35, yr, eio(sm(0.3, 1, p2))); }
    const moving = pos > 2.5 && p7 < 0.62 ? 1 : 0;
    heli.rotation.x = 0.07 * moving + 0.03 * sm(0.4, 1, p2) * (1 - sm(0, 0.5, p3));
    // 로터: 1b 에서 돌기 시작 → 5a 착륙 뒤 느려짐
    const rpm = sm(T_START, 0.9, p1) * (1 - sm(0.82, 1, p7) * 0.88);
    const ang = time * 38 * rpm + p1 * 6 + pos * 2;
    if (rotorM) rotorM.rotation.y = ang;
    if (rotorT) rotorT.rotation.x = ang * 2.3;
    if (blurM) (blurM.material as THREE.MeshBasicMaterial).opacity = sm(0.45, 1, rpm) * 0.34;
    if (blurT) (blurT.material as THREE.MeshBasicMaterial).opacity = sm(0.45, 1, rpm) * 0.32;
    rotorM?.children.forEach(ch => { if (ch !== blurM) ch.visible = rpm < 0.85; });

    // 시간대: 아침 → 한낮 → 노을 → 밤
    let sunEl = 9, sunAz = 105;
    sunEl = lerp(sunEl, 34, p3); sunAz = lerp(sunAz, 150, p3);
    sunEl = lerp(sunEl, 48, p4); sunAz = lerp(sunAz, 185, p4);
    sunEl = lerp(sunEl, -4.6, p5); sunAz = lerp(sunAz, 266, p5);
    sunEl = lerp(sunEl, -12, p6); sunEl = lerp(sunEl, -14, p7);
    const sunDir = new THREE.Vector3(Math.cos(sunEl * DEG) * Math.sin(sunAz * DEG), Math.sin(sunEl * DEG), -Math.cos(sunEl * DEG) * Math.cos(sunAz * DEG));
    const day = sm(-4, 12, sunEl), set = sm(-12, -1, sunEl) * (1 - sm(4, 22, sunEl)), night = 1 - sm(-8, 2, sunEl);
    skyU.uSun.value.copy(sunDir); skyU.uDay.value = day; skyU.uSet.value = set;
    sunL.position.copy(heli.position).addScaledVector(sunDir, 20000); sunL.target.position.copy(heli.position);
    sunL.color.setRGB(lerp(1, 1, day), lerp(0.62, 0.96, day), lerp(0.4, 0.9, day));
    sunL.intensity = lerp(0, 2.6, sm(-3, 6, sunEl)) + night * 0.75;
    if (night > 0.5) { sunL.position.copy(heli.position).add(new THREE.Vector3(-0.4, 0.8, 0.45).multiplyScalar(20000)); sunL.color.setRGB(0.55, 0.65, 0.95); }
    hemi.intensity = lerp(0.36, 0.95, day) + set * 0.3;
    hemi.color.setRGB(lerp(0.32, 0.74, day) + set * 0.3, lerp(0.38, 0.83, day) + set * 0.1, lerp(0.6, 0.93, day));
    hemi.groundColor.setRGB(lerp(0.05, 0.23, day), lerp(0.06, 0.23, day), lerp(0.1, 0.18, day));
    fog.color.setRGB(lerp(0.05, 0.66, day) + set * 0.42, lerp(0.08, 0.76, day) + set * 0.18, lerp(0.14, 0.88, day) + set * 0.05);
    renderer.toneMappingExposure = lerp(1.25, 1.05, day);
    fog.density = lerp(0.000034, 0.000058, night);
    (stars.material as THREE.PointsMaterial).opacity = night * 0.9;
    if (villages) (villages.material as THREE.PointsMaterial).opacity = night * (0.85 + 0.1 * Math.sin(time * 2));
    padLights.forEach((s, i) => { (s.material as THREE.SpriteMaterial).opacity = (0.15 + 0.85 * night) * (0.85 + 0.15 * Math.sin(time * 3 + i)); });
    navLights.forEach((s, i) => { (s.material as THREE.SpriteMaterial).opacity = i === 2 ? (Math.sin(time * 6) > 0.6 ? 1 : 0.1) * (pos >= 1 ? 1 : 0.2) : 0.35 + 0.65 * night; s.scale.setScalar(lerp(0.7, 1.3, night) * (i === 2 ? 0.8 : 1)); });
    if (blob) {
      const gy0 = pos < 5 ? pad1.y : p7 > 0 ? pad2.y : groundY(heli.position.x, heli.position.z), alt = heli.position.y - gy0;
      blob.position.set(heli.position.x, gy0 + 0.05, heli.position.z); blob.rotation.z = -heli.rotation.y;
      (blob.material as THREE.MeshBasicMaterial).opacity = clamp(1 - alt / 45, 0, 1) * (1 - night * 0.5); blob.visible = alt < 50;
    }
    if (flood) flood.intensity = night * 900 * (1 - sm(0.9, 1, P(pos, 8)));
    if (sock) { sock.rotation.y = 0.6 + Math.sin(time * 0.7) * 0.25; sock.rotation.z = -0.1 - 0.12 * (0.5 + 0.5 * Math.sin(time * 1.9)); }

    // 카메라
    const dock = sm(0, 0.5, p3) * (1 - sm(0.2, 0.7, p7));
    frame(dock);
    const hc = heli.position.clone().add(new THREE.Vector3(0, 1.8, 0));
    const C0: Cam = { t: pad1.clone().add(new THREE.Vector3(0, 1.6, 0)), az: -0.37, el: 0.2, d: 30, fov: 38 };
    const C1: Cam = { t: pad1.clone().add(new THREE.Vector3(0, 2.2, 0)), az: -0.15, el: 0.34, d: 25, fov: 38 };
    const C2: Cam = { t: hc, az: 0.25, el: -0.36, d: 46, fov: 42 };
    const C3: Cam = { ...fit([cps[0], cps[1], cps[2]], 1.15), az: 2.55, el: 0.82, fov: 34 };
    const C4: Cam = { ...fit([cps[0], cps[1], cps[2], cps[3]], 1.05), az: 2.4, el: 0.78, fov: 34 };
    const g5 = new THREE.Vector3(); routeAt(0.8, g5); g5.y = groundY(g5.x, g5.z);
    const C5: Cam = { t: g5, az: 1.35, el: 0.33, d: 9500, fov: 36 };
    const g6 = heli.position.clone(); g6.y = groundY(g6.x, g6.z);
    const C6: Cam = { ...fit([{ x: g6.x, z: g6.z }, ...POIS.slice(1)], 1.0), az: -1.95, el: 0.86, fov: 36 };
    const C7: Cam = { t: hc, az: 1.9, el: 0.14, d: 36, fov: 38 };
    let c = C0;
    if (p1 > 0) c = mixCam(c, C1, eio(p1));
    if (p2 > 0) c = mixCam(c, C2, eio(p2));
    if (p3 > 0) c = mixCam(c, C3, eio(p3));
    if (p4 > 0) c = mixCam(c, C4, eio(p4));
    if (p5 > 0) c = mixCam(c, C5, eio(p5));
    if (p6 > 0) c = mixCam(c, C6, eio(p6));
    if (p7 > 0) c = mixCam(c, C7, eio(sm(0, 0.85, p7)));
    if (pos < 3 && ptr.on) c.az += (ptr.x / W - 0.5) * 0.12;
    if (pos >= 3 && pos < 7 && pos === Math.floor(pos)) c.az += Math.sin(time * 0.15) * 0.015;   // 높은 시점 대기: 아주 느린 선회
    if (mobile && c.d < 400) c.d *= 1.55;   // 좁은 화면: 가까운 장면은 한 걸음 물러선다
    applyCam(c);

    // 궤적 드러내기
    const shown = pos < 3 ? 0 : r;
    const cnt = Math.floor(shown * SEGS);
    for (const l of [trackGlow!, trackCore!]) { (l.geometry as LineGeometry).instanceCount = cnt; l.visible = cnt > 0 && p8 < 1; (l.material as LineMaterial).opacity = (l === trackGlow ? 0.3 : 1) * (1 - sm(0, 0.5, p8)); }
    // 멀리서는 헬기 모델 대신 표시
    const camD = camera.position.distanceTo(heli.position);
    heli.visible = camD < 3000;

    renderer.render(scene, camera);

    // ---------- 덧그림 ----------
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, Hh);
    if (!mobile) { const gr = g.createLinearGradient(0, 0, V.x, 0); gr.addColorStop(0, alpha(BGC, 0.94)); gr.addColorStop(0.62, alpha(BGC, 0.66)); gr.addColorStop(1, alpha(BGC, 0)); g.fillStyle = gr; g.fillRect(0, 0, V.x, Hh); }
    else { const gr = g.createLinearGradient(0, Hh * 0.55, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(0.35, alpha(BGC, 0.92)); gr.addColorStop(1, alpha(BGC, 1)); g.fillStyle = gr; g.fillRect(0, Hh * 0.55, W, Hh * 0.45); }
    { const gr = g.createLinearGradient(0, Hh - 120, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(1, alpha(BGC, 0.8)); g.fillStyle = gr; g.fillRect(0, Hh - 120, W, 120); }
    const fs = mobile ? 10 : 12;

    // 앱 상태
    const tot = flightMin(pos) + tick;
    const app: App = { status: '대기', col: MUTED, total: tot, maint: clamp(tot, T_LIFT, T_LAND) - T_LIFT, day: Math.min(tot, T_SUNSET), night: Math.max(0, tot - T_SUNSET), instr: clamp(tot, T_INSTR_ON, T_INSTR_OFF) - T_INSTR_ON, instrOn: tot > T_INSTR_ON && tot < T_INSTR_OFF, next: '시동', where: cps[0].name, press: 0 };
    if (p1 >= T_START) { app.status = '시동'; app.col = AMBER; app.next = '이륙'; }
    if (p2 >= 0.22) { app.status = '비행 중'; app.col = TEALC; app.next = '착륙'; }
    if (p7 >= 0.7) { app.status = '착륙'; app.col = AMBER; app.next = '시동종료'; }
    if (p7 >= 0.82) { app.status = '시동종료'; app.col = MUTED; app.next = '시동'; }
    app.press = Math.max(1 - Math.abs(p1 - T_START) / 0.06, 1 - Math.abs(p2 - 0.22) / 0.06, 1 - Math.abs(p7 - 0.7) / 0.05, 1 - Math.abs(p7 - 0.82) / 0.05, 0);
    for (let i = cps.length - 1; i >= 0; i--) if (pos >= 3 && r >= cps[i].r - 0.002) { app.where = cps[i].name; break; }
    if (p7 >= 0.6) app.where = cps[4].name;

    // FL-2~4: 체크포인트 핀 + 지명 칩
    const pinA = sm(0, 0.25, p3) * (1 - sm(0, 0.4, p8));
    if (pinA > 0.01) cps.forEach((cp, i) => {
      if (r < cp.r - 0.03) return;
      const born = sm(cp.r - 0.03, cp.r, r);
      const gpt = new THREE.Vector3(cp.x, groundY(cp.x, cp.z) + 30, cp.z), [sx, sy, sz] = proj(gpt);
      if (sz > 1 || sx < V.x - 40 || sx > W) return;
      const a = pinA * born * (p6 > 0 ? (i === 0 || i === 4 ? 1 - sm(0, 0.4, p6) : 1 - 0.55 * sm(0, 0.5, p6)) * (p7 > 0 && i === 4 ? 0 : 1) : 1), hgt = 26 * eout(born);
      if (a < 0.01) return;
      g.globalAlpha = a;
      g.strokeStyle = FG; g.lineWidth = 1.4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - hgt); g.stroke();
      g.fillStyle = SKYC; g.beginPath(); g.arc(sx, sy - hgt, 4.5, 0, TAU); g.fill(); g.strokeStyle = BGC; g.lineWidth = 1.5; g.stroke();
      g.font = SANS(fs, 700); const t1 = cp.name, t2 = `${Math.round(cp.elev).toLocaleString('ko-KR')} m`;
      g.font = SANS(fs, 700); const w1 = g.measureText(t1).width; g.font = MONO(fs - 1, 500); const w2 = g.measureText(t2).width;
      const cw = w1 + w2 + 26, chx = sx + 9, chy = sy - hgt - 11;
      g.fillStyle = 'rgba(12,16,22,.86)'; rr(chx, chy, cw, 22, 11); g.fill(); g.strokeStyle = alpha(SKYC, 0.5); g.lineWidth = 1; g.stroke();
      g.fillStyle = FG; g.font = SANS(fs, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t1, chx + 10, chy + 11.5);
      g.fillStyle = MUTED; g.font = MONO(fs - 1, 500); g.fillText(t2, chx + 16 + w1, chy + 11.5);
      g.globalAlpha = 1;
    });
    // 멀리서 본 헬기 표시
    const iconA = sm(0.25, 0.6, p3) * (1 - sm(0.3, 0.75, p7));
    if (iconA > 0.01) {
      const [sx, sy, sz] = proj(heli.position);
      if (sz < 1) {
        const hd = heli.rotation.y; routeAt(clamp(r + 0.01, 0, 1), vB); const [qx, qy] = proj(vB); const a = Math.atan2(qy - sy, qx - sx);
        g.globalAlpha = iconA;
        const pul = (time * 0.8) % 1; g.strokeStyle = alpha(SKYC, 0.6 * (1 - pul)); g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, 8 + pul * 16, 0, TAU); g.stroke();
        g.fillStyle = 'rgba(12,16,22,.9)'; g.beginPath(); g.arc(sx, sy, 10, 0, TAU); g.fill(); g.strokeStyle = FG; g.lineWidth = 1.6; g.stroke();
        g.save(); g.translate(sx, sy); g.rotate(a); g.fillStyle = FG; g.beginPath(); g.moveTo(7, 0); g.lineTo(-4.5, -4.5); g.lineTo(-2, 0); g.lineTo(-4.5, 4.5); g.closePath(); g.fill(); g.restore();
        g.globalAlpha = 1; void hd;
      }
    }
    // FL-2: 구간·전체 거리
    const dA = sm(0.3, 0.7, p3) * (1 - sm(0, 0.4, p5));
    if (dA > 0.01) {
      const rr0 = r - 0.004, segStart = rr0 >= cps[3].r ? cps[3].r : rr0 >= cps[2].r ? cps[2].r : rr0 >= cps[1].r ? cps[1].r : 0;
      const segKm = (distAt(r) - distAt(segStart)) / 1000, totKm = distAt(r) / 1000;
      const x = V.x + 6, y = V.y - (mobile ? 4 : 12);
      g.globalAlpha = dA; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillStyle = MUTED; g.font = SANS(fs, 500); g.fillText('구간', x, y); let w = g.measureText('구간').width + 8;
      g.fillStyle = FG; g.font = MONO(fs + 3, 600); const t1 = `${segKm.toFixed(1)} km`; g.fillText(t1, x + w, y); w += g.measureText(t1).width + 22;
      g.fillStyle = MUTED; g.font = SANS(fs, 500); g.fillText('전체', x + w, y); w += g.measureText('전체').width + 8;
      g.fillStyle = SKYC; g.font = MONO(fs + 3, 600); g.fillText(`${totKm.toFixed(1)} km`, x + w, y);
      g.globalAlpha = 1;
    }
    // FL-3: 누적 막대(주간 → 일몰 기준 통과 → 야간) + 계기 줄
    const bA = sm(0, 0.18, p5) * (1 - sm(0.1, 0.5, p6));
    if (bA > 0.01) barNight(bA, tot, sunEl, time);
    // FL-4: 주변 지점 + 방향·거리 안내선
    const nA = sm(0.15, 0.7, p6) * (1 - sm(0, 0.45, p7));
    if (nA > 0.01) nearby(nA, time);
    // 휴대폰·워치
    const phA = 1 - sm(0, 0.35, p8);
    if (phA > 0.01) phone(app, dock, phA, pos, time, p7);
    // 크레딧(지형이 보일 때)
    const crA = sm(0.4, 1, p3) * (1 - sm(0, 0.6, p7));
    if (crA > 0.01) { g.globalAlpha = crA * 0.7; g.fillStyle = MUTED; g.font = SANS(mobile ? 8 : 10, 500); g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText('지형 고도: Copernicus WorldDEM-30 가공 · © DLR e.V., Airbus DS · EU·ESA 제공', V.x + V.w, V.y + V.h + (mobile ? 14 : 22)); g.globalAlpha = 1; }
    // FL-5b: 보관함·통계
    if (p8 > 0) archive(p8, time);
  }

  // FL-3 누적 막대
  function barNight(a: number, tot: number, sunEl: number, time: number) {
    const bw = mobile ? V.w - 24 : Math.min(V.w * 0.62, 560), bx = mobile ? V.x + 12 : V.x + 6, by = mobile ? V.y + V.h + 54 : V.y + V.h - 46, bh = mobile ? 8 : 10;
    const full = T_END, f = (m: number) => bx + (bw * clamp(m, 0, full)) / full;
    g.globalAlpha = a;
    g.fillStyle = 'rgba(12,16,22,.78)'; rr(bx - 12, by - (mobile ? 40 : 52), bw + 24, (mobile ? 72 : 96), 12); g.fill();
    g.fillStyle = alpha(LINE, 1); rr(bx, by, bw, bh, bh / 2); g.fill();
    // 주간
    g.save(); rr(bx, by, bw, bh, bh / 2); g.clip();
    g.fillStyle = DAYC; g.fillRect(bx, by, f(Math.min(tot, T_SUNSET)) - bx, bh);
    if (tot > T_SUNSET) { g.fillStyle = NIGHTC; g.fillRect(f(T_SUNSET), by, f(tot) - f(T_SUNSET), bh); }
    g.restore();
    // 경계 빛: 일몰 기준을 넘는 순간 번진다
    const glow = tot > T_SUNSET ? Math.exp(-(tot - T_SUNSET) / 4) : 0;
    if (glow > 0.02) { const gx = f(T_SUNSET), gr = g.createRadialGradient(gx, by + bh / 2, 0, gx, by + bh / 2, 46); gr.addColorStop(0, `rgba(255,236,190,${0.9 * glow})`); gr.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = gr; g.fillRect(gx - 46, by - 40, 92, 90); }
    // 앞끝
    const hx = f(tot); g.fillStyle = tot > T_SUNSET ? '#9fb4ff' : '#fff1c4'; g.beginPath(); g.arc(hx, by + bh / 2, bh * 0.75, 0, TAU); g.fill();
    // 계기 줄(막대 위)
    if (tot > T_INSTR_ON) { g.strokeStyle = INSTRC; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(f(T_INSTR_ON), by - 7); g.lineTo(f(Math.min(tot, T_INSTR_OFF)), by - 7); g.stroke(); g.lineCap = 'butt'; }
    // 일몰 기준 눈금
    const sx = f(T_SUNSET); { const lg = g.createLinearGradient(0, by - 16, 0, by + bh + 6); lg.addColorStop(0, alpha(FG, 0)); lg.addColorStop(0.35, alpha(FG, 0.6)); lg.addColorStop(1, alpha(FG, 0.15)); g.fillStyle = lg; g.fillRect(sx - 0.75, by - 16, 1.5, bh + 22); }
    const fs = mobile ? 9 : 11;
    g.font = SANS(fs, 500); g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.fillStyle = MUTED; g.fillText('일몰 기준', sx, by - 20);
    // 범례 + 태양 고도
    g.textAlign = 'left'; g.textBaseline = 'middle'; let lx = bx; const ly = by + bh + (mobile ? 12 : 16);
    for (const [lab, col] of [['주간', DAYC], ['야간', NIGHTC], ['계기', INSTRC]] as const) { g.fillStyle = col; rr(lx, ly - 4, 10, 8, 2); g.fill(); g.fillStyle = FG; g.font = SANS(fs, 600); g.fillText(lab, lx + 14, ly); lx += g.measureText(lab).width + 30; }
    g.textAlign = 'right'; g.fillStyle = MUTED; g.font = SANS(fs, 500); g.fillText('태양 고도', bx + bw - (mobile ? 46 : 60), ly);
    g.fillStyle = sunEl < -0.833 ? '#9fb4ff' : DAYC; g.font = MONO(fs + 1, 700); g.fillText(`${sunEl >= 0 ? '+' : '−'}${Math.abs(sunEl).toFixed(1)}°`, bx + bw, ly);
    g.globalAlpha = 1; void time;
  }

  // FL-4 주변 지점
  function nearby(a: number, time: number) {
    const fs = mobile ? 9 : 11, sel = POIS[2];
    const [hx, hy, hz] = proj(heli!.position);
    // 안내선(현재 위치 → 착륙장 H2)
    const sp = new THREE.Vector3(sel.x, yOf(sel.elev) + 30, sel.z), [tx, ty, tz] = proj(sp);
    if (hz < 1 && tz < 1) {
      const k = eout(clamp(a * 1.3, 0, 1));
      // 안내선: 옅은 실선 + 따라 흐르는 빛(점선 대신)
      const ex = lerp(hx, tx, k), ey = lerp(hy, ty, k);
      g.globalAlpha = a * 0.35; g.strokeStyle = SKYC; g.lineWidth = 1.2; g.beginPath(); g.moveTo(hx, hy); g.lineTo(ex, ey); g.stroke();
      for (let n = 0; n < 3; n++) { const u = ((time * 0.45 + n / 3) % 1) * k, px = lerp(hx, tx, u), py = lerp(hy, ty, u); const gr = g.createRadialGradient(px, py, 0, px, py, 7); gr.addColorStop(0, SKYC); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a * Math.min(1, u * 8); g.fillStyle = gr; g.fillRect(px - 7, py - 7, 14, 14); }
      g.globalAlpha = a;
      const brg = (Math.atan2(sel.x - heli!.position.x, -(sel.z - heli!.position.z)) / DEG + 360) % 360, km = Math.hypot(sel.x - heli!.position.x, sel.z - heli!.position.z) / 1000;
      const mx = lerp(hx, tx, 0.5), my = lerp(hy, ty, 0.5);
      g.font = MONO(fs + 2, 700); const t = `${String(Math.round(brg)).padStart(3, '0')}° · ${km.toFixed(1)} km`, tw = g.measureText(t).width;
      g.fillStyle = 'rgba(12,16,22,.9)'; rr(mx - tw / 2 - 10, my - 13, tw + 20, 26, 13); g.fill(); g.strokeStyle = SKYC; g.lineWidth = 1; g.stroke();
      g.fillStyle = FG; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, mx, my + 0.5);
    }
    POIS.forEach((p, i) => {
      const [sx, sy, sz] = proj(new THREE.Vector3(p.x, yOf(p.elev) + 30, p.z));
      if (sz > 1 || sx < V.x - 20 || sx > W - 10 || sy < 0 || sy > Hh) return;
      const k = eout(sm(i * 0.08, 0.5 + i * 0.08, a)); if (k < 0.01) return;
      g.globalAlpha = a * k; const R = (mobile ? 10 : 13) * k, on = p === sel;
      g.fillStyle = 'rgba(12,16,22,.92)'; g.beginPath(); g.arc(sx, sy, R, 0, TAU); g.fill(); g.strokeStyle = on ? SKYC : FG; g.lineWidth = on ? 2.4 : 1.4; g.stroke();
      g.fillStyle = FG; g.strokeStyle = FG;
      if (p.kind === 'H') { g.font = SANS(R * 1.1, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', sx, sy + 0.5); }
      else if (p.kind === 'R') { g.save(); g.translate(sx, sy); g.rotate(-0.6); g.fillRect(-R * 0.72, -R * 0.2, R * 1.44, R * 0.4); g.fillStyle = BGC; for (let q = -2; q <= 2; q++) g.fillRect(q * R * 0.26 - 1, -1, R * 0.14, 2); g.restore(); }
      else { g.beginPath(); g.moveTo(sx, sy - R * 0.55); g.lineTo(sx + R * 0.6, sy + R * 0.45); g.lineTo(sx - R * 0.6, sy + R * 0.45); g.closePath(); g.fill(); }
      g.font = SANS(fs, 700); g.textAlign = 'left'; g.textBaseline = 'middle';
      const w1 = g.measureText(p.name).width; g.font = (p.kind === 'M' ? MONO(fs - 1, 600) : SANS(fs - 1, 500)); const w2 = g.measureText(p.chip).width;
      const cx = sx + R + 6, cy = sy - 11, cw = w1 + w2 + 26;
      g.fillStyle = 'rgba(12,16,22,.86)'; rr(cx, cy, cw, 22, 11); g.fill(); g.strokeStyle = alpha(on ? SKYC : FG, 0.35); g.lineWidth = 1; g.stroke();
      g.fillStyle = FG; g.font = SANS(fs, 700); g.fillText(p.name, cx + 10, cy + 11.5);
      g.fillStyle = p.kind === 'R' ? '#8fe0b4' : MUTED; g.font = (p.kind === 'M' ? MONO(fs - 1, 600) : SANS(fs - 1, 500)); g.fillText(p.chip, cx + 16 + w1, cy + 11.5);
      g.globalAlpha = 1;
    });
  }

  // 휴대폰(기록 화면) + 워치
  function phone(app: App, dock: number, a: number, pos: number, time: number, p7: number) {
    const sc = lerp(1, mobile ? 0.82 : 0.62, dock);
    const w = PH.w * sc, h = PH.h * sc;
    const x = lerp(PH.x, V.x + V.w - w - 4, dock), y = lerp(PH.y, V.y + V.h - h - (mobile ? 0 : 4), dock);
    g.globalAlpha = a;
    // 그림자 + 몸체
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 34; g.shadowOffsetY = 14;
    g.fillStyle = '#05070a'; rr(x, y, w, h, w * 0.16); g.fill(); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.2; rr(x, y, w, h, w * 0.16); g.stroke();
    const m = w * 0.05, sx = x + m, sy = y + m, sw = w - 2 * m, sh = h - 2 * m, u = sw / 100;   // 화면 좌표 단위 u
    g.save(); rr(sx, sy, sw, sh, w * 0.12); g.clip();
    g.fillStyle = '#0d131a'; g.fillRect(sx, sy, sw, sh);
    g.fillStyle = '#05070a'; rr(sx + sw / 2 - 9 * u, sy + 2.4 * u, 18 * u, 4.4 * u, 2.2 * u); g.fill();   // 카메라 홀
    const tx = sx + 7 * u;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = MUTED; g.font = SANS(5.4 * u, 500); g.fillText('10.10 (토)', tx, sy + 15 * u);
    g.textAlign = 'right'; g.fillText('기록', sx + sw - 7 * u, sy + 15 * u); g.textAlign = 'left';
    // 위치 줄
    g.fillStyle = FG; g.font = SANS(6 * u, 600); g.fillText(app.where, tx + 6 * u, sy + 25 * u);
    g.fillStyle = SKYC; g.beginPath(); g.arc(tx + 2 * u, sy + 23 * u, 1.6 * u, 0, TAU); g.fill();
    // 상태 알약
    g.font = SANS(6.4 * u, 700); const stw = g.measureText(app.status).width + 14 * u;
    g.fillStyle = alpha(app.col, 0.16); rr(tx, sy + 31 * u, stw, 11 * u, 5.5 * u); g.fill(); g.strokeStyle = alpha(app.col, 0.7); g.lineWidth = 1; g.stroke();
    g.fillStyle = app.col; g.beginPath(); g.arc(tx + 5 * u, sy + 36.5 * u, 1.7 * u, 0, TAU); g.fill();
    g.fillText(app.status, tx + 8.5 * u, sy + 39 * u);
    // 전체 비행시간
    g.fillStyle = MUTED; g.font = SANS(5.4 * u, 500); g.fillText('전체 비행시간', tx, sy + 54 * u);
    g.fillStyle = FG; g.font = MONO(15.5 * u, 600); g.fillText(hms(app.total), tx - 0.5 * u, sy + 70 * u);
    // 2×2 타이머
    const cells: [string, number, string, boolean][] = [['정비', app.maint, TEALC, app.status === '비행 중'], ['계기', app.instr, INSTRC, app.instrOn], ['주간', app.day, DAYC, app.total > 0 && app.total < T_SUNSET && app.status !== '시동종료'], ['야간', app.night, NIGHTC, app.total > T_SUNSET && app.status !== '시동종료']];
    cells.forEach(([lab, v, col, live], i) => {
      const cx = tx + (i % 2) * 44 * u, cy = sy + 80 * u + Math.floor(i / 2) * 25 * u;
      g.fillStyle = live ? alpha(col, 0.12) : 'rgba(255,255,255,.03)'; rr(cx, cy, 42 * u, 22 * u, 4 * u); g.fill();
      if (live) { g.strokeStyle = alpha(col, 0.55); g.lineWidth = 1; g.stroke(); }
      g.fillStyle = col; rr(cx + 4 * u, cy + 5 * u, 2 * u, 4.5 * u, 1 * u); g.fill();
      g.fillStyle = MUTED; g.font = SANS(5 * u, 500); g.fillText(lab, cx + 8 * u, cy + 9.4 * u);
      g.fillStyle = v > 0 ? FG : alpha(FG, 0.45); g.font = MONO(8.4 * u, 600); g.fillText(hms(v, false), cx + 4 * u, cy + 18.6 * u);
    });
    // 오늘 타임라인(작게): 주간·야간 비율
    const ly = sy + 136 * u;
    g.fillStyle = MUTED; g.font = SANS(5 * u, 500); g.fillText('이번 회차', tx, ly);
    const lw = sw - 14 * u; g.fillStyle = 'rgba(255,255,255,.06)'; rr(tx, ly + 3 * u, lw, 3 * u, 1.5 * u); g.fill();
    const fr = (mm: number) => (lw * clamp(mm, 0, T_END)) / T_END;
    g.fillStyle = DAYC; rr(tx, ly + 3 * u, Math.max(0.1, fr(app.day)), 3 * u, 1.5 * u); g.fill();
    if (app.night > 0) { g.fillStyle = NIGHTC; g.fillRect(tx + fr(T_SUNSET), ly + 3 * u, fr(app.total) - fr(T_SUNSET), 3 * u); }
    // 아래 버튼: 다음 동작 + 체크포인트
    const byy = sy + sh - 30 * u, bw2 = sw - 14 * u;
    const nextCol = app.next === '시동종료' ? '#e2574c' : app.next === '착륙' ? AMBER : app.next === '이륙' ? TEALC : SKYC;
    g.fillStyle = alpha(nextCol, 0.9); rr(tx, byy, bw2 * 0.62, 18 * u, 9 * u); g.fill();
    g.fillStyle = '#0b0f14'; g.font = SANS(7 * u, 800); g.textAlign = 'center'; g.fillText(app.next, tx + bw2 * 0.31, byy + 11.6 * u);
    g.fillStyle = 'rgba(255,255,255,.07)'; rr(tx + bw2 * 0.66, byy, bw2 * 0.34, 18 * u, 9 * u); g.fill();
    g.fillStyle = FG; g.font = SANS(5.4 * u, 600); g.fillText('체크포인트', tx + bw2 * 0.83, byy + 11 * u);
    // 누른 순간 물결
    if (app.press > 0) { const pr = 1 - app.press; g.strokeStyle = `rgba(255,255,255,${0.7 * app.press})`; g.lineWidth = 2; g.beginPath(); g.arc(tx + bw2 * 0.31, byy + 9 * u, 6 * u + pr * 26 * u, 0, TAU); g.stroke(); }
    // 체크포인트 알림(이륙 직후)
    const toast = sm(0.45, 0.6, P(pos, 2)) * (1 - sm(0.1, 0.35, P(pos, 3)));
    if (toast > 0.01) { g.globalAlpha = a * toast; g.fillStyle = 'rgba(30,40,52,.97)'; rr(tx, sy + 4 * u + (1 - toast) * -8 * u, sw - 14 * u, 12 * u, 6 * u); g.fill(); g.fillStyle = FG; g.font = SANS(5.2 * u, 700); g.textAlign = 'left'; g.fillText(`체크포인트 1 · ${cps[0].name}`, tx + 5 * u, sy + 11.8 * u + (1 - toast) * -8 * u); g.globalAlpha = a; }
    // 회차 저장 카드: 뒤집혀 보관함으로
    const sv = sm(0.84, 1, p7);
    if (sv > 0) {
      const flip = Math.cos(Math.min(1, sv * 1.6) * Math.PI), fly = sm(0.55, 1, sv);
      const cw = (sw - 14 * u) * lerp(1, 0.18, fly), ch = 46 * u * lerp(1, 0.18, fly);
      const cx = lerp(tx, sx + sw - 16 * u, fly), cy = lerp(sy + 50 * u, sy + sh - 6 * u, fly);
      g.globalAlpha = a * (1 - sm(0.85, 1, sv) * 0.9);
      g.save(); g.translate(cx + cw / 2, cy + ch / 2); g.scale(Math.max(0.04, Math.abs(flip)), 1);
      g.fillStyle = flip > 0 ? '#16202b' : '#1e2c3a'; rr(-cw / 2, -ch / 2, cw, ch, 5 * u); g.fill(); g.strokeStyle = alpha(SKYC, 0.6); g.lineWidth = 1; g.stroke();
      if (fly < 0.3) {
        g.fillStyle = FG; g.font = SANS(6.4 * u, 800); g.textAlign = 'left'; g.fillText(flip > 0 ? '회차 저장' : '보관함에 저장됨', -cw / 2 + 5 * u, -ch / 2 + 11 * u);
        g.fillStyle = MUTED; g.font = MONO(5.6 * u, 600); g.fillText(hms(T_END, false), -cw / 2 + 5 * u, -ch / 2 + 22 * u);
        g.fillStyle = DAYC; g.fillRect(-cw / 2 + 5 * u, -ch / 2 + 28 * u, (cw - 10 * u) * (T_SUNSET / T_END), 3 * u); g.fillStyle = NIGHTC; g.fillRect(-cw / 2 + 5 * u + (cw - 10 * u) * (T_SUNSET / T_END), -ch / 2 + 28 * u, (cw - 10 * u) * (1 - T_SUNSET / T_END), 3 * u);
      }
      g.restore(); g.globalAlpha = a;
    }
    // 아래 탭 표시줄
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(sx, sy + sh - 8 * u, sw, 8 * u);
    const tabs = ['계획', '기록', '보관함', '자격']; tabs.forEach((t, i) => { const on = i === 1 || (i === 2 && sv > 0.7); g.fillStyle = on ? FG : alpha(MUTED, 0.8); g.font = SANS(4.4 * u, on ? 700 : 500); g.textAlign = 'center'; g.fillText(t, sx + (i + 0.5) * (sw / 4), sy + sh - 2.6 * u); });
    g.restore();
    // 워치(휴대폰 왼쪽 아래) — 같은 상태가 실시간으로 따라온다
    if (!mobile || dock < 0.5) {
      const wr = (mobile ? 30 : 46) * sc, wx = x - wr * 1.25, wy = y + h - wr * 1.1;
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20; g.shadowOffsetY = 8;
      g.fillStyle = '#05070a'; g.beginPath(); g.arc(wx, wy, wr, 0, TAU); g.fill(); g.restore();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2.5; g.beginPath(); g.arc(wx, wy, wr, 0, TAU); g.stroke();
      g.strokeStyle = alpha(app.col, 0.85); g.lineWidth = 2.2; g.beginPath(); g.arc(wx, wy, wr - 5 * sc, -Math.PI / 2, -Math.PI / 2 + TAU * ((app.total % 60) / 60)); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = app.col; g.font = SANS(wr * 0.24, 700); g.fillText(app.status, wx, wy - wr * 0.3);
      g.fillStyle = FG; g.font = MONO(wr * 0.3, 600); g.fillText(hms(app.total, false), wx, wy + wr * 0.08);
      g.fillStyle = MUTED; g.font = SANS(wr * 0.17, 500); g.fillText(app.next, wx, wy + wr * 0.44);
    }
    g.globalAlpha = 1; void time;
  }

  // FL-5b 보관함·통계
  const months = ['5월', '6월', '7월', '8월', '9월', '10월'];
  const mData = (() => { const R = rng(66); return months.map((_, i) => ({ day: 0.35 + R() * 0.4, night: 0.06 + R() * 0.16, instr: 0.1 + R() * 0.2 + (i === 5 ? 0.05 : 0) })); })();
  const fakeRoutes = (() => { const R = rng(91); return [0, 1, 2].map(() => { const pts: [number, number][] = []; let x = 0.2 + R() * 0.2, y = 0.3 + R() * 0.4, a = R() * TAU; for (let i = 0; i < 26; i++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 0.03; y += Math.sin(a) * 0.03; pts.push([clamp(x, 0.05, 0.95), clamp(y, 0.1, 0.9)]); } return pts; }); })();
  function archive(p: number, time: number) {
    const cover = sm(0, 0.3, p);
    g.fillStyle = alpha(BGC, cover * 0.94); g.fillRect(0, 0, W, Hh);
    const gap = mobile ? 8 : 14, fs = mobile ? 9 : 12, ts = mobile ? 11 : 14;
    const lw = (V.w - gap) * 0.47, rx = V.x + lw + gap, rw = V.w - lw - gap;
    const pan = (j: number, x: number, y: number, w: number, h: number, title: string, right = '') => {
      const a = eout(sm(0.18 + j * 0.1, 0.5 + j * 0.1, p)); if (a < 0.01) return 0;
      g.globalAlpha = a; const yy = y + (1 - a) * 16; g.translate(0, yy - y);
      g.fillStyle = 'rgba(14,20,28,.95)'; rr(x, y, w, h, 10); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
      if (title) { g.fillStyle = FG; g.font = SANS(ts, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(title, x + 14, y + 12); }
      if (right) { g.fillStyle = MUTED; g.font = SANS(fs - 1, 500); g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(right, x + w - 14, y + 14); }
      return a;
    };
    const pill = (x: number, y: number, t: string, col: string, solid = false) => { g.font = SANS(fs - 1, 700); const w = g.measureText(t).width + 14; g.fillStyle = solid ? col : alpha(col, 0.16); rr(x, y, w, 18, 9); g.fill(); g.fillStyle = solid ? '#0c1016' : col; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 7, y + 9.5); return w; };
    const end = () => { g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; };

    // ── 보관함: 경로 미니맵 + 구간·거리·착륙 + 임무/훈련 + 주·야간, 첫 카드에 KML 내보내기
    const cards = [
      { d: '10.10', t: hms(T_END, false), dn: '주간+야간', real: true, from: '이륙장 H', to: '착륙장 H2', km: '13.2', cp: 5, ld: 2, kind: '임무' },
      { d: '10.08', t: '01:24', dn: '주간', real: false, from: '이륙장 H', to: '이륙장 H', km: '9.6', cp: 3, ld: 4, kind: '훈련 · 산악 착륙' },
      { d: '10.05', t: '02:10', dn: '주간', real: false, from: '이륙장 H', to: '골짜기 비행장', km: '21.4', cp: 6, ld: 1, kind: '임무' },
      { d: '10.01', t: '00:52', dn: '야간', real: false, from: '골짜기 비행장', to: '이륙장 H', km: '7.8', cp: 2, ld: 3, kind: '훈련 · 야간 착륙' },
    ];
    let a = pan(0, V.x, V.y, lw, V.h, '보관함', '10월 · 6회');
    if (a) {
      // 걸러 보기 칩
      let fx = V.x + 14; const fy = V.y + 38;
      if (!mobile) for (const [t, on] of [['전체', true], ['임무', false], ['훈련', false]] as const) { g.font = SANS(fs - 1, 600); const w = g.measureText(t).width + 18; g.fillStyle = on ? alpha(SKYC, 0.18) : 'rgba(255,255,255,.04)'; rr(fx, fy, w, 20, 10); g.fill(); g.strokeStyle = on ? alpha(SKYC, 0.5) : LINE; g.lineWidth = 1; g.stroke(); g.fillStyle = on ? SKYC : MUTED; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, fx + w / 2, fy + 10.5); fx += w + 6; }
      const top = V.y + (mobile ? 40 : 68), ch = (V.y + V.h - 12 - top - gap * 0.75 * 3) / 4;
      cards.forEach((cd, i) => {
        const cy = top + i * (ch + gap * 0.75), cx = V.x + 12, cw = lw - 24;
        const k = eout(sm(0.28 + i * 0.06, 0.6 + i * 0.06, p)); if (k < 0.01) return;
        g.globalAlpha = a * k;
        g.fillStyle = i === 0 ? 'rgba(127,180,230,.08)' : 'rgba(255,255,255,.03)'; rr(cx, cy, cw, ch, 8); g.fill(); g.strokeStyle = i === 0 ? alpha(SKYC, 0.55) : LINE; g.lineWidth = 1; g.stroke();
        const mh = ch - 12, mw = Math.min(mh * 1.25, cw * 0.36), mx = cx + 6, my = cy + 6;
        g.fillStyle = '#0a0f15'; rr(mx, my, mw, mh, 6); g.fill();
        g.save(); rr(mx, my, mw, mh, 6); g.clip();
        g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; for (let q = 1; q < 4; q++) { g.beginPath(); g.moveTo(mx, my + (q * mh) / 4); g.lineTo(mx + mw, my + (q * mh) / 4); g.stroke(); g.beginPath(); g.moveTo(mx + (q * mw) / 4, my); g.lineTo(mx + (q * mw) / 4, my + mh); g.stroke(); }
        const pts: [number, number][] = cd.real ? ground.filter((_, n) => n % 6 === 0).map(gp => [(gp.x / SPAN + 0.5 - 0.15) / 0.42, (gp.z / SPAN + 0.5 - 0.27) / 0.4]) : fakeRoutes[(i - 1) % 3];
        const drawN = cd.real ? Math.floor(pts.length * sm(0.45, 0.85, p)) : pts.length;
        const P2 = (n: number) => [mx + 4 + pts[n][0] * (mw - 8), my + 4 + pts[n][1] * (mh - 8)] as const;
        g.strokeStyle = cd.real ? SKYC : alpha(FG, 0.55); g.lineWidth = cd.real ? 2 : 1.4; g.beginPath();
        for (let n = 0; n < drawN; n++) { const [px, py] = P2(n); n ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
        if (drawN > 1) { const [sx, sy] = P2(0), [ex, ey] = P2(drawN - 1); g.fillStyle = TEALC; g.beginPath(); g.arc(sx, sy, 2.4, 0, TAU); g.fill(); g.fillStyle = cd.real ? SKYC : FG; g.beginPath(); g.arc(ex, ey, 2.4, 0, TAU); g.fill(); }
        g.restore();
        const ix = mx + mw + 12, iw = cx + cw - 10 - ix;
        g.fillStyle = FG; g.font = SANS(fs + 1, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(cd.d, ix, cy + 10);
        g.fillStyle = MUTED; g.font = MONO(fs, 600); if (mobile) g.fillText(cd.t, ix, cy + 12 + fs + 4); else g.fillText(cd.t, ix + g.measureText(cd.d).width + 22, cy + 11);
        if (ch > 70 && !mobile) {
          g.fillStyle = alpha(FG, 0.85); g.font = SANS(fs, 500); g.fillText(`${cd.from} → ${cd.to}`, ix, cy + 12 + fs + 8, iw);
          g.fillStyle = MUTED; g.font = MONO(fs - 1, 500); g.fillText(`${cd.km} km · 체크포인트 ${cd.cp} · 착륙 ${cd.ld}`, ix, cy + 12 + fs * 2 + 16, iw);
        }
        const bcol = cd.dn === '야간' ? NIGHTC : cd.dn === '주간' ? DAYC : SKYC;
        if (ch > 52) { let bx = ix; bx += pill(bx, cy + ch - 26, cd.dn, bcol) + 6; if (!mobile) pill(bx, cy + ch - 26, cd.kind, cd.kind === '임무' ? AMBER : INSTRC); }
        if (i === 0) {
          if (!mobile) { g.fillStyle = SKYC; g.font = SANS(fs - 1, 700); g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('방금', cx + cw - 10, cy + 10); }
          if (!mobile && ch > 70) { const t = 'KML 내보내기'; g.font = SANS(fs - 1, 700); const w = g.measureText(t).width + 30; const bx = cx + cw - 10 - w, by = cy + ch - 28; const pul = 0.12 + 0.06 * Math.sin(time * 2.4); g.fillStyle = alpha(TEALC, pul); rr(bx, by, w, 20, 10); g.fill(); g.strokeStyle = alpha(TEALC, 0.7); g.stroke(); g.strokeStyle = TEALC; g.lineWidth = 1.4; g.beginPath(); g.moveTo(bx + 11, by + 6); g.lineTo(bx + 11, by + 13); g.moveTo(bx + 8, by + 10.5); g.lineTo(bx + 11, by + 13.5); g.lineTo(bx + 14, by + 10.5); g.stroke(); g.fillStyle = TEALC; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, bx + 20, by + 10.5); }
        }
      });
      end();
    }

    // ── 이번 달 합계 + 월별 비행시간
    const h1 = V.h * 0.54, h2 = V.h - h1 - gap;
    a = pan(1, rx, V.y, rw, h1, '월별 비행시간');
    if (a) {
      const tiles: [string, string, string][] = [['주간', '18:40', DAYC], ['야간', '04:25', NIGHTC], ['계기', '05:10', INSTRC]];
      const ty = V.y + 40, th = mobile ? 30 : 40, tw = (rw - 28 - 12) / 3;
      tiles.forEach(([lab, val, col], i) => {
        const x = rx + 14 + i * (tw + 6); g.fillStyle = 'rgba(255,255,255,.035)'; rr(x, ty, tw, th, 7); g.fill();
        g.fillStyle = col; rr(x + 8, ty + 9, 3, th - 18, 1.5); g.fill();
        g.fillStyle = MUTED; g.font = SANS(fs - 2, 500); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(`10월 ${lab}`, x + 17, ty + (mobile ? 4 : 7));
        g.fillStyle = FG; g.font = MONO(mobile ? fs : fs + 3, 700); g.fillText(val, x + 17, ty + (mobile ? 14 : 20));
      });
      const x0 = rx + 18, x1 = rx + rw - 18, y0 = ty + th + 18, y1 = V.y + h1 - 28, bwid = ((x1 - x0) / months.length) * 0.46;
      g.strokeStyle = alpha(LINE, 0.9); g.lineWidth = 1; for (let q = 0; q < 4; q++) { const y = lerp(y0, y1, q / 3); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
      const ipts: [number, number][] = [];
      months.forEach((mo, i) => {
        const k = eout(sm(0.32 + i * 0.04, 0.7 + i * 0.04, p)), d = mData[i];
        const cx = x0 + ((i + 0.5) * (x1 - x0)) / months.length, hd = (y1 - y0) * d.day * k, hn = (y1 - y0) * d.night * k;
        g.fillStyle = i === 5 ? DAYC : alpha(DAYC, 0.55); g.fillRect(cx - bwid / 2, y1 - hd, bwid, hd);
        g.fillStyle = i === 5 ? NIGHTC : alpha(NIGHTC, 0.6); g.fillRect(cx - bwid / 2, y1 - hd - hn, bwid, hn);
        ipts.push([cx, y1 - (y1 - y0) * d.instr * k]);
        g.fillStyle = i === 5 ? FG : MUTED; g.font = SANS(fs, i === 5 ? 700 : 500); g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(mo, cx, y1 + 7);
      });
      g.strokeStyle = INSTRC; g.lineWidth = 2; g.beginPath(); ipts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      ipts.forEach(([x, y]) => { g.fillStyle = INSTRC; g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); });
      g.textAlign = 'right'; g.textBaseline = 'top'; let lx = x1;
      if (!mobile) for (const [lab, col] of [['계기', INSTRC], ['야간', NIGHTC], ['주간', DAYC]] as const) { g.font = SANS(fs - 1, 600); const tw2 = g.measureText(lab).width; g.fillStyle = MUTED; g.fillText(lab, lx, V.y + 15); g.fillStyle = col; g.fillRect(lx - tw2 - 13, V.y + 18, 9, 7); lx -= tw2 + 30; }
      end();
    }

    // ── 자격 유지(왼쪽 열) + 훈련 과목 D-day(오른쪽 열)
    a = pan(2, rx, V.y + h1 + gap, rw, h2, '자격 유지 · 훈련 과목');
    if (a) {
      const y0 = V.y + h1 + gap + 40, colW = (rw - 28 - 14) / 2, c1 = rx + 14, c2 = c1 + colW + 14;
      const rows: [string, number, number, string, string][] = [['계기 비행', 0.58, 0.72, INSTRC, '6개월 · 6시간'], ['계기 접근', 0.5, 0.67, INSTRC, '6개월 · 6회'], ['야간 착륙', 0.15, 1, NIGHTC, '90일 · 1회']];
      const rh = (h2 - 52) / rows.length;
      rows.forEach(([lab, f0, f1, col, rule], i) => {
        const y = y0 + i * rh + rh * 0.3, k = sm(0.55 + i * 0.07, 0.9 + i * 0.03, p), f = lerp(f0, f1, k);
        g.fillStyle = FG; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(lab, c1, y);
        if (!mobile) { g.fillStyle = MUTED; g.font = SANS(fs - 2, 500); g.textAlign = 'right'; g.fillText(rule, c1 + colW, y); }
        g.fillStyle = LINE; rr(c1, y + 9, colW, 6, 3); g.fill();
        g.fillStyle = col; rr(c1, y + 9, colW * f, 6, 3); g.fill();
        if (k > 0.98 && f1 >= 1 && !mobile) { const pul = 0.6 + 0.4 * Math.sin(time * 3); g.font = SANS(fs - 2, 500); const rw2 = g.measureText(rule).width; g.fillStyle = alpha(TEALC, pul); g.font = SANS(fs - 1, 700); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('갱신', c1 + colW - rw2 - 10, y); }
      });
      g.strokeStyle = LINE; g.beginPath(); g.moveTo(c2 - 7, y0 - 4); g.lineTo(c2 - 7, V.y + h1 + gap + h2 - 12); g.stroke();
      const subj: [string, number, string][] = [['산악 착륙', 12, '연 4회'], ['제자리 비행', 27, '분기 2회'], ['비상 절차', 41, '반기 1회']];
      subj.forEach(([lab, dday, cyc], i) => {
        const y = y0 + i * rh + rh * 0.3, k = sm(0.62 + i * 0.07, 0.95, p); g.globalAlpha = a * k;
        g.fillStyle = FG; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(lab, c2, y);
        if (!mobile) { g.fillStyle = MUTED; g.font = SANS(fs - 2, 500); g.fillText(cyc, c2, y + fs + 3); }
        const col = dday < 15 ? AMBER : TEALC, t = `D-${dday}`; g.font = MONO(fs - 1, 700); const w = g.measureText(t).width + 14;
        g.fillStyle = alpha(col, 0.16); rr(c2 + colW - w, y - 9, w, 18, 9); g.fill(); g.fillStyle = col; g.textAlign = 'center'; g.fillText(t, c2 + colW - w / 2, y + 0.5);
      });
      end();
    }
  }

  function still(pos: number) {
    render(pos, 0, { x: 0, y: 0, on: false });
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    const x = c.getContext('2d')!; x.drawImage(canvas, 0, 0); x.drawImage(ov, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.85);
  }

  resize();
  const ready = build().then(() => resize());
  return { resize, render, still, ready, beats: FLIGHT.durations.length };
}
