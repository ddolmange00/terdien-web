// @ts-nocheck — 장면 소품: 나무·집·밤 불빛·GPS 궤적 띠. 지형과 같은 빛(해·하늘·산 그림자·대기)을 쓰는 직접 짠 셰이더.
import * as THREE from 'three';
import { GLSL_ATMO } from './atmo';

const COMMON = /* glsl */`
uniform sampler2D tHor0, tHor1, tCol;
uniform vec4 uHgrid; uniform vec2 uHsize; uniform float uHorT; uniform vec3 uCam; uniform float uNight;
float hor(vec2 uv){ return mix(texture(tHor0, uv).r, texture(tHor1, uv).r, uHorT) * 18. - 3.; }
vec2 tuv(vec2 xz){ return (xz - uHgrid.xy) / (uHgrid.z * uHsize); }
`;

// ---------- 나무: 잎 질감 카드(세로 판 3장 + 위 덮개 판) — 소나무·낙엽송·참나무·작은 활엽 4종, 색 = 그 자리 위성 색 × 결
const TREE_VS = /* glsl */`
precision highp float;
in vec3 position; in vec2 uv; in float aCap;
in vec4 iA;   // x y z 높이
in vec4 iB;   // 반지름 모양(0..3) 돌림 변화
uniform mat4 projectionMatrix, viewMatrix;
uniform vec3 uCam;
${GLSL_ATMO}
out vec3 vW; out vec2 vUv; out float vVar; out vec3 vLocal; out float vCap; out vec3 vAPL; out vec3 vAPT; out vec3 vSun;
void main(){
  float c = cos(iB.z), sn = sin(iB.z);
  vec3 p = position * vec3(iB.x, iA.w, iB.x);
  p.xz = mat2(c, -sn, sn, c) * p.xz;
  vW = iA.xyz + p; vVar = iB.w; vLocal = position; vCap = aCap;
  float kind = floor(iB.y + 0.5);
  vUv = (uv + vec2(mod(kind, 2.), floor(kind / 2.))) * 0.5;
  vec3 wr = vec3(vW.x, vW.y - curveDrop(vW, uCam), vW.z);
  aerial(wr, uCam, 4, vAPL, vAPT);
  vSun = sunAt(vW.y) / PI;
  gl_Position = projectionMatrix * viewMatrix * vec4(wr, 1.);
}`;
const TREE_FS = /* glsl */`
precision highp float;
in vec3 vW; in vec2 vUv; in float vVar; in vec3 vLocal; in float vCap; in vec3 vAPL; in vec3 vAPT; in vec3 vSun;
uniform sampler2D tTree; uniform float uCanRef;
${COMMON}
${GLSL_ATMO}
out vec4 outColor;
void main(){
  vec4 tx = texture(tTree, vUv);
  float aa = (tx.a - 0.5) / max(fwidth(tx.a), 1e-4) + 0.5;   // 밉맵에서 알파가 흐려져도 테두리를 날카롭게(멀리서 나무가 가늘어지지 않게)
  if (aa < 0.5) discard;
  vec2 uv = tuv(vW.xz);
  vec3 sat_ = texture(tCol, uv).rgb;                 // 그 자리 위성 색(가을 단풍 · 침엽 초록)
  // 밭·풀 화소 위(밝은 위성 색)에 선 나무는 가을 숲 기본색(나무마다 조금씩)으로 — 흰 나무가 되지 않게
  vec3 def = mix(vec3(0.030, 0.042, 0.018), vec3(0.075, 0.045, 0.018), vVar);
  sat_ = mix(def, sat_, smoothstep(0.11, 0.06, dot(sat_, vec3(0.2126, 0.7152, 0.0722))));
  sat_ /= uCanRef;                                   // 잎 반사율(지형 수관 무늬와 같은 약속)
  vec3 alb = sat_ * (0.55 + 1.1 * tx.r) * (0.85 + 0.3 * vVar);
  alb = mix(alb, alb * vec3(1.12, 0.98, 0.82), vVar * 0.5);
  // 둥근 수관 법선(판 위 위치 → 공 모양)
  vec3 n = normalize(vec3(vLocal.x, (vLocal.y - 0.55) * 1.3 + 0.35, vLocal.z) + vec3(0., vCap * 2., 0.));
  float sunVis = smoothstep(-0.35, 0.35, uSunEl - hor(uv)) * smoothstep(-0.8, 0.4, uSunEl);
  float wrap = max(0., (dot(n, uSunDir) + 0.45) / 1.45);
  float self = 0.55 + 0.45 * tx.g;                   // 잎 덩어리 속 그늘
  vec3 sky = mix(uSkyDown, uSkyUp, 0.5 + 0.5 * n.y);
  // 역광: 해를 마주 보면 잎 가장자리로 빛이 비쳐 든다(얇은 잎의 투과)
  vec3 V = normalize(uCam - vW);
  float back = pow(max(dot(-V, uSunDir), 0.), 5.) * (1.15 - tx.g * 0.6);
  vec3 col = alb * (vSun * (wrap * self + back * 0.9) * sunVis + sky * self * 0.95);
  col = col * vAPT + vAPL;
  outColor = vec4(col, 1.);
  #if TREE_DBG == 1
  outColor = vec4(sat_ * 0.06, 1.);
  #elif TREE_DBG == 2
  outColor = vec4(vec3(sunVis) * 0.03, 1.);
  #elif TREE_DBG == 3
  outColor = vec4(tx.rgb * 0.03, 1.);
  #endif
}`;

