// 비행 장면 계산(일꾼 스레드) — three.js 없이 배열만. 페이지가 멈추지 않게 여기서:
//  · 헬기장 자리 고르기(에이프런·능선 착륙장을 평평하게)
//  · 해 쪽 지평선 높이 지도(산 그림자, 전체 해상도·볼록 껍질 쓸기) — 해 방위 두 개, 해 고도만 바꿔 쓴다
//  · 골짜기 가림(AO) · 나무(기지·능선 착륙장 둘레) · 집(기지 둘레 마을 칸) · 밤 불빛(마을 칸 전체)
import { unpack2d } from './assets';

export interface GenIn {
  height: Float32Array; W: number; H: number; SP: number;
  lc: Uint8Array; LW: number; LH: number;            // 덮개(0 기타 1 나무 2 풀 3 밭 4 마을 5 맨땅 6 물 7 습지)
  base: { x: number; z: number; bearing: number; L: number; Wd: number };
  ridge: { x: number; z: number };
  sunAz: [number, number];                            // 지평선 지도 방위(°)
  treeSpots: { x: number; z: number; r: number; n: number }[];
  maxTrees: number;
  skipCanopy?: boolean;                               // 숲 지붕 무늬는 따로(canopyTex) — 결과에 직접 합친다
}
export interface GenOut {
  height: Float32Array; baseElev: number; ridgeElev: number;
  hor: Uint8Array[]; HW: number; HH: number;          // 지평선 높이: 0..255 → −3°..+15°
  ao: Uint8Array; AW: number; AH: number;
  trees: Float32Array;                                 // [x, y, z, 높이, 반지름, 모양(0 침엽 1 활엽), 돌림, 변화] × n
  houses: Float32Array;                                // [x, y, z, 길이, 폭, 높이, 돌림, 지붕색 번호] × n
  lights: Float32Array;                                // [x, y, z, 세기] × n
  water: Uint8Array; WW: number; WH: number;           // 물 비율(덮개 '물' 칸을 5칸 이항 거르기로 살짝 흐림) — 셰이더가 선형 보간 + 0.5 문턱으로 매끈한 물가
  lc: Uint8Array; LW: number; LH: number;             // 덮개 번호(입력 그대로 돌려줌 — 지형 셰이더용 R8)
  canopy: Uint8Array; CT: number;                      // 숲 지붕 무늬(128 m 반복, 0.25 m 화소): R 높이(÷16 m) · G,B 법선 x,z · A 나무 번호(0 = 틈)
  canMean: Float32Array; canSky: number; canRef: number; // 무늬의 평균 해 받음(지형 면 기준 해 고도 사인 0..1, 11칸)·하늘빛 평균·촬영 때(해 40°) 비율
  nrm?: Uint8Array;                                    // 지형 법선(RGBA8, W×H) — generateRaw 가 채운다
  det?: Uint8Array;                                    // 결 무늬(256², 반복)
}
/** 받은 그대로(gzip 만 푼) 자산으로 시작 — 고도 풀기·덮개·법선·결 무늬까지 일꾼에서 해 페이지(메인 스레드)가 멈추지 않게. */
export interface GenRaw extends Omit<GenIn, 'height' | 'lc'> { hRaw: ArrayBuffer; hLo: number; hStep: number; lcRaw: ArrayBuffer }

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const HOR_MIN = -3, HOR_MAX = 15;

export const DET = 256;
export function generateRaw(I: GenRaw): GenOut {
  const height = unpack2d(I.hRaw, I.W, I.H, I.hLo, I.hStep);
  const g = generate({ ...I, height, lc: new Uint8Array(I.lcRaw) });
  g.nrm = normals(g.height, I.W, I.H, I.SP);   // 헬기장 자리를 평평하게 한 뒤의 고도로
  g.det = detail();
  return g;
}

