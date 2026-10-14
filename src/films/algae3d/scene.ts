// @ts-nocheck — three.js 타입 패키지 없이 쓴다.
// 녹조누리 대표 장면(입체·실시간). 이야기 = 기존 홈페이지 녹조 장면(git HEAD src/scenes/algae.ts) 그대로:
//   촬영(드론이 수면 위를 지그재그로) → 사진 조각이 모여 한 장 → AI 판정 → 분포도 → 출동 순위 → 정보창 → 날짜 기록 → 정보 페이지.
// 첫 장면 = 승인된 스타일 프레임(낮은 아침 해 역광 안개, 숲 덮인 산, 녹조 낀 물, 앞쪽 드론). 카메라는 북쪽만 보고(좌우로 돌지 않음)
// 드론을 따라 옆으로 흐르다 그대로 떠올라 위에서 내려다본다. 모든 자료는 시드 고정 절차 생성(시연 데이터).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BX, BZ, CW, CHH, EXX, EXZ, EW, EH, TGX, TGZ, DAM, SUN_FILM, SUN_PHOTO, MINI_W, MINI_H, clamp, lerp, sm, rng } from './gen';
import { T } from './timeline';

THREE.ColorManagement.enabled = false;   // 색 값을 그대로(감마 공간) 쓴다 — 셰이더도 같은 공간에서 계산
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
const eback = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export const LW = 1280, LH = 720;   // 덧그림 논리 크기(화면 폭에 맞춰 늘린다)

// 사진(정사영상) 범위 = 측량 범위보다 조금 넓게(가장자리 사진 조각도 실제 사진으로 채운다)
const PX = BX + 16, PZ = BZ + 8;
// 측량 비행: 고도 19(≈150 m), 사진 한 장 30 × 22, 8 마다 한 장(앞뒤 겹침 73%)
const ALT = 19, FW = 30, FH = 22, STEP_X = 8, M_PER_U = 8;
// 줄 순서: 물길 가운데를 상류(서쪽)로 → 북쪽 세 줄 → 남쪽 세 줄. [z, 시작 x, 끝 x]
// 영상이 시작할 때 드론은 이미 첫 줄 위를 천천히 날며 찍는 중(S0) — 첫 장면부터 움직인다
const LINES: [number, number, number][] = [[2, 112, -112], [-17, -112, 112], [-36, 112, -112], [-55, -112, 112], [21, 112, -112], [40, -112, 112], [59, 112, -112]];
const S0 = 62, V0 = 3.5;

