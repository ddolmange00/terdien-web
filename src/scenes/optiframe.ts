// OptiFrame 장면 — plan/screens.md §5-8 (OF-1a … OF-6a). Three.js(쇼룸·차체·골격·하중·흐름선) + 2D 덧그림(재료 비교·범례·비교 막대).
// 축 원리: 조건에서 출발해 약한 곳은 굵게, 남는 곳은 덜어 내며 다시 설계한다.
// 형상·부재·응력·변위는 OptiFrame 실제 설계(ev-9ed667…, revision 1 → 2)의 저장값(public/scenes/optiframe/frame.json).
// 흐름선·국부 위상최적화 부품은 원리를 보여 주는 연출이다(공력 결과·부품 형상 수치는 쓰지 않는다).
// render(pos, time): pos = 비트 b + 전환 진행 k, k = 0 이면 비트 b 의 멈춘 화면.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OPTIFRAME } from './optiframe.meta';
import { makeAnnot } from './_annot';

type Ptr = { x: number; y: number; on: boolean };
THREE.ColorManagement.enabled = true;

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eout = (x: number) => 1 - Math.pow(1 - x, 3);
const eback = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

type Frame = {
  nodes: number[][]; members: [number, number, string, number][]; stress1: number[]; stress2: number[]; disp1: number[][];
  loads: [number, number[]][]; supports: number[]; body: { v: number[][]; t: number[][] }; components: [string, number[], number[]][];
  section: number[]; material: string[]; massRatio: number;
};
// 데이터 좌표(x 앞(-)→뒤(+), y 왼→오른, z 위) → three(x, y 위, z)
const toV = (p: number[], out = new THREE.Vector3()) => out.set(p[0], p[2], -p[1]);

// 외장 로프트: 형상 생성기의 단면(정거장 8곳 × 단면점 8개)을 그대로 지나는 매끈한 면.
// 단면은 모서리만 둥글게(각 변 18% 지점에 보조점을 둔 닫힌 Catmull-Rom), 길이 방향은 단조 3차(PCHIP) 보간,
// 앞뒤는 얕게 둥글린 마개. 옆면 아래는 바퀴 자리만큼 아치로 파고, 어깨선 위 창 띠는 어두운 유리 색으로 칠한다.
function pchip(xs: number[], ys: number[]) {
  const n = xs.length, h = xs.slice(1).map((x, i) => x - xs[i]), d = h.map((hh, i) => (ys[i + 1] - ys[i]) / hh), m = new Array(n).fill(0);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  return (x: number) => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const t = clamp((x - xs[i]) / h[i], 0, 1), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
function loftBody(F: { body: { v: number[][] } }) {
  // 정거장별 단면(데이터 순서: 왼쪽 아래 → 왼쪽 위 → 오른쪽 위 → 오른쪽 아래), 마개 중심
  const rings = new Map<number, number[][]>(), caps: number[][] = [];
  for (const p of F.body.v) { if (Math.abs(p[1]) < 1e-9) { caps.push(p); continue; } const k = +p[0].toFixed(4); if (!rings.has(k)) rings.set(k, []); rings.get(k)!.push([p[1], p[2]]); }
  const xs0 = [...rings.keys()].sort((a, b) => a - b);
  // 단면 → 모서리만 둥근 닫힌 곡선을 M 점으로
  const SUB = 6;
  const section = (r: number[][]) => {
    const c: number[][] = [];
    for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; c.push(a, [lerp(a[0], b[0], 0.18), lerp(a[1], b[1], 0.18)], [lerp(a[0], b[0], 0.82), lerp(a[1], b[1], 0.82)]); }
    const out: number[][] = [], n = c.length;
    for (let i = 0; i < n; i++) {
      const p0 = c[(i - 1 + n) % n], p1 = c[i], p2 = c[(i + 1) % n], p3 = c[(i + 2) % n];
      for (let s = 0; s < SUB; s++) { const t = s / SUB, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3))); }
    }
    return out;
  };
  const secs = xs0.map(x => section(rings.get(x)!));
  const M = secs[0].length;
  // 앞뒤 마개: 단면을 중심 쪽으로 줄이며 얕게 둥글린다
  const fc = caps.find(c => c[0] < 0)!, bc = caps.find(c => c[0] > 0)!;
  const shrink = (sec: number[][], cz: number, k: number) => sec.map(([y, z]) => [y * k, cz + (z - cz) * k]);
  const xF = xs0[0], xB = xs0[xs0.length - 1];
  const xs = [xF - 0.05, xF - 0.045, xF - 0.03, ...xs0, xB + 0.03, xB + 0.045, xB + 0.05];
  const all = [shrink(secs[0], fc[2], 0.001), shrink(secs[0], fc[2], 0.7), shrink(secs[0], fc[2], 0.92), ...secs, shrink(secs.at(-1)!, bc[2], 0.92), shrink(secs.at(-1)!, bc[2], 0.7), shrink(secs.at(-1)!, bc[2], 0.001)];
  const fy: ((x: number) => number)[] = [], fz: ((x: number) => number)[] = [];
  for (let j = 0; j < M; j++) { fy.push(pchip(xs, all.map(s => s[j][0]))); fz.push(pchip(xs, all.map(s => s[j][1]))); }
  // 어깨선(단면점 2번) 높이
  const shoulder = pchip(xs0, xs0.map(x => rings.get(x)![2][1]));
  // 길이 방향 표본: 끝으로 갈수록 촘촘하게
  const L = 180, X0 = xs[0], X1 = xs.at(-1)!;
  const pos: number[] = [], idx: number[] = [];
  const WH = [-1.2, 1.2], AR = 0.42, AZ = 0.24, TOP = 0.74;
  for (let i = 0; i <= L; i++) {
    const u = i / L, x = lerp(X0, X1, 0.6 * (0.5 - 0.5 * Math.cos(Math.PI * u)) + 0.4 * u);
    for (let j = 0; j < M; j++) {
      const y = fy[j](x); let z = fz[j](x);
      // 바퀴 자리 아치(옆면 바깥쪽만)
      for (const xc of WH) {
        const dx = x - xc; if (Math.abs(dx) >= AR || z >= TOP) continue;
        const zA = AZ + Math.sqrt(AR * AR - dx * dx), wy = sm(0.5, 0.64, Math.abs(y));
        if (zA > z) z = lerp(z, zA + ((z - 0.18) * (TOP - zA)) / (TOP - 0.18), wy);
      }
      pos.push(x, z, -y);
    }
  }
  for (let i = 0; i < L; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M), c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  // 바깥을 향하도록(첫 삼각형이 안쪽이면 감김을 뒤집는다)
  { const c = new THREE.Vector3(0, 0.8, 0), p = new THREE.Vector3().fromBufferAttribute(geo.attributes.position as THREE.BufferAttribute, M * 90), n = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal as THREE.BufferAttribute, M * 90); if (n.dot(p.sub(c)) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } geo.setIndex(idx); geo.computeVertexNormals(); } }
  // 마개 면은 축 방향 법선으로 눌러 동심 삼각형 음영을 없앤다
  { const P = geo.attributes.position as THREE.BufferAttribute, Nn = geo.attributes.normal as THREE.BufferAttribute, n = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), wF = sm(xF - 0.02, xF - 0.04, x), wB = sm(xB + 0.02, xB + 0.04, x); if (wF + wB <= 0) continue; n.fromBufferAttribute(Nn, i).lerp(new THREE.Vector3(wF > 0 ? -1 : 1, 0, 0), Math.max(wF, wB)).normalize(); Nn.setXYZ(i, n.x, n.y, n.z); } }
  // 칠: 차체색(1) / 창 유리(어깨선 위, 지붕 윗면 제외)
  const P = geo.attributes.position as THREE.BufferAttribute, Nn = geo.attributes.normal as THREE.BufferAttribute, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getY(i), ny = Nn.getY(i);
    const glass = x > -1.5 && x < 1.5 && z > shoulder(x) + 0.03 && ny < 0.88 && Math.abs(x - 0.04) > 0.035;
    const c = glass ? 0.035 : 1; col.set([c, c * 1.03, c * 1.08], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return { geo, front: { x: xF - 0.052, z: fc[2] }, back: { x: xB + 0.052, z: bc[2] } };
}

