// @ts-nocheck — three.js 타입 없이 쓰는 지형 렌더러.
// 실측 고도(27.5 m 격자, 56×44 km) = 높이 텍스처(R32F)를 정점 셰이더에서 읽는 사각 패치 나무(CDLOD) — 카메라 가까울수록 촘촘(최소 6.9 m),
// 단계 경계는 정점이 부모 격자로 미끄러져(모프) 틈·튐이 없다. 바깥 200 km 사방 먼 산(200 m 격자)은 정적 그물.
// 면 색 = Sentinel-2 위성 색, 그림자 = 해 쪽 지평선 지도(일꾼 계산), 골짜기 가림, 강 = 산·하늘 거울 반사(높이 지도 걷기), 대기 원근.
import * as THREE from 'three';
import { GLSL_ATMO } from './atmo';
import { DET } from './gen';

const N = 64;                        // 패치 한 변 칸 수
export const LEVELS = 8;             // 0 = 가장 촘촘(440 m 패치, 6.9 m 칸) … 7 = 뿌리(56 km)

const TERRAIN_VS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 position;                    // 패치 격자 0..1 (x, z)
in vec4 iPatch;                      // 원점 x, 원점 z, 크기, 단계
uniform mat4 projectionMatrix, viewMatrix;
uniform sampler2D tH;                // 높이(m), R32F, nearest
uniform vec4 uHgrid;                 // x0, z0, 칸(m), (미사용)
uniform vec2 uHsize;                 // W, H
uniform vec3 uCam;
uniform float uRange[${LEVELS}];
uniform vec4 uFlat0;                 // 기지: x, z, 고도, 반경(멀어지는 블렌드는 일꾼이 이미 반영)
${GLSL_ATMO}
out vec3 vW; out float vMorph; out vec3 vAPL; out vec3 vAPT; out vec3 vSun;
float hAt(vec2 p){                   // 쌍선형
  vec2 g = (p - uHgrid.xy) / uHgrid.z - 0.5;
  g = clamp(g, vec2(0.), uHsize - 1.001);
  ivec2 i = ivec2(floor(g)); vec2 f = g - vec2(i);
  float a = texelFetch(tH, i, 0).r, b = texelFetch(tH, i + ivec2(1, 0), 0).r, c = texelFetch(tH, i + ivec2(0, 1), 0).r, d = texelFetch(tH, i + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float hCub(vec2 p){                  // 촘촘한 단계용 — 격자보다 고운 곡면(캣멀롬)
  vec2 g = (p - uHgrid.xy) / uHgrid.z - 0.5;
  g = clamp(g, vec2(1.), uHsize - 2.001);
  ivec2 i = ivec2(floor(g)); vec2 f = g - vec2(i);
  vec4 wx = vec4(((-0.5*f.x+1.0)*f.x-0.5)*f.x, (1.5*f.x-2.5)*f.x*f.x+1.0, ((-1.5*f.x+2.0)*f.x+0.5)*f.x, (0.5*f.x-0.5)*f.x*f.x);
  vec4 wy = vec4(((-0.5*f.y+1.0)*f.y-0.5)*f.y, (1.5*f.y-2.5)*f.y*f.y+1.0, ((-1.5*f.y+2.0)*f.y+0.5)*f.y, (0.5*f.y-0.5)*f.y*f.y);
  float s = 0.;
  for (int y = 0; y < 4; y++) { float r = 0.; for (int x = 0; x < 4; x++) r += wx[x] * texelFetch(tH, i + ivec2(x - 1, y - 1), 0).r; s += wy[y] * r; }
  return s;
}
void main(){
  float size = iPatch.z; int lv = int(iPatch.w + 0.5);
  vec2 gp = position.xz * float(${N});
  vec2 wp = iPatch.xy + position.xz * size;
  float h0 = hAt(wp);
  float dist = distance(uCam, vec3(wp.x, h0, wp.y));
  float r1 = uRange[lv], r0 = r1 * 0.72;
  float k = clamp((dist - r0) / (r1 - r0), 0., 1.);
  vec2 fr = fract(gp * 0.5) * 2.;
  wp -= fr * (size / float(${N})) * k;
  vMorph = k;
  float hy = hCub(wp);                 // 모든 단계 같은 곡면(단계 경계에 틈이 없다)
  vW = vec3(wp.x, hy, wp.y);
  vec3 wr = vec3(vW.x, vW.y - curveDrop(vW, uCam), vW.z);
  aerial(wr, uCam, 6, vAPL, vAPT);
  vSun = sunAt(vW.y) / PI;
  gl_Position = projectionMatrix * viewMatrix * vec4(wr, 1.);
}`;

const TERRAIN_FS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 vW; in float vMorph; in vec3 vAPL; in vec3 vAPT; in vec3 vSun;
uniform sampler2D tCol, tNrm, tAO, tLC, tHor0, tHor1, tDetail, tWater, tH;
uniform vec4 uHgrid; uniform vec2 uHsize;
uniform vec3 uCam;
uniform float uHorT;               // 지평선 지도 두 방위 사이
uniform float uNight;              // 0 낮 … 1 밤(창·마을 불)
uniform vec4 uPadTint;             // 기지 둘레 풀밭 색 덧칠: x, z, 반경, 세기
uniform int uDebug;                // 진단: 1 위성 색만 · 2 대기 끔 · 3 덮개 번호 색
${GLSL_ATMO}
out vec4 outColor;
float hor(vec2 uv){ return mix(texture(tHor0, uv).r, texture(tHor1, uv).r, uHorT) * 18. - 3.; }
float hAtF(vec2 p){ vec2 g = (p - uHgrid.xy) / uHgrid.z - 0.5; g = clamp(g, vec2(0.), uHsize - 1.001); ivec2 i = ivec2(floor(g)); vec2 f = g - vec2(i);
  float a = texelFetch(tH, i, 0).r, b = texelFetch(tH, i + ivec2(1, 0), 0).r, c = texelFetch(tH, i + ivec2(0, 1), 0).r, d = texelFetch(tH, i + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
// 숲 지붕(수관) — 일꾼이 만든 128 m 반복 무늬(높이·법선·나무 번호)로 수관마다 해 받는 면, 옆 나무 그늘(해 쪽 3 m 앞 높이), 틈을 그린다.
// 화소가 수관보다 커지면 같은 식의 평균표(지형 면 기준 해 고도 사인 s)로 — 멀리서도 같은 평균 밝기. 위성 반사율은 촬영 때(해 약 40°)
// 수관 그늘이 든 값이라 잎 반사율 = 위성 ÷ uCanRef(같은 무늬의 40° 평균 ÷ sin40°).
uniform sampler2D tCanopy; uniform float uCanMean[11]; uniform float uCanSky, uCanRef;
float canMeanAt(float s){ float f = clamp(s, 0., 1.) * 10.; int k = int(min(f, 9.)); return mix(uCanMean[k], uCanMean[k + 1], f - float(k)) * smoothstep(-0.25, 0.02, s); }
const mat2 CROT = mat2(0.9553, 0.2955, -0.2955, 0.9553);     // 무늬를 17° 돌려 격자 방향이 지형과 겹치지 않게
// 물에 비친 땅: 반사 방향으로 높이 지도를 걸어(점점 큰 걸음 → 반 나누기 5번) 맞은 곳의 색(위성 색 × 해·하늘빛) + 그 사이 대기
vec3 reflTerrain(vec3 P, vec3 R, out float hit){
  // 능선을 스치는 반사(맞을락 말락)는 반쯤 — 잔물결에 이웃 화소가 맞음/안 맞음으로 깜빡이지 않게
  hit = 0.;
  float t = 4., tp = 0., minC = 1e9, tMin = 4.;
  bool crossed = false;
  for (int i = 0; i < 40; i++) {
    vec3 q = P + R * t;
    float c = (q.y - hAtF(q.xz)) / t;
    if (c < minC) { minC = c; tMin = t; }
    if (c < 0.) { crossed = true; break; }
    tp = t; t = t * 1.15 + 6.;
    if (t > 12000.) break;
  }
  float b = tMin;
  if (crossed) {
    float a = tp; b = t;
    for (int k = 0; k < 5; k++) { float mm = 0.5 * (a + b); vec3 q = P + R * mm; if (q.y < hAtF(q.xz)) b = mm; else a = mm; }
    hit = 1.;
  } else hit = smoothstep(0.02, 0., minC);
  if (hit < 0.001) return vec3(0.);
  vec3 q = P + R * b;
  vec2 uv = (q.xz - uHgrid.xy) / (uHgrid.z * uHsize);
  vec3 n = normalize(texture(tNrm, uv).xyz * 2. - 1.);
  vec3 alb = texture(tCol, uv).rgb;
  float sv = smoothstep(-0.35, 0.35, uSunEl - hor(uv)) * smoothstep(-0.8, 0.4, uSunEl);
  vec3 sky = mix(uSkyDown, uSkyUp, 0.5 + 0.5 * n.y);
  vec3 c = alb * (sunAt(q.y) / PI * max(dot(n, uSunDir), 0.) * sv + sky * texture(tAO, uv).r * 1.12);
  vec3 L, T; integrate(vec3(0., RG + max(P.y, 1.), 0.), R, b, uSunDir, 4, L, T);
  return c * T + L;
}
void main(){
  vec2 uv = (vW.xz - uHgrid.xy) / (uHgrid.z * uHsize);
  vec3 n = normalize(texture(tNrm, uv).xyz * 2. - 1.);
  vec3 alb = texture(tCol, uv).rgb;       // sRGB → 선형은 텍스처 설정이 한다
  float lc = texture(tLC, uv).r * 255.;         // 덮개 번호(0..7) — R8 최근접
  float dist = distance(uCam, vW);
  float isTree = step(0.5, lc) * step(lc, 1.5);
  // 가까운 곳 결(밭·풀): 위성 화소(13.75 m)보다 고운 덩어리 — 숲은 아래 수관 모형이 맡는다
  float dn = texture(tDetail, vW.xz / 37.).r * 0.6 + texture(tDetail, vW.xz / 9.3).r * 0.4;
  float near = 1. - smoothstep(600., 5000., dist);
  alb *= mix(1., 0.82 + 0.36 * dn, near * 0.85 * (1. - isTree));
  // 아주 가까운 풀밭·밭(기지 둘레): 풀 포기·흙 결(2.3 m·0.7 m)과 가을 풀빛 얼룩 — 그늘 속에서도 땅으로 읽히게
  float isField = step(1.5, lc) * step(lc, 3.5);
  float nearF = (1. - smoothstep(150., 900., dist)) * isField;
  if (nearF > 0.001) {
    float f1 = texture(tDetail, vW.xz / 2.3).r, f2 = texture(tDetail, vW.zx / 0.71).r, f3 = texture(tDetail, vW.xz / 61.).r;
    vec3 tint = mix(vec3(1.10, 1.02, 0.80), vec3(0.86, 1.04, 0.92), smoothstep(0.35, 0.65, f3));      // 마른 풀 ↔ 아직 푸른 풀
    alb *= mix(vec3(1.), tint * (0.70 + 0.42 * f1) * (0.84 + 0.32 * f2), nearF);
  }
  // 물(강·저수지): 매끈한 물가(흐린 물 비율의 0.5 문턱). 거울 반사 = 산이 비치면 산, 아니면 하늘. 잔물결이 반사를 살짝 번지게
  float water = smoothstep(0.38, 0.62, texture(tWater, uv).r);
  // 그림자(산), 해가 지면 0
  float sunVis = smoothstep(-0.35, 0.35, uSunEl - hor(uv)) * smoothstep(-0.8, 0.4, uSunEl);
  vec3 L = uSunDir;
  float ndl = max(dot(n, L), 0.);
  float ao = texture(tAO, uv).r * 1.12;
  vec3 sky = mix(uSkyDown, uSkyUp, 0.5 + 0.5 * n.y);
  float sunK = ndl, skyK = 1.;
  // 화소 하나가 덮는 땅(m) — 수관(지름 6~9 m)이 2화소보다 작아지면 평균으로(미분은 갈림 밖에서)
  float fp = max(length(dFdx(vW)), length(dFdy(vW)));
  if (isTree > 0.5) {
    float amp = (1. - smoothstep(1.2, 4.0, fp)) * smoothstep(250., 700., dist);   // 아주 가까우면(진짜 나무 판이 서는 곳) 무늬 대신 숲 바닥
    float sL = dot(n, L);
    sunK = canMeanAt(sL);
    if (amp > 0.001) {
      vec2 cuv = CROT * vW.xz / 128.;
      vec4 cp = texture(tCanopy, cuv);
      vec3 cn = vec3(cp.g * 2. - 1., 0., cp.b * 2. - 1.); cn.y = sqrt(max(0., 1. - dot(cn.xz, cn.xz)));
      cn.xz = transpose(CROT) * cn.xz;                         // 무늬 → 세계 방향
      cn = normalize(cn + n - vec3(0., 1., 0.));                // 지형 기울기만큼 기울인다
      float h = cp.r * 16.;
      vec2 Ld = normalize(CROT * L.xz + 1e-5);
      float h2 = texture(tCanopy, cuv + Ld * (3. / 128.)).r * 16.;
      float tanE = sL / max(sqrt(max(1. - sL * sL, 0.)), 1e-3);
      float shd = smoothstep(-0.5, 0.5, h + 3. * tanE - h2);
      sunK = mix(sunK, max(dot(cn, L), 0.) * shd, amp);
      skyK = mix(1., (0.45 + 0.55 * min(1., h / 12.)) / uCanSky, amp);
      alb *= 1. + amp * step(0.002, cp.a) * (cp.a - 0.5) * vec3(0.32, 0.22, 0.12);   // 나무마다 밝기·단풍 색
    }
    sunK /= uCanRef;
    // 보는 쪽: 해를 마주 보면 수관의 그늘진 옆이 보여 어둡고, 해를 등지면 밝다(숲의 역광·순광)
    vec3 Vc = normalize(uCam - vW);
    float ph = dot(normalize(Vc.xz + 1e-5), normalize(L.xz + 1e-5));
    sunK *= mix(1., mix(0.72, 1.18, 0.5 + 0.5 * ph), clamp(1.2 * (1. - Vc.y), 0., 1.));
  }
  vec3 col = alb * (vSun * sunK * sunVis + sky * ao * 1.05 * skyK);
  if (water > 0.01) {
    vec3 col0 = col;
    vec3 V = normalize(vW - uCam);
    vec2 r1 = vec2(texture(tDetail, vW.xz / 31. + vec2(uTime * 0.004, 0.)).r, texture(tDetail, vW.zx / 27. + vec2(0., uTime * 0.005)).r) - 0.5;
    vec3 wn = normalize(vec3(r1.x * 0.025, 1., r1.y * 0.025));
    vec3 R = reflect(V, wn); R.y = max(R.y, 0.003);
    float fres = 0.02 + 0.98 * pow(1. - max(dot(-V, wn), 0.), 5.);
    float hitF;
    vec3 rt = reflTerrain(vec3(vW.x, vW.y + 0.6, vW.z), R, hitF);
    vec3 refl = mix(skyColor(R), rt, hitF);
    vec3 body = alb * sky * 0.35;
    col = mix(body, refl, fres * 0.72);                    // 잔물결 물낯: 비스듬히 볼 때 반사 조금 덜(물결 면끼리 가림)
    col += vSun * pow(max(dot(R, L), 0.), 400.) * 60. * sunVis * (1. - hitF);
    col = mix(col0, col, water);
  }
  if (uDebug == 1) { outColor = vec4(alb * 6., 1.); return; }
  if (uDebug == 3) { vec3 lcc[8] = vec3[8](vec3(.2), vec3(0., .5, 0.), vec3(.6, .6, .1), vec3(.8, .5, .2), vec3(.9, .1, .1), vec3(.6), vec3(0., .3, 1.), vec3(0., .8, .8)); outColor = vec4(lcc[int(lc + .5) & 7], 1.); return; }
  if (uDebug != 2) col = col * vAPT + vAPL;
  outColor = vec4(col, 1.);
}`;

// 먼 산(바깥 고리): 정적 그물, 안쪽 구역 아래로 내려 겹침을 숨긴다
const FAR_VS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 position;
uniform mat4 projectionMatrix, viewMatrix;
uniform sampler2D tF; uniform vec4 uFgrid; uniform vec2 uFsize; uniform vec4 uInner;   // 안쪽 반폭 x, z
uniform vec3 uCam;
${GLSL_ATMO}
out vec3 vW; out float vIn; out vec3 vAPL; out vec3 vAPT; out vec3 vSun;
float fAt(vec2 p){ vec2 g = (p - uFgrid.xy) / uFgrid.z - 0.5; g = clamp(g, vec2(0.), uFsize - 1.001); ivec2 i = ivec2(floor(g)); vec2 f = g - vec2(i);
  float a = texelFetch(tF, i, 0).r, b = texelFetch(tF, i + ivec2(1, 0), 0).r, c = texelFetch(tF, i + ivec2(0, 1), 0).r, d = texelFetch(tF, i + ivec2(1, 1), 0).r; return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
void main(){
  vec2 wp = position.xz;
  float h = fAt(wp);
  float din = max(abs(wp.x) - uInner.x, abs(wp.y) - uInner.y);          // <0 = 안쪽
  vIn = smoothstep(0., -2500., din);
  h -= 600. * vIn;                     // 안쪽 실측 지형 아래로 충분히(좁은 골짜기에서 뚫고 나오지 않게)
  vW = vec3(wp.x, h, wp.y);
  vec3 wr = vec3(vW.x, vW.y - curveDrop(vW, uCam), vW.z);
  aerial(wr, uCam, 6, vAPL, vAPT);
  vSun = sunAt(vW.y) / PI;
  gl_Position = projectionMatrix * viewMatrix * vec4(wr, 1.);
}`;
const FAR_FS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 vW; in float vIn; in vec3 vAPL; in vec3 vAPT; in vec3 vSun;
uniform sampler2D tF, tDetail; uniform vec4 uFgrid; uniform vec2 uFsize; uniform vec3 uCam; uniform vec3 uFarAlb;
${GLSL_ATMO}
out vec4 outColor;
float fAt(vec2 p){ return texture(tF, (p - uFgrid.xy) / (uFgrid.z * uFsize)).r; }
void main(){
  float e = uFgrid.z;
  float hx = fAt(vW.xz + vec2(e, 0.)) - fAt(vW.xz - vec2(e, 0.)), hz = fAt(vW.xz + vec2(0., e)) - fAt(vW.xz - vec2(0., e));
  vec3 n = normalize(vec3(-hx, 2. * e, -hz));
  float dn = texture(tDetail, vW.xz / 2200.).r;
  vec3 alb = uFarAlb * (0.8 + 0.4 * dn) * mix(1.0, 1.25, smoothstep(700., 1300., vW.y));
  vec3 sky = mix(uSkyDown, uSkyUp, 0.5 + 0.5 * n.y);
  vec3 col = alb * (vSun * max(dot(n, uSunDir), 0.) * 0.85 + sky);
  col = col * vAPT + vAPL;
  outColor = vec4(col, 1.);
}`;

export function createTerrain(renderer, meta, G, colorBmp, far, U) {
  const [W, H] = meta.size, SP = meta.spacing;
  const X0 = -W * SP / 2, Z0 = -H * SP / 2;
  // 높이 텍스처(R32F)
  const tH = new THREE.DataTexture(G.height, W, H, THREE.RedFormat, THREE.FloatType);
  tH.minFilter = tH.magFilter = THREE.NearestFilter; tH.generateMipmaps = false; tH.needsUpdate = true;
  // 법선(RGBA8, 선형 거르기) — 일꾼이 높이에서 바로 계산(gen.generateRaw)
  const tNrm = new THREE.DataTexture(G.nrm, W, H, THREE.RGBAFormat); tNrm.minFilter = THREE.LinearMipmapLinearFilter; tNrm.magFilter = THREE.LinearFilter; tNrm.generateMipmaps = true; tNrm.needsUpdate = true;
  const tCol = new THREE.Texture(colorBmp); tCol.colorSpace = THREE.SRGBColorSpace; tCol.flipY = false; tCol.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); tCol.minFilter = THREE.LinearMipmapLinearFilter; tCol.generateMipmaps = true; tCol.needsUpdate = true;
  const tLC = new THREE.DataTexture(G.lc, G.LW, G.LH, THREE.RedFormat, THREE.UnsignedByteType); tLC.minFilter = tLC.magFilter = THREE.NearestFilter; tLC.generateMipmaps = false; tLC.needsUpdate = true;
  const mkR8 = (arr, w, h) => { const t = new THREE.DataTexture(arr, w, h, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const tAO = mkR8(G.ao, G.AW, G.AH);
  const tHor0 = mkR8(G.hor[0], G.HW, G.HH), tHor1 = mkR8(G.hor[1], G.HW, G.HH);
  const tWater = mkR8(G.water, G.WW, G.WH);
  const tCanopy = new THREE.DataTexture(G.canopy, G.CT, G.CT, THREE.RGBAFormat); tCanopy.wrapS = tCanopy.wrapT = THREE.RepeatWrapping;
  tCanopy.minFilter = THREE.LinearMipmapLinearFilter; tCanopy.magFilter = THREE.LinearFilter; tCanopy.generateMipmaps = true; tCanopy.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); tCanopy.needsUpdate = true;
  // 결 텍스처(256², 반복) — 잡음 둘을 섞은 덩어리 무늬(일꾼이 만든다)
  const tDetail = new THREE.DataTexture(G.det, DET, DET, THREE.RedFormat); tDetail.wrapS = tDetail.wrapT = THREE.RepeatWrapping; tDetail.minFilter = THREE.LinearMipmapLinearFilter; tDetail.magFilter = THREE.LinearFilter; tDetail.generateMipmaps = true; tDetail.needsUpdate = true;

  // 패치 격자 + 인스턴스
  const g0 = new THREE.BufferGeometry();
  const pos = new Float32Array((N + 1) * (N + 1) * 3), idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const o = (i * (N + 1) + j) * 3; pos[o] = j / N; pos[o + 1] = 0; pos[o + 2] = i / N; }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const MAXP = 640;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const inst = new Float32Array(MAXP * 4);
  const iAttr = new THREE.InstancedBufferAttribute(inst, 4); iAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPatch', iAttr); geo.instanceCount = 0;
  const uRange = new Array(LEVELS).fill(0);
  const tu = {
    ...U, tH: { value: tH }, tCol: { value: tCol }, tNrm: { value: tNrm }, tAO: { value: tAO }, tLC: { value: tLC }, tHor0: { value: tHor0 }, tHor1: { value: tHor1 }, tDetail: { value: tDetail }, tWater: { value: tWater },
    tCanopy: { value: tCanopy }, uCanMean: { value: Array.from(G.canMean) }, uCanSky: { value: G.canSky }, uCanRef: { value: G.canRef },
    uHgrid: { value: new THREE.Vector4(X0, Z0, SP, 0) }, uHsize: { value: new THREE.Vector2(W, H) }, uRange: { value: uRange }, uHorT: { value: 0 },
    uFlat0: { value: new THREE.Vector4() }, uPadTint: { value: new THREE.Vector4() }, uDebug: { value: (globalThis as any).__flDebug ?? 0 },
  };
  const mat = new THREE.RawShaderMaterial({ vertexShader: TERRAIN_VS, fragmentShader: TERRAIN_FS, uniforms: tu, glslVersion: THREE.GLSL3 });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;

  // 먼 산
  const [FW, FH] = meta.far.size, FS = meta.far.spacing;
  const tF = new THREE.DataTexture(far, FW, FH, THREE.RedFormat, THREE.FloatType); tF.minFilter = tF.magFilter = THREE.NearestFilter; tF.needsUpdate = true;
  const FN = 420, FSZ = FW * FS;
  const fg = new THREE.PlaneGeometry(FSZ, FSZ, FN, FN); fg.rotateX(-Math.PI / 2);
  const fu = { ...U, tF: { value: tF }, tDetail: { value: tDetail }, uFgrid: { value: new THREE.Vector4(-FSZ / 2, -FSZ / 2, FS, 0) }, uFsize: { value: new THREE.Vector2(FW, FH) },
    uInner: { value: new THREE.Vector4(-X0 - 200, -Z0 - 200, 0, 0) }, uFarAlb: { value: new THREE.Vector3(0.034, 0.038, 0.022) } };
  const farMesh = new THREE.Mesh(fg, new THREE.RawShaderMaterial({ vertexShader: FAR_VS, fragmentShader: FAR_FS, uniforms: fu, glslVersion: THREE.GLSL3 }));
  farMesh.frustumCulled = false; farMesh.renderOrder = -1;

  // 높이 조회(CPU) — 카메라·헬기 높이 계산용
  const hAt = (x, z) => {
    const fx = Math.min(W - 1.001, Math.max(0, (x - X0) / SP - 0.5)), fz = Math.min(H - 1.001, Math.max(0, (z - Z0) / SP - 0.5));
    const i = fz | 0, j = fx | 0, tx = fx - j, tz = fz - i, o = i * W + j, h = G.height;
    return h[o] * (1 - tx) * (1 - tz) + h[o + 1] * tx * (1 - tz) + h[o + W] * (1 - tx) * tz + h[o + W + 1] * tx * tz;
  };
  // 패치 고르기(CDLOD): 가장 촘촘한 단계 거리 = base, 위로 두 배씩
  const ROOT = W * SP;           // 56320 m 정사각(남북은 구역 밖 패치 버림)
  let base = 900;
  function select(cam) {
    for (let l = 0; l < LEVELS; l++) uRange[l] = base * Math.pow(2, l);
    let n = 0;
    const add = (x, z, size, lv) => {
      if (z + size < Z0 - 1 || z > -Z0 + 1 || n >= MAXP) return;
      inst[n * 4] = x; inst[n * 4 + 1] = z; inst[n * 4 + 2] = size; inst[n * 4 + 3] = lv; n++;
    };
    const minDist = (x, z, size) => {
      const cx = Math.max(x, Math.min(cam.x, x + size)), cz = Math.max(z, Math.min(cam.z, z + size));
      const gh = hAt(cx, cz);
      return Math.hypot(cam.x - cx, Math.max(0, cam.y - gh - 0), cam.z - cz) * 0.98;
    };
    const rec = (x, z, size, lv) => {
      if (z + size < Z0 - 1 || z > -Z0 + 1) return true;
      if (minDist(x, z, size) > uRange[lv]) return false;
      if (lv === 0) { add(x, z, size, 0); return true; }
      if (minDist(x, z, size) > uRange[lv - 1]) { add(x, z, size, lv); return true; }
      const hs = size / 2;
      for (const [ox, oz] of [[0, 0], [hs, 0], [0, hs], [hs, hs]]) if (!rec(x + ox, z + oz, hs, lv - 1)) add(x + ox, z + oz, hs, lv);
      return true;
    };
    if (!rec(X0, X0, ROOT, LEVELS - 1)) add(X0, X0, ROOT, LEVELS - 1);
    iAttr.needsUpdate = true; geo.instanceCount = n;
    return n;
  }
  return {
    mesh, farMesh, hAt, select, uniforms: tu, X0, Z0, W, H, SP,
    setDetail(k) { base = 900 * k; },
    dispose() { [tH, tNrm, tCol, tLC, tAO, tHor0, tHor1, tDetail, tF, tWater, tCanopy].forEach((t) => t.dispose()); geo.dispose(); mat.dispose(); fg.dispose(); farMesh.material.dispose(); },
  };
}
