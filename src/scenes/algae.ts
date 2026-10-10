// 녹조 탐지 장면 — plan/screens.md §5-5 (AL-1a … AL-5b). Three.js(3D 저수지·드론·사진 조각) + 2D 덧그림(판정 범례·우선순위 원·정보창·날짜 띠·정보 페이지).
// 축 원리: 흩어진 사진 조각이 한 장의 지도가 되고, 위험한 곳부터 순위가 매겨진다.
// 모든 것은 시드 고정 절차 생성(시연 데이터). render(pos, time): pos = 비트 b + 전환 진행 k, k = 0 이면 비트 b 의 멈춘 화면.
import * as THREE from 'three';
import { ALGAE } from './algae.meta';

type Ptr = { x: number; y: number; on: boolean };
THREE.ColorManagement.enabled = false;   // 색 값을 그대로(sRGB 값) 쓴다 — 셰이더도 같은 공간에서 계산

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
const eback = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------- 지형(시드 고정) ----------------
function hash2(i: number, j: number) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function fbm(x: number, z: number, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { s += a * vnoise(x * f + k * 17.3, z * f - k * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; }
function ridged(x: number, z: number, o = 5) { let s = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { const r = 1 - Math.abs(2 * vnoise(x * f + k * 31.7, z * f + k * 7.9) - 1); s += a * r * r; n += a; a *= 0.5; f *= 2.1; } return s / n; }

// 물줄기(골짜기 중심선): [x, z, 반폭]. 동쪽 끝이 댐, 서쪽이 상류. 지류 넷.
const CHANNELS: [number, number, number][][] = [
  [[210, 22, 5], [170, 18, 6], [130, 12, 9], [104, 10, 13], [80, 6, 17], [55, -2, 19], [30, 2, 18], [5, 8, 17], [-20, 2, 16], [-45, -6, 15], [-70, -4, 13], [-95, -2, 11], [-118, -6, 7], [-150, -10, 3], [-200, -14, 2]],
  [[48, -1, 10], [40, -20, 9], [30, -38, 7], [24, -52, 4.5], [20, -68, 2]],
  [[-12, 5, 9], [-22, 22, 8.5], [-30, 40, 6.5], [-38, 56, 4], [-44, 72, 2]],
  [[-62, -5, 8], [-72, -24, 7], [-84, -40, 5.5], [-96, -56, 3]],
  [[76, 8, 7], [81, 21, 5], [86, 32, 2.5]],
];
function chanV(x: number, z: number) {
  let best = 1e9;
  for (const c of CHANNELS) for (let i = 0; i < c.length - 1; i++) {
    const [ax, az, aw] = c[i], [bx, bz, bw] = c[i + 1];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1);
    const px = ax + dx * t - x, pz = az + dz * t - z;
    const v = Math.sqrt(px * px + pz * pz) / (aw + (bw - aw) * t);
    if (v < best) best = v;
  }
  return best;
}
// 댐: 상류로 볼록한 아치. 중심 (163, 10), 반경 60, 각도 ±0.5
const DAM = { cx: 163, cz: 10, R: 60, th: 0.5, top: 3, bot: -28 };
const damX = (z: number) => { const dz = clamp(z - DAM.cz, -DAM.R * Math.sin(DAM.th), DAM.R * Math.sin(DAM.th)); return DAM.cx - Math.sqrt(DAM.R * DAM.R - dz * dz); };
let lastV = 0;
function H(x: number, z: number) {
  let v = chanV(x, z);
  v += (fbm(x * 0.035 + 11, z * 0.035 - 4, 3) - 0.5) * 0.6;
  lastV = v;
  const inner = -6.5 * (1 - sm(0.12, 1.04, v));
  const ridge = ridged(x * 0.0105 + 3.1, z * 0.0105 - 1.7, 5);
  const n2 = fbm(x * 0.02 - 7, z * 0.02 + 3, 3);
  const outer = (12 + 54 * ridge) * sm(1.0, 3.9, v) * (0.5 + 0.5 * n2) + 2.2 * clamp(v - 1, 0, 2.4);
  let h = inner + outer + (fbm(x * 0.12, z * 0.12, 2) - 0.5) * 1.1 * sm(0.95, 1.5, v);
  if (x > 100) h -= 24 * sm(100, 108, x) * (1 - sm(1.25, 2.3, v));   // 댐 아래 하류 골짜기
  return h;
}

// 측량 범위(사진·판정 격자) = x ±120, z ±66
const BX = 120, BZ = 66;
// 녹조가 짙은 곳(시연): x, z, 반경, 세기, 구역 이름
const HOT: [number, number, number, number, string][] = [
  [26, -46, 13, 0.95, '남동 지류'], [-98, -4, 17, 0.88, '상류 본류'], [-31, 40, 12, 0.84, '북측 지류'],
  [-84, -38, 10, 0.74, '남서 지류'], [82, 22, 7, 0.7, '댐 앞 우안'], [8, 6, 22, 0.36, '중앙 본류'],
];
function density(x: number, z: number, v: number) {
  let d = 0.06 + 0.22 * fbm(x * 0.03 + z * 0.008, z * 0.07, 4);
  for (const [hx, hz, r, a] of HOT) { const dx = x - hx, dz = z - hz; d += a * Math.exp(-(dx * dx + dz * dz) / (r * r)); }
  d += 0.26 * sm(0.62, 1.0, v);
  const st = fbm(x * 0.022 + z * 0.006, z * 0.06 - x * 0.004, 4);
  return clamp(d * (0.6 + 0.8 * st), 0, 1);
}

// ---------------- 셰이더 ----------------
const GLSL_COMMON = /* glsl */`
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uCam;
uniform float uFogD; uniform float uFogK; uniform float uDim; uniform float uMap; uniform float uPhoto; uniform float uTime;
uniform sampler2D uNoise; uniform sampler2D uClass;
float n2(vec2 p){ return texture2D(uNoise, p).r; }
vec3 skyCol(vec3 d){
  float y = d.y;
  vec3 hz = vec3(.78,.76,.72), md = vec3(.45,.54,.63), zn = vec3(.1,.15,.22);
  vec3 c = mix(hz, md, smoothstep(0., .22, y)); c = mix(c, zn, smoothstep(.22, .9, y));
  c = mix(c, hz * .55, smoothstep(0., -.35, y));
  float s = max(dot(d, uSun), 0.);
  c += vec3(1., .78, .52) * (pow(s, 8.) * .38 + pow(s, 700.) * 1.8);
  return c;
}
vec2 bUv(vec3 w){ return vec2((w.x + ${BX.toFixed(1)}) / ${(2 * BX).toFixed(1)}, (${BZ.toFixed(1)} - w.z) / ${(2 * BZ).toFixed(1)}); }
float inBox(vec2 u){ return step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); }
vec3 finish(vec3 col, vec3 w, float h, float isWater){
  vec3 V = w - uCam; float d = length(V);
  vec3 fc = skyCol(normalize(vec3(V.x, max(V.y * .25, 0.), V.z)));
  float f = 1. - exp(-pow(d * uFogD, 1.5));
  col = mix(col, fc, f * (1. - uPhoto) * uFogK);
  // 지도 모드: 어두운 바탕 + 등고선
  float e = h / 4., fw = max(fwidth(e), 1e-4), dd = min(fract(e), 1. - fract(e));
  float cl = 1. - smoothstep(0., fw * 1.1, dd);
  float e5 = h / 20., fw5 = max(fwidth(e5), 1e-4), d5 = min(fract(e5), 1. - fract(e5));
  float cl5 = 1. - smoothstep(0., fw5 * 1.4, d5);
  float lum = dot(col, vec3(.3, .59, .11));
  vec3 mapc = vec3(.062, .078, .1) + lum * .07;
  mapc += (cl * .55 + cl5 * .5) * vec3(.13, .17, .2) * (1. - isWater);
  mapc = mix(mapc, vec3(.05, .085, .12), isWater);
  col = mix(col, mapc, uMap);
  col = mix(col, col * .16 + vec3(.012, .016, .022), uDim);
  return col;
}
`;
const LIT_VS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vC;
attribute vec3 aCol;
void main(){
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec4 w = m * vec4(position, 1.);
  vW = w.xyz; vN = normalize(mat3(m) * normal); vC = aCol;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LIT_FS = /* glsl */`
${GLSL_COMMON}
uniform vec3 uBase;
varying vec3 vW; varying vec3 vN; varying vec3 vC;
void main(){
  vec3 N = normalize(vN); float h = vW.y; float slope = 1. - N.y;
  float nn = n2(vW.xz * .0009) * .5 + n2(vW.xz * .004) * .3 + n2(vW.xz * .016) * .2;
  vec3 c;
  #if KIND == 0
    vec3 forest = mix(vec3(.10,.18,.14), vec3(.21,.29,.19), nn);
    vec3 meadow = mix(vec3(.27,.33,.2), vec3(.36,.39,.25), nn);
    vec3 rock = mix(vec3(.34,.35,.35), vec3(.52,.51,.49), nn);
    vec3 sand = vec3(.52,.5,.43), mud = vec3(.24,.24,.2);
    c = mix(forest, meadow, smoothstep(.62, .8, nn) * (1. - smoothstep(10., 30., h)));
    c = mix(c, rock, smoothstep(.36, .62, slope + (nn - .5) * .2));
    c = mix(c, rock * 1.06, smoothstep(48., 75., h));
    c = mix(sand, c, smoothstep(.5, 2.2, h + (nn - .5) * 1.4));
    c = mix(mud, c, smoothstep(-1.6, 0., h));
  #elif KIND == 1
    float ang = atan(vW.z - ${DAM.cz.toFixed(1)}, ${DAM.cx.toFixed(1)} - vW.x);
    float gate = step(fract(ang * 30.), .07) * step(N.y, .9) * step(-12., vW.y);
    c = uBase * (.9 + .14 * n2(vec2(vW.z * .02, vW.y * .01))) * (1. - gate * .45);
    c = mix(c, vec3(.32,.33,.34), step(.9, N.y) * step(${(DAM.top - 0.2).toFixed(1)}, vW.y) * .7);
  #elif KIND == 2
    c = vC;
  #else
    c = uBase;
  #endif
  vec2 bu = bUv(vW); float shade = texture2D(uClass, bu).b * inBox(bu);
  float dif = max(dot(N, uSun), 0.) * (1. - shade * .7);
  vec3 col = c * (uSunCol * dif * 1.08 + uSky * (.4 + .26 * N.y));
  gl_FragColor = vec4(finish(col, vW, h, 0.), 1.);
}`;
const WATER_FS = /* glsl */`
${GLSL_COMMON}
varying vec3 vW; varying vec3 vN; varying vec3 vC;
void main(){
  float dz = vW.z - ${DAM.cz.toFixed(1)}, lim = ${(DAM.R * Math.sin(DAM.th)).toFixed(2)};
  float dzc = clamp(dz, -lim, lim);
  if (vW.y > -1. && vW.x > ${DAM.cx.toFixed(1)} - sqrt(${(DAM.R * DAM.R).toFixed(1)} - dzc * dzc) + .3) discard;
  vec2 bu = bUv(vW); float ib = inBox(bu);
  vec4 cls = texture2D(uClass, bu);
  float depth = ib > .5 ? max(-cls.a, 0.) : 4.;
  float D = cls.g * ib, shade = cls.b * ib;
  vec2 p = vW.xz; float t = uTime * (1. - uPhoto);
  float a = n2(p * .0024 + vec2(t * .0016, t * .001)), b = n2(p * .0065 - vec2(t * .0024, -t * .0019)), c2 = n2(p * .0024 + vec2(.37, .71) + vec2(-t * .0012, t * .0015));
  float a2 = n2(p * .0011 + vec2(t * .0004, 0.));
  float dfade = 1. - smoothstep(60., 260., length(uCam - vW)) * .75;
  vec3 N = normalize(vec3(((a - .5) * .14 + (b - .5) * .06) * dfade + (a2 - .5) * .06, 1., ((c2 - .5) * .14 + (b - .5) * .04) * dfade));
  vec3 V = normalize(uCam - vW);
  float fr = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 R = reflect(-V, N);
  vec3 deep = vec3(.06,.15,.18), shal = vec3(.18,.28,.25);
  vec3 base = mix(shal, deep, smoothstep(0., 5., depth));
  float st = n2(p * .0035) * .5 + n2(p * .012) * .5;
  float alg = clamp(D * (.8 + .4 * st), 0., 1.);
  base = mix(base, vec3(.22,.35,.15), smoothstep(.28, .85, alg) * .88);
  base = mix(base, vec3(.42,.48,.22), smoothstep(.82, 1., alg) * .65);
  vec3 col = base * (uSunCol * (.5 + .4 * max(dot(N, uSun), 0.)) * (1. - shade * .55) + uSky * .3);
  col = mix(col, skyCol(R), fr * (1. - uPhoto * .9));
  col += uSunCol * pow(max(dot(R, uSun), 0.), 240.) * 1.5 * (1. - uPhoto) * (1. - shade);
  gl_FragColor = vec4(finish(col, vW, -2., 1.), 1.);
}`;
const SKY_FS = /* glsl */`
${GLSL_COMMON}
varying vec3 vW; varying vec3 vN; varying vec3 vC;
void main(){ vec3 c = skyCol(normalize(vW - uCam)); gl_FragColor = vec4(mix(c, vec3(.05,.065,.085), max(uMap, uDim)), 1.); }`;
const TILE_VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
function tileFS(fw: number, fh: number) {
  return /* glsl */`
uniform sampler2D uPhotoT; uniform vec4 uRect; uniform float uBright, uOp, uBorder, uFlash; uniform vec3 uTint;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(uPhotoT, uRect.xy + vUv * uRect.zw).rgb * uBright * uTint;
  float e = min(min(vUv.x, 1. - vUv.x) * ${fw.toFixed(1)}, min(vUv.y, 1. - vUv.y) * ${fh.toFixed(1)});
  float bd = 1. - smoothstep(.1, .34, e);
  c = mix(c, vec3(1.), bd * uBorder) + uFlash;
  gl_FragColor = vec4(c, uOp);
}`;
}
const PLANE_FS = /* glsl */`
uniform sampler2D uPhotoT; uniform sampler2D uClass; uniform sampler2D uNoise;
uniform float uAlpha, uBeam, uHeat, uMap, uCond, uTime;
varying vec2 vUv;
vec3 ramp(float d){
  vec3 g = vec3(.15,.5,.36), y = vec3(.91,.83,.30), o = vec3(.94,.59,.24), r = vec3(.89,.28,.24);
  vec3 c = mix(g, y, smoothstep(.3, .55, d)); c = mix(c, o, smoothstep(.55, .72, d)); return mix(c, r, smoothstep(.72, .88, d));
}
void main(){
  vec4 cl = texture2D(uClass, vUv); float wm = clamp(cl.r, 0., 1.), D = cl.g, sh = cl.b, h = cl.a;
  vec3 ph = texture2D(uPhotoT, vUv).rgb;
  float tau = uBeam - vUv.x;
  float cA = smoothstep(0., .025, tau) * (1. - smoothstep(.2, .42, tau));
  float gone = smoothstep(.16, .44, tau);
  vec3 cW = vec3(.22,.46,.82), cG = vec3(.36,.80,.42), cL = vec3(.72,.60,.40), cS = vec3(.38,.36,.55);
  vec3 cc = mix(cL, cW, wm); cc = mix(cc, cG, wm * smoothstep(.5, .6, D)); cc = mix(cc, cS, sh * .9);
  vec3 col = mix(ph, cc, cA * .84);
  vec3 dark = ph * .16 + vec3(.012,.016,.022);
  col = mix(col, dark, gone * (1. - wm));
  col = mix(col, ph * 1.04, gone * wm * sh * .6);   // 수면 위 그림자는 지우고 물로
  float bl = exp(-pow((vUv.x - uBeam) * 160., 2.)) * step(-.02, uBeam) * step(uBeam, 1.02);
  col += vec3(.45,.98,.86) * bl * .95 + vec3(.25,.75,.65) * .12 * smoothstep(0., .1, tau) * (1. - smoothstep(.1, .3, tau));
  // 지도 모드
  float e = h / 4., fw = max(fwidth(e), 1e-4), dd = min(fract(e), 1. - fract(e)); float c1 = 1. - smoothstep(0., fw * 1.1, dd);
  float e5 = h / 20., fw5 = max(fwidth(e5), 1e-4), d5 = min(fract(e5), 1. - fract(e5)); float c5 = 1. - smoothstep(0., fw5 * 1.4, d5);
  vec3 mapc = vec3(.062,.078,.1) + dot(ph, vec3(.3,.59,.11)) * .07 + (c1 * .55 + c5 * .5) * vec3(.13,.17,.2) * (1. - wm);
  mapc = mix(mapc, vec3(.05,.085,.12), wm);
  col = mix(col, mapc, uMap);
  // 분포도: 짙은 곳부터 번진다
  float n = texture2D(uNoise, vUv * vec2(1.4, .8)).r;
  float ap = smoothstep(0., .16, uHeat * 1.32 - (1. - D) - (n - .5) * .16) * smoothstep(.45, .6, wm);
  float pul = .92 + .08 * sin(uTime * 2.4 + D * 9.);
  float ha = mix(.3, .92, smoothstep(.3, .75, D)) * mix(1., smoothstep(.5, .7, D) * .6, uMap);
  col = mix(col, ramp(D) * pul, ap * ha * (1. - uCond * .35));
  float edge = smoothstep(0., .035, min(vUv.x, 1. - vUv.x)) * smoothstep(0., .06, min(vUv.y, 1. - vUv.y));
  gl_FragColor = vec4(col, uAlpha * edge);
}`;

export function createScene(canvas: HTMLCanvasElement) {
  const css = getComputedStyle(document.documentElement);
  const cssv = (v: string, fb: string) => css.getPropertyValue(v).trim() || fb;
  const BGC = cssv('--bg', '#0c1016'), FG = cssv('--fg', '#e6ebf1'), MUTED = cssv('--muted', '#8796a8'), LINE = cssv('--line', '#223042');
  const TEAL = '#5fc4a8', RED = '#e2483d', ORANGE = '#f0973c', YELLOW = '#e8d44d';
  const LEVEL_COL = ['', YELLOW, ORANGE, RED];
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;

  // ---------- 렌더러 ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(BGC);
  const ov = document.createElement('canvas');
  ov.setAttribute('aria-hidden', 'true');
  ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  canvas.after(ov);
  const g = ov.getContext('2d')!;

  // ---------- 노이즈 텍스처 ----------
  const NZ = 256, nzData = new Uint8Array(NZ * NZ * 4), R0 = rng(5150);
  for (let i = 0; i < NZ * NZ * 4; i++) nzData[i] = Math.floor(R0() * 256);
  const noiseTex = new THREE.DataTexture(nzData, NZ, NZ, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;

  // ---------- 판정 격자(측량 범위): R 물, G 녹조 짙기, B 그림자, A 높이 ----------
  const CW = 512, CHH = 282;
  const sun = new THREE.Vector3(0.78, 0.44, 0.45).normalize();
  const gh = new Float32Array(CW * CHH), gv = new Float32Array(CW * CHH), gw = new Float32Array(CW * CHH), gd = new Float32Array(CW * CHH), gs = new Float32Array(CW * CHH);
  const gx = (i: number) => -BX + ((i + 0.5) / CW) * 2 * BX, gz = (j: number) => BZ - ((j + 0.5) / CHH) * 2 * BZ;
  for (let j = 0; j < CHH; j++) for (let i = 0; i < CW; i++) {
    const x = gx(i), z = gz(j), h = H(x, z), id = j * CW + i;
    gh[id] = h; gv[id] = lastV; gw[id] = x > damX(z) - 0.6 ? 0 : sm(0.25, -0.25, h);   // 댐·하류는 물 아님
    gd[id] = gw[id] > 0.5 ? density(x, z, lastV) : 0;
  }
  const hAt = (x: number, z: number) => {
    const i = Math.round(((x + BX) / (2 * BX)) * CW - 0.5), j = Math.round(((BZ - z) / (2 * BZ)) * CHH - 0.5);
    return i >= 0 && i < CW && j >= 0 && j < CHH ? gh[j * CW + i] : H(x, z);
  };
  { // 해 방향으로 광선을 밀어 그림자 판정
    const hl = Math.hypot(sun.x, sun.z), sx = sun.x / hl, sz = -sun.z / hl, rise = sun.y / hl;
    for (let j = 0; j < CHH; j++) for (let i = 0; i < CW; i++) {
      const id = j * CW + i, x = gx(i), z = gz(j), h0 = Math.max(gh[id], 0);
      let s = 0;
      for (let k = 1; k <= 34; k++) { const d = k * 1.4; if (hAt(x + sx * d, z - sz * d) > h0 + d * rise + 0.3) { s = 1; break; } }
      gs[id] = s;
    }
  }
  const half = new Uint16Array(CW * CHH * 4);
  for (let id = 0; id < CW * CHH; id++) {
    half[id * 4] = THREE.DataUtils.toHalfFloat(gw[id]); half[id * 4 + 1] = THREE.DataUtils.toHalfFloat(gd[id]);
    half[id * 4 + 2] = THREE.DataUtils.toHalfFloat(gs[id]); half[id * 4 + 3] = THREE.DataUtils.toHalfFloat(gh[id]);
  }
  // DataTexture 0행 = v 0 = 남쪽(z = +BZ). gz(0) 도 남쪽이라 그대로 넣는다
  const classTex = new THREE.DataTexture(half, CW, CHH, THREE.RGBAFormat, THREE.HalfFloatType);
  classTex.magFilter = classTex.minFilter = THREE.LinearFilter; classTex.needsUpdate = true;

  // 구역: 짙은 칸을 가장 가까운 핫스팟에 묶어 면적 × 짙기로 순위
  type Zone = { name: string; x: number; z: number; area: number; mean: number; score: number; rank: number; level: number; pts: [number, number][] };
  const zones: Zone[] = HOT.slice(0, 5).map(([x, z, , , name]) => ({ name, x: 0, z: 0, area: 0, mean: 0, score: 0, rank: 0, level: 1, pts: [] }));
  const R1 = rng(77);
  for (let j = 0; j < CHH; j++) for (let i = 0; i < CW; i++) {
    const id = j * CW + i; if (gd[id] < 0.62) continue;
    const x = gx(i), z = gz(j); let best = -1, bd = 2.3;
    HOT.slice(0, 5).forEach(([hx, hz, r], n) => { const d = Math.hypot(x - hx, z - hz) / r; if (d < bd) { bd = d; best = n; } });
    if (best < 0) continue;
    const zo = zones[best]; zo.area++; zo.mean += gd[id]; zo.x += x; zo.z += z;
    if (R1() < 0.06) zo.pts.push([x, z]);
  }
  zones.forEach(zo => { if (zo.area) { zo.mean /= zo.area; zo.x /= zo.area; zo.z /= zo.area; } zo.score = zo.area * zo.mean; zo.pts = zo.pts.slice(0, 70); });
  const ranked = [...zones].sort((a, b) => b.score - a.score);
  ranked.forEach((zo, n) => { zo.rank = n + 1; zo.level = [3, 3, 2, 2, 1][n]; });
  const maxArea = ranked[0].area;
  // 스컴(물가 덩어리): 물가의 가장 짙은 칸 4곳
  const scum: [number, number][] = [];
  {
    const cand: [number, number, number][] = [];
    for (let j = 2; j < CHH - 2; j += 2) for (let i = 2; i < CW - 2; i += 2) { const id = j * CW + i; if (gw[id] > 0.5 && gv[id] > 0.82 && gv[id] < 1.0 && gd[id] > 0.8) cand.push([gd[id], gx(i), gz(j)]); }
    cand.sort((a, b) => b[0] - a[0]);
    for (const [, x, z] of cand) { if (scum.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 30)) scum.push([x, z]); if (scum.length >= 4) break; }
  }

  // ---------- 장면 ----------
  const scene = new THREE.Scene();
  const U = {
    uSun: { value: sun }, uSunCol: { value: new THREE.Vector3(1.0, 0.86, 0.7) }, uSky: { value: new THREE.Vector3(0.42, 0.52, 0.64) },
    uCam: { value: new THREE.Vector3() }, uFogD: { value: 0.0012 }, uFogK: { value: 1 }, uDim: { value: 0 }, uMap: { value: 0 }, uPhoto: { value: 0 }, uTime: { value: 0 },
    uNoise: { value: noiseTex }, uClass: { value: classTex },
  };
  const lit = (kind: number, base: [number, number, number] = [1, 1, 1]) => new THREE.ShaderMaterial({ vertexShader: LIT_VS, fragmentShader: LIT_FS, defines: { KIND: kind }, uniforms: { ...U, uBase: { value: new THREE.Vector3(...base) } } });

  // 지형: 가운데(저수지)는 촘촘하고 바깥은 성긴 격자 — 가장자리가 안개 너머로 사라질 만큼 넓게(±420 × ±330)
  const tg = new THREE.PlaneGeometry(2, 2, 340, 260); tg.rotateX(-Math.PI / 2);
  {
    const p = tg.attributes.position as THREE.BufferAttribute, warp = (t: number) => 0.5 * t + 0.5 * t * t * t;
    for (let i = 0; i < p.count; i++) { const x = 420 * warp(p.getX(i)), z = 330 * warp(p.getZ(i)); p.setXYZ(i, x, H(x, z), z); }
    tg.computeVertexNormals();
  }
  scene.add(new THREE.Mesh(tg, lit(0)));

  // 나무(인스턴스): 물가 위 완만한 경사, 숲 노이즈가 높은 곳
  {
    const geo = new THREE.ConeGeometry(0.42, 1.9, 5); geo.translate(0, 0.95, 0);
    const MAXT = 16000, R2 = rng(4242), mats: THREE.Matrix4[] = [], cols: number[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3();
    for (let n = 0; n < 90000 && mats.length < MAXT; n++) {
      const x = -200 + R2() * 400, z = -150 + R2() * 300, h = H(x, z);
      if (h < 1.6 || h > 62) continue;
      const sl = Math.abs(H(x + 1, z) - h) + Math.abs(H(x, z + 1) - h);
      if (sl > 1.5 || fbm(x * 0.05 + 40, z * 0.05, 3) < 0.42 + R2() * 0.12) continue;
      const k = 0.75 + R2() * 0.6; s.set(k, k * (0.8 + R2() * 0.5), k); pv.set(x, h - 0.2, z);
      mats.push(m.compose(pv, q, s).clone());
      const t = R2(); cols.push(0.08 + t * 0.06, 0.15 + t * 0.08, 0.11 + t * 0.04);
    }
    const im = new THREE.InstancedMesh(geo, lit(2), mats.length);
    mats.forEach((mm, i) => im.setMatrixAt(i, mm));
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(cols), 3));
    scene.add(im);
  }

  // 댐(아치) — 상류면 수직, 하류면 비탈
  {
    const n = 40, pos: number[] = [], idx: number[] = [];
    const ring = (r: number, y: number, a: number) => [DAM.cx - r * Math.cos(a), y, DAM.cz + r * Math.sin(a)];
    const quadStrip = (fa: (a: number) => number[], fb: (a: number) => number[]) => {
      const base = pos.length / 3;
      for (let i = 0; i <= n; i++) { const a = -DAM.th + (2 * DAM.th * i) / n; pos.push(...fa(a), ...fb(a)); }
      for (let i = 0; i < n; i++) { const o = base + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    };
    quadStrip(a => ring(DAM.R, DAM.top, a), a => ring(DAM.R, DAM.bot, a));                 // 상류면
    quadStrip(a => ring(DAM.R - 14, DAM.bot, a), a => ring(DAM.R - 3, DAM.top, a));        // 하류면(비탈)
    quadStrip(a => ring(DAM.R - 3, DAM.top, a), a => ring(DAM.R, DAM.top, a));             // 마루
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setIndex(idx); dg.computeVertexNormals();
    const dm = lit(1, [0.7, 0.69, 0.65]); dm.side = THREE.DoubleSide;
    scene.add(new THREE.Mesh(dg, dm));
  }

  // 수면(저수지 + 댐 아래 하류)
  const waterMat = new THREE.ShaderMaterial({ vertexShader: LIT_VS, fragmentShader: WATER_FS, uniforms: U });
  { const wg = new THREE.PlaneGeometry(400, 300); wg.rotateX(-Math.PI / 2); scene.add(new THREE.Mesh(wg, waterMat)); }
  { const wg = new THREE.PlaneGeometry(110, 300); wg.rotateX(-Math.PI / 2); const w2 = new THREE.Mesh(wg, waterMat); w2.position.set(155, -23.4, 0); scene.add(w2); }

  // 하늘
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ vertexShader: LIT_VS, fragmentShader: SKY_FS, uniforms: U, side: THREE.BackSide, depthWrite: false }));
  scene.add(sky);

  // ---------- 정사영상: 위에서 내려다본 장면 그대로를 한 장으로 굽는다(사진 조각·합성 지도의 원본) ----------
  const PW = 2048, PH = Math.round((2048 * BZ) / BX);
  const photoRT = new THREE.WebGLRenderTarget(PW, PH, { samples: 4, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  {
    const oc = new THREE.OrthographicCamera(-BX, BX, BZ, -BZ, 1, 900);
    oc.position.set(0, 500, 0); oc.up.set(0, 0, -1); oc.lookAt(0, 0, 0);
    sky.visible = false; U.uPhoto.value = 1; U.uCam.value.set(0, 500, 0);
    renderer.setRenderTarget(photoRT); renderer.render(scene, oc); renderer.setRenderTarget(null);
    sky.visible = true; U.uPhoto.value = 0;
  }

  // ---------- 드론 ----------
  const drone = new THREE.Group();
  {
    const dark = lit(3, [0.17, 0.19, 0.22]), mid = lit(3, [0.55, 0.57, 0.6]);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 0.8), dark); drone.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.5), mid); top.position.y = 0.2; drone.add(top);
    const cam = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), dark); cam.position.set(0.42, -0.26, 0); drone.add(cam);
    const propMat = new THREE.MeshBasicMaterial({ color: 0xd8dde3, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    for (let a = 0; a < 4; a++) {
      const ang = Math.PI / 4 + (a * Math.PI) / 2, ax = Math.cos(ang) * 0.95, az = Math.sin(ang) * 0.95;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.1), dark); arm.position.set(ax / 2, 0.02, az / 2); arm.rotation.y = -ang; drone.add(arm);
      const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), mid); mot.position.set(ax, 0.08, az); drone.add(mot);
      const prop = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), propMat); prop.rotation.x = -Math.PI / 2; prop.position.set(ax, 0.17, az); drone.add(prop);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: a < 2 ? 0x6dff9a : 0xff5a4a })); led.position.set(ax, -0.02, az); drone.add(led);
    }
    scene.add(drone);
  }
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(200,255,240,.55)'); gr.addColorStop(1, 'rgba(160,255,230,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  glow.renderOrder = 900; scene.add(glow);

  // ---------- 측량 경로·촬영 조각 ----------
  const FW = 30, FH = 22, ALT = 16, LINES = [-50, -30, -10, 10, 30, 50], STEP_X = 8;
  const START = new THREE.Vector3(86, 14, 5);
  const way: THREE.Vector3[] = [START.clone()];
  LINES.forEach((z, n) => { const xs = n % 2 === 0 ? [112, -112] : [-112, 112]; way.push(new THREE.Vector3(xs[0], ALT, z), new THREE.Vector3(xs[1], ALT, z)); });
  const segL = way.slice(1).map((p, i) => p.distanceTo(way[i])); const LTOT = segL.reduce((a, b) => a + b, 0);
  const cum = [0]; segL.forEach(l => cum.push(cum[cum.length - 1] + l));
  const pathAt = (s: number, out: THREE.Vector3) => {
    s = clamp(s, 0, LTOT); let i = 0; while (i < segL.length - 1 && cum[i + 1] < s) i++;
    return out.lerpVectors(way[i], way[i + 1], (s - cum[i]) / segL[i]);
  };
  type Tile = { m: THREE.Mesh; mat: THREE.ShaderMaterial; cx: number; cz: number; s: number; ex: number; ez: number; yaw: number; br: number; tint: THREE.Vector3; stg: number };
  const tiles: Tile[] = [];
  const tileGeo = new THREE.PlaneGeometry(FW, FH); tileGeo.rotateX(-Math.PI / 2);
  const tFS = tileFS(FW, FH), R3 = rng(9);
  LINES.forEach((z, n) => {
    const dir = n % 2 === 0 ? -1 : 1, x0 = dir < 0 ? 112 : -112;
    for (let k = 0; k * STEP_X <= 224; k++) {
      const cx = x0 + dir * k * STEP_X, s = cum[1 + n * 2] + k * STEP_X;
      const uniforms = {
        uPhotoT: { value: photoRT.texture }, uRect: { value: new THREE.Vector4((cx - FW / 2 + BX) / (2 * BX), (BZ - (z + FH / 2)) / (2 * BZ), FW / (2 * BX), FH / (2 * BZ)) },
        uBright: { value: 1 }, uOp: { value: 0 }, uBorder: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
      };
      const mat = new THREE.ShaderMaterial({ vertexShader: TILE_VS, fragmentShader: tFS, uniforms, transparent: true, depthWrite: false });
      const m = new THREE.Mesh(tileGeo, mat); m.visible = false; m.renderOrder = 100 + tiles.length; scene.add(m);
      const br = 0.72 + R3() * 0.56, tw = (R3() - 0.5) * 0.12;
      tiles.push({ m, mat, cx, cz: z, s, ex: (R3() - 0.5) * 7, ez: (R3() - 0.5) * 6, yaw: (R3() - 0.5) * 0.12, br, tint: new THREE.Vector3(1 + tw, 1, 1 - tw), stg: R3() });
    }
  });
  const NT = tiles.length;
  // 겹친 이웃 조각의 특징점 쌍(정합 연결선)
  const feats: { a: number; b: number; x: number; z: number; ph: number }[] = [];
  for (let i = 0; i < NT - 1; i++) {
    const A = tiles[i], B = tiles[i + 1]; if (A.cz !== B.cz) continue;
    for (let q = 0; q < 2; q++) feats.push({ a: i, b: i + 1, x: (A.cx + B.cx) / 2 + (R3() - 0.5) * 12, z: A.cz + (R3() - 0.5) * FH * 0.8, ph: R3() * TAU });
  }
  for (let i = 0; i < NT; i++) for (let j = i + 1; j < NT; j++) {   // 옆 줄과의 겹침
    const A = tiles[i], B = tiles[j]; if (Math.abs(A.cz - B.cz) !== 20 || Math.abs(A.cx - B.cx) > 4) continue;
    if (R3() < 0.5) feats.push({ a: i, b: j, x: (A.cx + B.cx) / 2 + (R3() - 0.5) * 20, z: (A.cz + B.cz) / 2 + (R3() - 0.5) * 1.6, ph: R3() * TAU });
  }
  const pathGeo = new THREE.BufferGeometry();
  const PATHN = 900; { const arr = new Float32Array(PATHN * 3), v = new THREE.Vector3(); for (let i = 0; i < PATHN; i++) { pathAt((i / (PATHN - 1)) * LTOT, v); arr.set([v.x, v.y, v.z], i * 3); } pathGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3)); }
  const pathMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false });
  const pathLine = new THREE.Line(pathGeo, pathMat); pathLine.renderOrder = 50; scene.add(pathLine);
  const fpGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-FW / 2, 0, -FH / 2), new THREE.Vector3(FW / 2, 0, -FH / 2), new THREE.Vector3(FW / 2, 0, FH / 2), new THREE.Vector3(-FW / 2, 0, FH / 2)]);
  const fpMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const footprint = new THREE.LineLoop(fpGeo, fpMat); footprint.renderOrder = 60; scene.add(footprint);

  // 합성된 정사영상 평면(판정·분포도·지도 모드가 그려지는 곳)
  const planeU = { uPhotoT: { value: photoRT.texture }, uClass: { value: classTex }, uNoise: { value: noiseTex }, uAlpha: { value: 0 }, uBeam: { value: -1 }, uHeat: { value: 0 }, uMap: { value: 0 }, uCond: { value: 0 }, uTime: { value: 0 } };
  const pg = new THREE.PlaneGeometry(2 * BX, 2 * BZ); pg.rotateX(-Math.PI / 2);
  const plane = new THREE.Mesh(pg, new THREE.ShaderMaterial({ vertexShader: TILE_VS, fragmentShader: PLANE_FS, uniforms: planeU, transparent: true, depthTest: false, depthWrite: false }));
  plane.position.y = 0.4; plane.renderOrder = 500; scene.add(plane);

  // ---------- 날짜별 지도(지난 7일, 시연) ----------
  const MINI_W = 192, MINI_H = Math.round((192 * BZ) / BX);
  const minis: HTMLCanvasElement[] = [];
  for (let d = 0; d < 8; d++) {   // 0 … 6 = 지난 7일, 7 = 오늘
    const c = document.createElement('canvas'); c.width = MINI_W; c.height = MINI_H;
    const x = c.getContext('2d')!, img = x.createImageData(MINI_W, MINI_H), f = 0.55 + d * 0.065, off = d === 7 ? 0 : d * 13.7;
    for (let j = 0; j < MINI_H; j++) for (let i = 0; i < MINI_W; i++) {
      const gi = Math.floor((i / MINI_W) * CW), gj = CHH - 1 - Math.floor((j / MINI_H) * CHH), id = gj * CW + gi, o = (j * MINI_W + i) * 4;
      let r = 13, gg = 18, b = 24;
      if (gw[id] > 0.5) {
        r = 18; gg = 32; b = 44;
        const dd = clamp(gd[id] * f + (d === 7 ? 0 : (vnoise(i * 0.06 + off, j * 0.06) - 0.5) * 0.3), 0, 1);
        if (dd > 0.42) { const t = sm(0.42, 0.9, dd); const cr = t < 0.5 ? [62 + 170 * t * 2, 178 - 20 * t * 2, 115 - 60 * t * 2] : [232 - 5 * (t - 0.5) * 2, 158 - 90 * (t - 0.5) * 2, 55]; r = cr[0]; gg = cr[1]; b = cr[2]; }
      } else { const sh = clamp((gh[id] - (gh[id - 1] ?? gh[id])) * 0.4, -1, 1); r += sh * 6; gg += sh * 7; b += sh * 8; }
      img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0); minis.push(c);
  }
  const DAYS = ['10.03', '10.04', '10.05', '10.06', '10.07', '10.08', '10.09', '오늘'];
  const trend = (() => { const r = rng(31), v: number[] = []; for (let i = 0; i < 14; i++) v.push(0.22 + i * 0.045 + (r() - 0.5) * 0.09 + (i > 10 ? 0.06 : 0)); v[13] = Math.max(...v) + 0.04; return v; })();

  // ---------- 화면 배치 ----------
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 4000);
  let W = 1, Hh = 1, DPR = 1, mobile = false, FWv = 1, FHv = 1, dFit = 400;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); Hh = Math.max(1, r.height); mobile = W < 820;
    DPR = Math.min((globalThis as { __capDPR?: number }).__capDPR ?? (mobile ? 1.5 : 2), devicePixelRatio || 1);   // 터치 기기·프레임 캡처는 lib/stage.ts 가 정한다(해상도 자동 조절)
    renderer.setPixelRatio(DPR); renderer.setSize(W, Hh, false);
    ov.width = Math.round(W * DPR); ov.height = Math.round(Hh * DPR);
    if (mobile) { V.x = 16; V.y = Hh * 0.13; V.w = W - 32; V.h = Hh * 0.42; }
    else { V.x = W * 0.36; V.y = Hh * 0.13; V.w = W * 0.58; V.h = Hh * 0.74; }
    const cx = V.x + V.w / 2, cy = V.y + V.h / 2;
    FWv = 2 * Math.max(cx, W - cx); FHv = 2 * Math.max(cy, Hh - cy);
    camera.aspect = FWv / FHv;
    camera.setViewOffset(FWv, FHv, FWv / 2 - cx, FHv / 2 - cy, W, Hh);
    dFit = Math.max((2 * BX * 0.97) / V.w, (2 * BZ * 0.97) / V.h) * FHv / (2 * Math.tan((30 * Math.PI) / 360)) * 1.04;
  }

  // 카메라 키프레임: 대상점, 방위(az: 0 = 남쪽에서 북쪽을 봄, π/2 = 동쪽에서), 고도각, 거리, 화각
  type Cam = { tx: number; ty: number; tz: number; az: number; el: number; d: number; fov: number };
  const K = (tx: number, ty: number, tz: number, az: number, el: number, d: number, fov: number): Cam => ({ tx, ty, tz, az, el, d, fov });
  const mixCam = (a: Cam, b: Cam, t: number): Cam => ({ tx: lerp(a.tx, b.tx, t), ty: lerp(a.ty, b.ty, t), tz: lerp(a.tz, b.tz, t), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), t)), fov: lerp(a.fov, b.fov, t) });
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  function applyCam(c: Cam) {
    const ce = Math.cos(c.el);
    camera.position.set(c.tx + c.d * ce * Math.sin(c.az), c.ty + c.d * Math.sin(c.el), c.tz + c.d * ce * Math.cos(c.az));
    camera.fov = c.fov; camera.up.set(0, 1, 0); camera.lookAt(c.tx, c.ty, c.tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    U.uCam.value.copy(camera.position);
  }
  const proj = (x: number, y: number, z: number) => { tmpV2.set(x, y, z).project(camera); return [((tmpV2.x + 1) / 2) * W, ((1 - tmpV2.y) / 2) * Hh, tmpV2.z] as const; };

  // ---------- 2D 덧그림 도우미 ----------
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const alpha = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };
  const squiggle = (x: number, y: number, w: number, a: number, seed: number) => {
    g.strokeStyle = alpha(FG, 0.32 * a); g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40, xx = x + t * w, yy = y + Math.sin(t * 22 + seed) * 1.6 + Math.sin(t * 9 + seed * 2) * 0.8; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
    g.stroke();
  };
  const ramp = (d: number) => { const st = [[0.3, [61, 178, 115]], [0.55, [232, 212, 77]], [0.72, [240, 151, 60]], [0.88, [226, 72, 61]]] as const; let c = st[0][1] as readonly number[]; for (let i = 1; i < st.length; i++) { const [e, cc] = st[i]; const t = sm(st[i - 1][0], e, d); c = c.map((v, n) => lerp(v, cc[n], t)); } return `rgb(${c.map(Math.round).join(',')})`; };

  // 우선순위 원(지도 표시) — 썸네일에도 같은 함수로 그린다(m = 화면 → 대상 사각형 변환)
  function drawMarks(a: number, grow: number, m: { s: number; ox: number; oy: number }, hiRank: number) {
    if (a <= 0.01) return;
    for (const zo of ranked) {
      const [sx, sy] = proj(zo.x, 0.4, zo.z), x = m.ox + sx * m.s, y = m.oy + sy * m.s;
      const k = eback(clamp(grow * 1.15 - (zo.rank - 1) * 0.06, 0, 1));
      const r = (mobile ? 9 : 14 + 30 * Math.sqrt(zo.area / maxArea)) * k * m.s; if (r <= 0.5) continue;
      g.globalAlpha = a;
      g.fillStyle = alpha('#2a0e0e', 0.55); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.fillStyle = alpha(RED, 0.22 + 0.25 * (zo.mean - 0.6) / 0.4); g.fill();
      g.lineWidth = Math.max(1, (zo.rank === hiRank ? 3 : 2.2) * m.s); g.strokeStyle = LEVEL_COL[zo.level]; g.stroke();
      if (zo.rank === hiRank && m.s === 1) { g.lineWidth = 1; g.strokeStyle = alpha(LEVEL_COL[zo.level], 0.35); g.beginPath(); g.arc(x, y, r + 6, 0, TAU); g.stroke(); }
      g.fillStyle = FG; g.font = SANS(Math.max(7, (mobile ? 10 : 15) * m.s * Math.min(1, k)), 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(zo.rank), x, y + 0.5);
      g.globalAlpha = 1;
    }
  }

  // ---------- 렌더 ----------
  const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);
  const vDrone = new THREE.Vector3();
  let restT0 = -1;

  function render(pos: number, time: number, ptr: Ptr) {
    const p1 = P(pos, 1), p2 = P(pos, 2), p3 = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5), p6 = P(pos, 6), p7 = P(pos, 7), p8 = P(pos, 8), p9 = P(pos, 9);
    U.uTime.value = time; planeU.uTime.value = time;

    // 카메라
    const K0 = K(46, 3, 5, 1.6, 0.33, 150, 38), K1 = K(0, 0, 4, 0.62, 0.64, dFit * 0.95, 34), K2 = K(0, 0, 0, 0, 1.536, dFit, 30), K3 = K(0, 0, 0, 0, 1.536, dFit * 0.86, 30);
    let c = mixCam(K0, K1, eio(p1));
    if (p2 > 0) c = mixCam(c, K2, eio(p2));
    if (p3 > 0) c = mixCam(c, K3, eio(sm(0.74, 1, p3)));
    if (ptr.on && pos < 2) { c.az += (ptr.x / W - 0.5) * 0.05; c.el += (ptr.y / Hh - 0.5) * -0.02; }
    applyCam(c);
    U.uFogK.value = (1 - sm(1.1, 1.45, c.el)) * (1 - 0.45 * sm(0.3, 0.9, c.el));   // 위에서 내려다볼 땐 안개를 걷어 사진과 같은 색으로
    sky.position.copy(camera.position);

    // 드론: 1a 호버링 → 1b 측량 → 2a 위로 빠짐
    const u = eio(p1);
    pathAt(u * LTOT, vDrone);
    if (p1 <= 0) vDrone.copy(START);
    const bob = Math.sin(time * 1.7) * 0.18;
    drone.position.set(vDrone.x, vDrone.y + bob + eio(p2) * 45, vDrone.z);
    const dsc = lerp(3.2, 6, sm(0, 0.35, p1)) * (1 - sm(0, 0.45, p2));
    drone.scale.setScalar(Math.max(0.001, dsc)); drone.visible = dsc > 0.01;
    tmpV.set(0, 0, 0); if (p1 > 0 && p1 < 1) { pathAt(u * LTOT + 1, tmpV); drone.rotation.y = Math.atan2(-(tmpV.z - vDrone.z), tmpV.x - vDrone.x); } else drone.rotation.y = Math.PI * 0.95;
    drone.children.forEach((ch, i) => { if ((ch as THREE.Mesh).geometry?.type === 'CircleGeometry') ch.rotation.z = time * 40 + i; });
    const dCam = camera.position.distanceTo(drone.position);
    glow.position.copy(drone.position); glow.scale.setScalar(dCam * 0.018 * (0.8 + 0.2 * Math.sin(time * 6)));
    (glow.material as THREE.SpriteMaterial).opacity = sm(0.05, 0.3, p1) * (1 - sm(0, 0.35, p2)) * 0.9;
    // 셔터 전 시야 사각형(1a)
    footprint.position.set(START.x, 0.35, START.z); footprint.visible = p1 < 0.12;
    fpMat.opacity = (1 - sm(0, 0.1, p1)) * (0.55 + 0.25 * Math.sin(time * 3));
    // 지나간 경로선
    pathGeo.setDrawRange(0, Math.floor(u * (PATHN - 1)) + 1); pathLine.visible = p1 > 0 && p2 < 1;
    pathMat.opacity = 0.6 * (1 - sm(0, 0.5, p2));

    // 사진 조각
    const sCur = u * LTOT, snap = eback(sm(0.28, 0.7, p3)), errK = 1 - snap, brK = sm(0.48, 0.82, p3), bdK = sm(0.55, 0.86, p3), fadeT = sm(0.84, 0.98, p3);
    for (let i = 0; i < NT; i++) {
      const t = tiles[i], U2 = t.mat.uniforms;
      const a = p1 > 0 ? sm(t.s - 1, t.s + 6, sCur) : 0;
      t.m.visible = a > 0 && fadeT < 1;
      if (!t.m.visible) continue;
      const t0 = t.stg * 0.38, q = sm(t0, t0 + 0.62, p2);
      // 수면 → 떠오름 → 위에서 본 평면(어긋난 자리)
      const ax = t.cx, az = t.cz, bx = t.cx * 0.86, bz = t.cz * 0.86 + 12, ex = t.cx + t.ex * errK, ez = t.cz + t.ez * errK;
      const w0 = (1 - q) * (1 - q), w1 = 2 * q * (1 - q), w2 = q * q;
      t.m.position.set(w0 * ax + w1 * bx + w2 * ex, w0 * 0.25 + w1 * 34 + w2 * (1.5 + i * 0.004), w0 * az + w1 * bz + w2 * ez);
      t.m.rotation.set(-Math.sin(q * Math.PI) * 0.95, t.yaw * q * errK, 0);
      t.mat.depthTest = q < 0.04;
      U2.uOp.value = a * lerp(0.72, 1, sm(0, 0.5, q)) * (1 - fadeT);
      U2.uBright.value = lerp(1.14, lerp(t.br, 1, brK), sm(0.25, 1, q));
      U2.uTint.value.set(lerp(1, lerp(t.tint.x, 1, brK), q), 1, lerp(1, lerp(t.tint.z, 1, brK), q));
      U2.uBorder.value = lerp(0.42 + 0.58 * (1 - sm(t.s, t.s + 14, sCur)), 0.85, sm(0, 0.6, q)) * (1 - bdK);
      U2.uFlash.value = p2 > 0 ? 0 : 0.5 * (1 - sm(t.s, t.s + 5, sCur)) * a;
    }

    // 합성 평면: 판정 → 분포도 → 지도 모드
    planeU.uAlpha.value = sm(0.8, 0.95, p3);
    plane.visible = planeU.uAlpha.value > 0.001;
    planeU.uBeam.value = p4 > 0 ? lerp(-0.04, 1.5, p4) : -1;
    planeU.uHeat.value = p5;
    planeU.uMap.value = eio(sm(0, 0.6, p6));
    planeU.uCond.value = sm(0.2, 0.8, p6);
    U.uDim.value = sm(0.25, 0.9, p4) * 0.82;
    U.uMap.value = planeU.uMap.value;

    renderer.render(scene, camera);

    // ---------- 덧그림 ----------
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, Hh);
    // 문구 열 가독성
    if (!mobile) { const gr = g.createLinearGradient(0, 0, V.x, 0); gr.addColorStop(0, alpha(BGC, 0.94)); gr.addColorStop(0.62, alpha(BGC, 0.7)); gr.addColorStop(1, alpha(BGC, 0)); g.fillStyle = gr; g.fillRect(0, 0, V.x, Hh); }
    else { const gr = g.createLinearGradient(0, Hh * 0.55, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(0.35, alpha(BGC, 0.92)); gr.addColorStop(1, alpha(BGC, 1)); g.fillStyle = gr; g.fillRect(0, Hh * 0.55, W, Hh * 0.45); }
    { const gr = g.createLinearGradient(0, Hh - 120, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(1, alpha(BGC, 0.78)); g.fillStyle = gr; g.fillRect(0, Hh - 120, W, 120); }   // 레일 가독성
    const fs = mobile ? 10 : 12;

    // 1b: 셔터 빛
    if (p1 > 0 && p1 < 1 && p2 === 0) {
      const ls = (sCur - (cum[1] ?? 0)) % STEP_X; const fl = sCur > cum[1] ? Math.exp(-ls * 0.9) : 0;
      if (fl > 0.05) { const [sx, sy, sz] = proj(drone.position.x, drone.position.y, drone.position.z); if (sz < 1) { const gr = g.createRadialGradient(sx, sy, 0, sx, sy, 26); gr.addColorStop(0, `rgba(255,255,255,${0.75 * fl})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(sx - 26, sy - 26, 52, 52); } }
    }

    // 2b: 특징점 연결선 — 어긋난 두 조각의 같은 지점을 잇고, 맞물리면 점으로 줄어든다
    const fA = sm(0.04, 0.22, p3) * (1 - sm(0.62, 0.76, p3));
    if (fA > 0.01) {
      g.lineWidth = 1.2;
      for (const f of feats) {
        const A = tiles[f.a], B = tiles[f.b];
        const [x1, y1] = proj(f.x + A.ex * errK, 2, f.z + A.ez * errK), [x2, y2] = proj(f.x + B.ex * errK, 2, f.z + B.ez * errK);
        const tw = 0.6 + 0.4 * Math.sin(time * 5 + f.ph);
        g.strokeStyle = `rgba(150,255,225,${0.7 * fA})`; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.fillStyle = `rgba(220,255,245,${fA * tw})`;
        g.beginPath(); g.arc(x1, y1, 2.1, 0, TAU); g.arc(x2, y2, 2.1, 0, TAU); g.fill();
      }
    }

    // 3a: 4색 범례(빔이 지나는 동안)
    const cA = sm(0, 0.12, p4) * (1 - sm(0.82, 1, p4));
    if (cA > 0.01) {
      const items: [string, string][] = [['물', '#3875d1'], ['녹조', '#5ccc6b'], ['육지', '#b89966'], ['그림자', '#615c8c']];
      g.font = SANS(fs, 600); g.textBaseline = 'middle'; g.textAlign = 'left';
      let x = V.x + 4; const y = V.y - (mobile ? 6 : 14);
      for (const [lab, col] of items) { g.globalAlpha = cA; g.fillStyle = col; rr(x, y - 5, 10, 10, 2); g.fill(); g.fillStyle = FG; g.fillText(lab, x + 15, y); x += g.measureText(lab).width + 34; }
      g.globalAlpha = 1;
    }
    // 3b: 범례 띠 + 스컴 고리
    const lgA = sm(0.3, 0.7, p5) * (1 - sm(0, 0.3, p6));
    if (lgA > 0.01) {
      const lw = Math.min(240, V.w * 0.42), lx = V.x + V.w - lw, ly = V.y - (mobile ? 12 : 22);
      g.globalAlpha = lgA;
      const gr = g.createLinearGradient(lx, 0, lx + lw, 0); for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, ramp(0.25 + i * 0.065));
      g.fillStyle = gr; rr(lx, ly, lw, 6, 3); g.fill();
      g.font = SANS(fs, 500); g.fillStyle = MUTED; g.textBaseline = 'top';
      g.textAlign = 'left'; g.fillText('낮음', lx, ly + 11); g.textAlign = 'right'; g.fillText('높음', lx + lw, ly + 11);
      g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = FG; g.font = SANS(fs, 600); g.fillText('녹조 짙기', lx - 12, ly + 3);
      g.globalAlpha = 1;
    }
    const scA = sm(0.6, 0.92, p5) * (1 - sm(0, 0.35, p6));
    if (scA > 0.01) scum.forEach(([x, z], n) => {
      const [sx, sy] = proj(x, 0.4, z), pul = (time * 0.8 + n * 0.3) % 1;
      g.strokeStyle = `rgba(255,255,255,${0.9 * scA})`; g.lineWidth = 1.6; g.beginPath(); g.arc(sx, sy, mobile ? 6 : 9, 0, TAU); g.stroke();
      g.strokeStyle = `rgba(255,255,255,${0.5 * scA * (1 - pul)})`; g.beginPath(); g.arc(sx, sy, (mobile ? 6 : 9) + pul * 12, 0, TAU); g.stroke();
      if (n === 0) { g.fillStyle = `rgba(230,235,241,${scA})`; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('스컴', sx + 14, sy); }
    });

    // 4a: 빨간 덩어리 → 원으로 응축
    const cond = sm(0.12, 0.72, p6);
    const s5 = sm(0, 0.3, p8);   // 5a 에서 지도 위 표시는 썸네일로 넘어감
    if (cond > 0.01 && cond < 1) {
      for (const zo of ranked) { const [cx2, cy2] = proj(zo.x, 0.4, zo.z); zo.pts.forEach(([x, z], n) => { const [sx, sy] = proj(x, 0.4, z); const t = eio(clamp(cond * 1.2 - (n % 7) * 0.03, 0, 1)); g.fillStyle = `rgba(240,90,70,${0.85 * (1 - t * t)})`; g.beginPath(); g.arc(lerp(sx, cx2, t), lerp(sy, cy2, t), 1.8, 0, TAU); g.fill(); }); }
    }
    const grow = sm(0.35, 0.95, p6);
    // 4b: 정보창(1순위 → 대기 중 2·3순위)
    if (pos >= 7 && p8 === 0) { if (restT0 < 0) restT0 = time; } else restT0 = -1;
    const hi = restT0 >= 0 ? 1 + (Math.floor((time - restT0) / 2.8) % 3) : 1;
    if (s5 < 1) drawMarks(grow * (1 - s5), grow, { s: 1, ox: 0, oy: 0 }, p7 > 0 ? hi : 0);
    const keyA = sm(0.6, 1, p6) * (1 - s5);
    if (keyA > 0.01) {   // 경보 단계 표시
      g.globalAlpha = keyA; g.font = SANS(fs, 500); g.textBaseline = 'middle'; g.textAlign = 'left';
      let x = V.x + 4; const y = V.y - (mobile ? 6 : 14);
      for (const lv of [3, 2, 1]) { g.strokeStyle = LEVEL_COL[lv]; g.lineWidth = 2; g.beginPath(); g.arc(x + 5, y, 5, 0, TAU); g.stroke(); g.fillStyle = MUTED; const t = `경보 ${lv}단계`; g.fillText(t, x + 15, y); x += g.measureText(t).width + 34; }
      g.fillStyle = MUTED; g.fillText('원 크기 = 면적 · 번호 = 우선순위', x + 6, y);
      g.globalAlpha = 1;
    }
    if (p7 > 0 && s5 < 1) {
      const zo = ranked[hi - 1], [sx, sy] = proj(zo.x, 0.4, zo.z), lA = sm(0, 0.5, p7) * (1 - s5), pA = sm(0.3, 0.8, p7) * (1 - s5);
      const pw = mobile ? 150 : 230, ph = mobile ? 92 : 128;
      const spots = ranked.map(z2 => proj(z2.x, 0.4, z2.z));
      const corners = [[V.x + 8, V.y + 8], [V.x + V.w - pw - 8, V.y + 8], [V.x + 8, V.y + V.h - ph - 8], [V.x + V.w - pw - 8, V.y + V.h - ph - 8]];
      let best = corners[0], bestD = -1;
      for (const [cx2, cy2] of corners) { let dmin = 1e9; for (const [qx, qy] of spots) { const ddx = clamp(qx, cx2, cx2 + pw) - qx, ddy = clamp(qy, cy2, cy2 + ph) - qy; dmin = Math.min(dmin, Math.hypot(ddx, ddy)); } const near = Math.hypot(cx2 + pw / 2 - sx, cy2 + ph / 2 - sy); const sc = Math.min(dmin, 60) * 4 - near * 0.3; if (sc > bestD) { bestD = sc; best = [cx2, cy2]; } }
      const [px, py] = best;
      const ex = px < sx ? px + pw : px, ey = py + ph * 0.5;
      g.strokeStyle = alpha(FG, 0.6 * lA); g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx, sy);
      const mx = lerp(sx, ex, 0.5); g.lineTo(lerp(sx, mx, sm(0, 0.5, lA)), lerp(sy, ey, sm(0, 0.5, lA))); if (lA > 0.5) g.lineTo(lerp(mx, ex, sm(0.5, 1, lA)), ey); g.stroke();
      if (pA > 0.01) {
        g.globalAlpha = pA; g.fillStyle = 'rgba(14,20,28,.94)'; rr(px, py + (1 - pA) * 10, pw, ph, 10); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
        const ix = px + 14, iy = py + (1 - pA) * 10 + 14;
        g.fillStyle = LEVEL_COL[zo.level]; g.beginPath(); g.arc(ix + 4, iy + 8, 4, 0, TAU); g.fill();
        g.fillStyle = FG; g.font = SANS(mobile ? 12 : 15, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(zo.name, ix + 14, iy + 8);
        g.fillStyle = MUTED; g.font = SANS(fs, 500); g.textAlign = 'right'; g.fillText(`${zo.rank}순위`, px + pw - 14, iy + 8);
        g.fillStyle = MUTED; g.textAlign = 'left'; g.fillText('심각도', ix, iy + 30);
        const bw = pw - 28 - (mobile ? 36 : 44); g.fillStyle = LINE; rr(ix + (mobile ? 36 : 44), iy + 26, bw, 7, 3.5); g.fill();
        g.fillStyle = LEVEL_COL[zo.level]; rr(ix + (mobile ? 36 : 44), iy + 26, bw * clamp((zo.score / ranked[0].score) * 0.85 + 0.12, 0, 1), 7, 3.5); g.fill();
        squiggle(ix, iy + (mobile ? 50 : 56), pw - 28, pA, zo.rank); squiggle(ix, iy + (mobile ? 64 : 76), (pw - 28) * 0.7, pA, zo.rank + 3);
        if (!mobile) squiggle(ix, iy + 96, (pw - 28) * 0.85, pA, zo.rank + 7);
        g.globalAlpha = 1;
      }
    }

    // 5a: 지도 → 썸네일 → 날짜 띠 "오늘" 칸 / 5b: 정보 페이지
    if (p8 > 0) {
      const cover = sm(0, 0.25, p8);
      g.fillStyle = alpha(BGC, cover); g.fillRect(0, 0, W, Hh);
      const up = eio(sm(0, 0.45, p9));
      // 띠 배치: 7칸. 5a 는 무대 아래쪽, 5b 는 정보 페이지 맨 위로 올라간다
      const n = 7, gap = mobile ? 4 : 8, cw = (V.w - gap * (n - 1)) / n, ch = cw * (MINI_H / MINI_W) + (mobile ? 16 : 22);
      const stripY = lerp(V.y + V.h * 0.58, V.y, up), slide = sm(0.4, 0.72, p8), enter = eout(sm(0.08, 0.45, p8));
      const slotX = (i: number) => V.x + i * (cw + gap);
      g.font = SANS(mobile ? 9 : 11, 500); g.textBaseline = 'top';
      for (let d = 0; d < 7; d++) {   // 지난 7일: d 0 = 10.03 … 6 = 10.09. 밀리기 전엔 칸 d, 밀린 뒤엔 칸 d-1
        const xs = lerp(slotX(d), slotX(d - 1), slide), a = enter * (d === 0 ? 1 - slide : 1);
        if (a < 0.01) continue;
        const y = stripY + (1 - enter) * 30;
        g.globalAlpha = a; g.fillStyle = 'rgba(14,20,28,.9)'; rr(xs, y, cw, ch, 6); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
        g.drawImage(minis[d], xs + 3, y + 3, cw - 6, (cw - 6) * (MINI_H / MINI_W));
        g.fillStyle = MUTED; g.textAlign = 'center'; g.fillText(DAYS[d], xs + cw / 2, y + ch - (mobile ? 12 : 16));
        g.globalAlpha = 1;
      }
      // 오늘 칸: 지도가 줄어들며 꽂힌다
      const ins = eio(sm(0.18, 0.92, p8));
      const tx = slotX(6), ty = stripY + (1 - enter) * 30;
      const fx = lerp(V.x, tx + 3, ins), fy = lerp(V.y, ty + 3, ins), fw = lerp(V.w, cw - 6, ins), fh = fw * (V.h / V.w) * (1 - ins) + ((cw - 6) * (MINI_H / MINI_W)) * ins;
      if (ins > 0.6) { const a = sm(0.6, 0.9, ins); g.globalAlpha = a; g.fillStyle = 'rgba(14,20,28,.9)'; rr(tx, ty, cw, ch, 6); g.fill(); g.strokeStyle = TEAL; g.lineWidth = 1.6 + 0.6 * Math.sin(time * 3) * sm(0.95, 1, p8); g.stroke(); g.fillStyle = TEAL; g.font = SANS(mobile ? 9 : 11, 700); g.textAlign = 'center'; g.fillText('오늘', tx + cw / 2, ty + ch - (mobile ? 12 : 16)); g.globalAlpha = 1; }
      { // 지도 이미지(WebGL 화면의 V 영역) + 같은 표시
        const sw = V.w * DPR, sh2 = V.h * DPR, sx0 = V.x * DPR, sy0 = V.y * DPR;
        g.save(); rr(fx, fy, fw, fh, lerp(0, 4, ins)); g.clip();
        g.drawImage(canvas, sx0, sy0 + (sh2 - (fh / fw) * sw) / 2, sw, (fh / fw) * sw, fx, fy, fw, fh);
        const s = fw / V.w; drawMarks(grow, 1, { s, ox: fx - V.x * s, oy: fy - V.y * s - ((V.h - (fh / fw) * V.w) / 2) * s }, 0);
        const xf = sm(0.72, 1, ins); if (xf > 0) { g.globalAlpha = xf; g.drawImage(minis[7], fx, fy, fw, fh); drawMarks(xf, 1, { s, ox: fx - V.x * s, oy: fy - V.y * s - ((V.h - (fh / fw) * V.w) / 2) * s }, 0); g.globalAlpha = 1; }
        g.restore();
      }
      if (p9 > 0) dashboard(p9, stripY + ch, time);
    }
  }

  // 5b: 저수지 정보 페이지(실제 서비스 화면 재구성) — 패널이 차례로 들어온다
  function dashboard(p: number, top: number, time: number) {
    const gap = mobile ? 8 : 14, y0 = top + gap, h = V.y + V.h - y0, fs = mobile ? 10 : 12, ts = mobile ? 11 : 14;
    const lw = (V.w - gap) * 0.58, rw = V.w - gap - lw, lx = V.x, rx = V.x + lw + gap;
    const panel = (j: number, x: number, y: number, w: number, hh: number, title: string) => {
      const a = eout(sm(0.28 + j * 0.1, 0.6 + j * 0.1, p)); if (a < 0.01) return 0;
      g.globalAlpha = a; const yy = y + (1 - a) * 18;
      g.fillStyle = 'rgba(14,20,28,.94)'; rr(x, yy, w, hh, 10); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
      g.fillStyle = FG; g.font = SANS(ts, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(title, x + 14, yy + 12);
      g.translate(0, yy - y); return a;
    };
    const end = () => { g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; };
    // 녹조 면적 추이
    const h1 = h * 0.56, h2 = h - h1 - gap;
    let a = panel(0, lx, y0, lw, h1, '녹조 면적 추이');
    if (a) {
      const cx0 = lx + 16, cx1 = lx + lw - 20, cy0 = y0 + 40, cy1 = y0 + h1 - 26;
      g.strokeStyle = alpha(LINE, 0.9); g.lineWidth = 1; for (let i = 0; i < 4; i++) { const y = lerp(cy0, cy1, i / 3); g.beginPath(); g.moveTo(cx0, y); g.lineTo(cx1, y); g.stroke(); }
      const pt = (i: number) => [lerp(cx0, cx1, i / 13), lerp(cy1, cy0, clamp(trend[i], 0, 1))] as const;
      const dr = sm(0, 1, a) * 13;
      const gr = g.createLinearGradient(0, cy0, 0, cy1); gr.addColorStop(0, alpha(TEAL, 0.28)); gr.addColorStop(1, alpha(TEAL, 0));
      g.beginPath(); g.moveTo(cx0, cy1); for (let i = 0; i <= Math.floor(dr); i++) g.lineTo(...pt(i)); g.lineTo(pt(Math.floor(dr))[0], cy1); g.closePath(); g.fillStyle = gr; g.fill();
      g.strokeStyle = TEAL; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= Math.floor(dr); i++) i ? g.lineTo(...pt(i)) : g.moveTo(...pt(i)); g.stroke();
      if (dr >= 13) { const [x, y] = pt(13), pul = (time * 0.9) % 1; g.fillStyle = TEAL; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); g.strokeStyle = alpha(TEAL, 1 - pul); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 5 + pul * 12, 0, TAU); g.stroke(); g.fillStyle = FG; g.font = SANS(fs, 700); g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText('오늘', x - 8, y - 8); }
      g.fillStyle = MUTED; g.font = SANS(fs, 500); g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText('2주 전', cx0, cy1 + 8); g.textAlign = 'center'; g.fillText('1주 전', lerp(cx0, cx1, 0.5), cy1 + 8);
      end();
    }
    // 경보 이력
    a = panel(3, lx, y0 + h1 + gap, lw, h2, '경보 이력');
    if (a) {
      const rows: [number, string, string][] = [[3, ranked[0].name, '오늘'], [3, ranked[1].name, '10.09'], [2, ranked[2].name, '10.08'], [1, ranked[4].name, '10.06']];
      const rh = (h2 - 44) / rows.length;
      rows.forEach(([lv, name, day], n) => {
        const y = y0 + h1 + gap + 40 + n * rh + rh / 2;
        if (y > y0 + h1 + gap + h2 - 6) return;
        g.fillStyle = LEVEL_COL[lv]; g.beginPath(); g.arc(lx + 20, y, 4, 0, TAU); g.fill();
        g.fillStyle = FG; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(name, lx + 32, y);
        squiggle(lx + (mobile ? 90 : 120), y, lw - (mobile ? 150 : 200), 1, n * 2.3);
        g.fillStyle = MUTED; g.font = SANS(fs, 500); g.textAlign = 'right'; g.fillText(day, lx + lw - 14, y);
      });
      end();
    }
    // 직전 비행 대비
    const r1 = h * 0.3, r2 = h * 0.38, r3 = h - r1 - r2 - gap * 2;
    a = panel(1, rx, y0, rw, r1, '직전 비행 대비');
    if (a) {
      const by = y0 + r1 - 16, bh = r1 - 62, bw = Math.min(34, rw * 0.16), b1 = rx + rw * 0.28, b2 = rx + rw * 0.56;
      g.fillStyle = alpha(MUTED, 0.6); rr(b1, by - bh * 0.62 * a, bw, bh * 0.62 * a, 3); g.fill();
      g.fillStyle = RED; rr(b2, by - bh * 0.92 * a, bw, bh * 0.92 * a, 3); g.fill();
      g.fillStyle = MUTED; g.font = SANS(fs, 500); g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('직전', b1 + bw / 2, by + 3); g.fillText('오늘', b2 + bw / 2, by + 3);
      g.fillStyle = RED; g.font = SANS(fs, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('▲ 증가', b2 + bw + 10, by - bh * 0.92 * a + 8);
      end();
    }
    // 자주 발생하는 구역
    a = panel(2, rx, y0 + r1 + gap, rw, r2, '자주 발생하는 구역');
    if (a) {
      const freq = [1, 0.82, 0.64, 0.5, 0.34], rows = ranked.slice(0, 5), rh = (r2 - 44) / rows.length;
      rows.forEach((zo, n) => {
        const y = y0 + r1 + gap + 40 + n * rh + rh / 2, nx = rx + 14, bx = rx + (mobile ? 64 : 92), bw = rx + rw - 14 - bx;
        g.fillStyle = n === 0 ? FG : MUTED; g.font = SANS(fs, n === 0 ? 700 : 500); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(zo.name, nx, y);
        g.fillStyle = LINE; rr(bx, y - 3, bw, 6, 3); g.fill();
        g.fillStyle = n === 0 ? TEAL : alpha(TEAL, 0.55); rr(bx, y - 3, bw * freq[n] * sm(n * 0.08, 0.6 + n * 0.08, a), 6, 3); g.fill();
      });
      end();
    }
    // 출동 지시
    a = panel(4, rx, y0 + r1 + r2 + gap * 2, rw, r3, '출동 지시');
    if (a) {
      const y = y0 + r1 + r2 + gap * 2;
      g.fillStyle = TEAL; rr(rx, y + 8, 3, r3 - 16, 2); g.fill();
      g.fillStyle = LEVEL_COL[ranked[0].level]; g.beginPath(); g.arc(rx + 20, y + 44, 4, 0, TAU); g.fill();
      g.fillStyle = FG; g.font = SANS(fs + 1, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`${ranked[0].name} · 1순위`, rx + 30, y + 44);
      if (r3 > 90) squiggle(rx + 14, y + 66, rw * 0.62, 1, 11);
      const bw2 = mobile ? 44 : 56, bh2 = mobile ? 20 : 26; g.fillStyle = alpha(TEAL, 0.16 + 0.06 * Math.sin(time * 2.4)); rr(rx + rw - bw2 - 14, y + r3 - bh2 - 12, bw2, bh2, bh2 / 2); g.fill(); g.strokeStyle = TEAL; g.stroke();
      g.fillStyle = TEAL; g.font = SANS(fs, 700); g.textAlign = 'center'; g.fillText('출동', rx + rw - bw2 / 2 - 14, y + r3 - bh2 / 2 - 12);
      end();
    }
  }

  // 정지 화면: WebGL + 덧그림을 한 장으로
  function still(pos: number) {
    render(pos, 0, { x: 0, y: 0, on: false });
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    const x = c.getContext('2d')!; x.drawImage(canvas, 0, 0); x.drawImage(ov, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.85);
  }

  resize();
  const ready = (document.fonts?.ready ?? Promise.resolve()).then(() => undefined);
  return { resize, render, still, ready, beats: ALGAE.durations.length };
}