function treeAtlas() {
  // 1024² 아틀라스(512² 칸 4개): R = 밝기 결, G = 빛 받는 정도(수관 바깥·위일수록 큼), A = 모양.
  // 수관 = 작은 잎 덩이 수백 개(덩이마다 작은 원 5~10개) — 가장자리가 뜯기고 틈으로 하늘이 보이는 실제 나무 윤곽
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S * 2;
  const g = cv.getContext('2d');
  let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const clump = (x, y, rad, lit) => {
    const n = 5 + Math.floor(r() * 6);
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad, rr = rad * (0.22 + r() * 0.3);
      const lum = 60 + r() * 140, gl = Math.max(0, Math.min(255, lit * 255 + (r() - 0.5) * 70));
      g.fillStyle = `rgba(${lum | 0},${gl | 0},0,1)`;
      g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, Math.PI * 2); g.fill();
    }
  };
  const limb = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // 덩이를 안쪽(어두운)부터 바깥(밝은) 순서로 — 바깥 잎이 위에 그려진다
  const crown = (pts) => { pts.sort((p, q) => p[3] - q[3]); for (const p of pts) clump(p[0], p[1], p[2], p[3]); };
  // 0 소나무: 붉은 줄기가 높이 올라가고 위쪽에 납작한 잎 층이 불규칙하게
  { const ox = 0, oy = 0, cx = ox + S / 2;
    limb(cx, oy + S, cx + 6, oy + 150, 11, 'rgba(110,52,0,1)');
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const ly = oy + 70 + k * 46 + r() * 16, lw = 60 + Math.sin(((k + 0.5) / 6) * Math.PI) * 120 + r() * 30, lx = cx + (r() - 0.5) * 50;
      limb(cx + 3, ly + 30, lx + (r() - 0.5) * lw, ly + 6, 4, 'rgba(90,45,0,1)');
      for (let j = 0; j < 46; j++) { const u = (r() - 0.5) * 2, v = (r() - 0.5) * 2; if (u * u + v * v * 3 > 1) continue; const lit = 0.35 + 0.4 * Math.abs(u) + 0.25 * (1 - k / 6); pts.push([lx + u * lw, ly + v * 22, 9 + r() * 9, Math.min(1, lit)]); }
    }
    crown(pts); }
  // 1 낙엽송·전나무: 곧은 원뿔, 층마다 처진 가지
  { const ox = S, oy = 0, cx = ox + S / 2;
    limb(cx, oy + S, cx, oy + 30, 8, 'rgba(80,44,0,1)');
    const pts = [];
    for (let k = 0; k < 22; k++) {
      const t = k / 21, ly = oy + 26 + t * 420, lw = 14 + t * 150;
      for (let j = 0; j < 16; j++) { const u = (r() - 0.5) * 2; const lit = 0.3 + 0.55 * Math.abs(u) + 0.15 * (1 - t); pts.push([cx + u * lw, ly + Math.abs(u) * 12 + (r() - 0.5) * 14, 7 + r() * 6 + t * 5, Math.min(1, lit)]); }
    }
    crown(pts); }
  // 2 참나무: 크고 둥근 수관, 굵은 가지 몇 개가 보인다
  { const ox = 0, oy = S, cx = ox + S / 2, cy = oy + 215;
    limb(cx, oy + S, cx - 4, oy + 260, 16, 'rgba(66,52,0,1)');
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2; limb(cx, oy + 300, cx + Math.cos(a) * 120, oy + 300 + Math.sin(a) * 110, 6, 'rgba(60,48,0,1)'); }
    const pts = [];
    for (let j = 0; j < 520; j++) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()); const x = cx + Math.cos(a) * rr * 185, y = cy + Math.sin(a) * rr * 150; const out = rr, up = (cy - y) / 150; pts.push([x, y, 10 + r() * 10, Math.min(1, 0.25 + 0.5 * out + 0.25 * Math.max(0, up))]); }
    crown(pts); }
  // 3 작은 활엽: 좁고 높은 수관
  { const ox = S, oy = S, cx = ox + S / 2, cy = oy + 200;
    limb(cx, oy + S, cx + 3, oy + 250, 10, 'rgba(76,58,0,1)');
    const pts = [];
    for (let j = 0; j < 380; j++) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()); const x = cx + Math.cos(a) * rr * 115, y = cy + Math.sin(a) * rr * 175; pts.push([x, y, 9 + r() * 8, Math.min(1, 0.25 + 0.55 * rr + 0.2 * Math.max(0, (cy - y) / 175))]); }
    crown(pts); }
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}