/** 법선(RGBA8, 선형 거르기) — 높이에서 바로. */
function normals(h: Float32Array, W: number, H: number, SP: number): Uint8Array {
  const nrm = new Uint8Array(W * H * 4), ny = 4 * SP * 0.5;
  for (let i = 0; i < H; i++) {
    const up = Math.max(0, i - 1) * W, dn = Math.min(H - 1, i + 1) * W, row = i * W;
    for (let j = 0; j < W; j++) {
      const nx = -(h[row + Math.min(W - 1, j + 1)] - h[row + Math.max(0, j - 1)]), nz = -(h[dn + j] - h[up + j]);
      const k = 0.5 / Math.sqrt(nx * nx + ny * ny + nz * nz), o = (row + j) * 4;
      nrm[o] = (nx * k + 0.5) * 255; nrm[o + 1] = (ny * k + 0.5) * 255; nrm[o + 2] = (nz * k + 0.5) * 255; nrm[o + 3] = 255;
    }
  }
  return nrm;
}

/** 결 텍스처(256², 반복) — 잡음 둘을 섞은 덩어리 무늬. 상자 흐림 = 가로·세로 나눠(같은 합, 13배 빠름). */
function detail(): Uint8Array {
  const DS = DET, det = new Uint8Array(DS * DS);
  let s = 7; const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const base = new Float32Array(DS * DS); for (let k = 0; k < DS * DS; k++) base[k] = r();
  const blurp = (src: Float32Array, rad: number) => {
    const tmp = new Float64Array(DS * DS), out = new Float32Array(DS * DS), n = (2 * rad + 1) * (2 * rad + 1);
    for (let y = 0; y < DS; y++) for (let x = 0; x < DS; x++) { let a = 0; for (let dx = -rad; dx <= rad; dx++) a += src[y * DS + ((x + dx + DS) % DS)]; tmp[y * DS + x] = a; }
    for (let y = 0; y < DS; y++) for (let x = 0; x < DS; x++) { let a = 0; for (let dy = -rad; dy <= rad; dy++) a += tmp[((y + dy + DS) % DS) * DS + x]; out[y * DS + x] = a / n; }
    return out;
  };
  const b1 = blurp(base, 2), b2 = blurp(base, 6);
  for (let k = 0; k < DS * DS; k++) det[k] = Math.max(0, Math.min(255, 128 + (b1[k] - 0.5) * 900 + (b2[k] - 0.5) * 1100));
  return det;
}

