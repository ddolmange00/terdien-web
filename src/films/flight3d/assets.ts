// 비행 장면 자산 받기·풀기 — 지형(실측 고도·위성 색·덮개), 경로·시각표, 헬기·헬기장 glTF.
// 고도 파일 = gzip([첫 행 int16][첫 열 int16][2차원 차분 int8]) — tools/flight3d/make_terrain.py pack2d 의 역. 덮개 = gzip(번호 0..7 바이트, 행 0 = 북쪽).
export const BASE_URL: string = (globalThis as { __flightBase?: string }).__flightBase ?? '/films/flight3d/';   // 영상 렌더 쪽(file://)은 앞에서 바꾼다

export interface TerrainMeta {
  center: [number, number]; size: [number, number]; spacing: number; h_lo: number; h_step: number;
  tex: [number, number]; far: { size: [number, number]; spacing: number; h_step: number };
  lc?: { size?: [number, number] };
}
export interface RouteData {
  date: string; weekday: string; times: Record<string, number>; length_m: number;
  waypoints: { name: string; x: number; z: number; kind: string; i: number; elev: number }[];
  peak: { name: string; x: number; z: number; elev: number };
  path: { x: number[]; z: number[]; alt: number[]; ground: number[]; s: number[]; t: number[]; kt: number[] };
  sun: [number, number, number][];   // [17시 뒤 분, 고도°, 방위°]
}

/** 자산 받기 — 사이트(http)는 fetch, 영상 렌더 쪽(file://)은 XHR(크롬 --allow-file-access-from-files 에서만 된다). */
export function getBuffer(url: string, signal?: AbortSignal, priority?: 'high' | 'low'): Promise<ArrayBuffer> {
  if (!url.startsWith('file:') && location.protocol !== 'file:') return fetch(url, { signal, priority } as RequestInit).then((r) => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); });
  return new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer'; x.onload = () => (x.status === 0 || x.status === 200 ? res(x.response) : rej(new Error(url))); x.onerror = () => rej(new Error(url)); x.send(); });
}

// 서버가 .gz 를 Content-Encoding: gzip 으로 보내면(개발 서버 등) 브라우저가 이미 풀어서 준다 — gzip 머리(1f 8b)가 있을 때만 푼다
export async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const h = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (h[0] !== 0x1f || h[1] !== 0x8b) return buf;
  const ds = new DecompressionStream('gzip');
  return new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer();
}

/** 2차원 차분 int8 → 고도(m) Float32Array (행 0 = 북쪽). */
export function unpack2d(raw: ArrayBuffer, w: number, h: number, lo: number, step: number): Float32Array {
  const dv = new DataView(raw);
  const out = new Float32Array(w * h);
  const q = new Int32Array(w * h);
  // 첫 행: 누적
  let acc = 0;
  for (let x = 0; x < w; x++) { acc += dv.getInt16(x * 2, true); q[x] = acc; }
  const colOff = w * 2, innerOff = w * 2 + (h - 1) * 2;
  const inner = new Int8Array(raw, innerOff, (h - 1) * (w - 1));
  // d1[y][x] = d1[y-1][x] + d2[y][x]  →  q[y][x] = q[y][x-1] + d1[y][x]
  const d1 = new Int32Array(w);
  // 첫 행의 d1 = 첫 행 차분 그대로
  d1[0] = dv.getInt16(0, true);
  for (let x = 1; x < w; x++) d1[x] = dv.getInt16(x * 2, true);
  for (let y = 1; y < h; y++) {
    d1[0] += dv.getInt16(colOff + (y - 1) * 2, true);
    let row = d1[0];
    q[y * w] = row;
    const ib = (y - 1) * (w - 1);
    for (let x = 1; x < w; x++) { d1[x] += inner[ib + x - 1]; row += d1[x]; q[y * w + x] = row; }
  }
  for (let i = 0; i < w * h; i++) out[i] = lo + q[i] * step;
  return out;
}

/** 지형 자산 받기. 고도(hRaw)는 gzip 만 풀어 일꾼에 넘긴다(풀기·법선은 gen.generateRaw) — 지형 생성이 시작하는 데 필요한 것(고도·덮개·경로)은 먼저(우선순위 높음). */
export async function loadTerrain(signal?: AbortSignal) {
  const get = (f: string, pr?: 'high' | 'low') => getBuffer(BASE_URL + f, signal, pr);
  const json = (b: ArrayBuffer) => JSON.parse(new TextDecoder().decode(b));
  const [meta, hRaw, lcRaw, route] = await Promise.all([
    get('terrain.json', 'high').then(json) as Promise<TerrainMeta>,
    get('terrain-h.bin.gz', 'high').then(gunzip),
    get('terrain-lc.bin.gz', 'high').then(gunzip),      // 덮개 번호(0..7) 그대로 4096×3200 바이트 — 캔버스로 PNG 를 풀어 읽던 52 MB 를 없앤다
    get('route.json', 'high').then(json) as Promise<RouteData>,
  ]);
  return { meta, hRaw, lcRaw, route };
}

/** 먼 산 고도(1000², 지형 생성엔 필요 없음 — 장면 지을 때). */
export async function loadFar(meta: TerrainMeta, signal?: AbortSignal): Promise<Float32Array> {
  const fRaw = await getBuffer(BASE_URL + 'terrain-far.bin.gz', signal, 'low').then(gunzip);
  return unpack2d(fRaw, meta.far.size[0], meta.far.size[1], 0, meta.far.h_step);
}

export async function loadBitmap(file: string, signal?: AbortSignal, priority?: 'high' | 'low'): Promise<ImageBitmap> {
  const blob = new Blob([await getBuffer(BASE_URL + file, signal, priority)], { type: file.endsWith('.png') ? 'image/png' : 'image/webp' });
  return createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'none' } as ImageBitmapOptions);
}
