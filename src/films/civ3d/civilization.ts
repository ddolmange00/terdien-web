// 문명 시뮬레이션 장면 — plan/screens.md §5-7 (CV-1a … CV-6a). 게임 코드가 만드는 복셀 모델을 그대로 뽑아(public/scenes/civ/models.*) Three.js 로 연출한다.
// 축 원리: 시키지 않아도 주민의 작업이 쌓여 마을이 되고 문명이 된다.
// 한 장면 안에서 카메라가 마을(타일 단위) → 대륙 지도 → 지구본까지 끊김 없이 빠졌다가 다시 도시로 내려온다.
// 마을은 지도 위 수도 자리(원점)에 실제로 놓여 있고, 지도는 수도를 꼭대기에 둔 채 지구본으로 말린다.
import * as THREE from 'three';
import { CIV } from './civilization.meta';
import { makeAnnot } from '../v3live/_annot';

type Ptr = { x: number; y: number; on: boolean };
THREE.ColorManagement.enabled = false;

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
const eback = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const BASE: string = (globalThis as { __civBase?: string }).__civBase ?? '/films/civ/';   // 사이트 = public/films/civ, 영상 렌더 쪽(file://)은 앞에서 바꾼다
// 사이트(http)는 fetch, 영상 렌더 쪽(file://)은 XHR(크롬 --allow-file-access-from-files 에서만 된다)
function getBuf(url: string): Promise<ArrayBuffer> {
  if (location.protocol !== 'file:') return fetch(url).then((r) => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); });
  return new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer'; x.onload = () => (x.status === 0 || x.status === 200 ? res(x.response) : rej(new Error(url))); x.onerror = () => rej(new Error(url)); x.send(); });
}
async function fetchBin(url: string) {
  const buf = await getBuf(url);
  const u = new Uint8Array(buf, 0, 2);
  if (u[0] !== 0x1f || u[1] !== 0x8b) return buf;   // 서버가 이미 풀어서 준 경우
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// ---------- 지구 지도 좌표 ----------
const DEG = 120;                    // 위·경도 1° = 120 단위(마을 타일 1 = 1 단위)
const LON0 = 4, LAT0 = 47;          // 우리 수도(마을) = 원점
const EXAG = 0.027;                 // 고도 1m → 단위(약 25배 과장)
const ER = (360 * DEG) / TAU;       // 지구본 반지름
let E0 = 0;                         // 수도 고도(단위) — 지도·지구본 높이의 기준
const NAT_A = { lon: LON0, lat: LAT0, name: '쿠바하 연맹', col: '#d08a3c' };
const NAT_B = { lon: 14.5, lat: 50.2, name: '세오라 연맹', col: '#4f7fd0' };
const MEET = { lon: 9.3, lat: 48.7 };
const rad = (d: number) => (d * Math.PI) / 180;
// 수도를 북극으로 옮기는 회전(동 → +x, 위 → +y, 북 → −z)
const ROT = (() => {
  const lo = rad(LON0), la = rad(LAT0);
  const u = [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
  const e = [Math.cos(lo), 0, -Math.sin(lo)];
  const n = [-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo)];
  return new THREE.Matrix3().set(e[0], e[1], e[2], u[0], u[1], u[2], -n[0], -n[1], -n[2]);
})();
const tmpE = new THREE.Vector3();
function earthPos(lon: number, lat: number, elev: number, morph: number, out = new THREE.Vector3()) {
  const fx = (lon - LON0) * DEG, fz = -(lat - LAT0) * DEG;
  const lo = rad(lon), la = rad(lat);
  tmpE.set(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)).applyMatrix3(ROT);
  elev -= E0; const r = ER + elev;
  return out.set(lerp(fx, tmpE.x * r, morph), lerp(elev, tmpE.y * r - ER, morph), lerp(fz, tmpE.z * r, morph));
}
const gc = (lo1: number, la1: number, lo2: number, la2: number) => {   // 두 점 사이 대원 각(도)
  const a = rad(la1), b = rad(la2), dl = rad(lo2 - lo1);
  return (Math.acos(clamp(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(dl), -1, 1)) * 180) / Math.PI;
};

