// @ts-nocheck — 대기 표(CPU)만 따로: three.js 없이 — 일꾼 스레드에서 자산 받는 동안 미리 계산한다(atmosphere.ts 가 받아 텍스처로).
// 단위: 미터. 식 = atmosphere.ts 머리 설명(Hillaire 2020 방식을 줄인 것).
export const RG = 6360e3, RT = 6460e3;
// 맑은 가을 저녁(가시거리 약 40 km): 미 산란은 기본값의 약 2배
export const ATM = {
  rayS: [5.802e-6, 13.558e-6, 33.1e-6], rayH: 8000,
  mieS: (globalThis as any).__flMie ?? 8.0e-6, mieA: 1.2e-6, mieH: 1300, g: 0.78,   // __flMie = 점검용(장면 비교)
  ozA: [0.650e-6, 1.881e-6, 0.085e-6],
  E_SUN: 3.2,                       // 대기 밖 햇빛(장면 단위, 반사율 × E 가 밝기)
  ground: [0.07, 0.08, 0.06],       // 땅 평균 반사율(다중 산란용)
};
export const TW = 256, TH = 64, MSW = 32, MSH = 32;
// ---------- CPU: 투과율 표(256×64) · 다중 산란 표(32×32)
export function ext(h) {
  const r = Math.exp(-Math.max(h, 0) / ATM.rayH), m = Math.exp(-Math.max(h, 0) / ATM.mieH), o = Math.max(0, 1 - Math.abs(h - 25000) / 15000);
  return [0, 1, 2].map((k) => ATM.rayS[k] * r + (ATM.mieS + ATM.mieA) * m + ATM.ozA[k] * o);
}
export function rayToTop(r, mu) { const d = r * r * (mu * mu - 1) + RT * RT; return Math.max(0, -r * mu + Math.sqrt(Math.max(0, d))); }
export function rayHitsGround(r, mu) { return mu < 0 && r * r * (mu * mu - 1) + RG * RG >= 0; }
export function transCPU(r, mu, N = 40) {
  const L = rayToTop(r, mu), ds = L / N; const od = [0, 0, 0];
  for (let i = 0; i < N; i++) { const t = (i + 0.5) * ds, rr = Math.sqrt(r * r + t * t + 2 * r * t * mu); const e = ext(rr - RG); od[0] += e[0] * ds; od[1] += e[1] * ds; od[2] += e[2] * ds; }
  return od.map((v) => Math.exp(-v));
}
export function sunTransmittance(h, muS) {   // 높이 h 에서 해 쪽(코사인 muS) 투과율
  const r = RG + Math.max(h, 0);
  if (rayHitsGround(r, muS)) return [0, 0, 0];
  return transCPU(r, muS, 24);
}

/** CPU 쪽 투과율 표 찾기(쌍선형). */
export function makeTransAt(trans) {
  return (r, mu) => {
    const h = Math.min(1, Math.max(0, (r - RG) / (RT - RG))), v = Math.sqrt(h) * (TH - 1), u = Math.min(1, Math.max(0, (mu + 0.2) / 1.2)) * (TW - 1);
    const j = Math.min(TH - 2, Math.floor(v)), i = Math.min(TW - 2, Math.floor(u)), fv = v - j, fu = u - i;
    const g = (a, b, k) => trans[(b * TW + a) * 4 + k];
    return [0, 1, 2].map((k) => (g(i, j, k) * (1 - fu) + g(i + 1, j, k) * fu) * (1 - fv) + (g(i, j + 1, k) * (1 - fu) + g(i + 1, j + 1, k) * fu) * fv);
  };
}

/** 투과율 표(256×64) · 다중 산란 표(32×32), RGBA 부동소수. */
export function computeTables() {
  // 투과율 표
  const trans = new Float32Array(TW * TH * 4);
  for (let j = 0; j < TH; j++) {
    const h = Math.pow(j / (TH - 1), 2) * (RT - RG), r = RG + h;
    for (let i = 0; i < TW; i++) {
      const mu = (i / (TW - 1)) * 1.2 - 0.2;
      const T = rayHitsGround(r, mu) ? [0, 0, 0] : transCPU(r, mu);
      trans.set([T[0], T[1], T[2], 1], (j * TW + i) * 4);
    }
  }
  const transAt = makeTransAt(trans);
  // 다중 산란 표(Hillaire: 2차 산란을 등방으로 모아 1/(1-f) 급수)
  const ms = new Float32Array(MSW * MSH * 4);
  const DIRS = [];
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
    const th = Math.acos(1 - 2 * (a + 0.5) / 8), ph = 2 * Math.PI * (b + 0.5) / 8;
    DIRS.push([Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]);
  }
  for (let j = 0; j < MSH; j++) {
    const h = (j / (MSH - 1)) * (RT - RG), r = RG + Math.max(h, 1);
    for (let i = 0; i < MSW; i++) {
      const muS = (i / (MSW - 1)) * 2 - 1, sun = [Math.sqrt(Math.max(0, 1 - muS * muS)), muS, 0];
      let L2 = [0, 0, 0], F = [0, 0, 0];
      for (const d of DIRS) {
        const mu = d[1];
        const hit = rayHitsGround(r, mu);
        const len = hit ? -r * mu - Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + RG * RG)) : rayToTop(r, mu);
        const N = 16, ds = len / N; let T = [1, 1, 1];
        for (let s = 0; s < N; s++) {
          const t = (s + 0.5) * ds;
          const p = [d[0] * t, r + d[1] * t, d[2] * t], rr = Math.hypot(p[0], p[1], p[2]), hh = rr - RG;
          const up = [p[0] / rr, p[1] / rr, p[2] / rr], mus = up[0] * sun[0] + up[1] * sun[1] + up[2] * sun[2];
          const e = ext(hh), rd = Math.exp(-Math.max(hh, 0) / ATM.rayH), md = Math.exp(-Math.max(hh, 0) / ATM.mieH);
          const Ts = rayHitsGround(rr, mus) ? [0, 0, 0] : transAt(rr, mus);
          for (let k = 0; k < 3; k++) {
            const sc = ATM.rayS[k] * rd + ATM.mieS * md;
            const st = Math.exp(-e[k] * ds);
            const integ = (1 - st) / Math.max(e[k], 1e-9);
            L2[k] += T[k] * sc * Ts[k] / (4 * Math.PI) * integ;
            F[k] += T[k] * sc * integ;
            T[k] *= st;
          }
        }
        if (hit) {   // 땅에서 튀어 오는 빛
          const p = [d[0] * len, r + d[1] * len, d[2] * len], rr = Math.hypot(...p), up = p.map((v) => v / rr);
          const mus = up[0] * sun[0] + up[1] * sun[1] + up[2] * sun[2];
          const Ts = transAt(rr, mus);
          for (let k = 0; k < 3; k++) L2[k] += T[k] * Ts[k] * Math.max(0, mus) * ATM.ground[k] / Math.PI;
        }
      }
      const n = DIRS.length;
      for (let k = 0; k < 3; k++) { L2[k] /= n; F[k] /= n * 4 * Math.PI / (4 * Math.PI); F[k] = Math.min(F[k] / (4 * Math.PI) * (4 * Math.PI), 0.95); }
      ms.set([L2[0] / (1 - F[0]), L2[1] / (1 - F[1]), L2[2] / (1 - F[2]), 1], (j * MSW + i) * 4);
    }
  }
  return { trans, ms };
}
