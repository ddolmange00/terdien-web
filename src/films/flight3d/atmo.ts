// 하늘·햇빛·대기 원근 — 모두 물리 기반 대기(atmosphere.ts) 한 식에서: 하늘 = 하늘 보기 표, 햇빛 = 투과율, 대기 원근 = 정점에서 카메라까지 짧게 적분.
// 지형·나무·집·하늘 셰이더가 같은 GLSL 을 쓴다. 지구 곡률: 먼 곳은 (거리²/2R)만큼 내려간다(굴절 0.13 반영) — 먼 산이 지평선 아래로 가라앉는다.
import { GLSL_ATM, GLSL_SKYVIEW } from './atmosphere';

export const DEG = Math.PI / 180;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export const GLSL_ATMO = /* glsl */`
uniform vec3 uSunDir;        // 해 쪽 단위 벡터(월드)
uniform float uSunEl;        // 해 고도(도)
uniform vec3 uSunCol;        // 카메라 높이의 햇빛(장면 단위)
uniform vec3 uSkyUp, uSkyDown;
uniform vec3 uMoonDir;
uniform float uExposure;
uniform float uTime;
const float PI = 3.14159265;
${GLSL_ATM}
#define uSunDirW uSunDir
${GLSL_SKYVIEW}
float sat(float x){ return clamp(x, 0., 1.); }
vec3 skyColor(vec3 d){ return skyLUT(d); }
// 지구 곡률로 내려가는 높이(카메라 기준)
float curveDrop(vec3 wp, vec3 cam){ vec2 d = wp.xz - cam.xz; return dot(d, d) / (2. * 6371000.) * 0.87; }
// 정점 → 카메라 사이 대기(들어오는 빛 L, 투과율 T). N 걸음
void aerial(vec3 wp, vec3 cam, int N, out vec3 L, out vec3 T){
  vec3 v = wp - cam; float len = length(v);
  vec3 cp = vec3(0., RG + max(cam.y, 1.), 0.);
  vec3 dir = v / max(len, 1e-3);
  integrate(cp, dir, len, uSunDir, N, L, T);
}
// 점에 닿는 햇빛(그 높이·해 각도의 투과율)
vec3 sunAt(float h){ float r = RG + max(h, 1.); return E_SUN * transmittance(r, uSunDir.y); }
`;