export function createTrees(G, terr, U) {
  const n = G.trees.length / 8;
  if (!n) return null;
  const iA = new Float32Array(n * 4), iB = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    const o = k * 8, conifer = G.trees[o + 5] === 0, v = G.trees[o + 7];
    const kind = conifer ? (v < 0.55 ? 0 : 1) : (v < 0.6 ? 2 : 3);
    iA.set([G.trees[o], G.trees[o + 1], G.trees[o + 2], G.trees[o + 3]], k * 4);
    iB.set([G.trees[o + 4] * (conifer ? 1.25 : 1.05), kind, G.trees[o + 6], v], k * 4);
  }
  // 판 3장(60° 간격, 폭 2·높이 1) + 위 덮개(높이 0.62)
  const P = [], UV = [], CAP = [], I = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI, cx = Math.cos(a), cz = Math.sin(a), o = P.length / 3;
    P.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); UV.push(0, 1, 1, 1, 1, 0, 0, 0); CAP.push(0, 0, 0, 0);
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  { const o = P.length / 3, h = 0.62, s = 0.8; P.push(-s, h, -s, s, h, -s, s, h, s, -s, h, s); UV.push(0.08, 0.32, 0.92, 0.32, 0.92, 0.62, 0.08, 0.62); CAP.push(1, 1, 1, 1); I.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setAttribute('aCap', new THREE.Float32BufferAttribute(CAP, 1)); geo.setIndex(I);
  geo.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4)); geo.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4));
  geo.instanceCount = n;
  const uni = { ...U, tTree: { value: treeAtlas() }, uCanRef: terr.uniforms.uCanRef, tHor0: terr.uniforms.tHor0, tHor1: terr.uniforms.tHor1, tCol: terr.uniforms.tCol, uHgrid: terr.uniforms.uHgrid, uHsize: terr.uniforms.uHsize, uHorT: terr.uniforms.uHorT };
  const mat = new THREE.RawShaderMaterial({ vertexShader: TREE_VS, fragmentShader: TREE_FS, defines: { TREE_DBG: (globalThis as any).__flTreeDbg ?? 0 }, uniforms: uni, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, alphaToCoverage: true });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const meshes = [mesh];
  return { meshes, n, setCount(f) { geo.instanceCount = Math.floor(n * f); }, dispose() { geo.dispose(); mat.dispose(); uni.tTree.value.dispose(); } };
}

function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const g of list) { const gg = g.index ? g : g.toNonIndexed(); nv += gg.attributes.position.count; ni += g.index ? g.index.count : gg.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = [];
  let ov = 0;
  for (const g of list) {
    g.computeVertexNormals();
    pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.array[i] + ov);
    else for (let i = 0; i < g.attributes.position.count; i++) idx.push(i + ov);
    ov += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(idx);
  return out;
}