const EARTH_VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform sampler2D uH; uniform float uMorph, uR, uDeg, uLon0, uLat0, uExag, uE0; uniform mat3 uRot;
varying vec2 vLL; varying vec3 vW; varying vec2 vUv;
void main(){
  vUv = uv;
  vec2 ll = vec2(-180. + uv.x * 360., -90. + uv.y * 180.);
  float h = texture2D(uH, uv).r;
  float dc = length((ll - vec2(uLon0, uLat0)) * vec2(cos(radians(uLat0)), 1.));
  float e = mix(0., max(h, 0.) * uExag - uE0, smoothstep(.45, 1.3, dc));
  vec3 fl = vec3((ll.x - uLon0) * uDeg, e - .8, -(ll.y - uLat0) * uDeg);
  float lo = radians(ll.x), la = radians(ll.y);
  vec3 d = uRot * vec3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo));
  vec3 sp = vec3(0., -uR, 0.) + d * (uR + e - .8);
  vec4 w = modelMatrix * vec4(mix(fl, sp, uMorph), 1.);
  vLL = ll; vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`;
const EARTH_FS = /* glsl */`
#include <logdepthbuf_pars_fragment>
uniform sampler2D uH; uniform vec3 uSun; uniform vec3 uFogC; uniform float uFogN, uFogF;
uniform vec4 uNat[10]; uniform vec3 uNatC[10];
uniform vec4 uFogW; // 안개 영역: 중심 lon·lat, 반경(도), 걷힘 반경(우리 수도에서)
uniform float uGreen;
varying vec2 vLL; varying vec3 vW; varying vec2 vUv;
float gcd(vec2 a, vec2 b){ vec2 ra = radians(a), rb = radians(b); return degrees(acos(clamp(sin(ra.y) * sin(rb.y) + cos(ra.y) * cos(rb.y) * cos(rb.x - ra.x), -1., 1.))); }
float box(vec2 ll, vec4 b, float s){ return smoothstep(b.x - s, b.x + s, ll.x) * (1. - smoothstep(b.y - s, b.y + s, ll.x)) * smoothstep(b.z - s, b.z + s, ll.y) * (1. - smoothstep(b.w - s, b.w + s, ll.y)); }
void main(){
  #include <logdepthbuf_fragment>
  vec2 cell = floor(vec2(vUv.x * 720., vUv.y * 360.));
  vec2 cuv = (cell + .5) / vec2(720., 360.);
  vec2 cll = vec2(-180. + cuv.x * 360., -90. + cuv.y * 180.);
  float hc = texture2D(uH, cuv).r;
  float j = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  float alat = abs(cll.y);
  vec3 col;
  float land = step(0., hc);
  if (hc < 0.) {
    col = mix(vec3(.05,.13,.22), vec3(.13,.33,.47), smoothstep(-4500., -60., hc));
    col *= .96 + .06 * j;
  } else {
    vec3 green = mix(vec3(.25,.48,.27), vec3(.31,.55,.31), j);
    vec3 trop = mix(vec3(.15,.42,.2), vec3(.2,.47,.23), j);
    vec3 desert = mix(vec3(.77,.66,.43), vec3(.83,.72,.48), j);
    col = mix(trop, green, smoothstep(12., 24., alat));
    float dn = fract(sin(dot(floor(cell / 6.), vec2(41.3, 17.9))) * 9123.7);
    float dry = max(max(box(cll, vec4(-17., 60., 14., 33.), 6.), box(cll, vec4(85., 120., 38., 48.), 5.)),
                max(max(box(cll, vec4(118., 142., -30., -20.), 6.), box(cll, vec4(-118., -104., 25., 37.), 4.)), box(cll, vec4(14., 24., -27., -20.), 4.)));
    dry = smoothstep(.25, .75, dry + (dn - .5) * .5);
    col = mix(col, desert, dry);
    col = mix(col, mix(vec3(.42,.52,.4), vec3(.48,.56,.45), j), smoothstep(52., 62., alat));
    col = mix(col, vec3(.72,.76,.74), smoothstep(64., 72., alat));
    col = mix(col, mix(vec3(.5,.48,.44), vec3(.56,.54,.5), j), smoothstep(1700., 2600., hc));
    col = mix(col, vec3(.9,.93,.95), smoothstep(3600., 4600., hc));
    float ice = max(step(cll.y, -62.), box(cll, vec4(-56., -18., 60., 84.), 1.) * step(400., hc));
    col = mix(col, vec3(.88,.92,.95), ice);
  }
  // 마을 둘레는 마을 땅색으로(가까이 갈 때 이어지게)
  float dA = gcd(vLL, vec2(${LON0.toFixed(1)}, ${LAT0.toFixed(1)}));
  col = mix(col, vec3(.25,.49,.31), (1. - smoothstep(.25, .55, dA)) * uGreen);
  // 영토
  for (int i = 0; i < 10; i++) {
    vec4 n = uNat[i]; if (n.w <= 0.) continue;
    float d = gcd(cll, n.xy) + (j - .5) * .9;
    float inside = step(d, n.z) * land;
    col = mix(col, uNatC[i], inside * .46 * n.w);
    float bd = (1. - smoothstep(.0, .35, abs(gcd(vLL, n.xy) - n.z))) * land;
    col = mix(col, uNatC[i] * 1.25 + .08, bd * .8 * n.w * step(.5, n.z));
  }
  // 전장의 안개: 소식이 수도에 닿기 전엔 이웃 나라를 모른다
  if (uFogW.z > 0.) {
    float df = gcd(cll, uFogW.xy), dr = gcd(cll, vec2(${LON0.toFixed(1)}, ${LAT0.toFixed(1)}));
    float f = (1. - smoothstep(uFogW.z - 2., uFogW.z, df)) * smoothstep(3.2, 4.4, dr) * smoothstep(uFogW.w - 1.5, uFogW.w, dr);
    col = mix(col, vec3(.045,.055,.075), f * .86);
  }
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float dif = max(dot(N, uSun), 0.);
  col *= .62 + .5 * dif;
  float fd = length(vW - cameraPosition);
  col = mix(col, uFogC, smoothstep(uFogN, uFogF, fd));
  gl_FragColor = vec4(col, 1.);
}`;

type MDef = { off: number; nv: number; ni: number; wide: boolean; min: number[]; max: number[] };
type Model = { solid: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null; min: number[]; max: number[] };

export function createScene(canvas: HTMLCanvasElement) {
  const css = getComputedStyle(document.documentElement);
  const cssv = (v: string, fb: string) => css.getPropertyValue(v).trim() || fb;
  const BGC = '#0c1016', FG = '#e6ebf1', MUTED = '#8796a8', LINE = '#223042', ACC = '#e2b45c';   // 영상(tools/film/civ-film)과 같은 색 — 페이지 토큰을 읽지 않는다
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const alpha = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(BGC);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const ov = document.createElement('canvas');
  ov.setAttribute('aria-hidden', 'true');
  ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  canvas.after(ov);
  const g = ov.getContext('2d')!;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 1e6);
  let W = 1, Hh = 1, DPR = 1, mobile = false, FHv = 1;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  let built = false;
  let renderImpl: (pos: number, time: number, ptr: Ptr) => void = () => {};

  function resize() {
    // 실시간 무대: 변환 전 크기(가상 1920 무대) + 재생기가 정한 배율(src/films/v3live/player.ts) — 늘 영상 구도
    W = Math.max(1, canvas.offsetWidth); Hh = Math.max(1, canvas.offsetHeight); mobile = false;
    DPR = (globalThis as { __v3DPR?: number }).__v3DPR ?? Math.min(2, devicePixelRatio || 1);
    renderer.setPixelRatio(DPR); renderer.setSize(W, Hh, false);
    ov.width = Math.round(W * DPR); ov.height = Math.round(Hh * DPR);
    if (mobile) { V.x = 16; V.y = Hh * 0.13; V.w = W - 32; V.h = Hh * 0.42; }
    else { V.x = W * 0.05; V.y = Hh * 0.07; V.w = W * 0.90; V.h = Hh * 0.86; }   // 영상: 화면 전체 구도
    const cx = V.x + V.w / 2, cy = V.y + V.h / 2;
    const FWv = 2 * Math.max(cx, W - cx); FHv = 2 * Math.max(cy, Hh - cy);
    camera.aspect = FWv / FHv;
    camera.setViewOffset(FWv, FHv, FWv / 2 - cx, FHv / 2 - cy, W, Hh);
  }
  // 시각화 영역에 가로 w·세로 h 단위가 들어오는 거리(위에서 볼 때)
  const fitD = (w: number, h: number, fov = 32) => Math.max(w / V.w, h / V.h) * FHv / (2 * Math.tan((fov * Math.PI) / 360));

  async function build() {
    const [json, bin, earthBuf] = await Promise.all([getBuf(BASE + 'models.json').then(b => JSON.parse(new TextDecoder().decode(b))), fetchBin(BASE + 'models.bin.gz'), fetchBin(BASE + 'earth.bin.gz')]);
    const align = (o: number) => (o + 3) & ~3;
    const mkGeo = (d: MDef | null) => {
      if (!d) return null;
      let o = d.off;
      const p16 = new Int16Array(bin, o, d.nv * 3); o = align(o + d.nv * 6);
      const n8 = new Int8Array(bin, o, d.nv * 3); o = align(o + d.nv * 3);
      const c8 = new Uint8Array(bin, o, d.nv * 3); o = align(o + d.nv * 3);
      const idx = d.wide ? new Uint32Array(bin, o, d.ni) : new Uint16Array(bin, o, d.ni);
      const pos = new Float32Array(d.nv * 3), nrm = new Float32Array(d.nv * 3);
      for (let i = 0; i < d.nv * 3; i++) { pos[i] = p16[i] * 0.025; nrm[i] = n8[i] / 127; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(c8), 3, true));
      geo.setIndex(new THREE.BufferAttribute(d.wide ? new Uint32Array(idx) : new Uint16Array(idx), 1));
      geo.computeBoundingSphere();
      return geo;
    };
    const M: Record<string, Model> = {};
    for (const [k, v] of Object.entries(json.models as Record<string, { solid: MDef | null; glow: MDef | null }>)) M[k] = { solid: mkGeo(v.solid), glow: mkGeo(v.glow), min: v.solid?.min ?? [0, 0, 0], max: v.solid?.max ?? [0, 0, 0] };

    // ---------- 재질·빛 ----------
    const matS = new THREE.MeshLambertMaterial({ vertexColors: true });
    const matG = new THREE.MeshBasicMaterial({ vertexColors: true });
    const hemi = new THREE.HemisphereLight(0xdde8ff, 0x40382a, 1.25); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
    sun.position.set(-22, 40, 26); sun.target.position.set(0, 0, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 140 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    const warm = new THREE.PointLight(0xffb070, 0, 14, 1.4); warm.position.set(-0.4, 2.8, 9.6); scene.add(warm);   // 6d: 주민을 비추는 따뜻한 불빛
    const sunDir = sun.position.clone().normalize();

    const mk = (name: string, mat = matS) => {
      const m = M[name]; const grp = new THREE.Group();
      if (!m) { console.warn('[civ] 모델 없음', name); return grp; }
      if (m.solid) { const s = new THREE.Mesh(m.solid, mat); s.castShadow = true; s.receiveShadow = true; grp.add(s); }
      if (m.glow) grp.add(new THREE.Mesh(m.glow, matG));
      return grp;
    };
    const setMat = (grp: THREE.Object3D, mat: THREE.Material) => grp.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh && me.material !== matG) me.material = mat; });

    // ---------- 땅(타일) ----------
    const GR = 31;
    const tiles: { x: number; z: number; wear: number; road: number; th: number; base: THREE.Color }[] = [];
    const R0 = rng(11);
    for (let z = -GR; z <= GR; z++) for (let x = -GR; x <= GR; x++) {
      const rr = Math.hypot(x, z * 1.05) + (R0() - 0.5) * 2.4; if (rr > GR) continue;
      const t = R0(), chk = (x + z) & 1;
      tiles.push({ x, z, wear: 0, road: 0, th: R0(), base: new THREE.Color(0.24 + 0.03 * chk + t * 0.03, 0.47 + 0.03 * chk + t * 0.04, 0.29 + 0.02 * chk + t * 0.02) });
    }
    const tileGeo = new THREE.BoxGeometry(1, 0.5, 1); tileGeo.translate(0, -0.25, 0);
    const ground = new THREE.InstancedMesh(tileGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), tiles.length);
    ground.receiveShadow = true;
    { const m4 = new THREE.Matrix4(); tiles.forEach((t, i) => { m4.makeTranslation(t.x, (Math.hypot(t.x, t.z) > GR - 3 ? -0.08 : 0), t.z); ground.setMatrixAt(i, m4); ground.setColorAt(i, t.base); }); }
    scene.add(ground);
    // 길: 중심선(타일 좌표)과 닳기 시작하는 시각(2a 진행 0~1)
    const PATHS: { pts: [number, number][]; t0: number }[] = [
      { pts: [[-1.8, 7.2], [-1, 4], [3.6, 1.6]], t0: 0.02 },
      { pts: [[-17, 3], [17, 3]], t0: 0.1 },
      { pts: [[0, 3], [0, -6]], t0: 0.18 },
      { pts: [[-7, 3], [-7, -12]], t0: 0.3 },
      { pts: [[7, 3], [7, -12], [13, -8]], t0: 0.34 },
      { pts: [[0, 3], [0, 13]], t0: 0.42 },
      { pts: [[-7, 3], [-12, 9]], t0: 0.48 },
      { pts: [[7, -8], [26, -17]], t0: 0.55 },
    ];
    const segDist = (px: number, pz: number, a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dz = b[1] - a[1]; const t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(a[0] + dx * t - px, a[1] + dz * t - pz); };
    tiles.forEach(t => { let best = 9, t0 = 1; for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) { const d = segDist(t.x, t.z, p.pts[i], p.pts[i + 1]); if (d < best) { best = d; t0 = p.t0; } } t.road = best < 0.62 ? 1 : best < 1.1 ? 0.35 : 0; t.wear = t0; });
    const GRASS_DIRT = new THREE.Color(0.55, 0.43, 0.28), PAVED = new THREE.Color(0.36, 0.37, 0.39), tmpC = new THREE.Color();

    // ---------- 마을 배치 ----------
    const vgroup = new THREE.Group(); scene.add(vgroup);
    const place = (grp: THREE.Object3D, x: number, z: number, ry = 0) => { grp.position.set(x, 0, z); grp.rotation.y = ry; vgroup.add(grp); return grp; };
    // 집터: 위치, 생기는 시각(2a), 도시 모드 모델
    const LOTS: { x: number; z: number; ry: number; t: number; city: string }[] = [
      { x: -1.8, z: 5.6, ry: Math.PI, t: -1, city: 'house_s0_l1' },
      { x: 2.6, z: 5.8, ry: Math.PI, t: 0.14, city: 'house_s4_l3' }, { x: -5, z: 0.2, ry: 0, t: 0.2, city: 'highrise' },
      { x: 4.6, z: 0.4, ry: 0, t: 0.24, city: 'house_s5_l3' }, { x: -9.8, z: -3, ry: Math.PI / 2, t: 0.3, city: 'house_s3_l2' },
      { x: -4.4, z: -5.4, ry: Math.PI / 2, t: 0.34, city: 'university' }, { x: 9.8, z: -3, ry: -Math.PI / 2, t: 0.38, city: 'house_s4_l3' },
      { x: 4.4, z: -6, ry: -Math.PI / 2, t: 0.42, city: 'highrise' }, { x: -9.8, z: -9, ry: Math.PI / 2, t: 0.46, city: 'house_s5_l3' },
      { x: 9.8, z: -9.4, ry: -Math.PI / 2, t: 0.5, city: 'factory' }, { x: -10.5, z: 6, ry: Math.PI, t: 0.52, city: 'house_s3_l2' },
      { x: 10.5, z: 6, ry: Math.PI, t: 0.56, city: 'house_s4_l3' }, { x: -3, z: 9.8, ry: Math.PI / 2, t: 0.6, city: 'house_s5_l3' },
      { x: 3, z: 10.4, ry: -Math.PI / 2, t: 0.64, city: 'highrise' },
    ];
    const HOUSE_STAGES = ['house_s0_l1', 'house_s0_l3', 'house_s1_l2', 'house_s2_l2'];
    const lotObjs = LOTS.map(l => ({ l, stages: HOUSE_STAGES.map(n => place(mk(n), l.x, l.z, l.ry)), city: place(mk(l.city), l.x, l.z, l.ry) }));
    const scaf = [0, 1, 2].map(i => place(mk(`scaffold${i}`), LOTS[0].x, LOTS[0].z));
    const B = (name: string, x: number, z: number, ry = 0) => place(mk(name), x, z, ry);
    const townhall = [B('townhall1', 0, -2.6), B('townhall2', 0, -2.6), B('townhall3', 0, -2.6)];
    const storehouse = B('storehouse', -2.6, 0.6, 0), well = B('well', 2, 1.1), lumber = B('lumbercamp', 13.2, -6.6, -Math.PI / 2);
    const farms = [[-13, 9.5], [-10.4, 12], [-13.6, 12.6]].map(([x, z]) => ({ c: [0, 1, 2, 3].map(s => place(mk(`crops${s}`), x, z)) }));
    const kiln = B('kiln', -6.6, 9.4, Math.PI / 2), smith = B('blacksmith', 6.6, 9.6, -Math.PI / 2);
    // 먼 도시
    const far = { store: B('storehouse', 26, -18), h1: B('house_s0_l3', 23.4, -15.4, Math.PI), h2: B('house_s1_l2', 28.6, -15.6, Math.PI), site: B('scaffold1', 25, -21.6) };
    const sites = [[-13.5, -6.5], [13.4, 1.4], [0.2, 12.6]].map(([x, z]) => B('scaffold1', x, z));
    // 도시 모드 추가 건물
    const launch = mk('launchpad'), shipyard = B('shipyard', 17, -4);
    place(launch, 13, -13);
    const rocket = new THREE.Group();
    { // 발사대 모델에서 로켓 몸체만 떼어 따로 움직인다
      const src = M.launchpad.solid!, pos = src.attributes.position as THREE.BufferAttribute, idx = src.index!;
      const keepPad: number[] = [], keepRk: number[] = [];
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
        const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
        (cx < 0.75 && cx > -0.55 && Math.abs(cz - 0.1) < 0.65 && cy > 0.32 ? keepRk : keepPad).push(a, b, c);
      }
      const padG = src.clone(); padG.setIndex(keepPad); const rkG = src.clone(); rkG.setIndex(keepRk);
      (launch.children[0] as THREE.Mesh).geometry = padG;
      const rm = new THREE.Mesh(rkG, matS); rm.castShadow = true; rocket.add(rm);
      rocket.position.copy(launch.position); vgroup.add(rocket);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 10), new THREE.MeshBasicMaterial({ color: 0xffb35a, transparent: true, opacity: 0.9, depthWrite: false }));
    flame.rotation.x = Math.PI; rocket.add(flame);

    // 나무·바위·덤불
    const R1 = rng(23), trees: { o: THREE.Object3D; x: number; z: number; stump: THREE.Object3D }[] = [];
    const occupied = (x: number, z: number) => LOTS.some(l => Math.hypot(l.x - x, l.z - z) < 2.4) || Math.hypot(x, z + 2.6) < 3 || Math.hypot(x + 2.6, z - 0.6) < 2 || tiles.some(t => t.road > 0.5 && Math.abs(t.x - x) < 1 && Math.abs(t.z - z) < 1) || Math.hypot(x - 26, z + 18) < 5 || Math.hypot(x - 13, z + 13) < 3 || Math.hypot(x - 17, z + 4) < 3;
    const TREE1 = { x: 4.6, z: 0.4 };
    for (let n = 0; n < 900 && trees.length < 150; n++) {
      const x = Math.round((R1() - 0.5) * 2 * (GR - 2)), z = Math.round((R1() - 0.5) * 2 * (GR - 2));
      if (Math.hypot(x, z) > GR - 2.5) continue;
      const forest = (x > 9 && z < 0) || z < -13 || x < -16 || Math.hypot(x, z) > 18 || R1() < 0.12;
      if (!forest || Math.hypot(x + 0.5, z - 5) < 4.5) continue;
      if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 1.5)) continue;
      const kinds = ['oak', 'pine', 'birch'], k = kinds[Math.floor(R1() * 3)];
      const o = place(mk(`tree_${k}${Math.floor(R1() * 2)}`), x + (R1() - 0.5) * 0.4, z + (R1() - 0.5) * 0.4, R1() * TAU);
      o.scale.setScalar(0.8 + R1() * 0.4);
      const st = place(mk(`stump_${k}`), o.position.x, o.position.z); st.visible = false;
      trees.push({ o, x, z, stump: st });
    }
    const tree1 = { o: place(mk('tree_oak0'), TREE1.x, TREE1.z, 0.6), stump: place(mk('stump_oak'), TREE1.x, TREE1.z) };
    tree1.o.scale.setScalar(1.1);
    for (let n = 0; n < 14; n++) { const x = -14 - R1() * 4, z = -1 + R1() * 6; place(mk(`rock${n % 2}`), x, z, R1() * TAU); }
    for (let n = 0; n < 8; n++) { const x = -13 + R1() * 4, z = -14 + R1() * 3; place(mk('berry'), x, z, R1() * TAU); }
    const crate = new THREE.BoxGeometry(0.42, 0.42, 0.42); crate.translate(0, 0.21, 0);
    const crateMat = new THREE.MeshLambertMaterial({ color: 0xb9864b });
    const pile = (x: number, z: number) => Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(crate, crateMat); m.castShadow = true; m.position.set(x + (i % 3) * 0.46 - 0.46, Math.floor(i / 3) * 0.44, z); vgroup.add(m); return m; });
    const pileMain = pile(-2.6, 2.4), pileFar = pile(26, -16.2);

    // ---------- 주민(부위 조립) ----------
    type Vil = { g: THREE.Group; head: THREE.Group; body: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; tools: Record<string, THREE.Object3D>; log: THREE.Mesh; bag: THREE.Object3D };
    const logGeo = new THREE.BoxGeometry(0.22, 0.22, 1.05), logMat = new THREE.MeshLambertMaterial({ color: 0x6b4226 });
    function villager(tag: string, mat = matS): Vil {
      const grp = new THREE.Group();
      const part = (name: string, py: number) => { const pg = new THREE.Group(); const m = mk(name, mat); m.position.y = py; pg.add(m); return pg; };
      const legL = part(`${tag}_leg`, -0.45), legR = part(`${tag}_leg`, -0.45); legL.position.set(-0.15, 0.45, 0); legR.position.set(0.15, 0.45, 0);
      const body = part(`${tag}_body`, 0); body.position.y = 0.45;
      const head = part(`${tag}_head`, 0); head.position.y = 1.05;
      const armL = part(`${tag}_arm`, -0.6), armR = part(`${tag}_arm`, -0.6); armL.position.set(-0.375, 1.02, 0); armR.position.set(0.375, 1.02, 0);
      grp.add(legL, legR, body, head, armL, armR);
      const tools: Record<string, THREE.Object3D> = {};
      for (const t of ['axe', 'axe1', 'hammer', 'pick', 'sword', 'club']) { const o = mk(`tool_${t}`, mat); o.position.set(0, -0.62, -0.05); o.rotation.x = -Math.PI / 2; o.visible = false; armR.add(o); tools[t] = o; }
      const log = new THREE.Mesh(logGeo, logMat); log.position.set(0.18, 1.12, 0); log.rotation.y = 0.25; log.visible = false; log.castShadow = true; grp.add(log);
      const bag = mk('tool_bag', mat); bag.position.set(0, 1.2, 0.05); bag.visible = false; grp.add(bag);
      return { g: grp, head, body, armL, armR, legL, legR, tools, log, bag };
    }
    function pose(v: Vil, mode: 'idle' | 'walk' | 'chop' | 'build' | 'carry' | 'fight' | 'look' | 'still', ph: number, tool = '') {
      for (const [k, o] of Object.entries(v.tools)) o.visible = k === tool;
      v.log.visible = mode === 'carry'; v.bag.visible = false;
      let la = 0, ra = 0, ll = 0, lr = 0, bob = 0, hy = 0, hx = 0;
      if (mode === 'walk' || mode === 'carry') { const s = Math.sin(ph * TAU); ll = s * 0.6; lr = -s * 0.6; la = -s * 0.5; ra = s * 0.5; bob = Math.abs(Math.cos(ph * TAU)) * 0.05; if (mode === 'carry') { ra = -2.6; la = -0.3 - s * 0.2; } }
      else if (mode === 'chop' || mode === 'build' || mode === 'fight') { const s = Math.pow(Math.max(0, Math.sin(ph * TAU)), 0.6); ra = -2.3 + s * 2.0; la = -0.3; }
      else if (mode === 'idle') { hy = Math.sin(ph * TAU) * 0.6; }
      else if (mode === 'look') { hx = 0.65; la = 0.1; ra = 0.1; }
      v.legL.rotation.x = ll; v.legR.rotation.x = lr; v.armL.rotation.x = la; v.armR.rotation.x = ra;
      v.head.rotation.set(hx, hy, 0); v.g.position.y = bob;
    }
    const face = (v: Vil, dx: number, dz: number) => { if (Math.abs(dx) + Math.abs(dz) > 1e-4) v.g.rotation.y = Math.atan2(-dx, -dz); };
    const along = (pts: [number, number][], u: number): [number, number, number, number] => {   // 꺾은선 위 위치와 진행 방향
      const L: number[] = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const s = clamp(u, 0, 1) * L[L.length - 1]; let i = 1; while (i < pts.length - 1 && L[i] < s) i++;
      const t = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), a = pts[i - 1], b = pts[i];
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), b[0] - a[0], b[1] - a[1]];
    };
    const vA = villager('v0'), vB = villager('v1');
    vgroup.add(vA.g, vB.g);
    // 오가는 주민들(2a~)
    const ROUTES: [number, number][][] = [
      [[-17, 3], [17, 3]], [[0, 13], [0, -6]], [[-7, -12], [-7, 3], [7, 3], [7, -12]], [[-12, 9], [-7, 3], [0, 3], [3.6, 1.6]],
      [[13, -8], [7, -8], [7, 3], [-2, 3]], [[0, -6], [0, 3], [-17, 3]], [[7, 3], [0, 3], [0, 13]], [[-7, 3], [-7, -12]],
      [[17, 3], [7, 3], [7, -12], [13, -8]], [[-12, 9], [-7, 3], [-17, 3]],
    ];
    const walkers = ROUTES.map((r, i) => { const v = villager(['v0', 'v1', 'v2'][i % 3]); vgroup.add(v.g); return { v, r, sp: 0.06 + (i % 4) * 0.012, off: i * 0.137 }; });
    // 물자 운반(2b): 창고 → 공사장, 먼 도시 창고 → 먼 공사장
    // 길을 따라 걷는다(집을 가로지르지 않게)
    const CARRY: { r: [number, number][]; far?: boolean }[] = [
      { r: [[-2.6, 1.8], [-2.6, 3], [-7, 3], [-7, -6.5], [-12.2, -6.5]] }, { r: [[-2.6, 1.8], [-2.6, 3], [12.6, 3], [13.4, 2.4]] },
      { r: [[-2.6, 1.8], [-2.6, 3], [0, 3], [0, 11.4]] }, { r: [[26, -16.8], [25.4, -18.6], [25, -20.4]], far: true },
    ];
    const carriers = CARRY.map((c, i) => { const v = villager(i === 3 ? 'v2' : 'v1'); const box = new THREE.Mesh(crate, crateMat); box.position.set(0, 1.86, 0); box.castShadow = true; v.g.add(box); vgroup.add(v.g); return { v, c, box }; });
    // 발견(3a): 채집 둘, 채석 둘
    const WORK: { x: number; z: number; kind: 'forage' | 'mine'; ry: number }[] = [
      { x: -12.2, z: -12.2, kind: 'forage', ry: 0.4 }, { x: -10.6, z: -13.4, kind: 'forage', ry: -0.6 },
      { x: -13.4, z: 0.6, kind: 'mine', ry: 1.4 }, { x: -13.2, z: 3.4, kind: 'mine', ry: 1.8 },
    ];
    const workers = WORK.map((w, i) => { const v = villager(['v2', 'v0', 'v1', 'v2'][i]); v.g.position.set(w.x, 0, w.z); v.g.rotation.y = w.ry; vgroup.add(v.g); return { v, w }; });

    // ---------- 지구(지도 → 지구본) ----------
    const eH = new Int16Array(earthBuf);
    const ehF = new Float32Array(720 * 360);
    for (let r = 0; r < 360; r++) for (let c = 0; c < 720; c++) ehF[(359 - r) * 720 + c] = eH[r * 720 + c];   // 0행 = 남쪽
    const heightAt = (lon: number, lat: number) => { const c = clamp(Math.floor((lon + 180) * 2), 0, 719), r = clamp(Math.floor((lat + 90) * 2), 0, 359); return ehF[r * 720 + c]; };
    E0 = Math.max(0, heightAt(LON0, LAT0)) * EXAG;
    const hTex = new THREE.DataTexture(ehF, 720, 360, THREE.RedFormat, THREE.FloatType);
    hTex.magFilter = hTex.minFilter = THREE.NearestFilter; hTex.wrapS = THREE.RepeatWrapping; hTex.needsUpdate = true;
    const NATS = [
      { lon: NAT_A.lon, lat: NAT_A.lat, r: 4.2, c: NAT_A.col }, { lon: NAT_B.lon, lat: NAT_B.lat, r: 4.6, c: NAT_B.col },
      { lon: 44, lat: 33, r: 0, c: '#c9504a' }, { lon: 31, lat: 27, r: 0, c: '#d8b14a' }, { lon: 69, lat: 27, r: 0, c: '#8a63c9' },
      { lon: 112, lat: 35, r: 0, c: '#d2683a' }, { lon: -95, lat: 18, r: 0, c: '#3fa38f' }, { lon: -72, lat: -13, r: 0, c: '#b84f8a' },
      { lon: -75, lat: 40, r: 0, c: NAT_A.col }, { lon: 135, lat: -25, r: 0, c: '#5b9bd5' },
    ];
    const eU = {
      uH: { value: hTex }, uMorph: { value: 0 }, uR: { value: ER }, uDeg: { value: DEG }, uLon0: { value: LON0 }, uLat0: { value: LAT0 }, uExag: { value: EXAG }, uE0: { value: 0 }, uRot: { value: ROT },
      uSun: { value: new THREE.Vector3(-0.4, 0.8, 0.45).normalize() }, uFogC: { value: new THREE.Color(BGC) }, uFogN: { value: 1e5 }, uFogF: { value: 2e5 },
      uNat: { value: NATS.map(n => new THREE.Vector4(n.lon, n.lat, n.r, 0)) }, uNatC: { value: NATS.map(n => new THREE.Color(n.c)) },
      uFogW: { value: new THREE.Vector4(NAT_B.lon, NAT_B.lat, 0, 0) }, uGreen: { value: 1 },
    };
    const earth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 540, 270), new THREE.ShaderMaterial({ vertexShader: EARTH_VS, fragmentShader: EARTH_FS, uniforms: eU }));
    eU.uE0.value = E0; earth.frustumCulled = false; scene.add(earth);
    // 별
    const stars = (() => { const r = rng(5), n = 2400, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = r() * 2 - 1, t = r() * TAU, s = Math.sqrt(1 - u * u); a.set([s * Math.cos(t) * 9e4, u * 9e4 - ER, s * Math.sin(t) * 9e4], i * 3); } const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(a, 3)); return new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xcfd8e6, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0 })); })();
    stars.frustumCulled = false; scene.add(stars);
    // 지도 위 인물(크게 키운 같은 모델): 만나는 두 주민, 두 나라 부대
    const MAPS = 105;
    const mvA = villager('v0'), mvB = villager('v3'); mvA.g.scale.setScalar(MAPS); mvB.g.scale.setScalar(MAPS); scene.add(mvA.g, mvB.g);
    const gray = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x7a7f88 });
    const armyA = Array.from({ length: 7 }, (_, i) => villager(i % 2 ? 'sa' : 'wa')), armyB = Array.from({ length: 7 }, (_, i) => villager(i % 2 ? 'sb' : 'wb'));
    [...armyA, ...armyB].forEach(v => { v.g.scale.setScalar(MAPS * 0.5); scene.add(v.g); });
    const oceanboat = M.oceanboat;
    const ships = [0, 1, 2, 3].map(() => { const o = mk('oceanboat'); o.scale.setScalar(260); scene.add(o); return o; });
    const SHIP_ROUTES: [number, number][][] = [[[-9, 43], [-35, 38], [-60, 35], [-75, 39]], [[72, 15], [90, 6], [105, -4], [125, -14], [135, -24]], [[5, 5], [-5, -5], [12, -30]], [[121, 31], [130, 34], [140, 37]]];
    void oceanboat;

    // ---------- 카메라 ----------
    type Cam = { tx: number; ty: number; tz: number; az: number; el: number; d: number; fov: number };
    const K = (tx: number, ty: number, tz: number, az: number, el: number, d: number, fov = 32): Cam => ({ tx, ty, tz, az, el, d, fov });
    const mixCam = (a: Cam, b: Cam, t: number): Cam => {
      const d = Math.exp(lerp(Math.log(a.d), Math.log(b.d), t));
      const wt = Math.abs(b.d - a.d) / Math.max(a.d, b.d) > 0.2 ? clamp((d - a.d) / (b.d - a.d), 0, 1) : t;
      return { tx: lerp(a.tx, b.tx, wt), ty: lerp(a.ty, b.ty, wt), tz: lerp(a.tz, b.tz, wt), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), d, fov: lerp(a.fov, b.fov, t) };
    };
    const camAt = (c: Cam) => {
      const ce = Math.cos(c.el);
      camera.position.set(c.tx + c.d * ce * Math.sin(c.az), c.ty + c.d * Math.sin(c.el), c.tz + c.d * ce * Math.cos(c.az));
      camera.fov = c.fov; camera.near = Math.max(0.05, c.d * 0.01); camera.far = c.d * 30 + ER * 6;
      camera.up.set(0, 1, 0); camera.lookAt(c.tx, c.ty, c.tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    };
    const tv = new THREE.Vector3();
    const proj = (p: THREE.Vector3) => { tv.copy(p).project(camera); return [((tv.x + 1) / 2) * W, ((1 - tv.y) / 2) * Hh, tv.z] as const; };
    const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);

    // ---------- 2D 도우미 ----------
    const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    function bubble(x: number, y: number, a: number, icon: string, s: number) {
      if (a <= 0.01) return;
      const w = 46 * s, h = 38 * s; g.globalAlpha = a;
      g.fillStyle = 'rgba(245,247,250,.96)'; rr(x - w / 2, y - h - 10 * s, w, h, 12 * s); g.fill();
      g.beginPath(); g.moveTo(x - 6 * s, y - 11 * s); g.lineTo(x, y); g.lineTo(x + 5 * s, y - 11 * s); g.fill();
      const cx = x, cy = y - 10 * s - h / 2; g.lineWidth = 2.2 * s; g.lineJoin = 'round';
      if (icon === 'hunger') { g.fillStyle = '#c9504a'; g.beginPath(); g.arc(cx - 2 * s, cy + 1 * s, 8 * s, 0, TAU); g.fill(); g.fillStyle = '#5a8a3a'; g.beginPath(); g.ellipse(cx + 3 * s, cy - 8 * s, 4 * s, 2 * s, -0.6, 0, TAU); g.fill(); }
      else if (icon === 'tree') { g.fillStyle = '#6b4226'; g.fillRect(cx - 2 * s, cy + 2 * s, 4 * s, 8 * s); g.fillStyle = '#3f7d4f'; g.beginPath(); g.arc(cx, cy - 3 * s, 9 * s, 0, TAU); g.fill(); }
      else if (icon === 'house') { g.fillStyle = '#b5483a'; g.beginPath(); g.moveTo(cx - 11 * s, cy); g.lineTo(cx, cy - 10 * s); g.lineTo(cx + 11 * s, cy); g.fill(); g.fillStyle = '#b9864b'; g.fillRect(cx - 8 * s, cy, 16 * s, 9 * s); g.fillStyle = '#3a2a1a'; g.fillRect(cx - 2.5 * s, cy + 3 * s, 5 * s, 6 * s); }
      else if (icon === 'empty') { g.fillStyle = 'rgba(12,16,22,.25)'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(cx + i * 9 * s, cy, 2.6 * s, 0, TAU); g.fill(); } }
      else if (icon === 'pause') { g.fillStyle = '#c9504a'; g.fillRect(cx - 7 * s, cy - 8 * s, 5 * s, 16 * s); g.fillRect(cx + 2 * s, cy - 8 * s, 5 * s, 16 * s); }
      else if (icon === 'letter') { g.fillStyle = '#f3e6c4'; g.strokeStyle = '#8a6b45'; rr(cx - 12 * s, cy - 8 * s, 24 * s, 16 * s, 2 * s); g.fill(); g.stroke(); g.beginPath(); g.moveTo(cx - 12 * s, cy - 8 * s); g.lineTo(cx, cy + 1 * s); g.lineTo(cx + 12 * s, cy - 8 * s); g.stroke(); g.fillStyle = '#c9504a'; g.beginPath(); g.arc(cx, cy + 1 * s, 3 * s, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }
    const puff = (x: number, y: number, t: number, s: number) => { if (t <= 0 || t >= 1) return; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4, r = (8 + 14 * eout(t)) * s; g.fillStyle = `rgba(230,225,210,${0.6 * (1 - t)})`; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, (5 + 4 * t) * s, 0, TAU); g.fill(); } };
    const pop = (o: THREE.Object3D, t0: number, k: number, base = 1) => { const on = k >= t0; o.visible = on; if (on) { const u = clamp((k - t0) / 0.07, 0, 1); o.scale.setScalar(base * (u < 1 ? eback(u) * 0.9 + 0.1 : 1)); } return on; };
    const v3 = new THREE.Vector3();
    const worldOf = (o: THREE.Object3D, y = 0) => { o.getWorldPosition(v3); v3.y += y; return v3; };

    // 기술 나무 마디
    const TECH = [
      { id: 'forage', name: '채집', x: 0, y: 0, lit: 1 }, { id: 'quarry', name: '채석', x: 0, y: 1, lit: 1 }, { id: 'chop', name: '벌목', x: 0, y: 2, lit: 1 },
      { id: 'pottery', name: '토기', x: 1, y: 0, lit: 0 }, { id: 'copper', name: '구리 제련', x: 1, y: 1, lit: 0 }, { id: 'stone', name: '석조 건축', x: 1, y: 2, lit: 0 },
    ];
    const TECH_EDGES: [number, number][] = [[0, 3], [1, 4], [1, 5], [2, 5]];
    const FILL = { pottery: [0.08, 0.42], copper: [0.22, 0.62], stone: [0.42, 0.84] } as Record<string, [number, number]>;

    // 하늘(발사 낮 · 마지막 땅거미) — 카메라를 따라다니는 큰 구
    const skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uA: { value: 0 }, uBg: { value: new THREE.Color(BGC) }, uSunD: { value: new THREE.Vector3(0.75, 0.12, -0.65).normalize() } };
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 uTop, uHor, uGlow, uSunD, uBg; uniform float uA; varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 c = mix(uHor, uTop, smoothstep(-.02, .55, d.y)); c += uGlow * pow(max(dot(d, uSunD), 0.), 5.) * (1. - smoothstep(0., .45, d.y)); gl_FragColor = vec4(mix(uBg, c, uA), 1.); }',
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false,
    }));
    skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
    // 발사 연기(복셀 상자)
    const SMN = 120, smoke = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xf2f3f5, emissive: 0x3a3c40 }), SMN);
    smoke.frustumCulled = false; vgroup.add(smoke);
    const smj = (() => { const r = rng(808); return Array.from({ length: SMN }, () => [r() * 2 - 1, r() * 2 - 1, r()]); })();
    const PAD = { x: 13, z: -13 };
    const rkY6b = (p9: number) => 2 + Math.pow(sm(0.2, 1, p9), 2.3) * 260;
    const C0 = new THREE.Vector3(0, -ER, 0), UPV = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0.45).normalize();
    const rocketSpace = (u: number, out = new THREE.Vector3()) => {
      const ang = u * u * 0.7, alt = 262 + Math.pow(u, 2) * ER * 0.62;
      out.copy(UPV).multiplyScalar(Math.cos(ang)).addScaledVector(SIDE, Math.sin(ang));
      return out.multiplyScalar(ER + alt).add(C0).add(padOff.set(PAD.x * (1 - u), 0, PAD.z * (1 - u)));
    };
    const v3b = new THREE.Vector3(), padOff = new THREE.Vector3();
    const KP = (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 32): Cam => { const dx = px - tx, dy = py - ty, dz = pz - tz, d = Math.hypot(dx, dy, dz); return { tx, ty, tz, az: Math.atan2(dx, dz), el: Math.asin(dy / d), d, fov }; };
    // 지구본 돌리기(5a 머무는 동안): 가로 드래그 = 지구 자전축, 세로 = 기울기. 손을 떼면 관성, 떠나면 원래 자리로
    const NORTH = new THREE.Vector3(0, 1, 0).applyMatrix3(ROT).normalize();
    const drag = { az: 0, el: 0, vaz: 0, down: false, lx: 0, ly: 0, active: false, used: false, last: -1 };
    canvas.addEventListener('pointerdown', e => { if (!drag.active) return; drag.down = true; drag.lx = e.clientX; drag.ly = e.clientY; drag.vaz = 0; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; });
    canvas.addEventListener('pointermove', e => {
      if (!drag.down) return; const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY;
      drag.az -= dx * 0.006; drag.vaz = -dx * 0.006; drag.el = clamp(drag.el + dy * 0.004, -0.7, 0.5); drag.used = true;
    });
    const endDrag = () => { drag.down = false; canvas.style.cursor = drag.active ? 'grab' : ''; };
    canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax2 = new THREE.Vector3(), off = new THREE.Vector3();
    const A = makeAnnot(g, { sans: SANS, fg: FG, muted: MUTED });
    const CRADLES = [['메소포타미아', 44, 33], ['나일', 31, 27], ['인더스', 69, 27], ['황하', 112, 35], ['메소아메리카', -95, 18], ['안데스', -72, -13]] as const;

    renderImpl = (pos, time, ptr) => {
      const p1 = P(pos, 1), p2 = P(pos, 2), p3 = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5), p6 = P(pos, 6), p7 = P(pos, 7), p8 = P(pos, 8), p9 = P(pos, 9), p10 = P(pos, 10), p11 = P(pos, 11);
      const cityMode = p8 > 0.25;
      const back = p11 > 0.07 ? 1 : 0;            // 6d: 처음 주민에게로 돌아옴
      const growK = p2;                            // 2a 진행
      const techK = p4;
      const dt = drag.last < 0 ? 0 : clamp(time - drag.last, 0, 0.1); drag.last = time;

      // ---------- 카메라 ----------
      const mapD = fitD(26 * DEG, 13 * DEG), frontD = fitD(11 * DEG, 6.2 * DEG);
      const K0 = K(0.6, 0.6, 3.8, 0.62, 0.62, 22), K1 = K(0.8, 0.6, 3.6, 0.8, 0.58, 19), K2 = K(0, 0, 1, 0.55, 0.82, fitD(40, 30) * 1.05), K3 = K(9, 0, -6, 0.48, 0.86, fitD(54, 38) * 1.04), K4 = K(-2, 0, -1, 0.6, 0.8, fitD(42, 30));
      const KM = K(((NAT_B.lon - LON0) / 2) * DEG, 0, -((NAT_B.lat - LAT0) / 2) * DEG, 0, 1.18, mapD), KF = K((MEET.lon - LON0) * DEG, 0, -(MEET.lat - LAT0) * DEG, 0.05, 1.02, frontD);
      const KG = K(0, -ER, 0, 0.0, 0.95, ER * 4.3, 30);
      let c = mixCam(K0, K1, eio(sm(0, 0.35, p1)));
      if (p1 > 0.6) c = mixCam(c, K(-1.2, 0.6, 6.2, 0.9, 0.5, 14), eio(sm(0.6, 1, p1)));
      if (p2 > 0) c = mixCam(c, K2, eio(sm(0, 0.7, p2)));
      if (p3 > 0) c = mixCam(c, K3, eio(p3));
      if (p4 > 0) c = mixCam(c, K4, eio(sm(0, 0.5, p4)));
      if (p5 > 0) c = mixCam(c, KM, eio(sm(0, 0.45, p5)));
      if (p6 > 0) c = mixCam(c, KF, eio(sm(0, 0.35, p6)));
      if (p7 > 0) c = mixCam(c, KG, eio(sm(0.05, 0.75, p7)));
      const rk = new THREE.Vector3();
      if (p8 > 0) c = mixCam(c, K(8.5, 1, -8, 0.55, 0.5, 46), eio(p8));                  // 6a: 지구본 → 도시
      if (p9 > 0) {                                                                       // 6b: 점화 → 상승(낮게 올려다보다 위에서 내려다보는 구도로)
        const y = rkY6b(p9), e = eio(sm(0.22, 1, p9));
        c = mixCam(c, KP(PAD.x + 13, 2.6, PAD.z + 15, PAD.x, 5.5, PAD.z, 46), eio(sm(0, 0.22, p9)));
        if (p9 > 0.22) c = mixCam(c, KP(PAD.x + lerp(13, 46, e), lerp(2.6, y + 34, e), PAD.z + lerp(15, 44, e), PAD.x, y + 2, PAD.z, 44), e);
      }
      if (p10 > 0) {                                                                      // 6c: 로켓을 따라가다 지구 밖으로 빠짐
        rocketSpace(p10, rk);
        const ch = KP(rk.x + 46, rk.y + 34, rk.z + 44, rk.x, rk.y + 2, rk.z, 44);
        c = mixCam(ch, K(0, -ER, 0, 0.45, 0.85, ER * 3.9, 30), eio(sm(0.1, 1, p10)));
      }
      if (back) { const k = sm(0.1, 1, p11); c = KP(lerp(2.9, 2.2, k), lerp(0.9, 1.05, k), lerp(12.6, 11.7, k), -1.8, 1.55, 7.7, 44); }
      if (ptr.on && pos < 4.5) { c.az += (ptr.x / W - 0.5) * 0.04; }
      camAt(c);
      // 지구본 돌리기
      drag.active = false;   // 영상: 끌어 돌리기 없음
      canvas.style.cursor = drag.active ? (drag.down ? 'grabbing' : 'grab') : '';
      if (drag.active) { if (!drag.down) { drag.az += drag.vaz; drag.vaz *= Math.pow(0.9, dt * 60); drag.az += dt * 0.05; } }
      else { const k = 1 - Math.exp(-dt * 3); drag.az = Math.atan2(Math.sin(drag.az), Math.cos(drag.az)) * (1 - k); drag.el *= 1 - k; drag.vaz = 0; }
      const gw = sm(0.6, 1, p7) * (1 - sm(0, 0.3, p8));
      if (gw > 0 && (Math.abs(drag.az) + Math.abs(drag.el)) > 1e-4) {
        off.copy(camera.position).sub(C0);
        qa.setFromAxisAngle(NORTH, drag.az * gw); off.applyQuaternion(qa);
        ax2.crossVectors(NORTH, off).normalize(); qb.setFromAxisAngle(ax2, drag.el * gw); off.applyQuaternion(qb);
        camera.position.copy(C0).add(off); camera.up.copy(UPV).lerp(NORTH, gw).normalize(); camera.lookAt(C0); camera.updateMatrixWorld();
      }
      const dCam = c.d;
      scene.fog = null;
      eU.uFogN.value = Math.max(dCam * 1.6, camera.position.y * 4); eU.uFogF.value = Math.max(dCam * 4, camera.position.y * 14);
      if (dCam > 3000) { eU.uFogN.value = 1e9; eU.uFogF.value = 2e9; }
      // 빛·하늘: 6b 낮 하늘, 6c 우주로 어두워짐, 6d 땅거미
      const dayA = Math.max(sm(0.55, 1, p8), sm(0, 0.3, p9)) * (1 - sm(0.25, 0.75, p10));
      skyU.uA.value = Math.max(dayA, back); skyDome.visible = skyU.uA.value > 0.01; skyDome.position.copy(camera.position);
      if (back) { skyU.uTop.value.setRGB(0.035, 0.06, 0.14); skyU.uHor.value.setRGB(0.22, 0.18, 0.28); skyU.uGlow.value.setRGB(0.9, 0.48, 0.28); }
      else { skyU.uTop.value.setRGB(0.22, 0.4, 0.64); skyU.uHor.value.setRGB(0.68, 0.79, 0.88); skyU.uGlow.value.setRGB(0.5, 0.42, 0.3); }
      sun.color.set(back ? 0xff9a5c : 0xfff1dc); sun.intensity = back ? 1.0 : 2.1;
      hemi.color.set(back ? 0x7d93c8 : 0xdde8ff); hemi.groundColor.set(back ? 0x241c2c : 0x40382a); hemi.intensity = back ? 1.0 : 1.25; warm.intensity = back ? 3.5 : 0;
      renderer.setClearColor(BGC);

      // ---------- 마을 ----------
      vgroup.visible = dCam < 6000 || back > 0;
      const wearK = growK + (p3 > 0 ? 1 : 0);
      tiles.forEach((t, i) => {
        let w = 0;
        if (t.road > 0) w = t.road * sm(t.wear + t.th * 0.12, t.wear + 0.3 + t.th * 0.12, wearK);
        if (p1 > 0 && t.wear === 0.02) w = Math.max(w, t.road * 0.6 * sm(0.2 + t.th * 0.3, 0.6 + t.th * 0.3, p1));
        tmpC.copy(t.base).lerp(GRASS_DIRT, w * 0.9);
        if (cityMode) tmpC.lerp(PAVED, t.road > 0.5 ? 0.9 : 0);
        ground.setColorAt(i, tmpC);
      });
      ground.instanceColor!.needsUpdate = true;
      const fall = sm(0.43, 0.5, p1);
      tree1.o.visible = fall < 1; tree1.o.rotation.z = -fall * 1.45; tree1.o.position.y = 0;
      tree1.stump.visible = fall >= 1 && growK < 0.24;
      const bk = sm(0.7, 0.9, p1);
      scaf.forEach((s, i) => { s.visible = p1 >= 0.7 && p1 < 0.9 && Math.floor(bk * 2.999) === i; });
      const stoneOn = techK >= FILL.stone[1];
      lotObjs.forEach(({ l, stages, city }, i) => {
        const sw = i === 0 ? [0.9, 0.3, 0.5] : [l.t, l.t + 0.16, l.t + 0.3];
        let st = -1;
        if (i === 0) { if (p1 >= 0.9) st = 0; if (growK >= sw[1]) st = 1; if (growK >= sw[2]) st = 2; }
        else { for (let n = 0; n < 3; n++) if (growK >= sw[n]) st = n; }
        if (stoneOn && st >= 1) st = 3;
        stages.forEach((o, n) => {
          o.visible = !cityMode && st === n;
          if (!o.visible) return;
          const k = n === 3 ? techK : i === 0 && n === 0 ? p1 : growK, t0 = n === 3 ? FILL.stone[1] : sw[n];
          const u = clamp((k - t0) / 0.06, 0, 1); o.scale.setScalar(u < 1 ? 0.15 + 0.85 * eback(u) : 1);
        });
        city.visible = cityMode && i > 0 && !(back && Math.hypot(l.x + 1.8, l.z - 7.7) < 9);   // 6d: 카메라 앞을 막는 건물은 뺀다
        if (cityMode && i === 0) { stages.forEach((o, n) => (o.visible = n === 0)); stages[0].scale.setScalar(1); }   // 첫 움집은 도시 한가운데 그대로
      });
      trees.forEach(t => { const lot = LOTS.find(l => Math.hypot(l.x - t.x, l.z - t.z) < 3.2); const cut = lot ? growK >= lot.t - 0.04 && lot.t > 0 : false; t.o.visible = !cut; t.stump.visible = cut && !cityMode; });
      const g2 = p2 > 0 || pos >= 2;
      townhall.forEach(o => (o.visible = false));
      if (cityMode) townhall[2].visible = true;
      else if (g2) { if (growK >= 0.62) pop(townhall[1], 0.62, growK); else if (growK >= 0.22) pop(townhall[0], 0.22, growK); }
      storehouse.visible = g2 && pop(storehouse, 0.34, growK); well.visible = g2 && pop(well, 0.44, growK); lumber.visible = g2 && pop(lumber, 0.5, growK);
      farms.forEach((f, fi) => { const st0 = 0.28 + fi * 0.06, stg = !g2 || cityMode || growK < st0 ? -1 : p3 > 0 || pos >= 3 ? 3 : Math.min(3, Math.floor((growK - st0) * 9)); f.c.forEach((o, sIdx) => (o.visible = sIdx === stg)); });
      kiln.visible = pop(kiln, FILL.pottery[1], techK) && !cityMode; smith.visible = pop(smith, FILL.copper[1], techK) && !cityMode;
      const p2b = p3 > 0 || pos >= 3;
      far.store.visible = far.h1.visible = far.h2.visible = (growK > 0.55 || pos >= 3) && !cityMode; far.site.visible = p2b && !cityMode;
      sites.forEach(s => (s.visible = p2b && pos < 4.6 && !cityMode));
      launch.visible = shipyard.visible = cityMode;
      const farLevel = 1 - sm(0.05, 0.62, p3);
      const mainN = p2b ? 6 + Math.round(2 * Math.sin(time * 1.3)) : 0, farN = p2b ? Math.round(7 * farLevel) : 0;
      pileMain.forEach((m, i) => (m.visible = i < mainN && !cityMode)); pileFar.forEach((m, i) => (m.visible = i < farN && !cityMode && pos < 4.6));

      // 주민 A·B
      vA.g.visible = (!cityMode && pos < 2.7) || back > 0; vB.g.visible = pos < 2.3 && !cityMode;
      if (back) {
        vA.g.position.set(-1.8, 0, 7.7); face(vA, 2.6, 3.4); pose(vA, 'idle', 0);
        const k = sm(0.12, 0.5, p11), pt = sm(0.42, 0.72, p11);
        vA.head.rotation.set(0.6 * k, -0.35 * k, 0); vA.armR.rotation.x = -2.75 * pt; vA.armR.rotation.z = -0.25 * pt; vA.armL.rotation.x = 0.05;
      }
      else if (p1 <= 0) { vA.g.position.set(-0.6, 0, 4.6); face(vA, 0.4, 1); pose(vA, 'idle', time * 0.25); }
      else {
        const A0: [number, number] = [-0.6, 4.6], T: [number, number] = [3.7, 1.25], H0: [number, number] = [-1.8, 7.5];
        if (p1 < 0.1) { vA.g.position.set(A0[0], 0, A0[1]); pose(vA, 'idle', time * 0.25); }
        else if (p1 < 0.33) { const u = sm(0.1, 0.33, p1); const [x, z, dx, dz] = along([A0, [1, 3.6], T], u); vA.g.position.set(x, 0, z); face(vA, dx, dz); pose(vA, 'walk', u * 6); }
        else if (p1 < 0.5) { vA.g.position.set(T[0], 0, T[1]); face(vA, TREE1.x - T[0], TREE1.z - T[1]); pose(vA, 'chop', sm(0.33, 0.47, p1) * 3, 'axe'); }
        else if (p1 < 0.7) { const u = sm(0.5, 0.7, p1); const [x, z, dx, dz] = along([T, [1, 3.6], [-1, 4.2], H0], u); vA.g.position.set(x, 0, z); face(vA, dx, dz); pose(vA, 'carry', u * 6); }
        else if (p1 < 0.92) { vA.g.position.set(H0[0], 0, H0[1]); face(vA, 0, -1); pose(vA, 'build', sm(0.7, 0.9, p1) * 4, 'hammer'); }
        else { vA.g.position.set(H0[0], 0, H0[1] + 0.2); face(vA, 0.2, 1); pose(vA, 'idle', time * 0.2); }
        if (p2 > 0) { const [x, z, dx, dz] = along([H0, [-1, 4], [0, 3], [7, 3]], (time * 0.05) % 1); vA.g.position.set(x, 0, z); face(vA, dx, dz); pose(vA, 'walk', time * 1.6); }
      }
      if (!back) { vB.g.position.set(1.1, 0, 4.1); face(vB, -0.6, 1); pose(vB, 'idle', time * 0.22 + 0.3); }
      walkers.forEach((w, i) => {
        const on = (g2 && growK >= 0.06 + i * 0.05 && pos < 4.6) || (cityMode && i % 2 === 0);
        w.v.g.visible = on; if (!on) return;
        const u = (time * w.sp + w.off) % 2, uu = u < 1 ? u : 2 - u;
        const [x, z, dx, dz] = along(w.r, uu); w.v.g.position.set(x, 0, z); face(w.v, u < 1 ? dx : -dx, u < 1 ? dz : -dz); pose(w.v, 'walk', time * 1.7 + i);
      });
      const carryPos: { u: number; r: [number, number][]; out: boolean; stalled: boolean }[] = [];
      carriers.forEach(({ v, c: cr, box }, i) => {
        const on = p2b && pos < 4.6 && !cityMode; v.g.visible = on; if (!on) return;
        const stalled = !!cr.far && p3 > 0.62;
        if (stalled) { v.g.position.set(cr.r[0][0] + 0.6, 0, cr.r[0][1] - 0.4); face(v, 0, 1); pose(v, 'idle', time * 0.2); box.visible = false; return; }
        const u = (time * (cr.far ? 0.22 : 0.075) + i * 0.27) % 2, out = u < 1, uu = out ? u : 2 - u;
        const [x, z, dx, dz] = along(cr.r, uu); v.g.position.set(x, 0, z); face(v, out ? dx : -dx, out ? dz : -dz); pose(v, 'walk', time * 1.8 + i);
        box.visible = out; if (out) { v.armL.rotation.x = v.armR.rotation.x = -2.9; }
        carryPos.push({ u: uu, r: cr.r, out, stalled });
      });
      const copperOn = techK >= FILL.copper[1];
      workers.forEach(({ v, w }, i) => {
        const on = (p4 > 0 || (pos >= 4 && pos < 4.6)) && !cityMode && pos < 4.6; v.g.visible = on; if (!on) return;
        pose(v, 'chop', time * 1.1 + i * 0.4, w.kind === 'mine' ? 'pick' : copperOn ? 'axe1' : 'club');
      });

      // ---------- 지구·지도 ----------
      const morph = p7 > 0 ? eio(sm(0.12, 0.7, p7)) : 0;
      eU.uMorph.value = morph;
      eU.uGreen.value = 1 - sm(0.3, 0.7, morph);
      earth.visible = !back;
      const natA = eU.uNat.value as THREE.Vector4[];
      const mapOn = sm(0.15, 0.45, p5);
      natA[0].z = 4.2 + 3 * sm(0.2, 0.9, p7); natA[0].w = mapOn;
      natA[1].z = 4.6 + 3 * sm(0.2, 0.9, p7); natA[1].w = mapOn;
      const spread = sm(0.25, 0.95, p7);
      [10, 9, 8, 11, 9, 8].forEach((rmax, n) => { natA[2 + n].z = rmax * spread; natA[2 + n].w = sm(0.2, 0.4, p7); });
      natA[8].z = 6 * sm(0.75, 1, p7); natA[8].w = sm(0.75, 0.85, p7);
      natA[9].z = 7 * sm(0.8, 1, p7); natA[9].w = sm(0.8, 0.9, p7);
      if (p8 > 0) { natA.forEach((n, i) => { if (i >= 2) { n.z = Math.max(n.z, [10, 9, 8, 11, 9, 8, 6, 7][i - 2] * 1.25); n.w = 1; } }); }
      { const hide = sm(0.05, 0.3, p9) * (1 - sm(0.2, 0.6, p10)); if (hide > 0) natA.forEach(n => (n.w *= 1 - hide)); }
      const fogW = eU.uFogW.value as THREE.Vector4;
      fogW.z = p5 > 0 && p7 < 0.3 ? 9 : 0; fogW.w = 30 * sm(0.86, 1, p5);
      stars.material.opacity = back ? 0.9 : sm(3000, 12000, dCam);
      const figOn = p5 > 0.3 && p7 < 0.15;
      mvA.g.visible = mvB.g.visible = figOn && p6 < 0.25;
      const meetU = sm(0.3, 0.55, p5), homeU = sm(0.58, 0.9, p5);
      if (mvA.g.visible) {
        const aLL: [number, number] = homeU > 0 ? [lerp(MEET.lon - 0.25, LON0 + 0.4, homeU), lerp(MEET.lat, LAT0 + 0.2, homeU)] : [lerp(MEET.lon - 1.6, MEET.lon - 0.25, meetU), MEET.lat];
        const bLL: [number, number] = [lerp(MEET.lon + 1.6, MEET.lon + 0.25, meetU), MEET.lat + 0.05];
        earthPos(aLL[0], aLL[1], Math.max(0, heightAt(aLL[0], aLL[1])) * EXAG, 0, mvA.g.position); earthPos(bLL[0], bLL[1], Math.max(0, heightAt(bLL[0], bLL[1])) * EXAG, 0, mvB.g.position);
        face(mvA, homeU > 0 ? -1 : 1, homeU > 0 ? 0.15 : 0); face(mvB, -1, 0);
        pose(mvA, meetU < 1 || (homeU > 0 && homeU < 1) ? 'walk' : 'idle', time * 1.6); pose(mvB, meetU < 1 ? 'walk' : 'idle', time * 1.6 + 0.5);
      }
      const armyOn = p6 > 0.1 && p7 < 0.2;
      const cutAt = 0.55, gather = eio(sm(0.1, 0.5, p6)), clash = sm(0.45, 0.65, p6);
      [armyA, armyB].forEach((army, s) => army.forEach((v, i) => {
        v.g.visible = armyOn; if (!armyOn) return;
        const row = i % 4, col = Math.floor(i / 4);
        const startLon = s === 0 ? LON0 + 1.5 : NAT_B.lon - 1.5, startLat = (s === 0 ? LAT0 : NAT_B.lat) + (row - 1.5) * 0.35;
        const frontLon = MEET.lon + (s === 0 ? -0.5 - col * 0.32 : 0.5 + col * 0.32) + (s === 0 ? 0.22 : -0.22) * clash;
        const frontLat = MEET.lat + (row - 1.5) * 0.3;
        const lo = lerp(startLon, frontLon, gather), la = lerp(startLat, frontLat, gather);
        earthPos(lo, la, Math.max(0, heightAt(lo, la)) * EXAG, 0, v.g.position);
        face(v, s === 0 ? 1 : -1, 0);
        const stopped = s === 1 && p6 > cutAt + 0.08;
        setMat(v.g, stopped ? gray : matS);
        pose(v, stopped ? 'still' : gather < 1 ? 'walk' : 'fight', time * 1.5 + i * 0.3, i % 2 ? 'sword' : 'club');
      }));
      ships.forEach((o, i) => {
        const u = sm(0.42 + i * 0.05, 0.92, p7); o.visible = p7 > 0.42 && p8 === 0 && u < 1 && u > 0;
        if (!o.visible) return;
        const [lo, la, dlo, dla] = along(SHIP_ROUTES[i], u);
        earthPos(lo, la, 4, morph, o.position);
        const ahead = earthPos(lo + dlo * 0.01, la + dla * 0.01, 4, morph, new THREE.Vector3());
        const up = morph > 0.5 ? o.position.clone().sub(C0).normalize() : new THREE.Vector3(0, 1, 0);
        o.up.copy(up); o.lookAt(ahead); o.rotateY(Math.PI);
      });
      // 로켓: 6b 점화·상승 → 6c 궤도로
      rocket.visible = cityMode && !back;
      if (p10 > 0) { rocketSpace(p10, rocket.position); const d2 = rocketSpace(Math.min(1, p10 + 0.01), new THREE.Vector3()).sub(rocket.position).normalize(); rocket.quaternion.setFromUnitVectors(UPV, d2); }
      else { const sh = p9 > 0.02 && p9 < 0.3 ? Math.sin(time * 70) * 0.03 : 0; rocket.position.set(PAD.x + sh, rkY6b(p9) - 2, PAD.z); rocket.quaternion.identity(); }
      flame.visible = p9 > 0.03 && p10 < 0.6; flame.position.y = -0.4; flame.scale.set(1 + sm(0.03, 0.2, p9) * 0.4, 0.8 + Math.sin(time * 40) * 0.2 + sm(0.2, 0.6, p9) * 2.5, 1 + sm(0.03, 0.2, p9) * 0.4);
      { // 연기 상자: 점화 때 땅에서 부풀고, 상승하며 기둥으로 남는다
        const ign = sm(0.02, 0.22, p9), asc = sm(0.2, 1, p9), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), eu = new THREE.Euler();
        const smokeOn = p9 > 0.02 && p10 < 0.7 && !back;
        smoke.visible = smokeOn;
        if (smokeOn) for (let i = 0; i < SMN; i++) {
          const [jx, jz, jr] = smj[i];
          let size = 0, x = PAD.x, y = 0, z = PAD.z;
          if (i < 30) { const age = clamp(ign * 1.3 - (i / 30) * 0.5, 0, 1) * 0.6 + asc * 0.7; if (age > 0) { const a2 = (i / 30) * TAU + jr; x += Math.cos(a2) * (1 + age * 4.5); z += Math.sin(a2) * (1 + age * 4.5); y = 0.3 + age * (0.6 + jr); size = 0.5 + age * 1.3; } }
          else { const b = (i - 30) / (SMN - 30); if (asc > b) { const age = asc - b; y = 2 + Math.pow(b, 2.3) * 260; x += jx * (0.3 + age * 3); z += jz * (0.3 + age * 3); size = Math.min(2.6, 0.5 + age * 5) * (1 - sm(0.8, 1, age)); } }
          q.setFromEuler(eu.set(jx, jz, jr)); sc.setScalar(Math.max(0.0001, size)); ps.set(x, y, z);
          smoke.setMatrixAt(i, m4.compose(ps, q, sc));
        }
        smoke.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);

      // ---------- 덧그림 ----------
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.clearRect(0, 0, W, Hh);
      if (!mobile) { const gr = g.createLinearGradient(0, 0, V.x, 0); gr.addColorStop(0, alpha(BGC, 0.94)); gr.addColorStop(0.6, alpha(BGC, 0.62)); gr.addColorStop(1, alpha(BGC, 0)); g.fillStyle = gr; g.fillRect(0, 0, V.x, Hh); }
      else { const gr = g.createLinearGradient(0, Hh * 0.55, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(0.35, alpha(BGC, 0.92)); gr.addColorStop(1, alpha(BGC, 1)); g.fillStyle = gr; g.fillRect(0, Hh * 0.55, W, Hh * 0.45); }
      { const gr = g.createLinearGradient(0, Hh - 120, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(1, alpha(BGC, 0.75)); g.fillStyle = gr; g.fillRect(0, Hh - 120, W, 120); }
      const s = 1.45, csz = 17;   // 영상 1920 폭에 맞춘 글자
      const P3 = (x: number, y: number, z: number) => proj(v3.set(x, y, z));

      // 1a·1b: 말풍선(빈 → 배고픔 → 나무 → 집) + 걸어간 길
      if (pos < 1.95 && !back) {
        const hp = proj(worldOf(vA.head, 1.0));
        let icon = 'empty', a = 0.9;
        if (p1 > 0) { icon = p1 < 0.13 ? 'hunger' : p1 < 0.33 ? 'tree' : 'house'; a = p1 >= 0.33 && p1 < 0.5 ? 0 : 1 - sm(0.86, 0.94, p1); }
        bubble(hp[0], hp[1] + Math.sin(time * 2) * 2, a, icon, s);
        if (p1 > 0.1) {
          const pts: (readonly [number, number, number])[] = [];
          const segs: [[number, number][], number, number][] = [[[[-0.6, 4.6], [1, 3.6], [3.7, 1.25]], 0.1, 0.33], [[[3.7, 1.25], [1, 3.6], [-1, 4.2], [-1.8, 7.5]], 0.5, 0.7]];
          for (const [pp, a0, a1] of segs) { const u = sm(a0, a1, p1); if (u <= 0) continue; for (let q = 0; q <= 24; q++) { const [x, z] = along(pp, (q / 24) * u); pts.push(P3(x, 0.05, z)); } }
          A.comet(pts, 1, { col: '#ffd78c', tail: 4000, w: 2, a: 0.85 * (1 - sm(0, 0.4, p2)) });
        }
        if (p1 >= 0.9 && p1 < 1) { const hp2 = P3(LOTS[0].x, 0.5, LOTS[0].z); puff(hp2[0], hp2[1], sm(0.9, 1, p1), s); }
      }
      if (p2 > 0 && p2 < 1) lotObjs.forEach(({ l }, i) => { if (i === 0) return; for (const tt of [l.t, l.t + 0.16, l.t + 0.3]) { const u = (growK - tt) / 0.07; if (u > 0 && u < 1) { const sp = P3(l.x, 0.4, l.z); puff(sp[0], sp[1], u, s * 0.7); } } });
      // 2b: 짐 진 주민 뒤로 빛 꼬리, 창고 칩(재고 눈금), 먼 도시는 창고가 비면 공사 멈춤
      const flowA = sm(0.05, 0.3, p3) * (1 - sm(0, 0.3, p4));
      if (flowA > 0) {
        carryPos.forEach(cp => {
          if (cp.stalled || !cp.out) return;
          const pts: (readonly [number, number, number])[] = [];
          for (let q = 0; q <= 10; q++) { const [x, z] = along(cp.r, Math.max(0, cp.u - 0.22) + (q / 10) * Math.min(cp.u, 0.22)); pts.push(P3(x, 0.06, z)); }
          A.comet(pts, 1, { col: '#ffd78c', tail: 4000, w: 2.2, a: flowA });
        });
        const st = P3(-2.6, 3.2, 0.6), fs2 = P3(26, 3.2, -18), site = P3(25, 1.6, -21.6);
        A.callout(st[0], st[1], '창고', { a: flowA, dot: '#5fc4a8', gauge: 0.72 + 0.08 * Math.sin(time * 1.3), gaugeCol: '#5fc4a8', size: csz, dir: -1 });
        const empty = farLevel < 0.02;
        A.callout(fs2[0], fs2[1], '먼 도시 창고', { a: flowA, tone: empty ? 'warn' : 'default', sub: empty ? '비었음' : undefined, gauge: farLevel, gaugeCol: farLevel < 0.3 ? '#f0605a' : '#e2b45c', size: csz, dir: -1 });
        const stopA = sm(0.66, 0.8, p3) * flowA;
        if (stopA > 0) { A.pulse(site[0], site[1], time * 0.8, '#f0605a', 16, stopA); A.callout(site[0], site[1], '자재 없음', { a: stopA, tone: 'warn', sub: '공사 멈춤', size: csz, dir: 1, rise: 26 }); }
      }
      // 3a: 기술 나무 + 빛 조각
      const tA = sm(0, 0.18, p4) * (1 - sm(0, 0.25, p5));
      if (tA > 0) {
        // 칸은 여백·알약 크기로 계산(알약이 상자 밖으로 나가지 않게)
        const pw = mobile ? 196 : 272, ph = mobile ? 134 : 178, px = V.x + V.w - pw - 6, py = V.y + 6;
        const pad = mobile ? 12 : 16, titleH = mobile ? 30 : 36, pillW = mobile ? 70 : 98, pillH = mobile ? 18 : 20;
        const colGap = pw - 2 * pad - 2 * pillW, rowStep = (ph - titleH - pad - pillH) / 2;
        g.globalAlpha = tA; g.fillStyle = 'rgba(9,13,19,.86)'; rr(px, py, pw, ph, 12); g.fill(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = MUTED; g.font = SANS(csz, 600); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('발견의 나무', px + pad, py + (mobile ? 10 : 13));
        const nx = (t: { x: number; y: number }) => px + pad + t.x * (pillW + colGap), ny = (t: { x: number; y: number }) => py + titleH + t.y * rowStep;
        const fillOf = (id: string) => FILL[id] ? sm(FILL[id][0], FILL[id][1], techK) : 1;
        TECH_EDGES.forEach(([a, b]) => { const Aa = TECH[a], Bn = TECH[b]; g.strokeStyle = alpha(FG, 0.18 + 0.4 * (fillOf(Bn.id) >= 1 ? 1 : 0)); g.lineWidth = 1.4; g.beginPath(); g.moveTo(nx(Aa) + pillW, ny(Aa) + pillH / 2); g.lineTo(nx(Bn), ny(Bn) + pillH / 2); g.stroke(); });
        TECH.forEach(t => {
          const f = fillOf(t.id), on = f >= 1, x = nx(t), y = ny(t), w = pillW, h = pillH;
          g.fillStyle = '#141b24'; rr(x, y, w, h, h / 2); g.fill();
          if (f > 0.01) { g.fillStyle = alpha(ACC, on ? 0.95 : 0.55); rr(x, y, Math.max(h, w * f), h, h / 2); g.fill(); }
          if (on && t.lit === 0) { g.save(); g.shadowColor = ACC; g.shadowBlur = 14; g.strokeStyle = ACC; rr(x, y, w, h, h / 2); g.stroke(); g.restore(); }
          g.fillStyle = on ? '#14110a' : FG; g.font = SANS(csz - 1, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.name, x + w / 2, y + h / 2 + 0.5);
        });
        workers.forEach(({ w }, wi) => {
          const target = w.kind === 'forage' ? TECH[3] : wi === 2 ? TECH[4] : TECH[5];
          const range = FILL[target.id];
          const from = P3(w.x, 1.4, w.z), to = [nx(target) + pillW / 2, ny(target) + pillH / 2];
          for (let q = 0; q < 6; q++) {
            const t0 = range[0] - 0.06 + q * ((range[1] - range[0]) / 6), u = (techK - t0) / 0.16;
            if (u <= 0 || u >= 1) continue;
            const pts: [number, number][] = [];
            const mx = lerp(from[0], to[0], 0.5), my = Math.min(from[1], to[1]) - 80;
            for (let k2 = 0; k2 <= 12; k2++) { const e = eio(u) * (k2 / 12); pts.push([(1 - e) * (1 - e) * from[0] + 2 * e * (1 - e) * mx + e * e * to[0], (1 - e) * (1 - e) * from[1] + 2 * e * (1 - e) * my + e * e * to[1]]); }
            A.comet(pts, 1, { col: '#ffd78c', tail: 46, w: 2.4, a: tA });
          }
        });
        g.globalAlpha = 1;
      }
      // 4a·4b: 수도 칩, 편지가 걸어간 길, 소식 도착, 보급 흐름과 끊김
      if (p5 > 0.25 && p7 < 0.35) {
        const na = sm(0.25, 0.45, p5) * (1 - sm(0.1, 0.35, p7));
        const capA = proj(earthPos(LON0, LAT0, 0, morph)), capB = proj(earthPos(NAT_B.lon, NAT_B.lat, 0, morph));
        const rev = Math.min(1, sm(0.88, 1, p5) + (p6 > 0 ? 1 : 0));
        const mark = (x: number, y: number, col: string, a: number) => { if (a <= 0.01) return; g.save(); g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); g.strokeStyle = '#0c1016'; g.lineWidth = 2; g.stroke(); g.restore(); A.pulse(x, y, time * 0.6, col, 16, a); };
        mark(capA[0], capA[1], NAT_A.col, na); mark(capB[0], capB[1], NAT_B.col, na * rev);
        A.chip(capA[0], capA[1] + 36, NAT_A.name, { a: na, dot: NAT_A.col, sub: '수도', size: csz });
        A.chip(capB[0], capB[1] + 36, NAT_B.name, { a: na * rev, dot: NAT_B.col, sub: '수도', size: csz });
        A.chip(capB[0], capB[1] + 8, '아직 모르는 땅', { a: na * (1 - rev) * 0.9, dot: '#5b6575', size: csz });
        if (mvA.g.visible && p5 > 0.52 && p6 < 0.2) {
          const hp = proj(worldOf(mvA.head, MAPS * 1.2));
          bubble(hp[0], hp[1], sm(0.52, 0.58, p5) * (1 - sm(0.9, 0.96, p5)), 'letter', s);
          const trail: (readonly [number, number, number])[] = [];
          for (let q = 0; q <= 16; q++) { const u = (q / 16) * homeU; trail.push(proj(earthPos(lerp(MEET.lon - 0.25, LON0 + 0.4, u), lerp(MEET.lat, LAT0 + 0.2, u), 6, 0))); }
          if (homeU > 0.01) A.comet(trail, 1, { col: '#f3e6c4', tail: 4000, w: 2.2, a: 0.9 * (1 - sm(0.95, 1, p5)) });
        }
        if (p5 > 0.86 && p6 < 0.3) A.callout(capA[0], capA[1], '소식 도착', { a: sm(0.86, 0.92, p5) * (1 - sm(0.1, 0.3, p6)), tone: 'ok', sub: '이웃 나라를 알게 됨', size: csz, dir: -1 });
        if (armyOn) {
          const sa = sm(0.25, 0.45, p6) * (1 - sm(0.05, 0.2, p7));
          const road = (lo0: number, la0: number, lo1: number, la1: number, bend: number) => Array.from({ length: 21 }, (_, q) => { const u = q / 20; return proj(earthPos(lerp(lo0, lo1, u), lerp(la0, la1, u) + Math.sin(u * Math.PI) * bend, 10, 0)); });
          const ra = road(LON0, LAT0, MEET.lon - 1.2, MEET.lat, 0.5), rb = road(NAT_B.lon, NAT_B.lat, MEET.lon + 1.2, MEET.lat, -0.5);
          A.flow(ra, time, { col: NAT_A.col, a: sa, n: 5, speed: 0.4 });
          const cut = p6 > cutAt;
          A.flow(rb, time, { col: NAT_B.col, a: sa, n: 5, speed: 0.4, upTo: cut ? 0.48 : 1 });
          if (cut) {
            const cp = rb[10], ca = sm(cutAt, cutAt + 0.06, p6) * sa;
            A.pulse(cp[0], cp[1], time * 1.4, '#f0605a', 18, ca);
            g.save(); g.globalAlpha = ca; g.strokeStyle = '#f0605a'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(cp[0] - 7, cp[1] - 7); g.lineTo(cp[0] + 7, cp[1] + 7); g.moveTo(cp[0] + 7, cp[1] - 7); g.lineTo(cp[0] - 7, cp[1] + 7); g.stroke(); g.restore();
            A.callout(cp[0], cp[1], '보급로 끊김', { a: ca, tone: 'warn', size: csz, dir: 1, rise: -34 });
          }
          const fa = proj(earthPos(MEET.lon - 1.0, MEET.lat + 1.0, 60, 0)), fb = proj(earthPos(MEET.lon + 1.0, MEET.lat + 1.0, 60, 0));
          A.chip(fa[0], fa[1], '보급 유지', { a: sm(0.45, 0.6, p6) * sa, tone: 'ok', size: csz });
          A.chip(fb[0], fb[1], '보급 없음', { a: sm(cutAt + 0.08, cutAt + 0.16, p6) * sa, tone: 'warn', sub: '진격 멈춤', size: csz });
          if (p6 > 0.5) for (let q = 0; q < 6; q++) { const ph = (time * 2.2 + q * 0.37) % 1, sp2 = proj(earthPos(MEET.lon + (q - 2.5) * 0.04, MEET.lat + (q - 2.5) * 0.25, 40, 0)); g.fillStyle = `rgba(255,220,140,${(1 - ph) * 0.9 * sa})`; g.beginPath(); g.arc(sp2[0] + Math.sin(q * 9) * 8 * ph, sp2[1] - 10 * ph, 2.5 * (1 - ph) + 1, 0, TAU); g.fill(); }
        }
      }
      // 5a: 뱃길(지나온 길 + 배 앞의 빛), 발상지 칩, 지구 돌리기 안내
      if (p7 > 0.4 && p8 < 0.3) {
        const sa = sm(0.4, 0.5, p7) * (1 - sm(0, 0.15, p8));
        SHIP_ROUTES.forEach((r, i) => {
          const u = sm(0.42 + i * 0.05, 0.92, p7); if (u <= 0) return;
          const pts = Array.from({ length: 25 }, (_, q) => { const f = (q / 24) * u, [lo, la] = along(r, f); return proj(earthPos(lo, la, 8 + Math.sin(f * Math.PI) * 140, morph)); }).filter(p => p[2] < 1);
          g.save(); g.globalAlpha = sa * 0.22; g.strokeStyle = '#e6ebf1'; g.lineWidth = 1; g.beginPath(); pts.forEach(([x, y], k2) => (k2 ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
          if (u < 1) A.comet(pts, 1, { col: '#e6ebf1', tail: 70, w: 1.8, a: sa });
          if (u >= 1) { const [lo, la] = r[r.length - 1]; const q = proj(earthPos(lo, la, 8, morph)); A.pulse(q[0], q[1], time * 0.9, '#e6ebf1', 12, sa); }
        });
        const camDir = new THREE.Vector3();
        CRADLES.forEach(([name, lo, la], i) => {
          const wp = earthPos(lo, la, 0, morph, new THREE.Vector3()); const nrm = wp.clone().sub(C0).normalize();
          camDir.copy(camera.position).sub(wp).normalize(); const face2 = nrm.dot(camDir);
          const a = sa * sm(0.3, 0.55, p7 - i * 0.02) * sm(0.15, 0.45, face2); if (a <= 0.01) return;
          const q = proj(wp); A.chip(q[0], q[1] - 8, name, { a, dot: ['#c9504a', '#d8b14a', '#8a63c9', '#d2683a', '#3fa38f', '#b84f8a'][i], size: csz - 1 });
        });
        if (drag.active && !drag.down) A.chip(V.x + V.w / 2, V.y + 2, drag.used ? '드래그로 돌리기' : '드래그해서 지구를 돌려 보세요', { a: sa * (drag.used ? 0.5 : 0.95) * sm(0.9, 1, p7), dot: '#5fc4a8', size: csz });
      }
      // 6a: 발사대·우주 조선소
      const la6 = sm(0.72, 0.95, p8) * (1 - sm(0, 0.15, p9));
      if (la6 > 0) { const lp = P3(PAD.x, 5.6, PAD.z), sy2 = P3(17, 3.4, -4); A.callout(lp[0], lp[1], '발사대', { a: la6, size: csz, dir: 1 }); A.callout(sy2[0], sy2[1], '우주 조선소', { a: la6, size: csz, dir: 1, rise: 22 }); }
      // 6b: 점화 → 발사
      if (p9 > 0.03 && p9 < 0.5) { const lp = P3(PAD.x, 1.2, PAD.z); A.chip(lp[0], lp[1] + 46, p9 < 0.22 ? '점화' : '발사', { a: sm(0.03, 0.08, p9) * (1 - sm(0.38, 0.5, p9)), tone: 'warn', dot: '#ffb35a', size: csz }); }
      // 6c: 궤적 — 지나온 길이 빛나고 머리에 로켓
      if (p10 > 0.02 && !back) {
        const pts: (readonly [number, number, number])[] = [];
        for (let q = 0; q <= 90; q++) { const p2_ = proj(rocketSpace((q / 90) * p10, v3b)); if (p2_[2] < 1) pts.push(p2_); }
        A.comet(pts, 1, { col: '#ffd78c', tail: 4000, w: 2.2, a: 0.95 });
        const hd = pts[pts.length - 1]; if (hd) { const gr = g.createRadialGradient(hd[0], hd[1], 0, hd[0], hd[1], 22); gr.addColorStop(0, 'rgba(255,244,214,.95)'); gr.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = gr; g.fillRect(hd[0] - 22, hd[1] - 22, 44, 44); }
      }
      // 6d: 어두워졌다가 처음 주민에게 — 하늘에 오르는 빛
      if (p11 > 0) {
        const f = sm(0, 0.06, p11) * (1 - sm(0.08, 0.26, p11));
        if (back) {
          const h = 0.18 + 0.82 * sm(0.14, 1, p11), tw = 0.85 + 0.15 * Math.sin(time * 3);
          const pts: [number, number][] = []; for (let q = 0; q <= 30; q++) { const u = q / 30; pts.push([V.x + V.w * lerp(0.9, 0.7, u) + Math.sin(u * 3) * 8, V.y + V.h * lerp(0.5, 0.02, Math.pow(u, 0.8))]); }
          A.comet(pts, h, { col: '#ffd9a0', tail: 170, w: 2.6, a: tw * sm(0.14, 0.3, p11) });
          const hp = pts[Math.round(h * (pts.length - 1))]; const gr = g.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 26); gr.addColorStop(0, `rgba(255,240,210,${0.9 * tw * sm(0.14, 0.3, p11)})`); gr.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = gr; g.fillRect(hp[0] - 26, hp[1] - 26, 52, 52);
        }
        if (f > 0) { g.fillStyle = `rgba(6,8,12,${f})`; g.fillRect(0, 0, W, Hh); }
      }
    };
    built = true;
  }

  function render(pos: number, time: number, ptr: Ptr) { if (built) renderImpl(pos, time, ptr); }
  function still(pos: number) {
    render(pos, 0, { x: 0, y: 0, on: false });
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    const x = c.getContext('2d')!; x.drawImage(canvas, 0, 0); x.drawImage(ov, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.85);
  }

  resize();
  const ready = Promise.all([build(), document.fonts?.ready ?? Promise.resolve()]).then(() => undefined);
  return { resize, render, still, ready, beats: CIV.durations.length };
}