// 녹조 결: 바람에 밀린 가는 띠 + 큰 얼룩(잡음 한 칸 = 실제 길이). 먼 곳은 띠를 평균으로 흐려 깜빡이지 않게
const ALG_GLSL = /* glsl */`
float algaeStreak(vec2 p){
  const float TX = 1. / 256.;
  vec2 wq = p * (TX / 70.) + vec2(.13, .71);
  vec2 wp = (vec2(texture2D(uNoise, wq).r, texture2D(uNoise, wq + vec2(.41, .17)).r) - .5) * 2.;
  vec2 sp = vec2(p.x * (TX / 30.), p.y * (TX / 12.)) + wp * TX * vec2(1.4, 1.1);
  float blob = smoothstep(.36, .7, texture2D(uNoise, sp).r * .7 + texture2D(uNoise, sp * 2.4 + wp * TX).r * .3);
  float warpA = (texture2D(uNoise, p * (TX / 55.)).r - .5) * 26. + (texture2D(uNoise, p * (TX / 17.) + .3).r - .5) * 7.;
  float ph = (p.y * .92 + p.x * .38 + warpA) / 6.5;
  float band = pow(1. - abs(sin(ph * 3.14159)), 3.);
  band = mix(band, .3, smoothstep(.25, .9, fwidth(ph)));
  return clamp(blob * (.62 + .5 * band) + band * .16, 0., 1.);
}`;
const GLSL_COMMON = /* glsl */`
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uCam; uniform vec3 uGlow;
uniform float uFogD; uniform float uFogK; uniform float uDim; uniform float uMap; uniform float uPhoto; uniform float uTime; uniform float uMirror; uniform float uMist;
uniform sampler2D uNoise; uniform sampler2D uClass; uniform sampler2D uFilm; uniform sampler2D uH;
float n2(vec2 p){ return texture2D(uNoise, p).r; }
${ALG_GLSL}
vec3 skyCol(vec3 d){
  float y = d.y;
  vec3 hz = vec3(.80,.76,.69), md = vec3(.52,.57,.62), zn = vec3(.2,.25,.32);
  vec3 c = mix(hz, md, smoothstep(0., .22, y)); c = mix(c, zn, smoothstep(.22, .95, y));
  c = mix(c, hz * .6, smoothstep(0., -.35, y));
  float s = max(dot(d, uGlow), 0.);
  c += vec3(1., .80, .56) * (pow(s, 6.) * .3 + pow(s, 40.) * .32 + pow(s, 900.) * 1.1);
  return c;
}
vec2 bUv(vec3 w){ return vec2((w.x + ${BX.toFixed(1)}) / ${(2 * BX).toFixed(1)}, (${BZ.toFixed(1)} - w.z) / ${(2 * BZ).toFixed(1)}); }
vec2 eUv(vec3 w){ return vec2((w.x + ${EXX.toFixed(1)}) / ${(2 * EXX).toFixed(1)}, (w.z + ${EXZ.toFixed(1)}) / ${(2 * EXZ).toFixed(1)}); }
float inBox(vec2 u){ return step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); }
// 높이 격자에서 바로 구한 법선(지형 삼각형의 대각선 줄무늬가 생기지 않는다)
vec3 hNormal(vec3 w){
  vec2 uv = eUv(w), e = vec2(0.0020833, 0.), f = vec2(0., 0.0019531);
  float hl = texture2D(uH, uv - e).r, hr = texture2D(uH, uv + e).r, hd = texture2D(uH, uv - f).r, hu = texture2D(uH, uv + f).r;
  return normalize(vec3(hl - hr, 2.5, hd - hu));
}
vec3 finish(vec3 col, vec3 w, float h, float isWater){
  vec3 V = w - uCam; float d = length(V); vec3 dir = V / max(d, 1e-3);
  vec3 fc = skyCol(normalize(vec3(dir.x, max(dir.y * .25, 0.), dir.z)));
  float f = 1. - exp(-pow(d * uFogD, 1.3));
  float mist = exp(-max(w.y, 0.) / 8.) * smoothstep(90., 320., d) * uMist;   // 골짜기 안개: 먼 곳의 낮은 곳일수록 짙다
  col = mix(col, fc, clamp(f + mist * (1. - f), 0., 1.) * (1. - uPhoto) * uFogK);
  col *= 1. + .32 * uPhoto;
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
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vLy;
attribute vec3 aCol;
void main(){
  vLy = position.y;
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
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vLy;
void main(){
  if (uMirror > .5 && vW.y < -.05) discard;   // 물 반사 패스: 수면 아래는 그리지 않는다
  vec3 N = normalize(vN); float h = vW.y;
  float nn = n2(vW.xz * .0009) * .5 + n2(vW.xz * .004) * .3 + n2(vW.xz * .016) * .2;
  vec3 c;
  #if KIND == 0
    { vec2 eu = eUv(vW); float inG = smoothstep(0., .03, min(min(eu.x, 1. - eu.x), min(eu.y, 1. - eu.y))); N = normalize(mix(N, hNormal(vW), inG)); }
    float slope0 = 1. - N.y;
    float fo = (1. - smoothstep(.3, .55, slope0)) * smoothstep(1.2, 3., h) * (1. - smoothstep(50., 66., h));
    // 수관(나무 꼭대기)의 울퉁불퉁함: 고주파 노이즈 기울기로 법선을 흔든다(먼 곳은 밉맵이 평평하게 만든다)
    vec2 q = vW.xz * (.7 / 256.);
    float b0 = n2(q), bx = n2(q + vec2(.6 / 256., 0.)), bz = n2(q + vec2(0., .6 / 256.));
    float flat0 = 1. - smoothstep(.18, .42, slope0);
    N = normalize(N + vec3(b0 - bx, 0., b0 - bz) * 2.4 * fo * flat0);
    float slope = 1. - N.y;
    float b1 = n2(vW.xz * (1.9 / 256.) + .37);
    float crown = smoothstep(.25, .75, b0 * .65 + b1 * .35);
    vec3 forest = mix(vec3(.1,.17,.12), vec3(.19,.26,.17), nn) * mix(mix(.72, .45, flat0), 1.08, crown);
    vec3 meadow = mix(vec3(.25,.3,.18), vec3(.34,.37,.23), nn);
    vec3 rock = mix(vec3(.3,.31,.31), vec3(.46,.45,.43), nn);
    vec3 sand = vec3(.2,.21,.15), mud = vec3(.13,.14,.11);
    c = mix(forest, meadow, smoothstep(.8, .9, nn) * (1. - smoothstep(3., 8., h)));
    c = mix(c, rock, smoothstep(.6, .78, slope0 + (nn - .5) * .2));
    c = mix(c, rock * 1.04, smoothstep(58., 80., h));
    c = mix(sand, c, smoothstep(.05, .7, h + (nn - .5) * .5));
    c = mix(mud, c, smoothstep(-1.2, 0., h));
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
  // 그림자: 영상 = 넓은 격자(낮은 아침 해), 정사영상 = 판정 격자(높은 해)
  vec2 bu = bUv(vW);
  vec4 fl = texture2D(uFilm, eUv(vW));
  float shP = 1. - texture2D(uClass, bu).b * inBox(bu) * .7;
  float sh = mix(fl.r, shP, uPhoto), ao = mix(fl.g, 1., .25);
  float dif = max(dot(N, uSun), 0.) * sh;
  ao *= mix(.82, 1., sh);
  vec3 Vd = normalize(uCam - vW);
  float back = pow(max(dot(-Vd, uSun), 0.), 3.) * (1. - uPhoto);
  vec3 col = c * (uSunCol * dif * 1.15 + uSky * (.3 + .72 * max(N.y, 0.)) * ao);
  #if KIND == 2
    col *= ao * mix(.5, 1.06, smoothstep(.04, .8, vLy));
    col += c * uSunCol * back * .7 * sh;   // 해를 등진 잎이 비친다
  #endif
  col += uSunCol * pow(1. - max(dot(N, Vd), 0.), 4.) * back * .2 * sh;   // 능선·나무 테두리 빛
  #if KIND == 3
    vec3 Hd = normalize(Vd + uSun);
    col += uSunCol * pow(max(dot(N, Hd), 0.), 48.) * .9 + uSky * pow(1. - max(dot(N, Vd), 0.), 3.) * .3;
  #endif
  gl_FragColor = vec4(finish(col, vW, h, 0.), 1.);
}`;
const WATER_FS = /* glsl */`
${GLSL_COMMON}
uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflK;
varying vec3 vW; varying vec3 vN; varying vec3 vC;
void main(){
  float dz = vW.z - ${DAM.cz.toFixed(1)}, lim = ${(DAM.R * Math.sin(DAM.th)).toFixed(2)};
  float dzc = clamp(dz, -lim, lim);
  if (vW.y > -1. && vW.x > ${DAM.cx.toFixed(1)} - sqrt(${(DAM.R * DAM.R).toFixed(1)} - dzc * dzc) + .3) discard;
  vec2 bu = bUv(vW); float ib = inBox(bu);
  vec4 cls = texture2D(uClass, bu);
  float depth = ib > .5 ? max(-cls.a, 0.) : 4.;
  float D = cls.g * ib;
  float shade = mix(1. - texture2D(uFilm, eUv(vW)).r, cls.b * ib, uPhoto);   // 1 = 그늘
  vec2 p = vW.xz; float t = uTime * (1. - uPhoto);
  // 녹조 줄무늬: 물길(동서) 방향으로 늘인 노이즈를 한 번 휘감아 바람에 밀린 띠처럼
  float alg = clamp(D * (.2 + 1.2 * algaeStreak(p)), 0., 1.);
  float scum = smoothstep(.46, .8, alg);
  float calm = 1. - scum * .8;   // 녹조 덮인 곳은 물결이 죽는다
  float a = n2(p * .0024 + vec2(t * .0016, t * .001)), b = n2(p * .0065 - vec2(t * .0024, -t * .0019)), c2 = n2(p * .0024 + vec2(.37, .71) + vec2(-t * .0012, t * .0015));
  float a2 = n2(p * .0011 + vec2(t * .0004, 0.)), fine = n2(p * .021 + vec2(t * .006, -t * .004)) - .5;
  float dfade = 1. - smoothstep(60., 260., length(uCam - vW)) * .75;
  vec3 N = normalize(vec3((((a - .5) * .1 + (b - .5) * .04 + fine * .015) * dfade + (a2 - .5) * .05) * calm, 1., (((c2 - .5) * .1 + (b - .5) * .03 + fine * .015) * dfade) * calm));
  vec3 V = normalize(uCam - vW);
  float fr = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 R = reflect(-V, N);
  vec3 deep = vec3(.07,.16,.19), shal = vec3(.19,.29,.27);
  vec3 base = mix(shal, deep, smoothstep(0., 5., depth));
  vec3 green = mix(vec3(.16,.34,.18), vec3(.4,.63,.29), scum);
  base = mix(base, green, smoothstep(.16, .6, alg) * .94);
  vec3 col = base * (uSunCol * (.45 + .4 * max(dot(N, uSun), 0.)) * (1. - shade * .45) + uSky * .34);
  vec4 rp = uReflMat * vec4(vW + vec3(N.x, 0., N.z) * 6., 1.);
  vec2 ruv = clamp(rp.xy / rp.w, .002, .998);
  vec3 rc = texture2D(uRefl, ruv).rgb * .5 + texture2D(uRefl, ruv + vec2(0., .0035)).rgb * .25 + texture2D(uRefl, ruv - vec2(0., .0035)).rgb * .25;
  col = mix(col, mix(skyCol(R), rc, uReflK), fr * (1. - uPhoto * .9) * (1. - scum * .75));
  float rs = max(dot(R, uSun), 0.);
  col += uSunCol * (pow(rs, 90.) * .2 + pow(rs, 900.) * 2.) * (1. - uPhoto) * (1. - shade) * calm;
  gl_FragColor = vec4(finish(col, vW, -2., 1.), 1.);
}`;
const SKY_FS = /* glsl */`
${GLSL_COMMON}
varying vec3 vW; varying vec3 vN; varying vec3 vC;
void main(){ vec3 c = skyCol(normalize(vW - uCam)); gl_FragColor = vec4(mix(c, vec3(.05,.065,.085), max(uMap, uDim)), 1.); }`;
// 사진 조각(인스턴스): 칸마다 사진 범위·밝기·불투명도·테두리·번쩍임·색조
const TILE_VS = /* glsl */`
attribute vec4 iRect; attribute vec4 iP; attribute vec3 iTint;
varying vec2 vUv; varying vec4 vRect; varying vec4 vP; varying vec3 vTint;
void main(){ vUv = uv; vRect = iRect; vP = iP; vTint = iTint; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`;
const TILE_FS = /* glsl */`
uniform sampler2D uPhotoT;
varying vec2 vUv; varying vec4 vRect; varying vec4 vP; varying vec3 vTint;
void main(){
  vec3 c = texture2D(uPhotoT, vRect.xy + vUv * vRect.zw).rgb;
  float l = dot(c, vec3(.3, .59, .11)); c = clamp(mix(vec3(l), c, 1.18) * 1.12 + (c - .25) * .16, 0., 1.) * vP.x * vTint;
  float e = min(min(vUv.x, 1. - vUv.x) * ${FW.toFixed(1)}, min(vUv.y, 1. - vUv.y) * ${FH.toFixed(1)});
  float px = max(fwidth(e), 1e-4);
  float hair = 1. - smoothstep(px * .5, px * 1.6, e);   // 화면 1px 남짓 테두리
  c = mix(c, vec3(1.), hair * vP.z) + vP.w;
  gl_FragColor = vec4(c, vP.y);
}`;
const PLANE_VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const PLANE_FS = /* glsl */`
uniform sampler2D uPhotoT; uniform sampler2D uClass; uniform sampler2D uNoise;
uniform float uAlpha, uBeam, uHeat, uMap, uCond, uTime;
varying vec2 vUv;
${ALG_GLSL}
vec3 ramp(float d){
  vec3 g = vec3(.15,.5,.36), y = vec3(.91,.83,.30), o = vec3(.94,.59,.24), r = vec3(.89,.28,.24);
  vec3 c = mix(g, y, smoothstep(.3, .55, d)); c = mix(c, o, smoothstep(.55, .72, d)); return mix(c, r, smoothstep(.72, .88, d));
}
void main(){
  vec4 cl = texture2D(uClass, vUv); float wm = clamp(cl.r, 0., 1.), sh = cl.b, h = cl.a;
  vec2 wpos = vec2(-${BX.toFixed(1)} + vUv.x * ${(2 * BX).toFixed(1)}, ${BZ.toFixed(1)} - vUv.y * ${(2 * BZ).toFixed(1)});
  float D = clamp(cl.g * (.72 + .48 * algaeStreak(wpos)), 0., 1.);   // 큰 분포는 그대로, 결만 더한다(구역 원·스컴 자리와 맞게)
  vec3 ph = texture2D(uPhotoT, (vUv - .5) * vec2(${(BX / PX).toFixed(5)}, ${(BZ / PZ).toFixed(5)}) + .5).rgb;
  float tau = uBeam - vUv.x;
  float cA = smoothstep(0., .025, tau) * (1. - smoothstep(.2, .42, tau));
  float gone = smoothstep(.16, .44, tau);
  vec3 cW = vec3(.22,.46,.82), cG = vec3(.36,.80,.42), cL = vec3(.72,.60,.40), cS = vec3(.38,.36,.55);
  vec3 cc = mix(cL, cW, wm); cc = mix(cc, cG, wm * smoothstep(.5, .6, D)); cc = mix(cc, cS, sh * .9);
  vec3 col = mix(ph, cc, cA * .84);
  vec3 dark = ph * .16 + vec3(.012,.016,.022);
  col = mix(col, dark, gone * (1. - wm));
  col = mix(col, ph * 1.04, gone * wm * sh * .6);   // 수면 위 그림자는 지우고 물로
  float bl = exp(-pow((vUv.x - uBeam) * 260., 2.)) * step(-.02, uBeam) * step(uBeam, 1.02);
  col += vec3(.9,1.,.96) * bl * .55 + vec3(.5,.85,.75) * .07 * smoothstep(0., .1, tau) * (1. - smoothstep(.1, .3, tau));
  // 지도 모드
  float e = h / 4., fw = max(fwidth(e), 1e-4), dd = min(fract(e), 1. - fract(e)); float c1 = 1. - smoothstep(0., fw * 1.1, dd);
  float e5 = h / 20., fw5 = max(fwidth(e5), 1e-4), d5 = min(fract(e5), 1. - fract(e5)); float c5 = 1. - smoothstep(0., fw5 * 1.4, d5);
  vec3 mapc = vec3(.062,.078,.1) + dot(ph, vec3(.3,.59,.11)) * .07 + (c1 * .55 + c5 * .5) * vec3(.13,.17,.2) * (1. - wm);
  mapc = mix(mapc, vec3(.05,.085,.12), wm);
  col = mix(col, mapc, uMap);
  // 분포도: 짙은 곳부터 번진다
  float n = texture2D(uNoise, vUv * vec2(1.4, .8)).r;
  float ap = smoothstep(0., .16, uHeat * 1.32 - (1. - D) - (n - .5) * .16) * smoothstep(.45, .6, wm);
  float pul = .94 + .06 * sin(uTime * 2.4 + D * 9.);
  float ha = mix(.3, .92, smoothstep(.3, .75, D)) * mix(1., smoothstep(.5, .7, D) * .6, uMap);
  col = mix(col, ramp(D) * pul, ap * ha * (1. - uCond * .35));
  float edge = smoothstep(0., .02, min(vUv.x, 1. - vUv.x)) * smoothstep(0., .035, min(vUv.y, 1. - vUv.y));
  gl_FragColor = vec4(col, uAlpha * edge);
}`;

