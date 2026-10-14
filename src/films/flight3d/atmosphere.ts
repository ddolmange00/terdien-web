// @ts-nocheck — 물리 기반 대기(지구 대기의 레일리·미 산란 + 오존 흡수 + 다중 산란 근사, Hillaire 2020 방식을 줄인 것).
// 같은 식으로: 하늘색(하늘 보기 표, 해가 움직이면 다시 계산) · 햇빛 색(투과율) · 하늘 주변광 · 대기 원근(정점에서 카메라까지 짧게 걸음).
// 단위: 미터. 빛 세기 = 장면 단위(해 빛 E_SUN, 반사 = 반사율 × 빛 — 지형·나무·three 재질이 같은 약속).
import * as THREE from 'three';

import { RG, RT, ATM, TW, TH, MSW, MSH, ext, rayToTop, rayHitsGround, sunTransmittance, makeTransAt, computeTables } from './atmtables';
export { RG, RT, ATM, sunTransmittance };

// ---------- 공용 GLSL
export const GLSL_ATM = /* glsl */`
const float RG = ${RG.toFixed(1)}, RTOP = ${RT.toFixed(1)};
const vec3 RAY_S = vec3(${ATM.rayS.map((v) => v.toExponential(4)).join(', ')});
const float RAY_H = ${ATM.rayH.toFixed(1)};
const float MIE_S = ${ATM.mieS.toExponential(4)}, MIE_E = ${(ATM.mieS + ATM.mieA).toExponential(4)}, MIE_H = ${ATM.mieH.toFixed(1)}, MIE_G = ${ATM.g.toFixed(3)};
const vec3 OZ_A = vec3(${ATM.ozA.map((v) => v.toExponential(4)).join(', ')});
const float E_SUN = ${ATM.E_SUN.toFixed(3)};
uniform sampler2D tTrans, tMS;
vec3 extinction(float h){
  float r = exp(-max(h, 0.) / RAY_H), m = exp(-max(h, 0.) / MIE_H), o = max(0., 1. - abs(h - 25000.) / 15000.);
  return RAY_S * r + vec3(MIE_E * m) + OZ_A * o;
}
vec2 transUV(float r, float mu){
  float h = clamp((r - RG) / (RTOP - RG), 0., 1.);
  return vec2(clamp((mu + 0.2) / 1.2, 0., 1.), sqrt(h));
}
vec3 transmittance(float r, float mu){ return texture(tTrans, transUV(r, mu)).rgb; }
vec3 msLookup(float r, float muS){ return texture(tMS, vec2(clamp(muS * 0.5 + 0.5, 0., 1.), clamp((r - RG) / (RTOP - RG), 0., 1.))).rgb; }
float phaseR(float c){ return 3. / (16. * 3.14159265) * (1. + c * c); }
float phaseM(float c){ float g = MIE_G, g2 = g * g; return 3. / (8. * 3.14159265) * ((1. - g2) * (1. + c * c)) / ((2. + g2) * pow(max(1. + g2 - 2. * g * c, 1e-4), 1.5)); }
// 카메라(cp, 지구 중심 기준)에서 dir 로 len 만큼 걸으며 들어오는 빛(산란)과 투과율
void integrate(vec3 cp, vec3 dir, float len, vec3 sunDir, int N, out vec3 L, out vec3 T){
  L = vec3(0.); T = vec3(1.);
  float c = dot(dir, sunDir), pr = phaseR(c), pm = phaseM(c);
  float ds = len / float(N);
  for (int i = 0; i < 32; i++) {
    if (i >= N) break;
    vec3 p = cp + dir * (ds * (float(i) + 0.5));
    float r = length(p), h = r - RG;
    vec3 up = p / r;
    float muS = dot(up, sunDir);
    float rd = exp(-max(h, 0.) / RAY_H), md = exp(-max(h, 0.) / MIE_H);
    vec3 sR = RAY_S * rd; float sM = MIE_S * md;
    vec3 ext = extinction(h);
    // 해가 땅에 가리면 0(지구 그림자)
    float sinH = RG / r, cosH = -sqrt(max(0., 1. - sinH * sinH));
    vec3 Ts = muS < cosH ? vec3(0.) : transmittance(r, muS);
    vec3 S = (sR * pr + sM * pm) * Ts * E_SUN + (sR + sM) * msLookup(r, muS) * E_SUN;
    vec3 step_ = exp(-ext * ds);
    L += T * (S - S * step_) / max(ext, vec3(1e-9));
    T *= step_;
  }
}
`;