// ---------- 집(시골집: 흰·베이지 벽 + 색 강판 박공지붕), 밤에는 창 불빛
const HOUSE_VS = /* glsl */`
precision highp float;
in vec3 position; in vec3 normal; in vec2 uv;
in vec4 iA; in vec4 iB;    // x y z 길이 | 폭 높이 돌림 지붕색
uniform mat4 projectionMatrix, viewMatrix;
uniform vec3 uCam;
${GLSL_ATMO}
out vec3 vW; out vec3 vN; out vec2 vUv; out float vRoof; out float vPart; out vec2 vSize; out vec3 vAPL; out vec3 vAPT; out vec3 vSun;
void main(){
  float c = cos(iB.z), s = sin(iB.z);
  vec3 p = position;            // 상자: x −.5..5 · y 0..1(벽) 1..1.5(지붕) · z −.5..5
  float roof = step(1.001, p.y);
  vec3 q = vec3(p.x * iA.w, p.y * iB.y * mix(1., 0.82, roof), p.z * iB.x);
  if (roof > 0.5) q.y = iB.y + (p.y - 1.) * iB.x * 0.55;
  q.xz = mat2(c, -s, s, c) * q.xz;
  vec3 n = normal; n.xz = mat2(c, -s, s, c) * n.xz;
  vW = iA.xyz + q; vN = n; vUv = uv; vRoof = iB.w; vPart = roof; vSize = vec2(iA.w, iB.y);
  vec3 wr = vec3(vW.x, vW.y - curveDrop(vW, uCam), vW.z);
  aerial(wr, uCam, 4, vAPL, vAPT);
  vSun = sunAt(vW.y) / PI;
  gl_Position = projectionMatrix * viewMatrix * vec4(wr, 1.);
}`;
const HOUSE_FS = /* glsl */`
precision highp float;
in vec3 vW; in vec3 vN; in vec2 vUv; in float vRoof; in float vPart; in vec2 vSize; in vec3 vAPL; in vec3 vAPT; in vec3 vSun;
${COMMON}
${GLSL_ATMO}
out vec4 outColor;
void main(){
  vec3 roofs[5] = vec3[5](vec3(0.06, 0.16, 0.30), vec3(0.08, 0.20, 0.10), vec3(0.36, 0.10, 0.05), vec3(0.20, 0.20, 0.21), vec3(0.30, 0.18, 0.08));
  vec3 alb = vPart > 0.5 ? roofs[int(vRoof + 0.5)] : vec3(0.52, 0.50, 0.46);
  vec3 n = normalize(vN);
  vec2 uv = tuv(vW.xz);
  float sunVis = smoothstep(-0.35, 0.35, uSunEl - hor(uv)) * smoothstep(-0.8, 0.4, uSunEl);
  vec3 sky = mix(uSkyDown, uSkyUp, 0.5 + 0.5 * n.y);
  vec3 col = alb * (vSun * max(dot(n, uSunDir), 0.) * sunVis + sky);
  // 창(벽 가운데 띠) — 밤이면 따뜻한 불
  float win = (1. - vPart) * step(0.35, vUv.y) * step(vUv.y, 0.62) * step(0.5, fract(vUv.x * max(2., vSize.x / 2.6)));
  float on = step(0.45, fract(sin(dot(floor(vW.xz / 3.), vec2(12.9898, 78.233))) * 43758.5453));
  col += vec3(1.0, 0.68, 0.36) * win * on * uNight * 0.004;          // 불 켜진 창 ≈ 160 cd/m²
  col = col * vAPT + vAPL;
  outColor = vec4(col, 1.);
}`;

