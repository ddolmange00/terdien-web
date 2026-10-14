// 녹조 장면 절차 생성 — 지형·판정 격자·그림자·숲·구역·날짜 지도. 모두 시드 고정(시연 데이터).
// 계산이 1초 안팎이라 일꾼 스레드(gen.worker.ts)에서 돌려 페이지가 멈추지 않게 한다. three.js 를 쓰지 않는다.
// 원본 = 기존 홈페이지 녹조 장면(git HEAD src/scenes/algae.ts)의 지형·물줄기·녹조 분포 그대로.

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function hash2(i: number, j: number) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
export function vnoise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
export function fbm(x: number, z: number, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { s += a * vnoise(x * f + k * 17.3, z * f - k * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; }
function ridged(x: number, z: number, o = 5) { let s = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { const r = 1 - Math.abs(2 * vnoise(x * f + k * 31.7, z * f + k * 7.9) - 1); s += a * r * r; n += a; a *= 0.5; f *= 2.1; } return s / n; }

// 물줄기(골짜기 중심선): [x, z, 반폭]. 동쪽 끝이 댐, 서쪽이 상류. 지류 넷.
const CHANNELS: [number, number, number][][] = [
  [[210, 22, 5], [170, 18, 6], [130, 12, 9], [104, 10, 13], [80, 6, 17], [55, -2, 19], [30, 2, 18], [5, 8, 17], [-20, 2, 16], [-45, -6, 15], [-70, -4, 13], [-95, -2, 11], [-118, -6, 7], [-150, -10, 3], [-200, -14, 2]],
  [[48, -1, 14], [40, -20, 16], [30, -40, 18], [20, -62, 18], [8, -90, 17], [-6, -125, 16], [-20, -165, 14], [-34, -210, 12], [-46, -260, 9], [-56, -310, 6]],   // 북북서로 길게 뻗은 물길(영상 첫 장면: 해 쪽으로 멀어지는 저수지)
  [[-12, 5, 9], [-22, 22, 8.5], [-30, 40, 6.5], [-38, 56, 4], [-44, 72, 2]],
  [[-62, -5, 8], [-72, -24, 7], [-84, -40, 5.5], [-96, -56, 3]],
  [[76, 8, 7], [81, 21, 5], [86, 32, 2.5]],
  [[72, 10, 22], [46, -2, 40], [32, -22, 34], [28, -38, 22]],   // 넓은 호수(본류·북쪽 물길이 만나는 곳)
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
export const DAM = { cx: 163, cz: 10, R: 60, th: 0.5, top: 3, bot: -28 };
export const damX = (z: number) => { const dz = clamp(z - DAM.cz, -DAM.R * Math.sin(DAM.th), DAM.R * Math.sin(DAM.th)); return DAM.cx - Math.sqrt(DAM.R * DAM.R - dz * dz); };
let lastV = 0;
export function H(x: number, z: number) {
  let v = chanV(x, z);
  v += (fbm(x * 0.035 + 11, z * 0.035 - 4, 3) - 0.5) * 0.6;
  lastV = v;
  const inner = -6.5 * (1 - sm(0.12, 1.04, v));
  const ridge = 0.6 * ridged(x * 0.0105 + 3.1, z * 0.0105 - 1.7, 4) + 0.4 * fbm(x * 0.009 - 2.3, z * 0.009 + 5.1, 4);
  const n2 = fbm(x * 0.02 - 7, z * 0.02 + 3, 3);
  const outer = (10 + 50 * ridge) * sm(1.0, 4.6, v) * (0.5 + 0.5 * n2) + 2.2 * clamp(v - 1, 0, 2.4);
  let h = inner + outer + (fbm(x * 0.12, z * 0.12, 2) - 0.5) * 1.1 * sm(0.95, 1.5, v);
  if (x > 100) h -= 24 * sm(100, 108, x) * (1 - sm(1.25, 2.3, v));   // 댐 아래 하류 골짜기
  return h;
}

// 측량 범위(사진·판정 격자) = x ±120, z ±66
export const BX = 120, BZ = 66;
export const CW = 512, CHH = 282;
// 영상용 그림자·가림 격자: 저수지 밖 먼 산까지(x ±300, z ±320, 1.25 칸)
export const EXX = 300, EXZ = 320, ER = 1.25;
export const EW = Math.round((2 * EXX) / ER), EH = Math.round((2 * EXZ) / ER);
// 지형 격자 칸 수(가운데 촘촘, 바깥 성김) — 화면 쪽 PlaneGeometry(2, 2, TGX, TGZ) 와 같은 순서
export const TGX = 340, TGZ = 260, TRX = 420, TRZ = 330;
export const warp = (t: number) => 0.5 * t + 0.5 * t * t * t;
// 해: 영상 = 북북서 낮은 아침 해(카메라가 북쪽을 보면 역광 안개 — 승인된 스타일 프레임) · 사진 = 위에서 찍은 정사영상용 높은 해
const nrm = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l] as [number, number, number]; };
export const SUN_FILM = nrm(-0.255, 0.165, -0.953);
export const SUN_PHOTO = nrm(0.78, 0.44, 0.45);
export const MINI_W = 192, MINI_H = Math.round((192 * BZ) / BX);

// 녹조가 짙은 곳(시연): x, z, 반경, 세기, 구역 이름
export const HOT: [number, number, number, number, string][] = [
  [26, -46, 13, 0.95, '북쪽 물길'], [-98, -4, 17, 0.88, '상류 본류'], [-31, 40, 12, 0.84, '남쪽 지류'],
  [-84, -38, 10, 0.74, '북서 지류'], [82, 22, 7, 0.7, '댐 앞 우안'], [40, -4, 28, 0.6, '호수 가운데'],
];
function density(x: number, z: number, v: number) {
  let d = 0.06 + 0.22 * fbm(x * 0.03 + z * 0.008, z * 0.07, 4);
  for (const [hx, hz, r, a] of HOT) { const dx = x - hx, dz = z - hz; d += a * Math.exp(-(dx * dx + dz * dz) / (r * r)); }
  d += 0.26 * sm(0.62, 1.0, v);
  const st = fbm(x * 0.022 + z * 0.006, z * 0.06 - x * 0.004, 4);
  return clamp(d * (0.6 + 0.8 * st), 0, 1);
}

// 16비트 실수(반정밀도) — 판정 격자를 HalfFloat 텍스처로 올린다(선형 보간이 모든 WebGL2 에서 된다)
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function toHalf(v: number) {
  f32[0] = v; const x = u32[0];
  const s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff;
  if (e <= 0) return s;
  if (e >= 31) return s | 0x7c00;
  return s | (e << 10) | ((m + 0x1000) >>> 13);
}

export type Zone = { name: string; x: number; z: number; area: number; mean: number; score: number; rank: number; level: number; pts: [number, number][] };
export interface Gen {
  terrain: Float32Array;          // (TGX+1)(TGZ+1) × xyz
  cls: Uint16Array;               // CW × CHH × RGBA(half): R 물, G 녹조 짙기, B 그림자(사진 해), A 높이
  film: Uint8Array;               // EW × EH × RG: R 그림자(영상 해, 1 = 빛), G 가림(1 = 트임)
  hgrid: Float32Array;            // EW × EH 높이(카메라가 산에 박히지 않게)
  hhalf: Uint16Array;             // 같은 높이(반정밀도) — 셰이더 법선용
  trees: Float32Array;            // n × 5: x, y, z, 가로 크기, 세로 크기
  tcol: Float32Array;             // n × 3
  zones: Zone[]; ranked: number[]; maxArea: number;
  scum: [number, number][];
  minis: Uint8ClampedArray[];     // 8 × MINI_W × MINI_H × RGBA
}

export function generate(maxTrees = 52000): Gen {
  // ---- 판정 격자(측량 범위) ----
  const gx = (i: number) => -BX + ((i + 0.5) / CW) * 2 * BX, gz = (j: number) => BZ - ((j + 0.5) / CHH) * 2 * BZ;
  const N = CW * CHH;
  const gh = new Float32Array(N), gv = new Float32Array(N), gw = new Float32Array(N), gd = new Float32Array(N), gs = new Float32Array(N);
  for (let j = 0; j < CHH; j++) for (let i = 0; i < CW; i++) {
    const x = gx(i), z = gz(j), h = H(x, z), id = j * CW + i;
    gh[id] = h; gv[id] = lastV; gw[id] = x > damX(z) - 0.6 ? 0 : sm(0.25, -0.25, h);   // 댐·하류는 물 아님
    gd[id] = gw[id] > 0.5 ? density(x, z, lastV) : 0;
  }
  const hAt = (x: number, z: number) => {
    const i = Math.round(((x + BX) / (2 * BX)) * CW - 0.5), j = Math.round(((BZ - z) / (2 * BZ)) * CHH - 0.5);
    return i >= 0 && i < CW && j >= 0 && j < CHH ? gh[j * CW + i] : H(x, z);
  };
  { // 사진 해 방향 그림자(판정의 '그림자' 칸)
    const [sx0, sy0, sz0] = SUN_PHOTO, hl = Math.hypot(sx0, sz0), sx = sx0 / hl, sz = -sz0 / hl, rise = sy0 / hl;
    for (let j = 0; j < CHH; j++) for (let i = 0; i < CW; i++) {
      const id = j * CW + i, x = gx(i), z = gz(j), h0 = Math.max(gh[id], 0);
      let s = 0;
      for (let k = 1; k <= 34; k++) { const d = k * 1.4; if (hAt(x + sx * d, z - sz * d) > h0 + d * rise + 0.3) { s = 1; break; } }
      gs[id] = s;
    }
  }
  const cls = new Uint16Array(N * 4);
  for (let id = 0; id < N; id++) { cls[id * 4] = toHalf(gw[id]); cls[id * 4 + 1] = toHalf(gd[id]); cls[id * 4 + 2] = toHalf(gs[id]); cls[id * 4 + 3] = toHalf(gh[id]); }

  // ---- 구역: 짙은 칸을 가장 가까운 핫스팟에 묶어 면적 × 짙기로 순위 ----
  const zones: Zone[] = HOT.slice(0, 5).map(([, , , , name]) => ({ name, x: 0, z: 0, area: 0, mean: 0, score: 0, rank: 0, level: 1, pts: [] }));
  const R1 = rng(77);
  for (let j = 0; j < CHH; j++) for (let i = 0; i < CW; i++) {
    const id = j * CW + i; if (gd[id] < 0.62) continue;
    const x = gx(i), z = gz(j); let best = -1, bd = 2.3;
    HOT.slice(0, 5).forEach(([hx, hz, r], n) => { const d = Math.hypot(x - hx, z - hz) / r; if (d < bd) { bd = d; best = n; } });
    if (best < 0) continue;
    const zo = zones[best]; zo.area++; zo.mean += gd[id]; zo.x += x; zo.z += z;
    if (R1() < 0.06) zo.pts.push([x, z]);
  }
  zones.forEach((zo) => { if (zo.area) { zo.mean /= zo.area; zo.x /= zo.area; zo.z /= zo.area; } zo.score = zo.area * zo.mean; zo.pts = zo.pts.slice(0, 70); });
  const order = zones.map((_, n) => n).sort((a, b) => zones[b].score - zones[a].score);
  order.forEach((n, r) => { zones[n].rank = r + 1; zones[n].level = [3, 3, 2, 2, 1][r]; });
  const maxArea = zones[order[0]].area;
  // 스컴(물가 덩어리): 물가의 가장 짙은 칸 4곳
  const scum: [number, number][] = [];
  {
    const cand: [number, number, number][] = [];
    for (let j = 2; j < CHH - 2; j += 2) for (let i = 2; i < CW - 2; i += 2) { const id = j * CW + i; if (gw[id] > 0.5 && gv[id] > 0.82 && gv[id] < 1.0 && gd[id] > 0.8) cand.push([gd[id], gx(i), gz(j)]); }
    cand.sort((a, b) => b[0] - a[0]);
    for (const [, x, z] of cand) { if (scum.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 30)) scum.push([x, z]); if (scum.length >= 4) break; }
  }

  // ---- 넓은 높이 격자 → 영상 해 그림자(부드러운 가장자리) + 골짜기 가림 ----
  const EN = EW * EH, hg = new Float32Array(EN);
  const ex = (i: number) => -EXX + (i + 0.5) * ER, ez = (j: number) => -EXZ + (j + 0.5) * ER;
  for (let j = 0; j < EH; j++) for (let i = 0; i < EW; i++) hg[j * EW + i] = H(ex(i), ez(j));
  const hBil = (x: number, z: number) => {
    const fx = clamp((x + EXX) / ER - 0.5, 0, EW - 1.001), fz = clamp((z + EXZ) / ER - 0.5, 0, EH - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * EW + i;
    return (hg[o] * (1 - u) + hg[o + 1] * u) * (1 - v) + (hg[o + EW] * (1 - u) + hg[o + EW + 1] * u) * v;
  };
  const film = new Uint8Array(EN * 2);
  {
    const [sx0, sy0, sz0] = SUN_FILM, hl = Math.hypot(sx0, sz0), sx = sx0 / hl, sz = sz0 / hl, rise = sy0 / hl;
    const pen = 0.035;   // 그림자 가장자리 폭(기울기)
    for (let j = 0; j < EH; j++) for (let i = 0; i < EW; i++) {
      const id = j * EW + i, x = ex(i), z = ez(j), h0 = Math.max(hg[id], 0) + 0.25;
      let mx = -1;
      for (let k = 1; k <= 200; k++) {
        const d = k * 1.3, px = x + sx * d, pz = z + sz * d;
        if (px < -EXX || px > EXX || pz < -EXZ || pz > EXZ) break;
        const s = (hBil(px, pz) - h0) / d; if (s > mx) { mx = s; if (mx > rise + pen) break; }
      }
      film[id * 2] = Math.round(255 * (1 - sm(rise - pen, rise + pen, mx)));
    }
    // 가림: 둘레 평균보다 낮은 곳(골짜기·물가)일수록 어둡게
    const tmp = new Float32Array(EN), blur = new Float32Array(EN), R = 6;
    for (let j = 0; j < EH; j++) { let s = 0; for (let i = -R; i <= R; i++) s += hg[j * EW + clamp(i, 0, EW - 1)]; for (let i = 0; i < EW; i++) { tmp[j * EW + i] = s / (2 * R + 1); s += hg[j * EW + Math.min(EW - 1, i + R + 1)] - hg[j * EW + Math.max(0, i - R)]; } }
    for (let i = 0; i < EW; i++) { let s = 0; for (let j = -R; j <= R; j++) s += tmp[clamp(j, 0, EH - 1) * EW + i]; for (let j = 0; j < EH; j++) { blur[j * EW + i] = s / (2 * R + 1); s += tmp[Math.min(EH - 1, j + R + 1) * EW + i] - tmp[Math.max(0, j - R) * EW + i]; } }
    for (let id = 0; id < EN; id++) film[id * 2 + 1] = Math.round(255 * clamp(1 - Math.max(0, blur[id] - Math.max(hg[id], 0)) * 0.06, 0.45, 1));
  }

  // ---- 지형 정점(가운데 촘촘) ----
  const terrain = new Float32Array((TGX + 1) * (TGZ + 1) * 3);
  for (let iy = 0, n = 0; iy <= TGZ; iy++) for (let ix = 0; ix <= TGX; ix++, n += 3) {
    const x = TRX * warp(-1 + (2 * ix) / TGX), z = TRZ * warp(-1 + (2 * iy) / TGZ);
    terrain[n] = x; terrain[n + 1] = H(x, z); terrain[n + 2] = z;
  }

  // ---- 숲(둥근 활엽수): 물가 위 완만한 비탈, 숲 노이즈가 높은 곳. 순서를 섞어 두어 앞에서부터 잘라 써도 고르게 줄어든다 ----
  const trees = new Float32Array(maxTrees * 5), tcol = new Float32Array(maxTrees * 3);
  let nt = 0;
  {
    const R2 = rng(4242);
    for (let n = 0; n < 700000 && nt < maxTrees; n++) {
      const x = -230 + R2() * 460, z = -300 + R2() * 440;
      const edge = Math.min(230 - Math.abs(x), z < 0 ? 300 + z : 140 - z);
      if (R2() > sm(0, 40, edge)) continue;   // 숲 끝이 줄로 보이지 않게 가장자리는 성기게
      const h = hBil(x, z);
      if (h < 0.7 || h > 64) continue;
      const sl = Math.abs(hBil(x + 1, z) - h) + Math.abs(hBil(x, z + 1) - h);
      if (sl > 3.4 || fbm(x * 0.05 + 40, z * 0.05, 3) < 0.24 + R2() * 0.12) continue;
      const k = 0.8 + R2() * 0.75;
      trees.set([x, h - 0.35, z, k, k * (0.75 + R2() * 0.45)], nt * 5);
      const t = R2(), t2 = R2(), dry = R2() < 0.08 ? 1 : 0;   // 드문드문 밝은 잎(낙엽송·바랜 잎)
      tcol.set([0.07 + t * 0.06 + t2 * 0.03 + dry * 0.08, 0.13 + t * 0.09 + dry * 0.06, 0.08 + t * 0.04], nt * 3);
      nt++;
    }
  }

  // ---- 날짜별 지도(지난 7일 + 오늘, 시연) ----
  const minis: Uint8ClampedArray[] = [];
  for (let d = 0; d < 8; d++) {
    const px = new Uint8ClampedArray(MINI_W * MINI_H * 4), f = 0.55 + d * 0.065, off = d === 7 ? 0 : d * 13.7;
    for (let j = 0; j < MINI_H; j++) for (let i = 0; i < MINI_W; i++) {
      const gi = Math.floor((i / MINI_W) * CW), gj = CHH - 1 - Math.floor((j / MINI_H) * CHH), id = gj * CW + gi, o = (j * MINI_W + i) * 4;
      let r = 13, g = 18, b = 24;
      if (gw[id] > 0.5) {
        r = 18; g = 32; b = 44;
        const dd = clamp(gd[id] * f + (d === 7 ? 0 : (vnoise(i * 0.06 + off, j * 0.06) - 0.5) * 0.3), 0, 1);
        if (dd > 0.42) { const t = sm(0.42, 0.9, dd); const cr = t < 0.5 ? [62 + 170 * t * 2, 178 - 20 * t * 2, 115 - 60 * t * 2] : [232 - 5 * (t - 0.5) * 2, 158 - 90 * (t - 0.5) * 2, 55]; r = cr[0]; g = cr[1]; b = cr[2]; }
      } else { const sh = clamp((gh[id] - (gh[id - 1] ?? gh[id])) * 0.4, -1, 1); r += sh * 6; g += sh * 7; b += sh * 8; }
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
    }
    minis.push(px);
  }

  const hhalf = new Uint16Array(EN); for (let i = 0; i < EN; i++) hhalf[i] = toHalf(hg[i]);
  return { terrain, cls, film, hgrid: hg, hhalf, trees: trees.slice(0, nt * 5), tcol: tcol.slice(0, nt * 3), zones, ranked: order, maxArea, scum, minis };
}