export function createAtmosphere(renderer, tables?: { trans: Float32Array; ms: Float32Array }) {
  // 투과율 표(256×64) · 다중 산란 표(32×32) — 일꾼이 미리 계산해 주면 그대로(atmtables.computeTables)
  const { trans, ms } = tables ?? computeTables();
  const half = (arr) => { const o = new Uint16Array(arr.length); for (let i = 0; i < arr.length; i++) o[i] = THREE.DataUtils.toHalfFloat(arr[i]); return o; };
  const tTrans = new THREE.DataTexture(half(trans), TW, TH, THREE.RGBAFormat, THREE.HalfFloatType);
  tTrans.minFilter = tTrans.magFilter = THREE.LinearFilter; tTrans.needsUpdate = true;
  const transAt = makeTransAt(trans);   // CPU 쪽 표 찾기(쌍선형)
  const tMS = new THREE.DataTexture(half(ms), MSW, MSH, THREE.RGBAFormat, THREE.HalfFloatType);
  tMS.minFilter = tMS.magFilter = THREE.LinearFilter; tMS.needsUpdate = true;

  // ---------- 하늘 보기 표(200×120, 반정밀 부동소수) — 해·카메라 높이가 바뀌면 다시 그린다
  const SV_W = 200, SV_H = 120;
  const svRT = new THREE.WebGLRenderTarget(SV_W, SV_H, { type: THREE.HalfFloatType, depthBuffer: false });
  svRT.texture.minFilter = svRT.texture.magFilter = THREE.LinearFilter; svRT.texture.wrapS = THREE.RepeatWrapping; svRT.texture.generateMipmaps = false;
  const svMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { tTrans: { value: tTrans }, tMS: { value: tMS }, uH: { value: 300 }, uSunDir: { value: new THREE.Vector3(0, 0.1, -1) } },
    vertexShader: 'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; precision highp sampler2D;
      in vec2 vUv; out vec4 o;
      uniform float uH; uniform vec3 uSunDir;
      ${GLSL_ATM}
      void main(){
        // u = 해 방위와의 차(0..2π), v = 지평선 둘레를 촘촘히(제곱근 사상)
        float az = vUv.x * 6.2831853;
        float l = vUv.y * 2. - 1.; float el = sign(l) * l * l * 1.5707963;
        float r = RG + max(uH, 2.);
        float horiz = -acos(clamp(RG / r, -1., 1.));   // 지평선 아래로 처진 각
        float elT = el + (el < 0. ? 0. : 0.) ;
        vec3 sd = normalize(vec3(sqrt(max(0., 1. - uSunDir.y * uSunDir.y)), uSunDir.y, 0.));
        vec3 dir = vec3(cos(elT) * cos(az), sin(elT), cos(elT) * sin(az));
        vec3 cp = vec3(0., r, 0.);
        float mu = dir.y;
        float dg = r * r * (mu * mu - 1.) + RG * RG;
        float len = (mu < 0. && dg >= 0.) ? (-r * mu - sqrt(dg)) : (-r * mu + sqrt(max(0., r * r * (mu * mu - 1.) + RTOP * RTOP)));
        vec3 L, T; integrate(cp, dir, len, sd, 30, L, T);
        o = vec4(L, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const svScene = new THREE.Scene(); const svQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), svMat); svQuad.frustumCulled = false; svScene.add(svQuad);
  const svCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let lastKey = '';
  function updateSkyView(camH, sunDir) {
    const key = `${Math.round(camH / 50)}|${sunDir.y.toFixed(4)}`;
    if (key === lastKey) return false;
    lastKey = key;
    svMat.uniforms.uH.value = camH; svMat.uniforms.uSunDir.value.copy(sunDir);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(svRT); renderer.render(svScene, svCam); renderer.setRenderTarget(prev);
    return true;
  }
  // CPU: 해 빛(높이 h 에서) · 하늘 주변광(위 반구 평균 광휘 — 하늘 보기 표와 같은 식을 성기게)
  function sunColor(h, muS) { const r = RG + Math.max(h, 0); if (rayHitsGround(r, muS)) return [0, 0, 0]; const T = transAt(r, muS); return [T[0] * ATM.E_SUN, T[1] * ATM.E_SUN, T[2] * ATM.E_SUN]; }
  function skyRadianceCPU(h, dir, sun, N = 12) {
    const r = RG + Math.max(h, 2), mu = dir[1];
    const dg = r * r * (mu * mu - 1) + RG * RG;
    const len = mu < 0 && dg >= 0 ? -r * mu - Math.sqrt(dg) : rayToTop(r, mu);
    const c = dir[0] * sun[0] + dir[1] * sun[1] + dir[2] * sun[2];
    const pr = 3 / (16 * Math.PI) * (1 + c * c), g = ATM.g, g2 = g * g, pm = 3 / (8 * Math.PI) * ((1 - g2) * (1 + c * c)) / ((2 + g2) * Math.pow(1 + g2 - 2 * g * c, 1.5));
    const ds = len / N; let T = [1, 1, 1]; const L = [0, 0, 0];
    for (let s = 0; s < N; s++) {
      const t = (s + 0.5) * ds; const p = [dir[0] * t, r + dir[1] * t, dir[2] * t], rr = Math.hypot(p[0], p[1], p[2]), hh = rr - RG;
      const up = [p[0] / rr, p[1] / rr, p[2] / rr], mus = up[0] * sun[0] + up[1] * sun[1] + up[2] * sun[2];
      const e = ext(hh), rd = Math.exp(-Math.max(hh, 0) / ATM.rayH), md = Math.exp(-Math.max(hh, 0) / ATM.mieH);
      const Ts = rayHitsGround(rr, mus) ? [0, 0, 0] : transAt(rr, mus);
      const msv = msAt(rr, mus);
      for (let k = 0; k < 3; k++) {
        const sR = ATM.rayS[k] * rd, sM = ATM.mieS * md;
        const S = (sR * pr + sM * pm) * Ts[k] * ATM.E_SUN + (sR + sM) * msv[k] * ATM.E_SUN;
        const st = Math.exp(-e[k] * ds);
        L[k] += T[k] * (S - S * st) / Math.max(e[k], 1e-9); T[k] *= st;
      }
    }
    return L;
  }
  function msAt(r, muS) {
    const u = Math.min(1, Math.max(0, muS * 0.5 + 0.5)) * (MSW - 1), v = Math.min(1, Math.max(0, (r - RG) / (RT - RG))) * (MSH - 1);
    const i = Math.min(MSW - 2, Math.floor(u)), j = Math.min(MSH - 2, Math.floor(v)), fu = u - i, fv = v - j;
    const g = (a, b, k) => ms[(b * MSW + a) * 4 + k];
    return [0, 1, 2].map((k) => (g(i, j, k) * (1 - fu) + g(i + 1, j, k) * fu) * (1 - fv) + (g(i, j + 1, k) * (1 - fu) + g(i + 1, j + 1, k) * fu) * fv);
  }
  function skyIrradiance(h, sun) {   // 코사인 가중 평균 광휘(= E/π) — 위·아래
    let up = [0, 0, 0], w = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 8; b++) {
      const th = ((a + 0.5) / 4) * (Math.PI / 2) * 0.98, ph = ((b + 0.5) / 8) * Math.PI * 2;
      const d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      const L = skyRadianceCPU(h, d, sun, 10); const ww = Math.cos(th) * Math.sin(th);
      up = [up[0] + L[0] * ww, up[1] + L[1] * ww, up[2] + L[2] * ww]; w += ww;
    }
    up = up.map((v) => v / w);
    const sc = sunColor(h, sun[1]);
    const down = [0, 1, 2].map((k) => ATM.ground[k] * (up[k] + sc[k] * Math.max(0, sun[1])));
    return { up, down };
  }
  return { tTrans, tMS, skyView: svRT.texture, updateSkyView, sunColor, skyIrradiance, skyRadianceCPU,
    dispose() { tTrans.dispose(); tMS.dispose(); svRT.dispose(); svMat.dispose(); } };
}

// 하늘 보기 표 찾기(셰이더) — 장면 방향(월드) → 표 좌표. 해 방위 기준 돌림
export const GLSL_SKYVIEW = /* glsl */`
uniform sampler2D tSkyView;
vec3 skyLUT(vec3 d){
  float el = asin(clamp(d.y, -1., 1.));
  float l = sign(el) * sqrt(abs(el) / 1.5707963);
  float v = l * 0.5 + 0.5;
  vec2 sh = normalize(uSunDirW.xz + vec2(1e-6, 0.)), dh = normalize(d.xz + vec2(1e-6, 0.));
  float a = atan(sh.x * dh.y - sh.y * dh.x, sh.x * dh.x + sh.y * dh.y);   // 해 방위에서 잰 각
  float u = fract(a / 6.2831853);
  return texture(tSkyView, vec2(u, v)).rgb;
}
`;
