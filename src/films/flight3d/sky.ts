// @ts-nocheck — 하늘 돔: 저녁 하늘색(atmo.ts 와 같은 식) + 해 원반(가장자리 어두움·지평선 가까이 붉고 납작) + 초승달 + 높은 새털구름(석양에 물듦).
import * as THREE from 'three';
import { GLSL_ATMO } from './atmo';

const VS = /* glsl */`
precision highp float;
in vec3 position;
uniform mat4 projectionMatrix, modelViewMatrix;
out vec3 vD;
void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`;

const FS = /* glsl */`
precision highp float;
in vec3 vD;
uniform float uMoonPhase;     // 0 = 삭 … 1 = 망(밝은 비율)
uniform float uCloud;          // 구름 양
${GLSL_ATMO}
out vec4 outColor;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int k = 0; k < 5; k++){ s += a * noise(p); p = p * 2.03 + vec2(13.1, 7.7); a *= .5; } return s; }
void main(){
  vec3 d = normalize(vD);
  vec3 c = skyColor(d);
  // 높은 구름(새털·고적운) — 하늘 높은 곳 평면에 투영, 석양빛을 아래에서 받는다
  if (d.y > 0.0) {
    vec2 p = d.xz / (d.y + 0.08) * 1.6;
    float f = fbm(p * vec2(0.9, 2.6) + vec2(uTime * 0.002, 0.));
    float streak = fbm(p * vec2(0.35, 4.0) + 3.1);
    float cov = smoothstep(0.58 - uCloud * 0.2, 0.9, f * 0.6 + streak * 0.55) * smoothstep(0.0, 0.18, d.y) * uCloud;
    // 구름(높이 약 7 km): 햇빛은 그 높이의 투과율(해 진 뒤에도 잠깐 붉게) + 하늘빛
    vec3 sunHigh = sunAt(7000.) / PI;
    float toward = clamp(0.5 + 0.5 * dot(normalize(d.xz), normalize(uSunDir.xz)), 0., 1.);
    vec3 cc = 0.75 * (sunHigh * (0.35 + 1.6 * pow(toward, 3.)) + uSkyUp * 0.9);
    c = mix(c, cc, cov * 0.7);
  }
  // 해 원반: 지름 0.53°, 가장자리 어둡게, 지평선 가까이 붉게(빛 색 = uSunCol)
  float cs = dot(d, uSunDir);
  float r = acos(clamp(cs, -1., 1.)) / radians(0.265);
  float edge = smoothstep(1.0, 0.94, r);
  if (r < 1.0 && d.y > -0.03) {
    float limb = 1. - 0.6 * (1. - sqrt(max(0., 1. - r * r)));
    c += uSunCol * (3.14159 / 6.8e-5) * limb * edge * 0.6;
  }
  // 초승달 — 달 표면 법선이 해 쪽을 보면 밝다(밝은 테 = 해 쪽, 이맘때 월령 3일)
  float cm = dot(d, uMoonDir), rm = acos(clamp(cm, -1., 1.)) / radians(0.26);
  if (rm < 1.0) {
    float ce = dot(uMoonDir, uSunDir), se = sqrt(max(1e-6, 1. - ce * ce));
    vec3 t = (uSunDir - uMoonDir * ce) / se;
    vec3 b = cross(uMoonDir, t);
    vec2 q = vec2(dot(d, t), dot(d, b)) / sin(radians(0.26));
    float z = sqrt(max(0., 1. - dot(q, q)));
    float litM = smoothstep(-0.03, 0.03, q.x * se - z * ce);
    float vis = smoothstep(1.0, 0.9, rm) * smoothstep(-0.01, 0.02, d.y);
    c = mix(c, c + vec3(1.0, 0.93, 0.80) * 0.55, litM * vis);
  }
  outColor = vec4(c, 1.);
}`;

export function createSky(U) {
  const geo = new THREE.SphereGeometry(1, 48, 24);
  const mat = new THREE.RawShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { ...U, uMoonPhase: { value: 0.12 }, uCloud: { value: 0.55 } }, side: THREE.BackSide, depthWrite: false, glslVersion: THREE.GLSL3 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(250000); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, uniforms: mat.uniforms, dispose() { geo.dispose(); mat.dispose(); } };
}