export function createHouses(G, terr, U) {
  const n = G.houses.length / 8;
  if (!n) return null;
  const iA = new Float32Array(n * 4), iB = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) { const o = k * 8; iA.set([G.houses[o], G.houses[o + 1], G.houses[o + 2], G.houses[o + 3]], k * 4); iB.set([G.houses[o + 4], G.houses[o + 5], G.houses[o + 6], G.houses[o + 7]], k * 4); }
  // 상자 벽 + 박공지붕(위 1..1.5)
  const P = [], N = [], UV = [], I = [];
  const quad = (a, b, c, d, n) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) N.push(...n); UV.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const h = 0.5;
  quad([-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h], [0, 0, 1]);
  quad([h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h], [0, 0, -1]);
  quad([h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h], [1, 0, 0]);
  quad([-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h], [-1, 0, 0]);
  const r = 0.6;   // 처마
  quad([-r, 1.0001, h + 0.05], [r, 1.0001, h + 0.05], [r, 1.5, 0], [-r, 1.5, 0], [0, 0.7, 0.7]);
  quad([r, 1.0001, -h - 0.05], [-r, 1.0001, -h - 0.05], [-r, 1.5, 0], [r, 1.5, 0], [0, 0.7, -0.7]);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4)); g.instanceCount = n;
  const uni = { ...U, tHor0: terr.uniforms.tHor0, tHor1: terr.uniforms.tHor1, tCol: terr.uniforms.tCol, uHgrid: terr.uniforms.uHgrid, uHsize: terr.uniforms.uHsize, uHorT: terr.uniforms.uHorT, uNight: U.uNight };
  const mat = new THREE.RawShaderMaterial({ vertexShader: HOUSE_VS, fragmentShader: HOUSE_FS, uniforms: uni, glslVersion: THREE.GLSL3, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
  return { mesh, dispose() { g.dispose(); mat.dispose(); } };
}

// ---------- 밤 불빛(마을 칸): 화면 크기 고정 점, 더하기 섞기
const LIGHT_VS = /* glsl */`
precision highp float;
in vec3 position; in float aI;
uniform mat4 projectionMatrix, viewMatrix; uniform float uNight; uniform float uPx;
out float vA;
void main(){ vec4 v = viewMatrix * vec4(position, 1.); float d = -v.z; gl_Position = projectionMatrix * v;
  vA = aI * uNight * smoothstep(80000., 15000., d) * smoothstep(60., 400., d);
  gl_PointSize = uPx * (1.6 + 2.6 * aI) * clamp(2400. / d, 0.55, 1.6); }`;
const LIGHT_FS = /* glsl */`
precision highp float;
in float vA; out vec4 outColor;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); float a = exp(-r * 4.) * vA; outColor = vec4(vec3(1.0, 0.70, 0.40) * a * 0.006, 1.); }`;   // 광휘 단위(노출이 밝기를 정한다). 더하기 섞기 = SRC_ALPHA·ONE → 알파 1
export function createLights(G, U) {
  const n = G.lights.length / 4;
  const pos = new Float32Array(n * 3), aI = new Float32Array(n);
  for (let k = 0; k < n; k++) { pos[k * 3] = G.lights[k * 4]; pos[k * 3 + 1] = G.lights[k * 4 + 1]; pos[k * 3 + 2] = G.lights[k * 4 + 2]; aI[k] = G.lights[k * 4 + 3]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aI', new THREE.BufferAttribute(aI, 1));
  const mat = new THREE.RawShaderMaterial({ vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, uniforms: { uNight: U.uNight, uPx: { value: 1 } }, glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  return { pts, uniforms: mat.uniforms, dispose() { g.dispose(); mat.dispose(); } };
}

// ---------- GPS 궤적: 땅 위 30 m 에 놓인 띠(빛나는 가운데 + 옅은 테), 앞머리까지만 보인다
const TRACK_VS = /* glsl */`
precision highp float;
in vec3 position; in vec2 aS;   // aS.x = 경로 거리(m), aS.y = 가로 −1..1
uniform mat4 projectionMatrix, viewMatrix; uniform vec3 uCam; uniform float uW;
in vec3 aDir;
out float vS; out float vX; out float vD;
void main(){
  vec3 toCam = normalize(uCam - position);
  vec3 side = normalize(cross(aDir, toCam));
  float d = distance(uCam, position);
  vec3 p = position + side * aS.y * uW * d * 0.0016;
  vS = aS.x; vX = aS.y; vD = d;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const TRACK_FS = /* glsl */`
precision highp float;
in float vS; in float vX; in float vD;
uniform float uHead; uniform float uAlpha; uniform vec3 uColor; uniform float uExposure;
out vec4 outColor;
void main(){
  if (vS > uHead) discard;
  float core = exp(-vX * vX * 9.), glow = exp(-vX * vX * 1.6) * 0.35;
  float tail = (0.55 + 0.45 * smoothstep(uHead - 1800., uHead, vS)) * smoothstep(150., 600., vD);
  outColor = vec4(uColor * (core + glow) * tail * uAlpha * 0.85 / uExposure, 1.);   // 그림 요소 — 노출과 무관하게 같은 밝기
}`;
export function createTrack(route, terr, U) {
  const P = route.path, n = P.x.length;
  const pos = new Float32Array(n * 2 * 3), aS = new Float32Array(n * 2 * 2), aDir = new Float32Array(n * 2 * 3), idx = [];
  for (let i = 0; i < n; i++) {
    const x = P.x[i], z = P.z[i], y = terr.hAt(x, z) + 22;
    const j = Math.min(n - 1, i + 1), k = Math.max(0, i - 1);
    let dx = P.x[j] - P.x[k], dz = P.z[j] - P.z[k]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (let s = 0; s < 2; s++) {
      pos.set([x, y, z], (i * 2 + s) * 3); aS.set([P.s[i], s ? 1 : -1], (i * 2 + s) * 2); aDir.set([dx, 0, dz], (i * 2 + s) * 3);
    }
    if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(aS, 2)); g.setAttribute('aDir', new THREE.BufferAttribute(aDir, 3)); g.setIndex(idx);
  const mat = new THREE.RawShaderMaterial({ vertexShader: TRACK_VS, fragmentShader: TRACK_FS, uniforms: { uCam: { value: new THREE.Vector3() }, uW: { value: 2.2 }, uHead: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(0.22, 0.92, 0.80) }, uExposure: U.uExposure },
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return { mesh, uniforms: mat.uniforms, dispose() { g.dispose(); mat.dispose(); } };
}