export function generate(I: GenIn): GenOut {
  const { W, H, SP } = I;
  const h = I.height;
  const X0 = -W * SP / 2, Z0 = -H * SP / 2;
  const at = (x: number, z: number) => {
    const fx = clamp((x - X0) / SP - 0.5, 0, W - 1.001), fz = clamp((z - Z0) / SP - 0.5, 0, H - 1.001);
    const i = fz | 0, j = fx | 0, tx = fx - j, tz = fz - i, o = i * W + j;
    return h[o] * (1 - tx) * (1 - tz) + h[o + 1] * tx * (1 - tz) + h[o + W] * (1 - tx) * tz + h[o + W + 1] * tx * tz;
  };

  // ---------- 헬기장 자리 평평하게
  const flatten = (cx: number, cz: number, bear: number, hl: number, hw: number, blend: number, elev: number) => {
    const s = Math.sin(bear), c = Math.cos(bear);
    const r = Math.hypot(hl, hw) + blend;
    const i0 = Math.max(0, Math.floor((cz - r - Z0) / SP)), i1 = Math.min(H - 1, Math.ceil((cz + r - Z0) / SP));
    const j0 = Math.max(0, Math.floor((cx - r - X0) / SP)), j1 = Math.min(W - 1, Math.ceil((cx + r - X0) / SP));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = X0 + (j + 0.5) * SP - cx, z = Z0 + (i + 0.5) * SP - cz;
      const u = x * s - z * c, v = x * c + z * s;            // 긴 축(방위 bear) · 가로 축
      const d = Math.max(Math.abs(u) - hl, Math.abs(v) - hw, 0);
      const k = clamp(1 - d / blend, 0, 1), kk = k * k * (3 - 2 * k);
      h[i * W + j] = h[i * W + j] * (1 - kk) + elev * kk;
    }
  };
  const B = I.base;
  const baseElev = at(B.x, B.z);
  flatten(B.x, B.z, B.bearing, B.L / 2 + 6, B.Wd / 2 + 6, 60, baseElev - 0.3);   // L·Wd = 울타리까지(격납고 포함)
  const ridgeElev = at(I.ridge.x, I.ridge.z);
  flatten(I.ridge.x, I.ridge.z, 0, 14, 14, 26, ridgeElev - 0.4);

  // ---------- 지평선 높이(해 쪽) — 전체 해상도(27.5 m), 해 방향 평행선마다 볼록 껍질 쓸기(정확, 점 하나에 거의 상수 시간)
  //  해 쪽 끝에서 거꾸로 걸으며 '지나온(해 쪽) 땅'의 위 볼록 껍질을 쌓는다 — 새 점에서 본 최대 올려본 각 = 껍질 접선.
  //  지구 곡률·굴절(R' = R/0.87): h' = h − t²/2R' 로 껍질을 만들고 기울기에 t/R' 를 더하면 곡률을 넣은 각과 같다.
  const HW = W, HH = H;
  const invR2 = 0.87 / 12742000;                     // 1/(2R')
  const hor = I.sunAz.map((azDeg) => {
    const az = (azDeg * Math.PI) / 180, dx = Math.sin(az), dz = -Math.cos(az);   // 해 쪽(북 0 → 동 90, z 남쪽 +)
    const px = -dz, pz = dx;                                                        // 가로(평행선 사이)
    let tmin = 1e18, tmax = -1e18, umin = 1e18, umax = -1e18;
    for (const x of [X0 + 0.5 * SP, X0 + (W - 0.5) * SP]) for (const z of [Z0 + 0.5 * SP, Z0 + (H - 0.5) * SP]) {
      const t = x * dx + z * dz, u = x * px + z * pz;
      tmin = Math.min(tmin, t); tmax = Math.max(tmax, t); umin = Math.min(umin, u); umax = Math.max(umax, u);
    }
    const Nt = Math.ceil((tmax - tmin) / SP) + 2, Nu = Math.ceil((umax - umin) / SP) + 2;
    const Hr = new Float32Array(Nt * Nu).fill(HOR_MIN);
    const st = new Float64Array(Nt), sh = new Float64Array(Nt);
    for (let iu = 0; iu < Nu; iu++) {
      const u = umin + iu * SP;
      let n = 0;
      for (let jt = Nt - 1; jt >= 0; jt--) {
        const t = tmin + jt * SP;
        const fx = (t * dx + u * px - X0) / SP - 0.5, fz = (t * dz + u * pz - Z0) / SP - 0.5;
        if (fx < 0 || fz < 0 || fx > W - 1.001 || fz > H - 1.001) { n = 0; continue; }   // 구역 밖(밖 땅은 모른다)
        const i0 = fz | 0, j0 = fx | 0, tx = fx - j0, tz = fz - i0, o = i0 * W + j0;
        const hh = h[o] * (1 - tx) * (1 - tz) + h[o + 1] * tx * (1 - tz) + h[o + W] * (1 - tx) * tz + h[o + W + 1] * tx * tz;
        const curv = t * t * invR2;
        const hp = hh - curv, hq = hp + 1.5;            // 껍질 점 = 땅, 보는 점 = 땅 위 1.5 m(격자 계단 자국 막기)
        // 껍질 유지: 새 땅 점에서 볼 때 맨 위 점이 그 다음 점보다 낮게 보이면 껍질 밖
        while (n >= 2 && (sh[n - 1] - hp) / (st[n - 1] - t) <= (sh[n - 2] - hp) / (st[n - 2] - t)) n--;
        if (n >= 1) {
          // 보는 점(조금 위)의 접선 = 맨 위에서 기울기가 커지는 동안 더 먼 껍질 점으로
          let k = n - 1, s = (sh[k] - hq) / (st[k] - t);
          while (k > 0) { const s2 = (sh[k - 1] - hq) / (st[k - 1] - t); if (s2 > s) { s = s2; k--; } else break; }
          Hr[iu * Nt + jt] = Math.atan(s + 2 * t * invR2) * 57.29578;
        }
        st[n] = t; sh[n] = hp; n++;
      }
    }
    // 평행선 격자 → 지형 격자(쌍선형)
    const out = new Uint8Array(HW * HH);
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const x = X0 + (j + 0.5) * SP, z = Z0 + (i + 0.5) * SP;
      const ft = (x * dx + z * dz - tmin) / SP, fu = (x * px + z * pz - umin) / SP;
      const jt = Math.min(Nt - 2, Math.max(0, Math.floor(ft))), iu = Math.min(Nu - 2, Math.max(0, Math.floor(fu)));
      const a = ft - jt, b = fu - iu, o = iu * Nt + jt;
      const v = (Hr[o] * (1 - a) + Hr[o + 1] * a) * (1 - b) + (Hr[o + Nt] * (1 - a) + Hr[o + Nt + 1] * a) * b;
      out[i * W + j] = clamp(Math.round(((v - HOR_MIN) / (HOR_MAX - HOR_MIN)) * 255), 0, 255);
    }
    return out;
  });

  // ---------- 골짜기 가림(AO): 주변 평균보다 낮을수록 어둡게(1/2 해상도)
  const AW = W >> 1, AH = H >> 1;
  const hh2 = new Float32Array(AW * AH);
  for (let i = 0; i < AH; i++) for (let j = 0; j < AW; j++) hh2[i * AW + j] = 0.25 * (h[(2 * i) * W + 2 * j] + h[(2 * i) * W + 2 * j + 1] + h[(2 * i + 1) * W + 2 * j] + h[(2 * i + 1) * W + 2 * j + 1]);
  const blur = (src: Float32Array, rad: number) => {
    const tmp = new Float32Array(src.length), dst = new Float32Array(src.length);
    for (let i = 0; i < AH; i++) { let s = 0; const row = i * AW; for (let j = -rad; j <= rad; j++) s += src[row + clamp(j, 0, AW - 1)]; for (let j = 0; j < AW; j++) { tmp[row + j] = s / (2 * rad + 1); s += src[row + clamp(j + rad + 1, 0, AW - 1)] - src[row + clamp(j - rad, 0, AW - 1)]; } }
    for (let j = 0; j < AW; j++) { let s = 0; for (let i = -rad; i <= rad; i++) s += tmp[clamp(i, 0, AH - 1) * AW + j]; for (let i = 0; i < AH; i++) { dst[i * AW + j] = s / (2 * rad + 1); s += tmp[clamp(i + rad + 1, 0, AH - 1) * AW + j] - tmp[clamp(i - rad, 0, AH - 1) * AW + j]; } }
    return dst;
  };
  const b1 = blur(hh2, 6), b2 = blur(hh2, 20);
  const ao = new Uint8Array(AW * AH);
  for (let k = 0; k < AW * AH; k++) {
    const v = 1 + (hh2[k] - b1[k]) / 140 + (hh2[k] - b2[k]) / 520;
    ao[k] = clamp(Math.round(clamp(v, 0.45, 1.12) / 1.12 * 255), 0, 255);
  }

  // ---------- 덮개 조회
  const LX = I.LW / (W * SP), LZ = I.LH / (H * SP);
  const lcAt = (x: number, z: number) => {
    const j = Math.floor((x - X0) * LX), i = Math.floor((z - Z0) * LZ);
    if (j < 0 || i < 0 || j >= I.LW || i >= I.LH) return 0;
    return I.lc[i * I.LW + j];
  };
  const slope = (x: number, z: number) => { const e = 6; return Math.hypot(at(x + e, z) - at(x - e, z), at(x, z + e) - at(x, z - e)) / (2 * e); };
  const onPad = (x: number, z: number, margin: number) => {
    const s = Math.sin(B.bearing), c = Math.cos(B.bearing);
    const dx = x - B.x, dz = z - B.z, u = dx * s - dz * c, v = dx * c + dz * s;
    if (Math.abs(u) < B.L / 2 + 10 + margin && Math.abs(v) < B.Wd / 2 + 10 + margin) return true;
    return Math.hypot(x - I.ridge.x, z - I.ridge.z) < 18 + margin;
  };

  // ---------- 나무
  const R = rng(4242);
  const trees: number[] = [];
  for (const sp of I.treeSpots) {
    let placed = 0, tries = 0;
    while (placed < sp.n && tries < sp.n * 6 && trees.length / 8 < I.maxTrees) {
      tries++;
      const ang = R() * Math.PI * 2, rr = sp.r * Math.sqrt(R());
      const x = sp.x + Math.cos(ang) * rr, z = sp.z + Math.sin(ang) * rr;
      const c = lcAt(x, z);
      if (c !== 1 && !(c === 2 && R() < 0.25)) continue;   // 숲·관목만(밭·마을·물 빼고)
      if (onPad(x, z, 45)) continue;                          // 헬기장 울타리 밖 45 m 까지는 비운다(실제 헬기장 장애물 제한면)
      const sl = slope(x, z);
      if (sl > 1.1) continue;
      const y = at(x, z);
      const conifer = R() < (y > 900 ? 0.55 : 0.38) ? 0 : 1;
      const ht = conifer ? 9 + R() * 9 : 11 + R() * 10;
      trees.push(x, y - 0.5, z, ht, conifer ? ht * (0.2 + R() * 0.06) : ht * (0.3 + R() * 0.12), conifer, R() * Math.PI * 2, R());
      placed++;
    }
  }

  // ---------- 집(기지 둘레 4 km, 마을 칸) — 한국 시골집: 낮은 박공지붕, 색 강판 지붕(파랑·초록·주황·회색)
  const houses: number[] = [];
  const Rh = rng(77);
  for (let k = 0; k < 6000 && houses.length / 8 < 900; k++) {
    const ang = Rh() * Math.PI * 2, rr = 4200 * Math.sqrt(Rh());
    const x = B.x + Math.cos(ang) * rr, z = B.z + Math.sin(ang) * rr;
    if (lcAt(x, z) !== 4 || onPad(x, z, 20) || slope(x, z) > 0.25) continue;
    const y = at(x, z);
    const big = Rh() < 0.12;
    houses.push(x, y, z, big ? 18 + Rh() * 16 : 9 + Rh() * 6, big ? 10 + Rh() * 8 : 6 + Rh() * 3, big ? 6 + Rh() * 5 : 3.2 + Rh() * 1.6, Rh() * Math.PI, Math.floor(Rh() * 5));
  }

  // ---------- 밤 불빛(구역 전체 마을 칸) — 덮개 칸마다 확률
  const lights: number[] = [];
  const Rl = rng(909);
  const step = 3;
  for (let i = 0; i < I.LH; i += step) for (let j = 0; j < I.LW; j += step) {
    if (I.lc[i * I.LW + j] !== 4) continue;
    if (Rl() > 0.55) continue;
    const x = X0 + (j + Rl() * step) / LX, z = Z0 + (i + Rl() * step) / LZ;
    lights.push(x, at(x, z) + 4, z, 0.4 + Rl() * 0.6);
  }


  const C = I.skipCanopy ? null : canopyTex();   // 입력 없는 무늬 — 재생기는 대기 표와 함께 미리 만든다(skipCanopy)

  // ---------- 물가: 덮개 칸(13.75 m)의 계단이 화면에서 톱니로 보이지 않게 — 물 칸 비율을 [1 4 6 4 1] 로 가로·세로 거른다
  //  0 이 아닌 칸은 물 칸에서 ±2칸 안뿐(물은 전체의 0.4%) — 그 칸만 정수로(가로 합 0..16, 세로 합 0..256 → ×255/256 반올림 = 소수로 하던 값과 같음)
  const LW = I.LW, LH = I.LH, K = [1, 4, 6, 4, 1], NL = LW * LH;
  const wtmp = new Uint8Array(NL), water = new Uint8Array(NL), wet: number[] = [];
  for (let o = 0; o < NL; o++) {
    if (I.lc[o] !== 6) continue;
    const i = (o / LW) | 0, c = o - i * LW, row = i * LW;
    for (let j = Math.max(0, c - 2), j1 = Math.min(LW - 1, c + 2); j <= j1; j++) {
      if (wtmp[row + j]) continue;   // 이미 계산(이 범위의 값은 늘 1 이상)
      let s = 0; for (let k = -2; k <= 2; k++) { const jj = j + k < 0 ? 0 : j + k >= LW ? LW - 1 : j + k; if (I.lc[row + jj] === 6) s += K[k + 2]; }
      wtmp[row + j] = s; wet.push(row + j);
    }
  }
  for (const p of wet) {
    const r = (p / LW) | 0, j = p - r * LW;
    for (let i = Math.max(0, r - 2), i1 = Math.min(LH - 1, r + 2); i <= i1; i++) {
      if (water[i * LW + j]) continue;
      let s = 0; for (let k = -2; k <= 2; k++) { const ii = i + k < 0 ? 0 : i + k >= LH ? LH - 1 : i + k; s += K[k + 2] * wtmp[ii * LW + j]; }
      water[i * LW + j] = Math.round((s / 256) * 255);
    }
  }

  return { height: h, baseElev, ridgeElev, hor, HW, HH, ao, AW, AH, trees: new Float32Array(trees), houses: new Float32Array(houses), lights: new Float32Array(lights), water, WW: LW, WH: LH, lc: I.lc, LW, LH, ...C } as GenOut;
}