export function createScene(canvas: HTMLCanvasElement) {
  const css = getComputedStyle(document.documentElement);
  const cssv = (v: string, fb: string) => css.getPropertyValue(v).trim() || fb;
  const BGC = cssv('--bg', '#0c1016'), FG = cssv('--fg', '#e6ebf1'), MUTED = cssv('--muted', '#8796a8'), LINE = cssv('--line', '#223042');
  const ACC = '#e07a5f', ICE = '#7fd4f0', STEEL = '#8b939d', ALU = '#cfd8e2';
  const SANS = (s: number, w = 500) => `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif`;
  const alpha = (hex: string, a: number) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${clamp(a, 0, 1)})`; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setClearColor(BGC);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const ov = document.createElement('canvas');
  ov.setAttribute('aria-hidden', 'true');
  ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  canvas.after(ov);
  const g = ov.getContext('2d')!;
  const A = makeAnnot(g, { sans: SANS, fg: FG, muted: MUTED });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BGC);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
  let W = 1, Hh = 1, DPR = 1, mobile = false, FHv = 1;
  const V = { x: 0, y: 0, w: 1, h: 1 };
  let built = false;
  let renderImpl: (pos: number, time: number, ptr: Ptr) => void = () => {};

  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); Hh = Math.max(1, r.height); mobile = W < 820;
    DPR = Math.min((globalThis as { __capDPR?: number }).__capDPR ?? (mobile ? 1.5 : 2), devicePixelRatio || 1);   // 터치 기기·프레임 캡처는 lib/stage.ts 가 정한다(해상도 자동 조절)
    renderer.setPixelRatio(DPR); renderer.setSize(W, Hh, false);
    ov.width = Math.round(W * DPR); ov.height = Math.round(Hh * DPR);
    if (mobile) { V.x = 16; V.y = Hh * 0.13; V.w = W - 32; V.h = Hh * 0.42; }
    else { V.x = W * 0.36; V.y = Hh * 0.13; V.w = W * 0.58; V.h = Hh * 0.74; }
    const cx = V.x + V.w / 2, cy = V.y + V.h / 2;
    const FWv = 2 * Math.max(cx, W - cx); FHv = 2 * Math.max(cy, Hh - cy);
    camera.aspect = FWv / FHv;
    camera.setViewOffset(FWv, FHv, FWv / 2 - cx, FHv / 2 - cy, W, Hh);
  }
  // 시각화 영역에 반지름 r 짜리 대상이 들어오는 거리
  const fitR = (r: number, fov = 32) => (r / Math.min(V.w, V.h)) * FHv / Math.tan((fov * Math.PI) / 360) * 1.02;

  async function build() {
    const F: Frame = await (await fetch('/scenes/optiframe/frame.json')).json();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;

    // ---------- 빛·쇼룸 ----------
    const key = new THREE.SpotLight(0xfff4e8, 60, 14, 0.5, 0.65, 1.6); key.position.set(0.4, 6, 1.2); key.target.position.set(0, 0.6, 0); scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 1.2); rim.position.set(-4, 2.2, -3); scene.add(rim);
    const fill = new THREE.HemisphereLight(0x8aa0b8, 0x0b0d10, 0.35); scene.add(fill);
    const floor = new Reflector(new THREE.CircleGeometry(9, 64), { textureWidth: 1024, textureHeight: 1024, color: 0x5b6470 });
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const floorTop = new THREE.Mesh(new THREE.CircleGeometry(9.01, 64), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uBg: { value: new THREE.Color(BGC) } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 uBg; varying vec2 vP; void main(){ float r = length(vP); float a = mix(.8, 1., smoothstep(1.6, 6.5, r)); gl_FragColor = vec4(uBg, a);\n#include <colorspace_fragment>\n}',
    }));
    floorTop.rotation.x = -Math.PI / 2; floorTop.position.y = 0.002; scene.add(floorTop);
    const halo = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.3, 96), new THREE.MeshBasicMaterial({ color: 0x8fb6ff, transparent: true, opacity: 0.25 }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.004; scene.add(halo);

    // ---------- 차량 ----------
    const car = new THREE.Group(); scene.add(car);
    const body = loftBody(F), bodyGeo = body.geo;
    const paint = new THREE.MeshPhysicalMaterial({ color: 0xaab3bd, vertexColors: true, metalness: 0.55, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true });
    const bodyMesh = new THREE.Mesh(bodyGeo, paint); car.add(bodyMesh);
    // 앞 등(가로 한 줄)·뒤 등
    const lampF = new THREE.MeshBasicMaterial({ color: 0xf4f7ff, transparent: true }), lampB = new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true });
    const lamps = [new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.018, 1.02), lampF), new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 1.0), lampB)];
    lamps[0].position.set(body.front.x, body.front.z - 0.05, 0); lamps[1].position.set(body.back.x, body.back.z + 0.08, 0); car.add(...lamps);
    const xray = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color(ICE) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uA; uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(uC * (.35 + 1.1 * f), uA * (.035 + .55 * f));\n#include <colorspace_fragment>\n}',
    });
    const bodyX = new THREE.Mesh(bodyGeo, xray); car.add(bodyX);
    // 표면 압력 색(앞면·바람 받는 면은 붉게, 지붕 위로 흐르는 면은 푸르게)
    const bpos = bodyGeo.attributes.position as THREE.BufferAttribute, pcol = new Float32Array(bpos.count * 3), nrm = bodyGeo.attributes.normal as THREE.BufferAttribute, tc = new THREE.Color();
    for (let i = 0; i < bpos.count; i++) {
      const nx = nrm.getX(i), ny = nrm.getY(i), p = { x: bpos.getX(i) };
      const cp = clamp(-nx * 1.1 - 0.15, -1, 1) - Math.max(0, ny) * 0.9 * sm(-1.7, -0.6, p.x);
      const t = clamp(0.5 + cp * 0.5, 0, 1);
      tc.setHSL(lerp(0.62, 0.0, t), 0.75, lerp(0.45, 0.52, Math.abs(t - 0.5) * 2)); pcol.set([tc.r, tc.g, tc.b], i * 3);
    }
    const pressGeo = bodyGeo.clone(); pressGeo.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
    const pressMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, transparent: true, opacity: 0, depthWrite: false });
    const pressMesh = new THREE.Mesh(pressGeo, pressMat); car.add(pressMesh);
    // 바퀴·부품
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.55, metalness: 0.2, transparent: true });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.25, metalness: 0.9, transparent: true });
    const wheels: THREE.Group[] = [];
    const ghosts: THREE.Mesh[] = [];
    for (const [kind, c, d] of F.components) {
      if (kind === 'wheel') {
        const w = new THREE.Group(); const tyre = new THREE.Mesh(new THREE.CylinderGeometry(d[2] / 2, d[2] / 2, d[1], 40), wheelMat); tyre.rotation.x = Math.PI / 2; w.add(tyre);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(d[2] * 0.33, d[2] * 0.33, d[1] * 1.01, 32), rimMat); hub.rotation.x = Math.PI / 2; w.add(hub);
        toV(c, w.position); car.add(w); wheels.push(w);
      } else {
        const m = new THREE.Mesh(new THREE.BoxGeometry(d[0], d[2], d[1]), new THREE.MeshBasicMaterial({ color: kind === 'battery' ? 0x5fc4a8 : 0x7fb4e6, transparent: true, opacity: 0, wireframe: true }));
        toV(c, m.position); car.add(m); ghosts.push(m);
      }
    }

    // ---------- 골격 ----------
    const N = F.nodes.map(p => toV(p));
    const smax = Math.max(...F.stress1), dmax = Math.max(...F.disp1.map(d => Math.hypot(d[0], d[1], d[2])));
    const order = F.members.map((_, i) => i).sort((a, b) => { const ya = (N[F.members[a][0]].y + N[F.members[a][1]].y) / 2, yb = (N[F.members[b][0]].y + N[F.members[b][1]].y) / 2; return ya - yb || a - b; });
    const rank = new Array(F.members.length); order.forEach((m, i) => (rank[m] = i));
    const weak = F.stress1.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 12, 1); cyl.translate(0, 0.5, 0);
    const R0 = 0.019, Rs = [R0, R0 * (F.section[1] / F.section[0])];
    type Mem = { m: THREE.Mesh; mat: THREE.MeshStandardMaterial; a: number; b: number; keep: boolean; from: THREE.Vector3; spin: THREE.Euler };
    const RR = rng(7);
    const frame = new THREE.Group(); scene.add(frame);
    const mems: Mem[] = F.members.map(([a, b, , keep]) => {
      const mat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.75, roughness: 0.32, transparent: true, emissive: 0x000000 });
      const m = new THREE.Mesh(cyl, mat); frame.add(m);
      const dir = new THREE.Vector3(RR() - 0.5, RR() * 0.6 + 0.5, RR() - 0.5).normalize();
      return { m, mat, a, b, keep: keep === 1, from: dir.multiplyScalar(2.5 + RR() * 2), spin: new THREE.Euler(RR() * 3, RR() * 3, RR() * 3) };
    });
    const jointMat = new THREE.MeshStandardMaterial({ color: 0xb8c0ca, metalness: 0.8, roughness: 0.3, transparent: true });
    const joints = N.map(p => { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), jointMat); s.position.copy(p); frame.add(s); return s; });
    // 비교용 처음 골격(OF-6a)
    const ghostFrame = new THREE.Group(); scene.add(ghostFrame);
    const g1 = F.members.map(([a, b]) => { const mat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.7, roughness: 0.35, transparent: true }); const m = new THREE.Mesh(cyl, mat); ghostFrame.add(m); return { m, mat, a, b }; });
    const g1j = N.map(p => { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), jointMat); s.position.copy(p); ghostFrame.add(s); return s; });
    const up = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
    const place = (m: THREE.Object3D, p: THREE.Vector3, q: THREE.Vector3, r: number) => { tv.subVectors(q, p); const L = tv.length(); m.position.copy(p); tq.setFromUnitVectors(up, tv.normalize()); m.quaternion.copy(tq); m.scale.set(r, Math.max(1e-4, L), r); };
    const stressCol = (t: number, out: THREE.Color) => { t = clamp(t, 0, 1); return out.setHSL(lerp(0.62, 0.0, sm(0, 1, t)), 0.85, lerp(0.5, 0.55, t)); };

    // ---------- 하중·지지·바람 화살표 ----------
    const arrowGeo = (() => { const s = new THREE.CylinderGeometry(1, 1, 0.72, 12); s.translate(0, 0.36, 0); const h = new THREE.ConeGeometry(2.2, 0.28, 16); h.translate(0, 0.86, 0); const gg = new THREE.BufferGeometry(); const merge = (ga: THREE.BufferGeometry[]) => { const pos: number[] = [], nor: number[] = [], idx: number[] = []; let off = 0; for (const x of ga) { const p = x.attributes.position, n = x.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } const ix = x.index!; for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off); off += p.count; } gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); gg.setIndex(idx); return gg; }; return merge([s, h]); })();
    const mkArrow = (col: number) => new THREE.Mesh(arrowGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.4, transparent: true }));
    const bigLoads = F.loads.filter(l => Math.abs(l[1][2]) > 1000);
    const fmax = Math.max(...bigLoads.map(l => Math.abs(l[1][2])));
    const loadArrows = bigLoads.map(([n, f]) => { const a = mkArrow(0xf0a64a); a.userData = { n, f: Math.abs(f[2]) / fmax }; scene.add(a); return a; });
    const supports = F.supports.map(n => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), new THREE.MeshStandardMaterial({ color: 0x5fc4a8, emissive: 0x5fc4a8, emissiveIntensity: 0.5, transparent: true })); c.userData = { n }; scene.add(c); return c; });
    const windArrows = [0.45, 0.85, 1.25].flatMap((y, i) => [-0.45, 0.45].map((z, j) => { const a = mkArrow(0x7fd4f0); a.userData = { y, z: z + (i % 2 ? 0.12 : -0.12) * j, w: [0.75, 1, 0.8][i] }; scene.add(a); return a; }));

    // ---------- 흐름선(연출) ----------
    const SL: THREE.Line[] = [];
    const slMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color(ICE) } },
      vertexShader: 'attribute float aU; attribute float aPh; varying float vU; varying float vPh; void main(){ vU = aU; vPh = aPh; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uT, uA; uniform vec3 uC; varying float vU; varying float vPh; void main(){ float h = fract(vU * 1.5 - uT * .35 + vPh); float pulse = smoothstep(.0, .18, h) * (1. - smoothstep(.18, .3, h)); float a = (.16 + .9 * pulse) * smoothstep(0., .08, vU) * (1. - smoothstep(.9, 1., vU)); gl_FragColor = vec4(uC * (.6 + pulse), a * uA);\n#include <colorspace_fragment>\n}',
    });
    {
      const r = rng(31), CX = 0, CY = 0.78, RY = 0.82, RZ = 0.92;
      for (let i = 0; i < 46; i++) {
        const y0 = 0.15 + r() * 1.75, z0 = (r() - 0.5) * 2.3;
        const pts: THREE.Vector3[] = [], us: number[] = [];
        for (let k = 0; k <= 80; k++) {
          const x = -3.4 + (k / 80) * 6.8, bump = Math.exp(-Math.pow((x - CX + 0.2) / 1.55, 2));
          const dy = (y0 - CY) / RY, dz = z0 / RZ, rr = Math.max(0.05, Math.hypot(dy, dz)), push = Math.max(0, 1.28 - rr) * bump;
          const y = Math.max(0.03, y0 + (dy / rr) * push * RY * 0.95 + (y0 > 1 ? 0.12 : 0) * bump), z = z0 + (dz / rr) * push * RZ * 0.9;
          const wake = sm(1.6, 3.4, x) * Math.sin(x * 3 + i) * 0.05;
          pts.push(new THREE.Vector3(x, y + wake, z)); us.push(k / 80);
        }
        const gg = new THREE.BufferGeometry().setFromPoints(pts); gg.setAttribute('aU', new THREE.Float32BufferAttribute(us, 1)); gg.setAttribute('aPh', new THREE.Float32BufferAttribute(new Array(81).fill(r()), 1));
        const l = new THREE.Line(gg, slMat); l.frustumCulled = false; scene.add(l); SL.push(l);
      }
    }

    // ---------- 국부 위상최적화 부품(연출): 덩어리 → 뼈대 ----------
    const TX = 18, TYY = 10, TZ = 3, VS = 0.05;
    const topo = new THREE.Group(); topo.position.set(2.15, 0.02, 1.55); topo.rotation.y = -0.5; scene.add(topo);
    const dens: number[] = [];
    {
      const seg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(ax + dx * t - px, ay + dy * t - py); };
      const P = [[0, 0.5], [0, 9.5], [17.5, 5]], arms: [number, number, number, number][] = [[0, 0.5, 17.5, 5], [0, 9.5, 17.5, 5], [0, 0.5, 0, 9.5], [6, 2.2, 6, 7.8], [6, 2.2, 0, 9.5], [6, 7.8, 0, 0.5], [12, 3.6, 12, 6.4]];
      for (let z = 0; z < TZ; z++) for (let y = 0; y < TYY; y++) for (let x = 0; x < TX; x++) {
        let d = 0; for (const a of arms) d = Math.max(d, Math.exp(-Math.pow(seg(x + 0.5, y + 0.5, ...a) / 0.85, 2)));
        for (const [px, py] of P) d = Math.max(d, Math.exp(-Math.pow(Math.hypot(x + 0.5 - px, y + 0.5 - py) / 1.6, 2)));
        dens.push(d);
      }
    }
    const topoMat = new THREE.MeshStandardMaterial({ color: ALU, metalness: 0.6, roughness: 0.35, transparent: true });
    const topoIM = new THREE.InstancedMesh(new THREE.BoxGeometry(VS * 0.94, VS * 0.94, VS * 0.94), topoMat, TX * TYY * TZ);
    topoIM.frustumCulled = false; topo.add(topoIM);
    const topoCol = new THREE.Color();
    const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
    const topoPlinth = new THREE.Mesh(new THREE.BoxGeometry(TX * VS + 0.12, 0.03, TZ * VS + 0.16), new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.7 }));
    topoPlinth.position.set(TX * VS / 2, -0.005, TZ * VS / 2); topo.add(topoPlinth);

    // 스캔 빛(재설계)
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ float e = smoothstep(0., .25, vUv.y) * (1. - smoothstep(.75, 1., vUv.y)) * smoothstep(0., .2, vUv.x) * (1. - smoothstep(.8, 1., vUv.x)); gl_FragColor = vec4(vec3(1., .62, .45) * .9, e * uA * .32);\n#include <colorspace_fragment>\n}',
    }));
    scan.rotation.y = Math.PI / 2; scene.add(scan);

    // ---------- 카메라 ----------
    type Cam = { tx: number; ty: number; tz: number; az: number; el: number; d: number };
    const K = (tx: number, ty: number, tz: number, az: number, el: number, d: number): Cam => ({ tx, ty, tz, az, el, d });
    const mixCam = (a: Cam, b: Cam, t: number): Cam => ({ tx: lerp(a.tx, b.tx, t), ty: lerp(a.ty, b.ty, t), tz: lerp(a.tz, b.tz, t), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), t)) });
    const camAt = (c: Cam) => {
      const ce = Math.cos(c.el);
      camera.position.set(c.tx + c.d * ce * Math.sin(c.az), c.ty + c.d * Math.sin(c.el), c.tz + c.d * ce * Math.cos(c.az));
      camera.lookAt(c.tx, c.ty, c.tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    };
    const proj = (p: THREE.Vector3) => { tv2.copy(p).project(camera); return [((tv2.x + 1) / 2) * W, ((1 - tv2.y) / 2) * Hh, tv2.z] as const; };
    const P = (pos: number, i: number) => clamp(pos - (i - 1), 0, 1);
    const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    const tmpC = new THREE.Color(), steelC = new THREE.Color(STEEL), aluC = new THREE.Color(ALU), hotC = new THREE.Color();
    const nodeNow = N.map(p => p.clone());

    renderImpl = (pos, time, ptr) => {
      const p1 = P(pos, 1), p2 = P(pos, 2), p3_ = P(pos, 3), p4 = P(pos, 4), p5 = P(pos, 5), p6 = P(pos, 6), p7 = P(pos, 7), p8 = P(pos, 8);
      const R = fitR(2.15);
      const K0 = K(0, 0.7, 0, -0.72, 0.14, R * 0.86), K1 = K(0, 0.78, 0, -0.72, 0.3, R * 1.02), K2 = K(0.3, 0.78, 0, -0.62, 0.34, R * 1.15), K3 = K(0, 0.8, 0, -0.58, 0.4, R * 0.95);
      const K4 = K(0, 0.75, 0, -0.28, 0.2, R * 0.95), K5 = K(-0.2, 0.8, 0, -1.2, 0.2, R * 1.12), K6 = mobile ? K(0.75, 0.6, 0.55, -0.5, 0.42, R * 1.42) : K(0.55, 0.7, 0.35, -0.5, 0.42, R * 1.12), K7 = K(0, 0.75, 0, -0.28, 0.2, R * 0.95);
      const K8 = K(0, 0.9, 0, -0.02, 0.12, fitR(mobile ? 3.6 : 3.2));
      let c = K0;
      if (p1 > 0) c = mixCam(c, K1, eio(p1));
      if (p2 > 0) c = mixCam(c, K2, eio(sm(0, 0.6, p2)));
      if (p3_ > 0) c = mixCam(c, K3, eio(sm(0, 0.7, p3_)));
      if (p4 > 0) c = mixCam(c, K4, eio(sm(0, 0.6, p4)));
      if (p5 > 0) c = mixCam(c, K5, eio(p5));
      if (p6 > 0) c = mixCam(c, K6, eio(sm(0, 0.5, p6)));
      if (p7 > 0) c = mixCam(c, K7, eio(sm(0, 0.6, p7)));
      if (p8 > 0) c = mixCam(c, K8, eio(sm(0, 0.7, p8)));
      if (pos >= 5 && p6 === 0) c.az += Math.sin(time * 0.25) * 0.05;   // 4b 대기: 천천히 둘러봄
            camAt(c);

      // 차량: 1a 회전 → 고정, 2a 투명(X-ray), 4b 압력 색, 이후 사라짐
      const turn = Math.sin(time * 0.22) * 0.42 + (ptr.on && pos < 1 ? (ptr.x / W - 0.5) * 0.5 : 0), settle = eio(p1);
      car.rotation.y = lerp(turn, 0, settle);
      const xr = sm(0.05, 0.7, p1);
      const bodyGone = sm(0, 0.4, p6);
      paint.opacity = 1 - xr; bodyMesh.visible = paint.opacity > 0.01;
      lampF.opacity = lampB.opacity = 1 - sm(0, 0.4, xr); lamps.forEach(l => (l.visible = lampF.opacity > 0.01));
      wheelMat.opacity = lerp(1, 0.28, xr) * (1 - sm(0, 0.6, p3_)); rimMat.opacity = (1 - sm(0, 0.5, xr)) * (1 - sm(0, 0.6, p3_));
      wheels.forEach(w => { w.visible = wheelMat.opacity > 0.01; w.children[1].visible = rimMat.opacity > 0.01; });
      xray.uniforms.uA.value = xr * (1 - 0.6 * sm(0, 0.5, p3_)) * (1 - sm(0, 0.4, p5)) * (1 - bodyGone) + sm(0.3, 0.8, p5) * 0.4 * (1 - bodyGone);
      pressMat.opacity = sm(0.25, 0.85, p5) * (1 - bodyGone) * 0.9; pressMesh.visible = pressMat.opacity > 0.01;
      ghosts.forEach(m => { (m.material as THREE.MeshBasicMaterial).opacity = 0.35 * sm(0.3, 0.8, p1) * (1 - sm(0, 0.5, p3_)); m.visible = (m.material as THREE.MeshBasicMaterial).opacity > 0.01; });
      halo.material.opacity = 0.25 * (1 - sm(0, 0.5, p1)) + 0.12 * sm(0.4, 1, p8);
      bodyX.visible = xray.uniforms.uA.value > 0.003;

      // 골격: 3a 조립 → 4a 변형·응력 → 5a 재설계 → 5b 재해석 → 6a 비교
      const asm = p3_;
      const deform = sm(0.05, 0.6, p4) * (1 - sm(0, 0.35, p5)) + sm(0.1, 0.55, p7) * (1 - sm(0, 0.3, p8)) * 0.45;
      const dScale = (0.11 / dmax) * deform;
      for (let i = 0; i < N.length; i++) { const d = F.disp1[i]; nodeNow[i].set(N[i].x + d[0] * dScale, N[i].y + d[2] * dScale, N[i].z - d[1] * dScale); }
      const scanX = lerp(-2.2, 2.2, sm(0.08, 0.85, p6));
      const showStress1 = sm(0.2, 0.6, p4) * (1 - sm(0.25, 0.6, p5));
      const showStress2 = sm(0.15, 0.55, p7);
      const frameOn = asm > 0 || pos >= 3;
      frame.visible = frameOn;
      const off8 = eio(sm(0.15, 0.8, p8));
      frame.position.x = 2.05 * off8; frame.scale.setScalar(lerp(1, 0.86, off8));
      mems.forEach((mm, i) => {
        const t0 = (rank[i] / mems.length) * 0.7, k = eout(sm(t0, t0 + 0.28, asm));
        const a = nodeNow[mm.a], b = nodeNow[mm.b];
        // 재설계: 스캔이 지나면 굵어지고(재료·단면 변경), 남는 부재는 빠진다
        const mx = (a.x + b.x) / 2, passed = sm(mx - 0.25, mx + 0.25, scanX);
        const rad = lerp(Rs[0], Rs[1], passed) * (mm.keep ? 1 : 1 - passed);
        if (k < 1) {
          tv.lerpVectors(a, b, 0.5).add(mm.from.clone().multiplyScalar(1 - k));
          const half = tv2.subVectors(b, a).multiplyScalar(0.5);
          const pa = tv.clone().sub(half), pb = tv.clone().add(half);
          place(mm.m, pa, pb, rad); mm.m.rotateOnAxis(new THREE.Vector3(1, 0, 0), mm.spin.x * (1 - k));
        } else place(mm.m, a, b, rad);
        mm.m.visible = k > 0.001 && rad > 1e-4;
        mm.mat.opacity = k;
        // 색: 재료(강철 → 알루미늄) 위에 응력 색
        tmpC.copy(steelC).lerp(aluC, passed);
        const sN = F.stress1[i] / smax, sN2 = F.stress2[i] / smax;
        if (showStress1 > 0) tmpC.lerp(stressCol(sN, hotC), showStress1);
        if (showStress2 > 0) tmpC.lerp(stressCol(sN2, hotC), showStress2);
        mm.mat.color.copy(tmpC);
        const pulse = weak.includes(i) ? sm(0.55, 0.8, p4) * (1 - sm(0.2, 0.5, p5)) * (0.5 + 0.5 * Math.sin(time * 6)) : 0;
        const scanGlow = Math.exp(-Math.pow((mx - scanX) / 0.18, 2)) * (p6 > 0 && p6 < 1 ? 1 : 0);
        mm.mat.emissive.setRGB(0.9 * pulse + 1.0 * scanGlow, 0.15 * pulse + 0.55 * scanGlow, 0.1 * pulse + 0.35 * scanGlow);
      });
      joints.forEach((j, i) => { j.position.copy(nodeNow[i]); const k = sm(0.2, 0.95, asm) ; j.scale.setScalar(Rs[0] * 1.5 * k + (Rs[1] - Rs[0]) * 1.4 * sm(0.3, 0.9, p6)); j.visible = k > 0.01; });
      jointMat.opacity = sm(0.2, 0.95, asm);
      // 비교: 처음 골격이 왼쪽으로
      ghostFrame.visible = p8 > 0.05;
      if (ghostFrame.visible) {
        ghostFrame.position.x = -2.05 * off8; ghostFrame.scale.setScalar(lerp(1, 0.86, off8));
        g1.forEach((gm, i) => { place(gm.m, N[gm.a], N[gm.b], Rs[0]); gm.mat.opacity = sm(0.05, 0.5, p8); gm.mat.color.copy(stressCol(F.stress1[i] / smax, hotC)); gm.mat.emissive.setRGB(weak.includes(i) ? 0.5 + 0.4 * Math.sin(time * 5) : 0, 0.05, 0.03); });
        g1j.forEach(j => j.scale.setScalar(Rs[0] * 1.5));
      }
      // 화살표
      const condA = sm(0.25, 0.85, p1) * (1 - sm(0.6, 1, p2) * 0.6) * (1 - sm(0, 0.5, p3_));
      const loadA = Math.max(condA, sm(0, 0.3, p4) * (1 - sm(0, 0.3, p5)), sm(0, 0.3, p7) * (1 - sm(0, 0.3, p8)));
      const press = Math.max(sm(0.05, 0.5, p4) * (1 - sm(0, 0.3, p5)), sm(0.1, 0.5, p7) * (1 - sm(0, 0.3, p8)));
      loadArrows.forEach((a, i) => {
        const n = a.userData.n as number, f = a.userData.f as number, base = nodeNow[n];
        const len = 0.55 * (0.6 + 0.4 * f), drop = (1 - eback(clamp(condA * 1.1 - i * 0.05, 0, 1))) * 0.8;
        a.position.set(base.x * (frame.visible ? frame.scale.x : 1) + frame.position.x * 0, base.y + 0.06 + len + drop - press * 0.05 * Math.abs(Math.sin(time * 3)), base.z);
        a.rotation.set(Math.PI, 0, 0); a.scale.set(0.012 * (0.7 + f), len, 0.012 * (0.7 + f));
        (a.material as THREE.MeshStandardMaterial).opacity = loadA; a.visible = loadA > 0.01;
      });
      supports.forEach((s, i) => { const n = s.userData.n as number; s.position.set(nodeNow[n].x, 0.09, nodeNow[n].z); s.scale.setScalar(0.6 + 0.4 * eback(clamp(condA * 1.2 - i * 0.06, 0, 1))); (s.material as THREE.MeshStandardMaterial).opacity = loadA; s.visible = loadA > 0.01; });
      const windA = condA * (1 - sm(0, 0.5, p3_));
      windArrows.forEach((a, i) => { const u = a.userData; const fl = (time * 0.6 + i * 0.17) % 1; a.position.set(-2.75 + fl * 0.25, u.y, u.z); a.rotation.set(0, 0, -Math.PI / 2); a.scale.set(0.011 * u.w, 0.6 * u.w, 0.011 * u.w); (a.material as THREE.MeshStandardMaterial).opacity = windA * (0.55 + 0.45 * Math.sin(fl * Math.PI)); a.visible = windA > 0.01; });
      // 흐름선
      slMat.uniforms.uT.value = time; slMat.uniforms.uA.value = sm(0.15, 0.6, p5) * (1 - sm(0, 0.3, p6));
      SL.forEach(l => (l.visible = slMat.uniforms.uA.value > 0.01));
      // 스캔 빛
      (scan.material as THREE.ShaderMaterial).uniforms.uA.value = p6 > 0 && p6 < 0.95 ? sm(0.05, 0.15, p6) * (1 - sm(0.82, 0.92, p6)) : 0;
      scan.position.set(scanX, 0.85, 0); scan.visible = (scan.material as THREE.ShaderMaterial).uniforms.uA.value > 0.01;
      // 위상최적화 부품
      const topoOn = sm(0, 0.25, p6) * (1 - sm(0, 0.3, p7));
      topo.visible = topoOn > 0.01; topoMat.opacity = topoOn;
      if (topo.visible) {
        const carve = sm(0.25, 0.95, p6), thr = carve * 0.66;
        let i = 0;
        for (let z = 0; z < TZ; z++) for (let y = 0; y < TYY; y++) for (let x = 0; x < TX; x++, i++) {
          const d = dens[i], keep = sm(thr - 0.06, thr + 0.02, d), sc = keep < 0.02 ? 0.0001 : 0.25 + 0.75 * keep;
          p3.set((x + 0.5) * VS, (y + 0.5) * VS, (z + 0.5) * VS); s3.setScalar(sc);
          topoIM.setMatrixAt(i, m4.compose(p3, q0, s3));
          topoIM.setColorAt(i, topoCol.copy(aluC).lerp(hotC.setHSL(0.05, 0.8, 0.55), (1 - keep) * carve * 0.7));
        }
        topoIM.instanceMatrix.needsUpdate = true; if (topoIM.instanceColor) topoIM.instanceColor.needsUpdate = true;
      }

      renderer.render(scene, camera);

      // ---------- 덧그림 ----------
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.clearRect(0, 0, W, Hh);
      if (!mobile) { const gr = g.createLinearGradient(0, 0, V.x, 0); gr.addColorStop(0, alpha(BGC, 0.94)); gr.addColorStop(0.6, alpha(BGC, 0.62)); gr.addColorStop(1, alpha(BGC, 0)); g.fillStyle = gr; g.fillRect(0, 0, V.x, Hh); }
      else { const gr = g.createLinearGradient(0, Hh * 0.55, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(0.35, alpha(BGC, 0.92)); gr.addColorStop(1, alpha(BGC, 1)); g.fillStyle = gr; g.fillRect(0, Hh * 0.55, W, Hh * 0.45); }
      { const gr = g.createLinearGradient(0, Hh - 120, 0, Hh); gr.addColorStop(0, alpha(BGC, 0)); gr.addColorStop(1, alpha(BGC, 0.75)); g.fillStyle = gr; g.fillRect(0, Hh - 120, W, 120); }
      const csz = mobile ? 10 : 12;
      const wp = (p: THREE.Vector3) => { tv.copy(p); return proj(tv); };

      // 1a: 차종 칩
      const a0 = 1 - sm(0, 0.3, p1);
      if (a0 > 0.01) { const q = proj(tv.set(0, 1.62, 0)); A.chip(q[0], q[1] - 6, '소형 전기차', { a: a0 * sm(0.5, 1.2, time), dot: ACC, sub: '도심형 플랫폼', size: csz }); }
      // 2a: 조건 칩
      const ca = sm(0.55, 0.9, p1) * (1 - sm(0, 0.35, p2));
      if (ca > 0.01) {
        const la = wp(tv2.set(nodeNow[12].x, nodeNow[12].y + 1.1, nodeNow[12].z)), sp = wp(tv2.set(nodeNow[16].x, 0.06, nodeNow[16].z)), wa = wp(tv2.set(-2.55, 1.3, -0.4));
        A.callout(la[0], la[1], '탑재 하중', { a: ca, dot: '#f0a64a', size: csz, dir: 1 });
        A.callout(sp[0], sp[1], '바퀴 자리 지지', { a: ca, dot: '#5fc4a8', size: csz, dir: 1, rise: 26 });
        A.callout(wa[0], wa[1], '주행풍', { a: ca, dot: ICE, size: csz, dir: -1 });
      }
      // 2b: 재료 비교(무게 ↔ 단단함)
      const ma = sm(0.05, 0.4, p2) * (1 - sm(0, 0.35, p3_));
      if (ma > 0.01) {
        const pw = mobile ? V.w * 0.9 : Math.min(420, V.w * 0.56), ph = mobile ? V.h * 0.78 : Math.min(320, V.h * 0.66), px = mobile ? V.x + (V.w - pw) / 2 : V.x + V.w - pw - 8, py = V.y + (V.h - ph) / 2;
        g.save(); g.globalAlpha = ma;
        g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 24; g.fillStyle = 'rgba(9,13,19,.9)'; rr(px, py, pw, ph, 12); g.fill(); g.shadowColor = 'transparent';
        g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = FG; g.font = SANS(csz + 1, 700); g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('재료 비교', px + 16, py + 14);
        const gx0 = px + 40, gx1 = px + pw - 20, gy0 = py + 48, gy1 = py + ph - 34;
        g.strokeStyle = alpha(LINE, 1); g.beginPath(); g.moveTo(gx0, gy0); g.lineTo(gx0, gy1); g.lineTo(gx1, gy1); g.stroke();
        g.fillStyle = MUTED; g.font = SANS(csz - 1, 500); g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('가벼움 →', gx1, gy1 + 8);
        g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText('↑ 단단함', gx0 + 6, gy0 + 14);
        // 좋은 쪽(오른쪽 위) 영역
        const zg = g.createRadialGradient(gx1, gy0, 0, gx1, gy0, (gx1 - gx0) * 0.75); zg.addColorStop(0, alpha('#5fc4a8', 0.22)); zg.addColorStop(1, alpha('#5fc4a8', 0)); g.fillStyle = zg; g.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
        A.chip(gx1 - 6, gy0 + 26, '가볍고 단단한 쪽', { a: ma * sm(0.5, 0.8, p2), dot: '#5fc4a8', align: 'right', size: csz - 1 });
        const mats: [string, number, number, string, number][] = [['강철', 0.16, 0.66, STEEL, 0], ['알루미늄', 0.55, 0.46, ALU, 1], ['복합재', 0.8, 0.78, '#8a7fd8', 2]];
        mats.forEach(([name, lx, ly, col, n]) => {
          const t0 = 0.1 + n * 0.08, k = eback(sm(t0, t0 + 0.35, p2));
          const sx = lerp(px + pw * (0.2 + n * 0.3), gx0 + lx * (gx1 - gx0), k), sy = lerp(py - 30 - n * 10, gy1 - ly * (gy1 - gy0), k);
          const sel = n === 0, glow = sel ? sm(0.65, 0.9, p2) : 0;
          if (glow > 0) { g.save(); g.shadowColor = ACC; g.shadowBlur = 18 * glow; g.strokeStyle = alpha(ACC, glow); g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 9, 0, TAU); g.stroke(); g.restore(); A.pulse(sx, sy, time * 0.8, ACC, 16, glow); }
          g.fillStyle = col; g.beginPath(); g.arc(sx, sy, 6, 0, TAU); g.fill();
          A.chip(lx > 0.7 ? sx - 12 : sx + 12, sy + 11, name, { a: ma * sm(t0 + 0.1, t0 + 0.3, p2), dot: col, align: lx > 0.7 ? 'right' : 'left', size: csz - 1, sub: sel ? '처음 설계' : undefined });
        });
        g.restore();
      }
      // 3a: 이음매 빛
      if (asm > 0 && asm < 1) {
        mems.forEach((mm, i) => { const t0 = (rank[i] / mems.length) * 0.7 + 0.28, u = (asm - t0) / 0.06; if (u > 0 && u < 1) for (const n of [mm.a, mm.b]) { const q = wp(nodeNow[n]); const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], 16); gr.addColorStop(0, `rgba(255,236,200,${0.95 * (1 - u)})`); gr.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = gr; g.fillRect(q[0] - 16, q[1] - 16, 32, 32); } });
      }
      const fa = sm(0.75, 1, asm) * (1 - sm(0, 0.3, p4));
      if (fa > 0.01) { const q = wp(nodeNow[11]); A.callout(q[0], q[1], '골격', { a: fa, dot: STEEL, sub: `부재 ${F.members.length}개 · 강철`, size: csz, dir: 1 }); }
      // 응력 범례
      const legA = Math.max(showStress1 * (1 - sm(0, 0.3, p5)), showStress2 * (1 - sm(0, 0.3, p8)));
      if (legA > 0.01) {
        const lw = Math.min(200, V.w * 0.4), lx = V.x + V.w - lw, ly = V.y - (mobile ? 12 : 22);
        g.save(); g.globalAlpha = legA;
        const gr = g.createLinearGradient(lx, 0, lx + lw, 0); for (let i = 0; i <= 8; i++) { stressCol(i / 8, hotC); gr.addColorStop(i / 8, `#${hotC.getHexString()}`); }
        g.fillStyle = gr; rr(lx, ly, lw, 6, 3); g.fill();
        g.font = SANS(csz - 1, 500); g.fillStyle = MUTED; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText('여유', lx, ly + 10); g.textAlign = 'right'; g.fillText('힘이 몰림', lx + lw, ly + 10);
        g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = FG; g.font = SANS(csz, 600); g.fillText('부재 응력', lx - 12, ly + 3);
        g.restore();
      }
      // 4a: 약점
      const wa4 = sm(0.6, 0.85, p4) * (1 - sm(0, 0.3, p5));
      if (wa4 > 0.01) { const m0 = mems[weak[0]], q = wp(tv2.lerpVectors(nodeNow[m0.a], nodeNow[m0.b], 0.5)); A.pulse(q[0], q[1], time * 1.2, '#f0605a', 20, wa4); A.callout(q[0], q[1], '힘이 몰리는 부재', { a: wa4, tone: 'warn', size: csz, dir: 1, rise: 40 }); }
      // 4b: 흐름 칩
      const fA = sm(0.55, 0.9, p5) * (1 - sm(0, 0.3, p6));
      if (fA > 0.01) { const q1 = wp(tv2.set(-1.75, 0.55, 0)), q2 = wp(tv2.set(-0.2, 1.62, 0)); A.callout(q1[0], q1[1], '정면 압력', { a: fA, tone: 'warn', size: csz, dir: -1 }); A.callout(q2[0], q2[1], '지붕 위 흐름', { a: fA, dot: ICE, size: csz, dir: 1 }); }
      // 5a: 재설계 칩
      const ra = sm(0.12, 0.35, p6) * (1 - sm(0, 0.3, p7));
      if (ra > 0.01) {
        const q = wp(tv2.set(scanX, 1.75, 0)); A.chip(q[0], q[1] - 6, 'AI 재설계', { a: ra * (1 - sm(0.8, 0.9, p6)), dot: ACC, sub: '재료·단면·부재', size: csz });
        const done = sm(0.85, 1, p6) * (1 - sm(0, 0.3, p7));
        if (done > 0.01) { const qq = wp(nodeNow[15]); A.callout(qq[0], qq[1], '강철 → 알루미늄', { a: done, dot: ALU, sub: `부재 ${F.members.length} → ${F.members.filter(m => m[3]).length}`, size: csz, dir: 1 }); }
        const tq2 = wp(tv2.set(topo.position.x + 0.2, 0.62, topo.position.z)); A.callout(tq2[0], tq2[1], '국부 위상최적화', { a: ra * sm(0.3, 0.6, p6), dot: '#c9a26b', size: csz, dir: 1, rise: 28 });
      }
      // 5b: 재해석
      const r7 = sm(0.5, 0.85, p7) * (1 - sm(0, 0.3, p8));
      if (r7 > 0.01) { const q = wp(nodeNow[10]); A.callout(q[0], q[1], '같은 조건 재해석', { a: r7, tone: 'ok', sub: '힘이 고르게', size: csz, dir: -1 }); }
      // 6a: 비교 — 칩 + 저울 + 비교 막대(길이만)
      const ca8 = sm(0.55, 0.9, p8);
      if (ca8 > 0.01) {
        const ql = proj(tv2.set(-2.05, 1.62 * 0.86 + 0.32, 0)), qr = proj(tv2.set(2.05, 1.62 * 0.86 + 0.32, 0));
        A.chip(ql[0], ql[1] - 4, '처음 설계', { a: ca8, dot: STEEL, sub: '강철', size: csz });
        A.chip(qr[0], qr[1] - 4, '다시 설계', { a: ca8, dot: ACC, sub: '알루미늄', size: csz });
        // 저울(가운데): 무거운 쪽이 내려간다
        const sc = proj(tv2.set(0, mobile ? 2.35 : 1.95, 0)), tilt = -0.22 * eback(sm(0.6, 1, p8)), bw = mobile ? 46 : 70;
        g.save(); g.globalAlpha = ca8; g.translate(sc[0], sc[1]);
        g.strokeStyle = 'rgba(230,235,241,.75)'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 40); g.moveTo(-14, 40); g.lineTo(14, 40); g.stroke();
        g.rotate(tilt); g.beginPath(); g.moveTo(-bw, 0); g.lineTo(bw, 0); g.stroke();
        for (const [sx, col, big] of [[-bw, STEEL, 1], [bw, ACC, 0]] as const) { g.save(); g.translate(sx, 0); g.rotate(-tilt); g.strokeStyle = 'rgba(230,235,241,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(-10, 16); g.moveTo(0, 0); g.lineTo(10, 16); g.stroke(); g.fillStyle = col; g.beginPath(); g.ellipse(0, 17, 13, 3.5, 0, 0, TAU); g.fill(); g.fillStyle = alpha(col, 0.9); const s = big ? 9 : 5; rr(-s, 13 - s * 1.6, s * 2, s * 1.6, 2); g.fill(); g.restore(); }
        g.fillStyle = FG; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill();
        g.restore();
        // 비교 막대
        const bars: [string, number][] = [['무게', F.massRatio], ['가장 큰 응력', Math.max(...F.stress2) / smax], ['부재 수', F.members.filter(m => m[3]).length / F.members.length]];
        const bw2 = mobile ? V.w - 20 : Math.min(360, V.w * 0.5), bx = V.x + (V.w - bw2) / 2, by = V.y + V.h - (mobile ? 64 : 92), rh = mobile ? 20 : 26;
        g.save(); g.globalAlpha = sm(0.7, 1, p8);
        g.fillStyle = 'rgba(9,13,19,.86)'; rr(bx - 14, by - 14, bw2 + 28, rh * 3 + 18, 10); g.fill(); g.strokeStyle = 'rgba(255,255,255,.1)'; g.stroke();
        bars.forEach(([lab, r2], i) => {
          const y = by + i * rh, lx = bx + (mobile ? 70 : 92), lw2 = bx + bw2 - lx, k = eout(sm(0.72 + i * 0.06, 1, p8));
          g.fillStyle = MUTED; g.font = SANS(csz - 1, 600); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(lab, bx, y + 5);
          g.fillStyle = alpha(STEEL, 0.55); rr(lx, y, lw2, 4, 2); g.fill();
          g.fillStyle = ACC; rr(lx, y + 6, Math.max(3, lw2 * r2 * k), 4, 2); g.fill();
        });
        g.font = SANS(csz - 2, 500); g.textAlign = 'right'; g.textBaseline = 'top'; g.fillStyle = MUTED;
        g.fillStyle = alpha(STEEL, 0.9); g.fillText('처음', bx + bw2 - 46, by - 12); g.fillStyle = ACC; g.fillText('다시 설계', bx + bw2, by - 12);
        g.restore();
      }
    };
    built = true;
  }

  function render(pos: number, time: number, ptr: Ptr) { if (built) renderImpl(pos, time, ptr); }
  function still(pos: number) {
    render(pos, 0, { x: 0, y: 0, on: false });
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    const x = c.getContext('2d')!; x.drawImage(canvas, 0, 0); x.drawImage(ov, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.85);
  }

  resize();
  const ready = Promise.all([build(), document.fonts?.ready ?? Promise.resolve()]).then(() => undefined);
  return { resize, render, still, ready, beats: OPTIFRAME.durations.length };
}