export interface SceneOpts { trees: number }
export function createAlgaeScene(renderer: THREE.WebGLRenderer, ov: HTMLCanvasElement, G, opts: SceneOpts) {
  const BGC = '#0c1016', FG = '#e6ebf1', MUTED = '#8796a8', LINE = '#223042';
  const TEAL = '#5fc4a8', RED = '#e2483d', ORANGE = '#f0973c', YELLOW = '#e8d44d';
  const LEVEL_COL = ['', YELLOW, ORANGE, RED];
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const MONO = (s: number, w = 500) => `${w} ${s}px "Geist Mono", ui-monospace, Consolas, monospace`;
  const g = ov.getContext('2d');

  // ---------- 텍스처 ----------
  const NZ = 256, nzData = new Uint8Array(NZ * NZ * 4), R0 = rng(5150);
  for (let i = 0; i < NZ * NZ * 4; i++) nzData[i] = Math.floor(R0() * 256);
  const noiseTex = new THREE.DataTexture(nzData, NZ, NZ, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
  const classTex = new THREE.DataTexture(G.cls, CW, CHH, THREE.RGBAFormat, THREE.HalfFloatType);   // 0행 = 남쪽(z = +BZ)
  classTex.magFilter = classTex.minFilter = THREE.LinearFilter; classTex.needsUpdate = true;
  const filmTex = new THREE.DataTexture(G.film, EW, EH, THREE.RGFormat, THREE.UnsignedByteType);   // 0행 = 북쪽(z = -EXZ)
  filmTex.magFilter = filmTex.minFilter = THREE.LinearFilter; filmTex.needsUpdate = true;
  const hTex = new THREE.DataTexture(G.hhalf, EW, EH, THREE.RedFormat, THREE.HalfFloatType);   // 0행 = 북쪽(z = -EXZ)
  hTex.magFilter = hTex.minFilter = THREE.LinearFilter; hTex.needsUpdate = true;
  const zones = G.zones, ranked = G.ranked.map((n) => zones[n]), maxArea = G.maxArea, scum = G.scum;
  const hAt = (x: number, z: number) => {   // 넓은 높이 격자(카메라가 산에 박히지 않게)
    const fx = clamp((x + EXX) / 1.25 - 0.5, 0, EW - 1.001), fz = clamp((z + EXZ) / 1.25 - 0.5, 0, EH - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * EW + i, hg = G.hgrid;
    return (hg[o] * (1 - u) + hg[o + 1] * u) * (1 - v) + (hg[o + EW] * (1 - u) + hg[o + EW + 1] * u) * v;
  };

  // ---------- 장면 ----------
  const scene = new THREE.Scene();
  const sunF = new THREE.Vector3(...SUN_FILM), sunP = new THREE.Vector3(...SUN_PHOTO);
  const U = {
    uSun: { value: sunF.clone() }, uGlow: { value: new THREE.Vector3(SUN_FILM[0], SUN_FILM[1] * 0.62, SUN_FILM[2]).normalize() },
    uSunCol: { value: new THREE.Vector3(1.05, 0.86, 0.66) }, uSky: { value: new THREE.Vector3(0.56, 0.63, 0.72) },
    uCam: { value: new THREE.Vector3() }, uMist: { value: 0.35 }, uFogD: { value: 0.0031 }, uFogK: { value: 1 }, uDim: { value: 0 }, uMap: { value: 0 }, uPhoto: { value: 0 }, uTime: { value: 0 },
    uNoise: { value: noiseTex }, uClass: { value: classTex }, uFilm: { value: filmTex }, uH: { value: hTex },
    uMirror: { value: 0 }, uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflK: { value: 0.9 },
  };
  const lit = (kind: number, base = [1, 1, 1]) => new THREE.ShaderMaterial({ vertexShader: LIT_VS, fragmentShader: LIT_FS, defines: { KIND: kind }, uniforms: { ...U, uBase: { value: new THREE.Vector3(...base) } } });

  // 지형: 일꾼이 계산한 정점(PlaneGeometry 와 같은 순서)
  const tg = new THREE.PlaneGeometry(2, 2, TGX, TGZ); tg.rotateX(-Math.PI / 2);
  tg.setAttribute('position', new THREE.BufferAttribute(G.terrain, 3)); tg.computeVertexNormals(); tg.computeBoundingSphere();
  const terrain = new THREE.Mesh(tg, lit(0)); scene.add(terrain);

  // 숲(인스턴스): 둥근 활엽수. 순서가 섞여 있어 앞에서부터 잘라 써도 고르게 줄어든다
  const nTrees = Math.min(opts.trees, G.trees.length / 5);
  const treeGeo = new THREE.IcosahedronGeometry(0.44, 0);
  { const P = treeGeo.attributes.position, Nn = treeGeo.attributes.normal; for (let i = 0; i < P.count; i++) { const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)); Nn.setXYZ(i, P.getX(i) / l, P.getY(i) / l, P.getZ(i) / l); } }
  treeGeo.scale(1, 0.86, 1); treeGeo.translate(0, 0.52, 0);
  const trees = new THREE.InstancedMesh(treeGeo, lit(2), nTrees);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Tr = G.trees;
    for (let i = 0; i < nTrees; i++) { p.set(Tr[i * 5], Tr[i * 5 + 1], Tr[i * 5 + 2]); s.set(Tr[i * 5 + 3], Tr[i * 5 + 4], Tr[i * 5 + 3]); trees.setMatrixAt(i, m.compose(p, q, s)); }
    treeGeo.setAttribute('aCol', new THREE.InstancedBufferAttribute(G.tcol.slice(0, nTrees * 3), 3));
    trees.computeBoundingSphere();
  }
  scene.add(trees);

  // 댐(아치) — 상류면 수직, 하류면 비탈
  {
    const n = 40, pos: number[] = [], idx: number[] = [];
    const ring = (r: number, y: number, a: number) => [DAM.cx - r * Math.cos(a), y, DAM.cz + r * Math.sin(a)];
    const quadStrip = (fa, fb) => { const base = pos.length / 3; for (let i = 0; i <= n; i++) { const a = -DAM.th + (2 * DAM.th * i) / n; pos.push(...fa(a), ...fb(a)); } for (let i = 0; i < n; i++) { const o = base + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } };
    quadStrip((a) => ring(DAM.R, DAM.top, a), (a) => ring(DAM.R, DAM.bot, a));
    quadStrip((a) => ring(DAM.R - 14, DAM.bot, a), (a) => ring(DAM.R - 3, DAM.top, a));
    quadStrip((a) => ring(DAM.R - 3, DAM.top, a), (a) => ring(DAM.R, DAM.top, a));
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setIndex(idx); dg.computeVertexNormals();
    const dm = lit(1, [0.42, 0.42, 0.4]); dm.side = THREE.DoubleSide;
    scene.add(new THREE.Mesh(dg, dm));
  }

  // 수면(저수지 + 댐 아래 하류) — 층 1: 반사 패스에서 빠진다
  const waterMat = new THREE.ShaderMaterial({ vertexShader: LIT_VS, fragmentShader: WATER_FS, uniforms: U });
  for (const [w, h, x, y] of [[640, 520, 0, 0], [110, 300, 155, -23.4]]) { const wg = new THREE.PlaneGeometry(w, h); wg.rotateX(-Math.PI / 2); const m = new THREE.Mesh(wg, waterMat); m.position.set(x, y, 0); m.layers.set(1); scene.add(m); }
  // 하늘
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ vertexShader: LIT_VS, fragmentShader: SKY_FS, uniforms: U, side: THREE.BackSide, depthWrite: false }));
  sky.frustumCulled = false; scene.add(sky);

  // ---------- 정사영상: 위에서 높은 해로 내려다본 장면을 한 장으로 굽는다(사진 조각·합성 지도의 원본) ----------
  const PW = 2048, PH = Math.round((2048 * PZ) / PX);
  const photoRT = new THREE.WebGLRenderTarget(PW, PH, { samples: 4, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  function bakePhoto() {
    const oc = new THREE.OrthographicCamera(-PX, PX, PZ, -PZ, 1, 900);
    oc.position.set(0, 500, 0); oc.up.set(0, 0, -1); oc.lookAt(0, 0, 0); oc.layers.enable(1);
    sky.visible = false; drone.visible = false; U.uPhoto.value = 1; U.uCam.value.set(0, 500, 0); U.uSun.value.copy(sunP); U.uReflK.value = 0;
    renderer.setRenderTarget(photoRT); renderer.clear(); renderer.render(scene, oc); renderer.setRenderTarget(null);
    sky.visible = true; drone.visible = true; U.uPhoto.value = 0; U.uSun.value.copy(sunF); U.uReflK.value = 0.9;
  }

  // ---------- 드론 ----------
  const drone = new THREE.Group(), body = new THREE.Group(); drone.add(body);
  const blades: THREE.Object3D[] = [], strobes: THREE.Mesh[] = [];
  {
    const dark = lit(3, [0.13, 0.14, 0.16]), mid = lit(3, [0.42, 0.44, 0.47]), light = lit(3, [0.72, 0.74, 0.77]), carbon = lit(3, [0.09, 0.095, 0.105]);
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); body.add(m); return m; };
    add(new RoundedBoxGeometry(1.2, 0.34, 0.74, 3, 0.1), dark);
    add(new RoundedBoxGeometry(0.94, 0.14, 0.58, 3, 0.06), light, 0, 0.21, 0);
    add(new THREE.CylinderGeometry(0.12, 0.13, 0.06, 20), mid, -0.18, 0.31, 0);   // 위성 수신기
    add(new RoundedBoxGeometry(0.3, 0.06, 0.5, 2, 0.02), carbon, -0.5, -0.05, 0);   // 배터리 뒷면
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 10), dark, 0.42, -0.22, 0);   // 짐벌 목
    const gim = add(new RoundedBoxGeometry(0.28, 0.24, 0.28, 2, 0.05), mid, 0.46, -0.36, 0);
    add(new THREE.CylinderGeometry(0.085, 0.1, 0.06, 20), dark, 0.6, -0.36, 0).rotation.z = Math.PI / 2;   // 렌즈
    add(new THREE.SphereGeometry(0.06, 14, 10), lit(3, [0.05, 0.08, 0.12]), 0.63, -0.36, 0);
    gim.userData.cam = true;
    const discMat = new THREE.MeshBasicMaterial({ color: 0xc9ced4, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const bladeMat = new THREE.MeshBasicMaterial({ color: 0x1d2126, transparent: true, opacity: 0.6, depthWrite: false });
    for (let a = 0; a < 4; a++) {
      const ang = Math.PI / 4 + (a * Math.PI) / 2, ax = Math.cos(ang) * 1.05, az = Math.sin(ang) * 1.05;
      const arm = add(new THREE.CylinderGeometry(0.04, 0.06, 1.02, 12), carbon, ax / 2, 0.04, az / 2); arm.rotation.z = Math.PI / 2; arm.rotation.y = -ang;
      add(new THREE.CylinderGeometry(0.115, 0.125, 0.18, 18), mid, ax, 0.11, az);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), light, ax, 0.22, az);
      const disc = add(new THREE.CircleGeometry(0.58, 48), discMat, ax, 0.23, az); disc.rotation.x = -Math.PI / 2;
      const hub = new THREE.Group(); hub.position.set(ax, 0.235, az);
      for (let b = 0; b < 2; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.012, 0.07), bladeMat); bl.rotation.y = b * Math.PI; hub.add(bl); }
      body.add(hub); blades.push(hub);
      const led = add(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: a === 0 || a === 3 ? 0x6dff9a : 0xff5a4a }), ax, -0.03, az);
      if (a === 1) strobes.push(led);
    }
    for (const sz of [-0.3, 0.3]) {   // 착륙 다리
      const leg = add(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 8), carbon, 0, -0.38, sz); leg.rotation.x = sz > 0 ? -0.35 : 0.35;
      const skid = add(new THREE.CylinderGeometry(0.026, 0.026, 0.95, 8), carbon, 0, -0.6, sz * 1.5); skid.rotation.z = Math.PI / 2;
    }
    const strobe = add(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), -0.6, 0.12, 0); strobes.push(strobe);
    scene.add(drone);
  }

  // ---------- 측량 경로·사진 조각 ----------
  const START = new THREE.Vector3(LINES[0][1], ALT, LINES[0][0]);
  const way: THREE.Vector3[] = [];
  LINES.forEach(([z, x0, x1]) => { way.push(new THREE.Vector3(x0, ALT, z), new THREE.Vector3(x1, ALT, z)); });
  const segL = way.slice(1).map((p, i) => p.distanceTo(way[i])), cum = [0];
  segL.forEach((l) => cum.push(cum[cum.length - 1] + l));
  const LTOT = cum[cum.length - 1];
  const pathAt = (s: number, out: THREE.Vector3) => {
    s = clamp(s, 0, LTOT); let i = 0; while (i < segL.length - 1 && cum[i + 1] < s) i++;
    return out.lerpVectors(way[i], way[i + 1], (s - cum[i]) / segL[i]);
  };
  // 드론 속도: 처음엔 실제 비행 속도로 천천히(카메라가 바짝 따라간다) → 카메라가 높아지면 빨라진다(빠르게 감기) → 끝에서 멈춘다
  const T1a = T[1][0], T1b = T[1][1], SN = 1024, sTab = new Float32Array(SN + 1);
  {
    const f = (p: number) => Math.pow(sm(0.04, 0.6, p), 2.2), end = (p: number) => 1 - sm(0.9, 1, p);
    let I0 = 0, I1 = 0; for (let i = 0; i < SN; i++) { const p = (i + 0.5) / SN; I0 += (V0 * end(p)) / SN; I1 += (f(p) * end(p)) / SN; }
    const A = ((LTOT - S0 - V0 * T1a) / (T1b - T1a) - I0) / I1;
    let acc = 0; for (let i = 1; i <= SN; i++) { const p = (i - 0.5) / SN; acc += ((V0 + A * f(p)) * end(p)) / SN; sTab[i] = acc * (T1b - T1a); }
  }
  const sAt = (t: number) => { if (t <= T1a) return S0 + V0 * Math.max(0, t); if (t >= T1b) return LTOT; const f = ((t - T1a) / (T1b - T1a)) * SN, i = Math.min(SN - 1, Math.floor(f)); return Math.min(LTOT, S0 + V0 * T1a + lerp(sTab[i], sTab[i + 1], f - i)); };

  type Tile = { cx: number; cz: number; s: number; ex: number; ez: number; yaw: number; br: number; tw: number; stg: number };
  const tiles: Tile[] = [], R3 = rng(9);
  LINES.forEach(([z, x0, x1], n) => {
    const dir = Math.sign(x1 - x0), len = Math.abs(x1 - x0);
    for (let k = 0; k * STEP_X <= len; k++) tiles.push({ cx: x0 + dir * k * STEP_X, cz: z, s: cum[n * 2] + k * STEP_X, ex: (R3() - 0.5) * 7, ez: (R3() - 0.5) * 6, yaw: (R3() - 0.5) * 0.12, br: 0.72 + R3() * 0.56, tw: (R3() - 0.5) * 0.12, stg: R3() });
  });
  const NT = tiles.length;
  const tileGeo = new THREE.PlaneGeometry(FW, FH); tileGeo.rotateX(-Math.PI / 2);
  const mkTiles = (depth: boolean, order: number) => {
    const geo = tileGeo.clone();
    const at = { iRect: new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4), iP: new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4), iTint: new THREE.InstancedBufferAttribute(new Float32Array(NT * 3), 3) };
    for (const k in at) { at[k].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, at[k]); }
    const mat = new THREE.ShaderMaterial({ vertexShader: TILE_VS, fragmentShader: TILE_FS, uniforms: { uPhotoT: { value: photoRT.texture } }, transparent: true, depthWrite: false, depthTest: depth });
    const mesh = new THREE.InstancedMesh(geo, mat, NT); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.layers.set(1); mesh.count = 0; scene.add(mesh);
    return { mesh, at, n: 0 };
  };
  const tilesW = mkTiles(true, 100), tilesA = mkTiles(false, 120);   // 수면 위(산에 가림) · 떠오른 것(가림 없음)
  const TM = new THREE.Matrix4(), TQ = new THREE.Quaternion(), TE = new THREE.Euler(), TP = new THREE.Vector3(), TS = new THREE.Vector3(1, 1, 1);
  const tilePush = (B, t: Tile, x: number, y: number, z: number, rx: number, ry: number, P: number[], tint: number[]) => {
    const i = B.n++; TE.set(rx, ry, 0); TQ.setFromEuler(TE); TP.set(x, y, z); B.mesh.setMatrixAt(i, TM.compose(TP, TQ, TS));
    B.at.iRect.array.set([(t.cx - FW / 2 + PX) / (2 * PX), (PZ - (t.cz + FH / 2)) / (2 * PZ), FW / (2 * PX), FH / (2 * PZ)], i * 4);
    B.at.iP.array.set(P, i * 4); B.at.iTint.array.set(tint, i * 3);
  };
  const tileEnd = (B) => { B.mesh.count = B.n; B.mesh.instanceMatrix.needsUpdate = true; for (const k in B.at) B.at[k].needsUpdate = true; };
  // 겹친 이웃 조각의 특징점 쌍(정합 연결선)
  const feats: { a: number; b: number; x: number; z: number; ph: number }[] = [];
  for (let i = 0; i < NT - 1; i++) { const A = tiles[i], B = tiles[i + 1]; if (A.cz !== B.cz) continue; for (let q = 0; q < 2; q++) feats.push({ a: i, b: i + 1, x: (A.cx + B.cx) / 2 + (R3() - 0.5) * 12, z: A.cz + (R3() - 0.5) * FH * 0.8, ph: R3() * TAU }); }
  for (let i = 0; i < NT; i++) for (let j = i + 1; j < NT; j++) { const A = tiles[i], B = tiles[j]; if (Math.abs(Math.abs(A.cz - B.cz) - 19) > 0.5 || Math.abs(A.cx - B.cx) > 4) continue; if (R3() < 0.5) feats.push({ a: i, b: j, x: (A.cx + B.cx) / 2 + (R3() - 0.5) * 20, z: (A.cz + B.cz) / 2 + (R3() - 0.5) * 1.6, ph: R3() * TAU }); }

  // 합성된 정사영상 평면(판정·분포도·지도 모드가 그려지는 곳)
  const planeU = { uPhotoT: { value: photoRT.texture }, uClass: { value: classTex }, uNoise: { value: noiseTex }, uAlpha: { value: 0 }, uBeam: { value: -1 }, uHeat: { value: 0 }, uMap: { value: 0 }, uCond: { value: 0 }, uTime: { value: 0 } };
  const pg = new THREE.PlaneGeometry(2 * BX, 2 * BZ); pg.rotateX(-Math.PI / 2);
  const plane = new THREE.Mesh(pg, new THREE.ShaderMaterial({ vertexShader: PLANE_VS, fragmentShader: PLANE_FS, uniforms: planeU, transparent: true, depthTest: false, depthWrite: false }));
  plane.position.y = 0.4; plane.renderOrder = 500; plane.layers.set(1); scene.add(plane);

  // ---------- 날짜별 지도(지난 7일 + 오늘, 시연) ----------
  const minis = G.minis.map((px) => { const c = document.createElement('canvas'); c.width = MINI_W; c.height = MINI_H; c.getContext('2d').putImageData(new ImageData(px, MINI_W, MINI_H), 0, 0); return c; });
  const DAYS = ['10.03', '10.04', '10.05', '10.06', '10.07', '10.08', '10.09', '오늘'];
  const trend = (() => { const r = rng(31), v: number[] = []; for (let i = 0; i < 14; i++) v.push(0.22 + i * 0.045 + (r() - 0.5) * 0.09 + (i > 10 ? 0.06 : 0)); v[13] = Math.max(...v) + 0.04; return v; })();
  const CELL_HA = ((2 * BX) / CW) * ((2 * BZ) / CHH) * M_PER_U * M_PER_U / 10000;
  const ha = (zo) => (zo.area * CELL_HA).toFixed(1);

  // ---------- 카메라·물 반사 ----------
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 4000);
  camera.layers.enable(1);
  let reflRT = new THREE.WebGLRenderTarget(2, 2, { samples: 0 });
  reflRT.texture.minFilter = THREE.LinearFilter; reflRT.texture.generateMipmaps = false;
  const mirror = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 4000);
  const reflBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const cW = new THREE.Vector3(), lookDir = new THREE.Vector3(), tgt = new THREE.Vector3(), upv = new THREE.Vector3(), cam0 = new THREE.Vector3();
  U.uRefl.value = reflRT.texture;
  let reflTrees = 1, reflScale = 0.5;
  function renderMirror() {   // three Reflector 와 같은 방식: 수면에 비친 위치의 보통 카메라
    camera.updateMatrixWorld();
    cW.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(lookDir);
    mirror.position.set(cW.x, -cW.y, cW.z);
    tgt.copy(cW).add(lookDir); tgt.y = -tgt.y;
    upv.set(0, 1, 0).applyQuaternion(camera.quaternion); upv.y = -upv.y;
    mirror.up.copy(upv); mirror.lookAt(tgt); mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix); mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    U.uReflMat.value.multiplyMatrices(reflBias, mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    cam0.copy(U.uCam.value); U.uCam.value.copy(mirror.position);
    U.uMirror.value = 1; const tc = trees.count; trees.count = Math.floor(nTrees * reflTrees); trees.visible = trees.count > 0;
    renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, mirror);
    U.uMirror.value = 0; trees.count = tc; trees.visible = true; U.uCam.value.copy(cam0);
  }

  // 화면 배치(논리 1280 × 720): 지도는 가운데 88% × 80%
  const W = LW, Hh = LH, V = { x: W * 0.06, y: Hh * 0.1, w: W * 0.88, h: Hh * 0.8 };
  const dFit = Math.max((2 * BX * 0.97) / V.w, (2 * BZ * 0.97) / V.h) * Hh / (2 * Math.tan(15 * DEG)) * 1.04;
  let DPR = 1, PXW = 1, PXH = 1;
  function resize(pw: number, ph: number) {   // 그리는 픽셀 크기(화면 칸 × 배율)
    PXW = pw; PXH = ph; DPR = pw / W;
    ov.width = pw; ov.height = ph;
    reflRT.setSize(Math.max(2, Math.round(pw * reflScale)), Math.max(2, Math.round(ph * reflScale)));
    camera.aspect = pw / ph; camera.updateProjectionMatrix(); mirror.aspect = camera.aspect;
  }
  function setQuality(q: { refl: number; reflTrees: number; trees: number }) {
    reflScale = q.refl; reflTrees = q.reflTrees; trees.count = Math.max(1, Math.floor(nTrees * q.trees));
    if (PXW > 2) reflRT.setSize(Math.max(2, Math.round(PXW * reflScale)), Math.max(2, Math.round(PXH * reflScale)));
  }

  // 카메라 키: 대상점, 방위(az 0 = 남쪽에서 북쪽을 봄 — 영상 내내 0, 좌우로 돌지 않는다), 고도각, 거리, 화각
  type Cam = { tx: number; ty: number; tz: number; az: number; el: number; d: number; fov: number };
  const K = (tx: number, ty: number, tz: number, az: number, el: number, d: number, fov: number): Cam => ({ tx, ty, tz, az, el, d, fov });
  const mixCam = (a: Cam, b: Cam, t: number): Cam => ({ tx: lerp(a.tx, b.tx, t), ty: lerp(a.ty, b.ty, t), tz: lerp(a.tz, b.tz, t), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), t)), fov: lerp(a.fov, b.fov, t) });
  function applyCam(c: Cam) {
    const ce = Math.cos(c.el);
    camera.position.set(c.tx + c.d * ce * Math.sin(c.az), c.ty + c.d * Math.sin(c.el), c.tz + c.d * ce * Math.cos(c.az));
    const floor = hAt(camera.position.x, camera.position.z) + 6;   // 산에 박히지 않게
    if (camera.position.y < floor) camera.position.y = floor;
    camera.fov = c.fov; camera.up.set(0, 1, 0); camera.lookAt(c.tx, c.ty, c.tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    U.uCam.value.copy(camera.position);
  }
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), vDrone = new THREE.Vector3(), vRig = new THREE.Vector3();
  const proj = (x: number, y: number, z: number) => { tmpV2.set(x, y, z).project(camera); return [((tmpV2.x + 1) / 2) * W, ((1 - tmpV2.y) / 2) * Hh, tmpV2.z] as const; };
  // 따라가는 자리: 드론의 서남쪽 위에서 북쪽을 본다 → 드론은 화면 오른쪽 아래(스타일 프레임 구도), 뒤로 골짜기와 해
  const rig = (D: THREE.Vector3, el: number, d: number, up: number, back: number): Cam => {
    const cx = D.x - 9.2, cy = D.y + 13.4 + up, cz = D.z + 28.5 + back;
    return K(cx, cy - d * Math.sin(el), cz - d * Math.cos(el), 0, el, d, 36);
  };
  const OVER = K(0, 0, 6, 0, 0.82, dFit * 1.12, 34), TOP = K(0, 0, 0, 0, 1.5, dFit, 30), TOP2 = K(0, 0, 0, 0, 1.5, dFit * 0.9, 30);

  // ---------- 2D 덧그림 도우미 ----------
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const alpha = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };
  const ramp = (d: number) => { const st = [[0.3, [61, 178, 115]], [0.55, [232, 212, 77]], [0.72, [240, 151, 60]], [0.88, [226, 72, 61]]] as const; let c = st[0][1] as readonly number[]; for (let i = 1; i < st.length; i++) { const [e, cc] = st[i]; const t = sm(st[i - 1][0], e, d); c = c.map((v, n) => lerp(v, cc[n], t)); } return `rgb(${c.map(Math.round).join(',')})`; };
  function drawMarks(a: number, grow: number, m: { s: number; ox: number; oy: number }, hiRank: number) {
    if (a <= 0.01) return;
    for (const zo of ranked) {
      const [sx, sy] = proj(zo.x, 0.4, zo.z), x = m.ox + sx * m.s, y = m.oy + sy * m.s;
      const k = eback(clamp(grow * 1.15 - (zo.rank - 1) * 0.06, 0, 1));
      const r = (14 + 30 * Math.sqrt(zo.area / maxArea)) * k * m.s; if (r <= 0.5) continue;
      g.globalAlpha = a;
      g.fillStyle = alpha('#2a0e0e', 0.55); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.fillStyle = alpha(RED, 0.22 + 0.25 * (zo.mean - 0.6) / 0.4); g.fill();
      g.lineWidth = Math.max(1, (zo.rank === hiRank ? 2.6 : 1.8) * m.s); g.strokeStyle = LEVEL_COL[zo.level]; g.stroke();
      if (zo.rank === hiRank && m.s === 1) { g.lineWidth = 1; g.strokeStyle = alpha(LEVEL_COL[zo.level], 0.35); g.beginPath(); g.arc(x, y, r + 6, 0, TAU); g.stroke(); }
      g.fillStyle = FG; g.font = SANS(Math.max(7, 15 * m.s * Math.min(1, k)), 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(zo.rank), x, y + 0.5);
      g.globalAlpha = 1;
    }
  }
  // 지도 틀: 눈금·축척·방위(정밀 표시)
  function mapFrame(a: number) {
    if (a < 0.01) return;
    const c = [proj(-BX, 0.4, -BZ), proj(BX, 0.4, -BZ), proj(BX, 0.4, BZ), proj(-BX, 0.4, BZ)];
    g.globalAlpha = a; g.strokeStyle = 'rgba(230,235,241,.42)'; g.lineWidth = 1;
    g.beginPath(); c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(230,235,241,.5)';
    for (let x = -BX; x <= BX + 0.1; x += 12.5) { const [ax, ay] = proj(x, 0.4, -BZ), [bx, by] = proj(x, 0.4, BZ), L = (Math.round((x + BX) / 12.5) % 4 === 0) ? 6 : 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay - L); g.moveTo(bx, by); g.lineTo(bx, by + L); g.stroke(); }
    for (let z = -BZ; z <= BZ + 0.1; z += 12.5) { const [ax, ay] = proj(-BX, 0.4, z), [bx, by] = proj(BX, 0.4, z), L = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - L, ay); g.moveTo(bx, by); g.lineTo(bx + L, by); g.stroke(); }
    // 축척 막대 0 · 100 · 200 m
    const [sx0, sy0] = proj(BX - 25 - 6, 0.4, BZ - 5), [sx1] = proj(BX - 6, 0.4, BZ - 5);
    g.fillStyle = 'rgba(12,16,22,.6)'; rr(sx0 - 8, sy0 - 20, sx1 - sx0 + 16, 30, 4); g.fill();
    g.strokeStyle = 'rgba(230,235,241,.85)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx0, sy0 - 3); g.lineTo(sx0, sy0); g.lineTo(sx1, sy0); g.lineTo(sx1, sy0 - 3); g.moveTo((sx0 + sx1) / 2, sy0); g.lineTo((sx0 + sx1) / 2, sy0 - 2); g.stroke();
    g.fillStyle = 'rgba(230,235,241,.85)'; g.font = MONO(10); g.textBaseline = 'bottom'; g.textAlign = 'center';
    g.fillText('0', sx0, sy0 - 5); g.fillText('100', (sx0 + sx1) / 2, sy0 - 5); g.fillText('200 m', sx1, sy0 - 5);
    // 방위
    const [nx, ny] = proj(BX - 8, 0.4, -BZ + 10);
    g.fillStyle = 'rgba(230,235,241,.85)'; g.beginPath(); g.moveTo(nx, ny - 9); g.lineTo(nx + 4.5, ny + 4); g.lineTo(nx, ny + 1.5); g.lineTo(nx - 4.5, ny + 4); g.closePath(); g.fill();
    g.font = SANS(10, 700); g.textBaseline = 'bottom'; g.fillText('N', nx, ny - 11);
    g.globalAlpha = 1;
  }

  // ---------- 렌더 ----------
  const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);
  let snap: HTMLCanvasElement | null = null;   // 5a: 줄어드는 지도 그림(한 번 떠 둔다)

  function render(pos: number, time: number, target) {
    const p1 = P(pos, 1), p2 = P(pos, 2), p3 = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5), p6 = P(pos, 6), p7 = P(pos, 7), p8 = P(pos, 8), p9 = P(pos, 9);
    U.uTime.value = time; planeU.uTime.value = time;
    const sCur = sAt(time);

    // 카메라: 시작은 드론 옆 낮은 자리(천천히 다가감) → 측량 초반은 드론을 따라 옆으로 흐르며 떠오름 → 저수지 전체 → 위에서
    const t0 = clamp(time / T1a, 0, 1);
    pathAt(sCur, vRig);
    let c: Cam;
    const OVR = (globalThis as any).__algaeCam;
    if (p1 <= 0 && OVR) {   // 카메라 자리(드론 기준) + 바라보는 방위·내려다보는 각
      const az = OVR.az * DEG, el = OVR.el * DEG, cpx = vRig.x + OVR.cx, cpy = vRig.y + OVR.cy, cpz = vRig.z + OVR.cz;
      c = K(cpx - 80 * Math.sin(az) * Math.cos(el), cpy - 80 * Math.sin(el), cpz - 80 * Math.cos(az) * Math.cos(el), az, el, 80, OVR.fov ?? 36);
    }
    else if (p1 <= 0) c = rig(vRig, 15 * DEG, 80, 0, lerp(5, 0, eout(t0)));   // 첫 장면: 드론과 함께 옆으로 흐르며 아주 조금 다가간다
    else {
      const up = eio(sm(0, 0.36, p1));
      c = rig(vRig, lerp(15, 24, up) * DEG, lerp(80, 110, up), lerp(0, 26, up), lerp(0, 30, up));
      c = mixCam(c, OVER, eio(sm(0.2, 0.7, p1)));
      if (p1 > 0.7) { c.d *= 1 - 0.035 * sm(0.7, 1, p1); c.el += 0.03 * sm(0.7, 1, p1); }
    }
    if (p2 > 0) { const o = { ...OVER, d: OVER.d * (1 - 0.035), el: OVER.el + 0.03 }; c = mixCam(o, TOP, eio(p2)); }
    if (p3 > 0) c = mixCam(c, TOP2, eio(sm(0.7, 1, p3)));
    if (pos >= 3) c.d *= 1 - 0.05 * sm(3, 8, pos);   // 지도 단계: 아주 천천히 다가간다(한 방향)
    applyCam(c);
    U.uFogK.value = (1 - sm(1.1, 1.45, c.el)) * (1 - 0.5 * sm(0.25, 0.85, c.el));   // 위에서 내려다볼 땐 안개를 걷어 사진과 같은 색으로
    U.uFogD.value = lerp(0.0025, 0.0016, sm(0.15, 0.8, c.el));
    U.uMist.value = 0.3 * (1 - sm(0.22, 0.5, c.el));
    U.uFogK.value *= 1 - 0.45 * sm(0.3, 0.8, c.el);
    sky.position.copy(camera.position);

    // 드론: 1a 제자리 → 1b 측량(처음 느리게, 카메라가 높아지면 빠르게) → 2a 위로 빠짐
    pathAt(sCur, vDrone);
    const bob = Math.sin(time * 1.7) * 0.12 + Math.sin(time * 0.63) * 0.08;
    drone.position.set(vDrone.x, vDrone.y + bob + eio(p2) * 45, vDrone.z);
    const dsc = lerp(1.5, 4.5, sm(0.12, 0.6, p1)) * (1 - sm(0, 0.45, p2));
    drone.scale.setScalar(Math.max(0.001, dsc)); drone.visible = dsc > 0.01;
    {
      pathAt(sCur + 5, tmpV); const dx = tmpV.x - vDrone.x, dz = tmpV.z - vDrone.z;
      const yaw = sCur < LTOT - 0.5 && Math.hypot(dx, dz) > 0.5 ? Math.atan2(-dz, dx) : Math.PI;
      const v = (sAt(time + 0.05) - sAt(time - 0.05)) / 0.1;   // 단위/초
      drone.rotation.set(0, yaw, 0); body.rotation.set(0, 0, -clamp(v * 0.01, 0, 0.22));   // 앞으로 숙여 난다
    }
    blades.forEach((b, i) => { b.rotation.y = time * 13 * (i % 2 ? 1 : -1) + i * 0.7; });
    { const k = (time % 1.2) < 0.06 ? 1 : 0; strobes[strobes.length - 1].material.opacity = k; }

    // 사진 조각: 수면 → 떠오름 → 위에서 본 평면(어긋난 자리) → 맞물림
    const snapK = eback(sm(0.28, 0.7, p3)), errK = 1 - snapK, brK = sm(0.48, 0.82, p3), bdK = sm(0.55, 0.86, p3), fadeT = sm(0.84, 0.98, p3);
    tilesW.n = 0; tilesA.n = 0;
    let shots = 0, lastShot = -1;
    for (let i = 0; i < NT; i++) {
      const t = tiles[i];
      const a = sm(t.s - 1, t.s + 3, sCur);
      if (a > 0) { shots++; lastShot = i; }
      if (a <= 0 || fadeT >= 1) continue;
      const q = sm(t.stg * 0.38, t.stg * 0.38 + 0.62, p2);
      const ax = t.cx, az = t.cz, bx = t.cx * 0.86, bz = t.cz * 0.86 + 12, ex = t.cx + t.ex * errK, ez = t.cz + t.ez * errK;
      const w0 = (1 - q) * (1 - q), w1 = 2 * q * (1 - q), w2 = q * q;
      const fresh = 1 - sm(t.s, t.s + 6, sCur);
      const op = a * lerp(0.92, 1, sm(0, 0.5, q)) * (1 - fadeT);
      const bright = lerp(1.06, lerp(t.br, 1, brK), sm(0.25, 1, q));
      const border = lerp(0.35 + 0.55 * fresh, 0.8, sm(0, 0.6, q)) * (1 - bdK);
      const flash = p2 > 0 ? 0 : 0.55 * (1 - sm(t.s, t.s + 3, sCur)) * a;
      const tint = [lerp(1, lerp(1 + t.tw, 1, brK), q), 1, lerp(1, lerp(1 - t.tw, 1, brK), q)];
      tilePush(q < 0.04 ? tilesW : tilesA, t, w0 * ax + w1 * bx + w2 * ex, w0 * 0.25 + w1 * 34 + w2 * (1.5 + i * 0.004), w0 * az + w1 * bz + w2 * ez, -Math.sin(q * Math.PI) * 0.95, t.yaw * q * errK, [bright, op, border, flash], tint);
    }
    tileEnd(tilesW); tileEnd(tilesA);

    // 합성 평면: 판정 → 분포도 → 지도 모드
    planeU.uAlpha.value = sm(0.8, 0.95, p3);
    plane.visible = planeU.uAlpha.value > 0.001;
    planeU.uBeam.value = p4 > 0 ? lerp(-0.04, 1.5, p4) : -1;
    planeU.uHeat.value = p5;
    planeU.uMap.value = eio(sm(0, 0.6, p6));
    planeU.uCond.value = sm(0.2, 0.8, p6);
    U.uDim.value = sm(0.25, 0.9, p4) * 0.82;
    U.uMap.value = planeU.uMap.value;

    // 그리기: 5a 에서 지도가 다 덮이면 3D 는 쉰다(덧그림이 화면을 다 가림)
    const cover = sm(0, 0.25, p8);
    const needGL = cover < 1 || !snap;
    if (needGL) {
      const wantRefl = pos < 2.6 && reflScale > 0;
      U.uReflK.value = wantRefl ? 0.9 : 0;
      if (wantRefl) renderMirror();
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
    }
    return { p1, p2, p3, p4, p5, p6, p7, p8, p9, sCur, shots, lastShot, cover, needGL };
  }

  // ---------- 덧그림(논리 1280 × 720) — GL 화면을 그린 뒤에 부른다 ----------
  function overlay(pos: number, time: number, st, glCanvas: HTMLCanvasElement) {
    const { p1, p2, p3, p4, p5, p6, p7, p8, p9, sCur, shots, lastShot, cover } = st;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const fs = 12;

    // 1a: 카메라 시야(사각형)와 시야 선 — 드론 카메라가 한 번에 찍는 범위
    const fpA = sm(0.7, 1.6, time) * (1 - sm(0.8, 1, p1)) * (1 - sm(0, 0.2, p2));
    if (fpA > 0.01) {
      const dx = drone.position.x, dz = drone.position.z;
      const cs = [proj(dx - FW / 2, 0.3, dz - FH / 2), proj(dx + FW / 2, 0.3, dz - FH / 2), proj(dx + FW / 2, 0.3, dz + FH / 2), proj(dx - FW / 2, 0.3, dz + FH / 2)];
      if (cs.every((p) => p[2] < 1)) {
        const pulse = p1 <= 0 ? 0.75 + 0.25 * Math.sin(time * 3) : 0.75;
        g.strokeStyle = `rgba(240,244,248,${0.85 * fpA * pulse})`; g.lineWidth = 1.3;
        g.beginPath(); cs.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
      }
    }
    if (p1 < 0.42) {   // 지나온 비행 경로를 땅 위에(사진 조각 가운데를 지난다)
      const pa = 0.4 * sm(0.5, 1.5, time) * (1 - sm(0.22, 0.42, p1));
      g.strokeStyle = `rgba(240,244,248,${pa})`; g.lineWidth = 1; g.beginPath();
      let first = true;
      for (let s = 0; s <= sCur; s += 3) { pathAt(s, tmpV); const [x, y, z] = proj(tmpV.x, 0.3, tmpV.z); if (z >= 1) { first = true; continue; } if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); }
      { const [x, y, z] = proj(drone.position.x, 0.3, drone.position.z); if (z < 1 && !first) g.lineTo(x, y); }
      g.stroke();
    }
    // 셔터: 한 장 찍을 때마다 렌즈 쪽이 잠깐 밝아진다
    if (p2 === 0 && lastShot >= 0 && sCur < LTOT) {
      const fl = Math.exp(-(sCur - tiles[lastShot].s) * 0.9);
      if (fl > 0.05) {
        drone.updateMatrixWorld(); tmpV.set(0.6, -0.36, 0).applyMatrix4(body.matrixWorld);
        const [sx, sy, sz] = proj(tmpV.x, tmpV.y, tmpV.z), r = clamp(9 * drone.scale.x / Math.max(0.2, camera.position.distanceTo(drone.position) / 40), 4, 16);
        if (sz < 1) { const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r); gr.addColorStop(0, `rgba(255,255,255,${0.8 * fl})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(sx - r, sy - r, 2 * r, 2 * r); }
      }
    }
    // 측량 정보(왼쪽 위): 고도·겹침·사진 수·비행 시간(빠르게 감기)
    const hudA = sm(0.4, 1.2, time) * (1 - sm(0.05, 0.4, p2));
    if (hudA > 0.01) {
      const mm = Math.floor((sCur / LTOT) * 18.7), ss = Math.floor(((sCur / LTOT) * 18.7 * 60) % 60);
      const rows: [string, string][] = [['고도', `${Math.round((ALT * M_PER_U) / 10) * 10} m`], ['겹침', `${Math.round((1 - STEP_X / FW) * 100)}%`], ['사진', `${shots} / ${NT}`], ['비행', `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`]];
      g.globalAlpha = hudA; g.textBaseline = 'middle';
      const x0 = V.x, y0 = 40;
      g.fillStyle = 'rgba(10,13,18,.5)'; rr(x0 - 12, y0 - 16, 328, 32, 6); g.fill();
      const on = sCur < LTOT - 0.5;
      g.fillStyle = on ? '#e2483d' : alpha(MUTED, 0.9); g.beginPath(); g.arc(x0 + 1, y0, 3.5, 0, TAU); g.fill();
      g.font = SANS(fs, 650); g.fillStyle = FG; g.textAlign = 'left'; g.fillText(on ? '촬영 중' : '촬영 끝', x0 + 11, y0);
      let x = x0 + 66;
      for (const [k, v] of rows) { g.font = SANS(11, 500); g.fillStyle = MUTED; g.fillText(k, x, y0); const kw = g.measureText(k).width; g.font = MONO(11.5, 500); g.fillStyle = FG; g.fillText(v, x + kw + 6, y0); x += kw + 6 + g.measureText(v).width + 16; }
      g.globalAlpha = 1;
    }

    // 2b: 특징점 연결선 — 어긋난 두 조각의 같은 지점을 잇고, 맞물리면 점으로 줄어든다
    const errK = 1 - eback(sm(0.28, 0.7, p3));
    const fA = sm(0.04, 0.22, p3) * (1 - sm(0.62, 0.76, p3));
    if (fA > 0.01) {
      g.lineWidth = 1.1;
      for (const f of feats) {
        const A = tiles[f.a], B = tiles[f.b];
        const [x1, y1] = proj(f.x + A.ex * errK, 2, f.z + A.ez * errK), [x2, y2] = proj(f.x + B.ex * errK, 2, f.z + B.ez * errK);
        const tw = 0.6 + 0.4 * Math.sin(time * 5 + f.ph);
        g.strokeStyle = `rgba(200,245,232,${0.62 * fA})`; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.fillStyle = `rgba(235,252,247,${fA * tw})`; g.beginPath(); g.arc(x1, y1, 1.9, 0, TAU); g.arc(x2, y2, 1.9, 0, TAU); g.fill();
      }
    }
    // 지도 틀(정합이 끝나면 ~ 날짜 띠로 넘어가기 전)
    mapFrame(sm(0.82, 1, p3) * (1 - sm(0, 0.2, p8)) * 0.9);
    // 3a: 4색 범례(빔이 지나는 동안)
    const cA = sm(0, 0.12, p4) * (1 - sm(0.82, 1, p4));
    if (cA > 0.01) {
      const items: [string, string][] = [['물', '#3875d1'], ['녹조', '#5ccc6b'], ['육지', '#b89966'], ['그림자', '#615c8c']];
      g.font = SANS(fs, 600); g.textBaseline = 'middle'; g.textAlign = 'left';
      let x = V.x + 4; const y = V.y - 16;
      for (const [lab, col] of items) { g.globalAlpha = cA; g.fillStyle = col; rr(x, y - 5, 10, 10, 2); g.fill(); g.fillStyle = FG; g.fillText(lab, x + 15, y); x += g.measureText(lab).width + 34; }
      g.fillStyle = MUTED; g.font = SANS(11, 500); g.fillText('U-Net 화소 분류', x + 8, y);
      g.globalAlpha = 1;
    }
    // 3b: 범례 띠 + 스컴 고리
    const lgA = sm(0.3, 0.7, p5) * (1 - sm(0, 0.3, p6));
    if (lgA > 0.01) {
      const lw = Math.min(240, V.w * 0.42), lx = V.x + V.w - lw, ly = V.y - 24;
      g.globalAlpha = lgA;
      const gr = g.createLinearGradient(lx, 0, lx + lw, 0); for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, ramp(0.25 + i * 0.065));
      g.fillStyle = gr; rr(lx, ly, lw, 6, 3); g.fill();
      g.font = SANS(11, 500); g.fillStyle = MUTED; g.textBaseline = 'top';
      g.textAlign = 'left'; g.fillText('낮음', lx, ly + 11); g.textAlign = 'right'; g.fillText('높음', lx + lw, ly + 11);
      g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = FG; g.font = SANS(fs, 600); g.fillText('녹조 짙기', lx - 12, ly + 3);
      g.globalAlpha = 1;
    }
    const scA = sm(0.6, 0.92, p5) * (1 - sm(0, 0.35, p6));
    if (scA > 0.01) scum.forEach(([x, z], n) => {
      const [sx, sy] = proj(x, 0.4, z), pul = (time * 0.8 + n * 0.3) % 1;
      g.strokeStyle = `rgba(255,255,255,${0.9 * scA})`; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, 9, 0, TAU); g.stroke();
      g.strokeStyle = `rgba(255,255,255,${0.5 * scA * (1 - pul)})`; g.beginPath(); g.arc(sx, sy, 9 + pul * 12, 0, TAU); g.stroke();
      if (n === 0) { g.fillStyle = `rgba(230,235,241,${scA})`; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('스컴(물가 덩어리)', sx + 15, sy); }
    });
    // 4a: 빨간 덩어리 → 원으로 응축
    const cond = sm(0.12, 0.72, p6), s5 = sm(0, 0.3, p8);
    if (cond > 0.01 && cond < 1) {
      for (const zo of ranked) { const [cx2, cy2] = proj(zo.x, 0.4, zo.z); zo.pts.forEach(([x, z], n) => { const [sx, sy] = proj(x, 0.4, z); const t = eio(clamp(cond * 1.2 - (n % 7) * 0.03, 0, 1)); g.fillStyle = `rgba(240,90,70,${0.85 * (1 - t * t)})`; g.beginPath(); g.arc(lerp(sx, cx2, t), lerp(sy, cy2, t), 1.8, 0, TAU); g.fill(); }); }
    }
    const grow = sm(0.35, 0.95, p6);
    if (s5 < 1) drawMarks(grow * (1 - s5), grow, { s: 1, ox: 0, oy: 0 }, p7 > 0 ? 1 : 0);
    const keyA = sm(0.6, 1, p6) * (1 - s5);
    if (keyA > 0.01) {   // 경보 단계 표시
      g.globalAlpha = keyA; g.font = SANS(fs, 500); g.textBaseline = 'middle'; g.textAlign = 'left';
      let x = V.x + 4; const y = V.y - 16;
      for (const lv of [3, 2, 1]) { g.strokeStyle = LEVEL_COL[lv]; g.lineWidth = 2; g.beginPath(); g.arc(x + 5, y, 5, 0, TAU); g.stroke(); g.fillStyle = MUTED; const t = `경보 ${lv}단계`; g.fillText(t, x + 15, y); x += g.measureText(t).width + 34; }
      g.fillStyle = MUTED; g.fillText('원 크기 = 면적 · 번호 = 출동 순서', x + 6, y);
      g.globalAlpha = 1;
    }
    // 4b: 1순위 구역 정보창
    if (p7 > 0 && s5 < 1) {
      const zo = ranked[0], [sx, sy] = proj(zo.x, 0.4, zo.z), lA = sm(0, 0.5, p7) * (1 - s5), pA = sm(0.3, 0.8, p7) * (1 - s5);
      const pw = 248, ph = 140;
      const spots = ranked.map((z2) => proj(z2.x, 0.4, z2.z));
      const corners = [[V.x + 8, V.y + 8], [V.x + V.w - pw - 8, V.y + 8], [V.x + 8, V.y + V.h - ph - 8], [V.x + V.w - pw - 8, V.y + V.h - ph - 8]];
      let best = corners[0], bestD = -1;
      for (const [cx2, cy2] of corners) { let dmin = 1e9; for (const [qx, qy] of spots) { const ddx = clamp(qx, cx2, cx2 + pw) - qx, ddy = clamp(qy, cy2, cy2 + ph) - qy; dmin = Math.min(dmin, Math.hypot(ddx, ddy)); } const near = Math.hypot(cx2 + pw / 2 - sx, cy2 + ph / 2 - sy); const sc = Math.min(dmin, 60) * 4 - near * 0.3; if (sc > bestD) { bestD = sc; best = [cx2, cy2]; } }
      const [px, py] = best, ex = px < sx ? px + pw : px, ey = py + ph * 0.5;
      g.strokeStyle = alpha(FG, 0.6 * lA); g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx, sy);
      const mx = lerp(sx, ex, 0.5); g.lineTo(lerp(sx, mx, sm(0, 0.5, lA)), lerp(sy, ey, sm(0, 0.5, lA))); if (lA > 0.5) g.lineTo(lerp(mx, ex, sm(0.5, 1, lA)), ey); g.stroke();
      if (pA > 0.01) {
        const yy = py + (1 - pA) * 10;
        g.globalAlpha = pA; g.fillStyle = 'rgba(14,20,28,.94)'; rr(px, yy, pw, ph, 10); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
        const ix = px + 14, iy = yy + 14;
        g.fillStyle = LEVEL_COL[zo.level]; g.beginPath(); g.arc(ix + 4, iy + 8, 4, 0, TAU); g.fill();
        g.fillStyle = FG; g.font = SANS(15, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(zo.name, ix + 14, iy + 8);
        g.fillStyle = MUTED; g.font = SANS(fs, 500); g.textAlign = 'right'; g.fillText(`${zo.rank}순위 · 경보 ${zo.level}단계`, px + pw - 14, iy + 8);
        g.fillStyle = MUTED; g.textAlign = 'left'; g.fillText('심각도', ix, iy + 32);
        const bw = pw - 28 - 46; g.fillStyle = LINE; rr(ix + 46, iy + 28, bw, 7, 3.5); g.fill();
        g.fillStyle = LEVEL_COL[zo.level]; rr(ix + 46, iy + 28, bw * clamp((zo.score / ranked[0].score) * 0.85 + 0.12, 0, 1), 7, 3.5); g.fill();
        const rows: [string, string][] = [['면적', `${ha(zo)} ha`], ['평균 짙기', `${Math.round(zo.mean * 100)}%`], ['직전 비행 대비', '+38%']];
        rows.forEach(([k, v], n) => { const y = iy + 54 + n * 19; g.fillStyle = MUTED; g.font = SANS(fs, 500); g.textAlign = 'left'; g.fillText(k, ix, y); g.fillStyle = n === 2 ? RED : FG; g.font = MONO(12, 500); g.textAlign = 'right'; g.fillText(v, px + pw - 14, y); });
        g.globalAlpha = 1;
      }
    }

    // 5a: 지도 → 썸네일 → 날짜 띠 "오늘" 칸 / 5b: 정보 페이지
    if (p8 <= 0) snap = null;
    if (p8 > 0) {
      if (!snap) {   // 지도가 다 보일 때 한 번 떠 둔다(그 뒤로는 3D 를 쉬어도 된다)
        snap = document.createElement('canvas');
        const sw = Math.round(V.w * DPR), sh = Math.round(V.h * DPR); snap.width = sw; snap.height = sh;
        snap.getContext('2d').drawImage(glCanvas, Math.round(V.x * DPR), Math.round(V.y * DPR), sw, sh, 0, 0, sw, sh);
      }
      g.fillStyle = alpha(BGC, cover); g.fillRect(0, 0, W, Hh);
      const up = eio(sm(0, 0.45, p9));
      const n = 7, gap = 8, cw = (V.w - gap * (n - 1)) / n, ch = cw * (MINI_H / MINI_W) + 22;
      const stripY = lerp(V.y + V.h * 0.58, V.y, up), slide = sm(0.4, 0.72, p8), enter = eout(sm(0.08, 0.45, p8));
      const slotX = (i: number) => V.x + i * (cw + gap);
      g.font = SANS(11, 500); g.textBaseline = 'top';
      for (let d = 0; d < 7; d++) {
        const xs = lerp(slotX(d), slotX(d - 1), slide), a = enter * (d === 0 ? 1 - slide : 1);
        if (a < 0.01) continue;
        const y = stripY + (1 - enter) * 30;
        g.globalAlpha = a; g.fillStyle = 'rgba(14,20,28,.9)'; rr(xs, y, cw, ch, 6); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
        g.drawImage(minis[d], xs + 3, y + 3, cw - 6, (cw - 6) * (MINI_H / MINI_W));
        g.fillStyle = MUTED; g.textAlign = 'center'; g.fillText(DAYS[d], xs + cw / 2, y + ch - 16);
        g.globalAlpha = 1;
      }
      const ins = eio(sm(0.18, 0.92, p8));
      const tx = slotX(6), ty = stripY + (1 - enter) * 30;
      const fx = lerp(V.x, tx + 3, ins), fy = lerp(V.y, ty + 3, ins), fw = lerp(V.w, cw - 6, ins), fh = fw * (V.h / V.w) * (1 - ins) + ((cw - 6) * (MINI_H / MINI_W)) * ins;
      if (ins > 0.6) { const a = sm(0.6, 0.9, ins); g.globalAlpha = a; g.fillStyle = 'rgba(14,20,28,.9)'; rr(tx, ty, cw, ch, 6); g.fill(); g.strokeStyle = TEAL; g.lineWidth = 1.6 + 0.6 * Math.sin(time * 3) * sm(0.95, 1, p8); g.stroke(); g.fillStyle = TEAL; g.font = SANS(11, 700); g.textAlign = 'center'; g.fillText('오늘', tx + cw / 2, ty + ch - 16); g.globalAlpha = 1; }
      {
        const sw = snap.width, sh2 = snap.height;
        g.save(); rr(fx, fy, fw, fh, lerp(0, 4, ins)); g.clip();
        g.drawImage(snap, 0, (sh2 - (fh / fw) * sw) / 2, sw, (fh / fw) * sw, fx, fy, fw, fh);
        const s = fw / V.w, m = { s, ox: fx - V.x * s, oy: fy - V.y * s - ((V.h - (fh / fw) * V.w) / 2) * s };
        drawMarks(grow, 1, m, 0);
        const xf = sm(0.72, 1, ins); if (xf > 0) { g.globalAlpha = xf; g.drawImage(minis[7], fx, fy, fw, fh); drawMarks(xf, 1, m, 0); g.globalAlpha = 1; }
        g.restore();
      }
      if (p9 > 0) dashboard(p9, stripY + ch, time);
    }
  }

  // 5b: 저수지 정보 페이지 — 패널이 차례로 들어온다(글은 시연 데이터)
  function dashboard(p: number, top: number, time: number) {
    const gap = 14, y0 = top + gap, h = V.y + V.h - y0, fs = 12, ts = 14;
    const lw = (V.w - gap) * 0.58, rw = V.w - gap - lw, lx = V.x, rx = V.x + lw + gap;
    const panel = (j: number, x: number, y: number, w: number, hh: number, title: string) => {
      const a = eout(sm(0.28 + j * 0.1, 0.6 + j * 0.1, p)); if (a < 0.01) return 0;
      g.globalAlpha = a; const yy = y + (1 - a) * 18;
      g.fillStyle = 'rgba(14,20,28,.94)'; rr(x, yy, w, hh, 10); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
      g.fillStyle = FG; g.font = SANS(ts, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(title, x + 14, yy + 12);
      g.translate(0, yy - y); return a;
    };
    const end = () => { g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; };
    const h1 = h * 0.56, h2 = h - h1 - gap;
    let a = panel(0, lx, y0, lw, h1, '녹조 면적 추이');
    if (a) {
      const cx0 = lx + 44, cx1 = lx + lw - 20, cy0 = y0 + 40, cy1 = y0 + h1 - 26;
      g.font = MONO(10); g.fillStyle = MUTED; g.textAlign = 'right'; g.textBaseline = 'middle';
      for (let i = 0; i < 4; i++) { const y = lerp(cy0, cy1, i / 3); g.strokeStyle = alpha(LINE, 0.9); g.lineWidth = 1; g.beginPath(); g.moveTo(cx0, y); g.lineTo(cx1, y); g.stroke(); g.fillText(`${(30 - i * 10)} ha`, cx0 - 8, y); }
      const pt = (i: number) => [lerp(cx0, cx1, i / 13), lerp(cy1, cy0, clamp(trend[i], 0, 1))] as const;
      const dr = sm(0, 1, a) * 13;
      const gr = g.createLinearGradient(0, cy0, 0, cy1); gr.addColorStop(0, alpha(TEAL, 0.26)); gr.addColorStop(1, alpha(TEAL, 0));
      g.beginPath(); g.moveTo(cx0, cy1); for (let i = 0; i <= Math.floor(dr); i++) g.lineTo(...pt(i)); g.lineTo(pt(Math.floor(dr))[0], cy1); g.closePath(); g.fillStyle = gr; g.fill();
      g.strokeStyle = TEAL; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= Math.floor(dr); i++) i ? g.lineTo(...pt(i)) : g.moveTo(...pt(i)); g.stroke();
      for (let i = 0; i <= Math.floor(dr); i++) { const [x, y] = pt(i); g.fillStyle = BGC; g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); g.strokeStyle = TEAL; g.lineWidth = 1.2; g.stroke(); }
      if (dr >= 13) { const [x, y] = pt(13), pul = (time * 0.9) % 1; g.fillStyle = TEAL; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); g.strokeStyle = alpha(TEAL, 1 - pul); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 5 + pul * 12, 0, TAU); g.stroke(); g.fillStyle = FG; g.font = SANS(fs, 700); g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText('오늘', x - 8, y - 8); }
      g.fillStyle = MUTED; g.font = SANS(11, 500); g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText('2주 전', cx0, cy1 + 8); g.textAlign = 'center'; g.fillText('1주 전', lerp(cx0, cx1, 0.5), cy1 + 8);
      end();
    }
    a = panel(3, lx, y0 + h1 + gap, lw, h2, '경보 이력');
    if (a) {
      const rows: [number, string, string, string][] = [[3, ranked[0].name, '경보 3단계 발령 · 면적 증가', '오늘'], [3, ranked[1].name, '경보 3단계 · 스컴 확인', '10.09'], [2, ranked[2].name, '경보 2단계 · 짙기 상승', '10.08'], [1, ranked[4].name, '관심 · 다음 비행에 재확인', '10.06']];
      const rh = (h2 - 44) / rows.length;
      rows.forEach(([lv, name, what, day], n) => {
        const y = y0 + h1 + gap + 40 + n * rh + rh / 2;
        if (y > y0 + h1 + gap + h2 - 6) return;
        g.fillStyle = LEVEL_COL[lv]; g.beginPath(); g.arc(lx + 20, y, 4, 0, TAU); g.fill();
        g.fillStyle = FG; g.font = SANS(fs, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(name, lx + 32, y);
        g.fillStyle = MUTED; g.font = SANS(fs, 500); g.fillText(what, lx + 120, y);
        g.font = day === '오늘' ? SANS(fs, 600) : MONO(11); g.textAlign = 'right'; g.fillText(day, lx + lw - 14, y);
      });
      end();
    }
    const r1 = h * 0.3, r2 = h * 0.38, r3 = h - r1 - r2 - gap * 2;
    a = panel(1, rx, y0, rw, r1, '직전 비행 대비');
    if (a) {
      const by = y0 + r1 - 16, bh = r1 - 62, bw = Math.min(34, rw * 0.16), b1 = rx + rw * 0.28, b2 = rx + rw * 0.56;
      g.fillStyle = alpha(MUTED, 0.6); rr(b1, by - bh * 0.62 * a, bw, bh * 0.62 * a, 3); g.fill();
      g.fillStyle = RED; rr(b2, by - bh * 0.92 * a, bw, bh * 0.92 * a, 3); g.fill();
      g.fillStyle = MUTED; g.font = SANS(11, 500); g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('직전', b1 + bw / 2, by + 3); g.fillText('오늘', b2 + bw / 2, by + 3);
      g.fillStyle = RED; g.font = SANS(fs, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('▲ 38%', b2 + bw + 10, by - bh * 0.92 * a + 8);
      end();
    }
    a = panel(2, rx, y0 + r1 + gap, rw, r2, '자주 발생하는 구역');
    if (a) {
      const freq = [1, 0.82, 0.64, 0.5, 0.34], cnt = [9, 7, 6, 4, 3], rows = ranked.slice(0, 5), rh = (r2 - 44) / rows.length;
      rows.forEach((zo, n) => {
        const y = y0 + r1 + gap + 40 + n * rh + rh / 2, nx = rx + 14, bx = rx + 92, bw = rx + rw - 44 - bx;
        g.fillStyle = n === 0 ? FG : MUTED; g.font = SANS(fs, n === 0 ? 700 : 500); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(zo.name, nx, y);
        g.fillStyle = LINE; rr(bx, y - 3, bw, 6, 3); g.fill();
        g.fillStyle = n === 0 ? TEAL : alpha(TEAL, 0.55); rr(bx, y - 3, bw * freq[n] * sm(n * 0.08, 0.6 + n * 0.08, a), 6, 3); g.fill();
        g.fillStyle = MUTED; g.font = MONO(10.5); g.textAlign = 'right'; g.fillText(`${cnt[n]}회`, rx + rw - 14, y);
      });
      end();
    }
    a = panel(4, rx, y0 + r1 + r2 + gap * 2, rw, r3, '출동 지시');
    if (a) {
      const y = y0 + r1 + r2 + gap * 2;
      g.fillStyle = TEAL; rr(rx, y + 8, 3, r3 - 16, 2); g.fill();
      g.fillStyle = LEVEL_COL[ranked[0].level]; g.beginPath(); g.arc(rx + 20, y + 44, 4, 0, TAU); g.fill();
      g.fillStyle = FG; g.font = SANS(fs + 1, 700); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`${ranked[0].name} · 1순위`, rx + 30, y + 44);
      if (r3 > 84) { g.fillStyle = MUTED; g.font = SANS(fs, 500); g.fillText('현장 확인 · 시료 채취 · 차단막 점검', rx + 14, y + 66); }
      const bw2 = 56, bh2 = 26; g.fillStyle = alpha(TEAL, 0.16 + 0.06 * Math.sin(time * 2.4)); rr(rx + rw - bw2 - 14, y + r3 - bh2 - 12, bw2, bh2, bh2 / 2); g.fill(); g.strokeStyle = TEAL; g.stroke();
      g.fillStyle = TEAL; g.font = SANS(fs, 700); g.textAlign = 'center'; g.fillText('출동', rx + rw - bw2 / 2 - 14, y + r3 - bh2 / 2 - 12);
      end();
    }
  }

  // 처음 한 번: 정사영상을 굽는다(셰이더 준비가 끝난 뒤)
  return { scene, camera, resize, setQuality, render, overlay, bakePhoto, dispose() { photoRT.dispose(); reflRT.dispose(); classTex.dispose(); filmTex.dispose(); hTex.dispose(); noiseTex.dispose(); scene.traverse((o) => { o.geometry?.dispose?.(); }); } };
}