/** 숲 지붕 무늬: 128 m 반복 칸(512², 0.25 m) — 입력 없음(씨앗 고정). */
export function canopyTex() {
  // 숲 지붕 무늬: 128 m 반복 칸(512², 0.25 m) — 큰 나무(7.5 m 격자)·작은 나무(4 m 격자, 듬성), 수관 = 큰 둥근 지붕 + 가지 덩이 5개(울퉁불퉁)
  //  셰이더는 이 높이·법선으로 수관마다 해 받는 면·옆 나무 그늘(해 쪽 3 m 앞 높이)·틈을 그리고, 화소가 수관보다 커지면 아래 평균표로 바꾼다.
  const CT = 512, CM = 128, CS = CM / CT;
  const ch = new Float32Array(CT * CT), cid = new Uint8Array(CT * CT);
  const Rc = rng(31);
  const dome = (x: number, z: number, R: number, top: number, depth: number, id: number) => {
    const r2 = R * R, i0 = Math.floor((z - R) / CS), i1 = Math.ceil((z + R) / CS), j0 = Math.floor((x - R) / CS), j1 = Math.ceil((x + R) / CS);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const px = (j + 0.5) * CS - x, pz = (i + 0.5) * CS - z, d2 = px * px + pz * pz;
      if (d2 >= r2) continue;
      const hg = top - (depth * d2) / r2, o = (((i % CT) + CT) % CT) * CT + (((j % CT) + CT) % CT);
      if (hg > ch[o]) { ch[o] = hg; cid[o] = id; }
    }
  };
  for (const [cell, r0, r1, t0, t1, keep] of [[7.5, 3.5, 5.3, 9, 14, 1], [4.0, 1.9, 3.0, 5, 9, 0.7]]) {
    const n = Math.round(CM / cell), step_ = CM / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (Rc() > keep) continue;
      const x = (j + 0.1 + 0.8 * Rc()) * step_, z = (i + 0.1 + 0.8 * Rc()) * step_;
      const R = r0 + (r1 - r0) * Rc(), top = t0 + (t1 - t0) * Rc(), id = 1 + Math.floor(Rc() * 254);
      dome(x, z, R * 0.92, top - 0.25 * R, 0.85 * R, id);
      for (let k = 0; k < 5; k++) { const a = Rc() * Math.PI * 2, d = Math.sqrt(Rc()) * 0.5 * R; dome(x + Math.cos(a) * d, z + Math.sin(a) * d, (0.4 + 0.15 * Rc()) * R, top - 0.12 * R * Rc() - (d / R) * 0.3 * R, 0.35 * R, id); }
    }
  }
  const canopy = new Uint8Array(CT * CT * 4);
  const cnx = new Float32Array(CT * CT), cnz = new Float32Array(CT * CT);
  for (let i = 0; i < CT; i++) for (let j = 0; j < CT; j++) {
    const o = i * CT + j;
    const hx = ch[i * CT + ((j + 1) % CT)] - ch[i * CT + ((j + CT - 1) % CT)], hz = ch[((i + 1) % CT) * CT + j] - ch[((i + CT - 1) % CT) * CT + j];
    let nx = -hx / (2 * CS), nz = -hz / (2 * CS); const l = Math.hypot(nx, 1, nz); nx /= l; nz /= l;
    cnx[o] = nx; cnz[o] = nz;
    canopy[o * 4] = clamp(Math.round((ch[o] / 16) * 255), 0, 255); canopy[o * 4 + 1] = clamp(Math.round(nx * 127.5 + 127.5), 0, 255);
    canopy[o * 4 + 2] = clamp(Math.round(nz * 127.5 + 127.5), 0, 255); canopy[o * 4 + 3] = cid[o];
  }
  // 평균표 — 셰이더와 같은 식(지형 면 기준 해 고도 사인 s, 방위 8개 평균, 화소 둘에 하나)
  const canMean = new Float32Array(11);
  const shadeAt = (o: number, i: number, j: number, Lx: number, Ly: number, Lz: number) => {
    const ny = Math.sqrt(Math.max(0, 1 - cnx[o] * cnx[o] - cnz[o] * cnz[o]));
    const lit = Math.max(0, cnx[o] * Lx + ny * Ly + cnz[o] * Lz);
    const hl = Math.hypot(Lx, Lz) || 1, sx = Math.round((Lx / hl) * 3 / CS), sz = Math.round((Lz / hl) * 3 / CS);
    const h2 = ch[(((i + sz) % CT + CT) % CT) * CT + (((j + sx) % CT + CT) % CT)];
    const tanE = Ly / Math.max(Math.sqrt(Math.max(1 - Ly * Ly, 0)), 1e-3);
    const t = clamp((ch[o] + 3 * tanE - h2 + 0.5) / 1.0, 0, 1);
    return lit * t * t * (3 - 2 * t);
  };
  for (let k = 0; k <= 10; k++) {
    const sL = k / 10, cE = Math.sqrt(1 - sL * sL);
    let acc = 0, n = 0;
    for (let a = 0; a < 8; a++) {
      const az = (a / 8) * Math.PI * 2 + 0.2, Lx = cE * Math.sin(az), Lz = cE * Math.cos(az);
      for (let i = 0; i < CT; i += 2) for (let j = 0; j < CT; j += 2) { acc += shadeAt(i * CT + j, i, j, Lx, sL, Lz); n++; }
    }
    canMean[k] = acc / n;
  }
  let skyAcc = 0; for (let o = 0; o < CT * CT; o++) skyAcc += 0.45 + 0.55 * Math.min(1, ch[o] / 12);
  const canSky = skyAcc / (CT * CT);
  const s40 = Math.sin((40 * Math.PI) / 180), f40 = s40 * 10, k40 = Math.floor(f40);
  const canRef = (canMean[k40] + (canMean[k40 + 1] - canMean[k40]) * (f40 - k40)) / s40;   // 위성 촬영 때(해 약 40°) 숲 밝기 ÷ 평평한 면
  return { canopy, CT, canMean, canSky, canRef };
}
