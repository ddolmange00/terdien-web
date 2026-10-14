// OptiFrame 3D 칸 — 앱(EVdesign ui/desk/src/lib/Scene.svelte · viz.ts · studio.ts, 2026-10-13 CAE 화면)의 장면 규칙을 그대로 옮긴 three.js 장면.
// 데이터 = 실제 설계 기록 ev-f7366259875280ebc931 r1 → r2(public/films/optiframe/of.json, comparison.json 발췌). 좌표: 앱과 같이 (x, y, z) = (px − cx, pz − zmin, py − cy).
// 색·재질: 부재 #aec6d8(금속 .82/거칠기 .36) · 결과 = Turbo(값/최대, 금속 .08/거칠기 .5, 자체광 ×0.22) · 이음 #8796a4 · 외장 X-ray #a9d4f5 .1 + 모서리 #7cc4ff
// 하중 = #ff8a4c 화살표(0.16 + 0.42·|F|/|Fmax| m) · 지지 = #4ade80 사각뿔 · 바닥 = 측정 격자(0.1 m #96aabe 7.5% · 0.5 m #7cc4ff 24%) · 쇼룸 = 턴테이블·빛 고리
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface Rev {
  revision: number; mass: number; material: string;
  nodes: number[][]; members: [number, number, number, number, string, number][];
  components: { kind: string; center: number[]; dim: number[] }[];
  body: { v: number[][]; t: number[][] };
  constraints: [string, number | null, number | null, string, boolean | null, string][];
  issues: [string, string][];
  cases: Record<string, { max_stress: number; max_disp: number; stiff: number | null; stiff_unit: string; energy: number; stress: number[]; axial: number[]; buck: number[]; disp: number[][]; loads: Record<string, number[]>; nloads: number; supports: number[] }>;
}
export interface OfData { rev: { initial: Rev; final: Rev }; evolution: [number, number, boolean, boolean, number, string][]; issues: { new: string[]; remaining: string[]; resolved: string[] } }
export type Mode = 'show' | 'mission' | 'job' | 'test' | 'compare';
export interface View {
  mode: Mode; rev: 'initial' | 'final';
  t: number;              // 전체 시각(초) — 턴테이블·진동
  grow: number;           // 0..1 부재가 앞에서 뒤로 생김(1 = 다 있음)
  glow: number;           // 0..1 자라는 끝의 빛 띠 세기
  sweep: number | null;   // 해석 중 앞뒤로 지나가는 띠(x, m) — 없으면 null
  result: number;         // 0 = 재료 표시, 1 = 응력 색
  deform: number;         // 변형 배율 × 진동(0 = 끔)
  ghost: number;          // 초기 골격 겹치기 0..1
  loads: number;          // 하중·지지 표시 0..1
  xray: number;           // 외장 X-ray 0..1(쇼룸 = 칠한 외장)
  paint: number;          // 쇼룸 칠 외장 0..1
  parts: number;          // 부품(배터리·모터·좌석·바퀴) 0..1
  frame: number;          // 골격 0..1
  dims: number;           // 치수선 0..1
  az: number;             // 시점 좌우 회전(라디안) — 사용자가 끄는 것처럼 아주 조금
  stageX: number; stageW: number;   // 캔버스 안에서 3D 칸이 보이는 가로 범위(px) — 패널에 가린 곳 빼고 가운데 맞춤
}

// Turbo(Google 다항 근사) — viz.ts 와 같은 식
export function turbo(x: number): [number, number, number] {
  x = Math.min(1, Math.max(0, x));
  const r = 0.13572138 + x * (4.6153926 + x * (-42.66032258 + x * (132.13108234 + x * (-152.94239396 + x * 59.28637943))));
  const g = 0.09140261 + x * (2.19418839 + x * (4.84296658 + x * (-14.18503333 + x * (4.27729857 + x * 2.82956604))));
  const b = 0.1066733 + x * (12.64194608 + x * (-60.58204836 + x * (110.36276771 + x * (-89.90310912 + x * 27.34824973))));
  return [Math.min(1, Math.max(0, r)), Math.min(1, Math.max(0, g)), Math.min(1, Math.max(0, b))];
}

export function createOfScene(canvas: HTMLCanvasElement, data: OfData, lite = false) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;   // r186: PCFSoft 없어짐
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  (scene as unknown as { environmentIntensity: number }).environmentIntensity = 0.5;   // 앱의 환경 = 어두운 방 + 빛줄기(studio.ts) — 밝은 방 환경을 낮춰 맞춤
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 120);

  // ---- 좌표: 앱과 같이 차체 가운데를 원점, 바닥 = 바퀴 아래 ----
  const R1 = data.rev.initial, R2 = data.rev.final;
  const allx = R2.body.v.map((p) => p[0]), ally = R2.body.v.map((p) => p[1]);
  const cx = (Math.min(...allx) + Math.max(...allx)) / 2, cy = (Math.min(...ally) + Math.max(...ally)) / 2;
  const zmin = Math.min(0, ...R2.body.v.map((p) => p[2]));
  const P = (p: number[]) => new THREE.Vector3(p[0] - cx, p[2] - zmin, p[1] - cy);
  const L = Math.max(...allx) - Math.min(...allx), Wd = Math.max(...ally) - Math.min(...ally), Ht = Math.max(...R2.body.v.map((p) => p[2])) - zmin;

  // ---- 조명(Scene:432-436) ----
  const hemi = new THREE.HemisphereLight(0xdbe9f5, 0x0b0f14, 1.05); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xf1f6ff, 1.9); key.position.set(-3.5, 7, 4); key.castShadow = true;
  key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 }); key.shadow.bias = -0.0004; scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fc2ea, 1.0); rim.position.set(4.5, 2.6, -4); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xdde9f2, 0.45); fill.position.set(-5, 2, -3); scene.add(fill);
  const spot = new THREE.SpotLight(0xeef5ff, 28, 0, 0.55, 0.9, 2); spot.position.set(0, 7, 0.4); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot); scene.add(spot.target);

  // ---- 바닥: 측정 격자(studio.ts:44-50) ----
  const gridTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!;
    g.fillStyle = '#0b1016'; g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(150,170,190,.075)'; g.lineWidth = 2;
    for (let i = 0; i <= 10; i++) { const p = (i / 10) * 1024; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 1024); g.moveTo(0, p); g.lineTo(1024, p); g.stroke(); }
    g.strokeStyle = 'rgba(124,196,255,.24)'; g.lineWidth = 4;
    for (const p of [0, 512, 1024]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 1024); g.moveTo(0, p); g.lineTo(1024, p); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.92, metalness: 0, transparent: true }));
  grid.rotation.x = -Math.PI / 2; grid.receiveShadow = true; scene.add(grid);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(Math.max(L, Wd) * 1.5, 64), new THREE.MeshBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.002;
  { // 가운데가 밝고 가장자리로 사라지는 빛 웅덩이
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    (pool.material as THREE.MeshBasicMaterial).alphaMap = new THREE.CanvasTexture(c);
  }
  scene.add(pool);
  // 쇼룸: 반사 원판 + 턴테이블 + 빛 고리 + 눈금(Scene:310-319)
  const show = new THREE.Group(); scene.add(show);
  const rT = Math.max(2.35, Math.hypot(L, Wd) / 2 + 0.45);
  { const disc = new THREE.Mesh(new THREE.CircleGeometry(rT * 3.2, 96), new THREE.MeshPhysicalMaterial({ color: 0x3a4450, metalness: 0.6, roughness: 0.32, envMapIntensity: 0.35 }));
    disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true; show.add(disc);
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, 'rgba(4,6,10,0)'); gr.addColorStop(1, 'rgba(4,6,10,.94)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const coat = new THREE.Mesh(new THREE.CircleGeometry(rT * 3.2, 96), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); coat.rotation.x = -Math.PI / 2; coat.position.y = 0.003; show.add(coat);
    const tt = new THREE.Mesh(new THREE.CylinderGeometry(rT, rT, 0.065, 128), new THREE.MeshPhysicalMaterial({ color: 0x0d1218, metalness: 0.7, roughness: 0.26, clearcoat: 0.8, envMapIntensity: 0.4 })); tt.position.y = 0.0325; tt.receiveShadow = true; show.add(tt);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rT, 0.008, 8, 256), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7cc4ff).multiplyScalar(2.2) })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.066; show.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(rT * 0.94, 0.004, 6, 256), new THREE.MeshBasicMaterial({ color: 0x5b7d96 })); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.066; show.add(ring2);
    const ticks: number[] = [];
    for (let i = 0; i < 180; i++) { const a = (i / 180) * Math.PI * 2, l = i % 15 === 0 ? 0.12 : i % 5 === 0 ? 0.07 : 0.035, r0 = rT * 0.94 - 0.02; ticks.push(Math.cos(a) * r0, 0.067, Math.sin(a) * r0, Math.cos(a) * (r0 - l), 0.067, Math.sin(a) * (r0 - l)); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
    show.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: 0x7f9bb2, transparent: true, opacity: 0.55 })));
  }

  // ---- 차 한 대(회전판 위에서 같이 돈다) ----
  const car = new THREE.Group(); scene.add(car);
  // 외장: 아래 17% 무광 · 실내 옆면 유리 · 나머지 칠(쇼룸) / X-ray(그 밖)
  const bodyGeo = new THREE.BufferGeometry();
  { const pos: number[] = [], groups: number[] = [];
    const zr = (z: number) => (z - zmin) / Ht;
    R2.body.t.forEach((tri) => {
      // 좌표 바꿈(y↔z)은 거울상이라 삼각형 감김이 뒤집힌다 — 1·2를 바꿔 바깥면이 밖을 보게(안 그러면 가까운 면이 걸러져 차가 속이 빈 상자로 보임)
      const a = P(R2.body.v[tri[0]]), b = P(R2.body.v[tri[2]]), c = P(R2.body.v[tri[1]]);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      const yc = (a.y + b.y + c.y) / 3 / Ht;
      groups.push(yc < 0.17 ? 1 : 0); void zr; void n;   // 아래 17% 무광 · 나머지 칠(옆 유리면은 삼각형이 커서 들쭉날쭉해 칠로 둠)
    });
    bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bodyGeo.computeVertexNormals();
    let start = 0; for (let i = 0; i < groups.length; i++) { bodyGeo.addGroup(i * 3, 3, groups[i]); start++; } void start;
  }
  const paintMats = [new THREE.MeshPhysicalMaterial({ color: 0x2a4760, metalness: 0.58, roughness: 0.42, clearcoat: 1, transparent: true }), new THREE.MeshStandardMaterial({ color: 0x0c0f13, roughness: 0.9, transparent: true }), new THREE.MeshPhysicalMaterial({ color: 0x04070b, metalness: 0.2, roughness: 0.08, clearcoat: 1, transparent: true })];
  const bodyPaint = new THREE.Mesh(bodyGeo, paintMats); bodyPaint.castShadow = true; car.add(bodyPaint);
  const xrayMat = new THREE.MeshBasicMaterial({ color: 0xa9d4f5, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const bodyX = new THREE.Mesh(bodyGeo, xrayMat); car.add(bodyX);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.32, depthWrite: false });
  const bodyEdges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 25), edgeMat); car.add(bodyEdges);

  // 부품
  const parts = new THREE.Group(); car.add(parts);
  const partMats: THREE.Material[] = [], inner: THREE.Object3D[] = [];
  for (const c of R2.components) {
    const ctr = P(c.center);
    if (c.kind === 'wheel') {
      const r = c.dim[0] / 2, w = c.dim[1];
      const g = new THREE.Group(); g.position.copy(ctr);
      const tyreM = new THREE.MeshStandardMaterial({ color: 0x101215, roughness: 0.85, transparent: true }), rimM = new THREE.MeshPhysicalMaterial({ color: 0xa8b3bd, metalness: 0.92, roughness: 0.28, transparent: true }), hubM = new THREE.MeshStandardMaterial({ color: 0x2a3138, metalness: 0.6, roughness: 0.4, transparent: true });
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.22, 16, 48), tyreM); tyre.scale.z = w / (r * 0.44); tyre.castShadow = true; g.add(tyre);
      const rimD = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w * 0.7, 40), rimM); rimD.rotation.x = Math.PI / 2; g.add(rimD);
      for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, r * 1.1, w * 0.74), rimM); sp.rotation.z = (k / 5) * Math.PI; g.add(sp); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, w * 0.78, 20), hubM); hub.rotation.x = Math.PI / 2; g.add(hub);
      partMats.push(tyreM, rimM, hubM); parts.add(g); continue;
    }
    const col = c.kind === 'battery' ? [0x173640, 0x5eead4] : c.kind === 'motor' ? [0x56616b, 0xcbd5df] : [0x232a31, 0x8796a4];
    const m = new THREE.MeshStandardMaterial({ color: col[0], metalness: 0.3, roughness: 0.6, transparent: true }); partMats.push(m);
    const bx = new THREE.Mesh(new THREE.BoxGeometry(c.dim[0], c.dim[2], c.dim[1]), m); bx.position.copy(ctr); bx.castShadow = true; parts.add(bx); inner.push(bx);
    const em = new THREE.LineBasicMaterial({ color: col[1], transparent: true, opacity: 0.85 }); partMats.push(em);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(bx.geometry), em); e.position.copy(ctr); parts.add(e); inner.push(e);
  }

  // 골격: 부재 = 실제 크기 사각 관(바깥 section_mm) · 이음 = 연결 부재 최대 단면 × 1.32
  interface Mem { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; a: number; b: number; sec: number; xmin: number }
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const makeFrame = (R: Rev) => {
    const g = new THREE.Group(); car.add(g);
    const mems: Mem[] = R.members.map(([a, b, sec]) => {
      const mat = new THREE.MeshPhysicalMaterial({ color: 0xaec6d8, metalness: 0.82, roughness: 0.36, envMapIntensity: 1.15, transparent: true });
      const mesh = new THREE.Mesh(unitBox, mat); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
      return { mesh, mat, a, b, sec: sec / 1000, xmin: Math.min(P(R.nodes[a]).x, P(R.nodes[b]).x) };
    });
    const jsec = R.nodes.map((_, i) => Math.max(0, ...R.members.filter((m) => m[0] === i || m[1] === i).map((m) => m[2] / 1000)));
    const jmat = new THREE.MeshStandardMaterial({ color: 0x8796a4, metalness: 0.7, roughness: 0.4, transparent: true });
    const joints = R.nodes.map((n, i) => { const m = new THREE.Mesh(unitBox, jmat); m.scale.setScalar(jsec[i] * 1.32); m.position.copy(P(n)); m.castShadow = true; g.add(m); return m; });
    return { g, mems, joints, jmat, R };
  };
  const F1 = makeFrame(R1), F2 = makeFrame(R2);
  // 초기 골격 겹치기(#90a4b4, .22)
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x90a4b4, transparent: true, opacity: 0.22, depthWrite: false });
  const ghost = new THREE.Group(); car.add(ghost);
  for (const [a, b, sec] of R1.members) { const m = new THREE.Mesh(unitBox, ghostMat); placeBox(m, P(R1.nodes[a]), P(R1.nodes[b]), (sec / 1000) * 1.06, 1); ghost.add(m); }
  // 변형 전 골격 얇은 선(#9fb4c7 .38)
  const undeformMat = new THREE.LineBasicMaterial({ color: 0x9fb4c7, transparent: true, opacity: 0.38 });
  const mkLines = (R: Rev) => { const pts: number[] = []; for (const [a, b] of R.members) { const pa = P(R.nodes[a]), pb = P(R.nodes[b]); pts.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const l = new THREE.LineSegments(g, undeformMat); car.add(l); return l; };
  const U1 = mkLines(R1), U2 = mkLines(R2);

  // 하중 화살표 · 지지
  const loadMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a4c).multiplyScalar(1.6), transparent: true });
  const supMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4ade80).multiplyScalar(1.4), transparent: true });
  const mkLoads = (R: Rev) => {
    const g = new THREE.Group(); car.add(g);
    const cs = R.cases.service_vertical, fs = Object.entries(cs.loads), fmax = Math.max(...fs.map(([, f]) => Math.hypot(f[0], f[1], f[2])));
    for (const [k, f] of fs) {
      const n = P(R.nodes[+k]), mag = Math.hypot(f[0], f[1], f[2]), len = 0.16 + 0.42 * (mag / fmax);
      const dir = new THREE.Vector3(f[0], f[2], f[1]).normalize();               // 힘 방향(아래)
      const tip = n.clone().addScaledVector(dir, -0.02), tail = tip.clone().addScaledVector(dir, -len);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, len - 0.08, 8), loadMat); shaft.position.copy(tail.clone().lerp(tip, (len - 0.08) / 2 / len)); shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(shaft);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 12), loadMat); cone.position.copy(tip.clone().addScaledVector(dir, -0.04)); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(cone);
    }
    for (const s of cs.supports) { const n = P(R.nodes[s]); const p = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.085, 4), supMat); p.position.set(n.x, n.y - 0.085 / 2 - 0.035, n.z); p.rotation.y = Math.PI / 4; g.add(p); }
    return g;
  };
  const LD1 = mkLoads(R1), LD2 = mkLoads(R2);
  // 최대 절점 하중 위치(라벨용)
  const maxLoadNode = (R: Rev) => { const fs = Object.entries(R.cases.service_vertical.loads); let best = fs[0]; for (const e of fs) if (Math.abs(e[1][2]) > Math.abs(best[1][2])) best = e; return { p: P(R.nodes[+best[0]]).add(new THREE.Vector3(0, 0.72, 0)), kn: Math.abs(best[1][2]) / 1000 }; };

  // 치수선(#9fc4e2 .85, 띄움 0.42 m)
  const dims = new THREE.Group(); car.add(dims);
  const dimMat = new THREE.LineBasicMaterial({ color: 0x9fc4e2, transparent: true, opacity: 0.85, depthTest: false }), extMat = new THREE.LineBasicMaterial({ color: 0x9fc4e2, transparent: true, opacity: 0.35, depthTest: false });
  const x0 = -L / 2, x1 = L / 2, z0 = -Wd / 2, z1 = Wd / 2, wb = Math.abs(P(R2.components.find((c) => c.kind === 'wheel')!.center).x) * 2;
  const DIM: { a: THREE.Vector3; b: THREE.Vector3; label: string; ext?: [THREE.Vector3, THREE.Vector3][] }[] = [
    { a: new THREE.Vector3(x0, 0.01, z1 + 0.42), b: new THREE.Vector3(x1, 0.01, z1 + 0.42), label: `L 전장 ${Math.round(L * 1000).toLocaleString('ko-KR')} mm`, ext: [[new THREE.Vector3(x0, 0.01, z1), new THREE.Vector3(x0, 0.01, z1 + 0.47)], [new THREE.Vector3(x1, 0.01, z1), new THREE.Vector3(x1, 0.01, z1 + 0.47)]] },
    { a: new THREE.Vector3(x0 - 0.42, 0.01, z0), b: new THREE.Vector3(x0 - 0.42, 0.01, z1), label: `W 전폭 ${Math.round(Wd * 1000).toLocaleString('ko-KR')} mm`, ext: [[new THREE.Vector3(x0, 0.01, z0), new THREE.Vector3(x0 - 0.47, 0.01, z0)], [new THREE.Vector3(x0, 0.01, z1), new THREE.Vector3(x0 - 0.47, 0.01, z1)]] },
    { a: new THREE.Vector3(x1 + 0.42, 0, z1), b: new THREE.Vector3(x1 + 0.42, Ht, z1), label: `H 전고 ${Math.round(Ht * 1000).toLocaleString('ko-KR')} mm`, ext: [[new THREE.Vector3(x1, Ht, z1), new THREE.Vector3(x1 + 0.47, Ht, z1)]] },
    { a: new THREE.Vector3(-wb / 2, 0.01, z0 - 0.42), b: new THREE.Vector3(wb / 2, 0.01, z0 - 0.42), label: `WB 축거 ${Math.round(wb * 1000).toLocaleString('ko-KR')} mm` },
  ];
  for (const d of DIM) {
    const pts = [d.a.x, d.a.y, d.a.z, d.b.x, d.b.y, d.b.z]; const dir = d.b.clone().sub(d.a).normalize(), side = new THREE.Vector3(0, 1, 0).cross(dir).normalize().multiplyScalar(0.05); if (side.lengthSq() < 1e-6) side.set(0.05, 0, 0);
    for (const e of [d.a, d.b]) pts.push(e.x - side.x, e.y - side.y, e.z - side.z, e.x + side.x, e.y + side.y, e.z + side.z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const l = new THREE.LineSegments(g, dimMat); l.renderOrder = 10; dims.add(l);
    if (d.ext) { const ep: number[] = []; for (const [p, q] of d.ext) ep.push(p.x, p.y, p.z, q.x, q.y, q.z); const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); const el = new THREE.LineSegments(eg, extMat); el.renderOrder = 10; dims.add(el); }
  }

  function placeBox(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, sec: number, k: number) {
    const d = b.clone().sub(a), len = d.length();
    m.position.copy(a).addScaledVector(d, k / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    m.scale.set(Math.max(1e-4, len * k), sec, sec);
  }

  // ---- 카메라(Scene:82-95): 방향·화각·거리 공식 ----
  const proj = (a: THREE.Vector3) => (Math.abs(a.x) * L + Math.abs(a.y) * Ht + Math.abs(a.z) * Wd) / 2;
  let W = 1, H = 1;
  const tmp = new THREE.Vector3();
  function placeCamera(v: View) {
    const showroom = v.mode === 'show';
    const fov = showroom ? 30 : 40;
    const dir0 = showroom ? new THREE.Vector3(-1, 0.26, 1) : new THREE.Vector3(-1, 0.42, 1);
    const spread = showroom ? 1.62 : v.mode === 'mission' ? 1.22 : 1.08;
    const dir = dir0.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), v.az);
    const target = new THREE.Vector3(0, Ht / 2 - (showroom ? 0.3 : 0), 0);
    const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up, dir).normalize(), up2 = new THREE.Vector3().crossVectors(dir, right).normalize();
    const vt = Math.tan(THREE.MathUtils.degToRad(fov / 2)), aspect = v.stageW / H, ht = vt * aspect;
    const dist = (Math.max(proj(right) / ht, proj(up2) / vt) + proj(dir)) * spread;
    camera.fov = fov; camera.aspect = W / H;
    camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target);
    camera.setViewOffset(W, H, -((v.stageX + v.stageW / 2) - W / 2), 0, W, H);   // 3D 칸 가운데로(패널에 가린 곳 빼고)
    camera.updateProjectionMatrix();
    scene.background = new THREE.Color(showroom ? 0x04060a : 0x070a0e);
    scene.fog = showroom ? new THREE.Fog(0x04060a, 10, 26) : new THREE.Fog(0x070a0e, 12, 34);
    renderer.toneMappingExposure = showroom ? 0.95 : 1.1;
    hemi.intensity = showroom ? 0.5 : 1.05; key.intensity = showroom ? 1.2 : 1.9; key.castShadow = !showroom; rim.intensity = showroom ? 2.6 : 1.0; fill.intensity = showroom ? 0.9 : 0.45; spot.visible = showroom;
  }

  const setOp = (m: THREE.Material | THREE.Material[], o: number) => { for (const x of Array.isArray(m) ? m : [m]) { (x as THREE.Material & { opacity: number }).opacity = o; x.visible = o > 0.003; } };
  function applyFrame(F: ReturnType<typeof makeFrame>, v: View, vis: number) {
    const cs = F.R.cases.service_vertical, smax = cs.max_stress;
    const xr = L / 2 + 0.3, xf = -L / 2 - 0.3, front = xf + (xr - xf) * v.grow;
    const dmaxM = Math.max(...cs.disp.map((d) => Math.hypot(d[0], d[1], d[2])));
    const nodePos = F.R.nodes.map((n, i) => { const p = P(n); if (v.deform) { const d = cs.disp[i]; p.add(tmp.set(d[0], d[2], d[1]).multiplyScalar(v.deform)); } return p; });
    void dmaxM;
    F.mems.forEach((m, i) => {
      const a = nodePos[m.a], b = nodePos[m.b];
      // 자라기: 앞에서 뒤로 — 앞쪽 끝이 띠를 지나면 시작점에서 끝점으로
      const k = Math.min(1, Math.max(0, (front - m.xmin) / 0.35));
      const [s0, s1] = a.x <= b.x ? [a, b] : [b, a];
      placeBox(m.mesh, s0, s1, m.sec, k);
      const vis2 = k > 0.001 ? vis : 0;
      m.mat.opacity = vis2; m.mesh.visible = vis2 > 0.003; m.mat.transparent = vis2 < 0.999; m.mat.depthWrite = vis2 > 0.5;
      // 색: 재료 표시 ↔ 응력(Turbo)
      const [r, g, bl] = turbo(cs.stress[i] / smax);
      const base = new THREE.Color(v.mode === 'job' ? 0x9cc3e0 : v.mode === 'show' || v.mode === 'mission' ? 0xc7d2dc : 0xaec6d8);
      const res = new THREE.Color().setRGB(r, g, bl, THREE.SRGBColorSpace);   // Turbo 값 = 화면(sRGB) 색
      m.mat.color.copy(base).lerp(res, v.result);
      m.mat.metalness = 0.82 + (0.08 - 0.82) * v.result; m.mat.roughness = 0.36 + (0.5 - 0.36) * v.result;
      m.mat.emissive.copy(res).multiplyScalar(0.22 * v.result);
      // 자라는 끝·해석 띠의 빛
      let glow = 0;
      if (v.glow > 0) glow = Math.max(0, 1 - Math.abs(front - (m.xmin + 0.2)) / 0.4) * v.glow;
      if (v.sweep !== null) glow = Math.max(glow, Math.max(0, 1 - Math.abs(v.sweep - (a.x + b.x) / 2) / 0.28) * 0.9);
      if (glow > 0) m.mat.emissive.add(new THREE.Color(0x7cc4ff).multiplyScalar(glow * 0.9));
    });
    F.joints.forEach((j, i) => { j.position.copy(nodePos[i]); j.visible = vis > 0.003 && P(F.R.nodes[i]).x < front + 0.1; });
    F.jmat.color.set(v.result > 0.5 ? 0x3c4650 : 0x8796a4); F.jmat.opacity = vis; F.jmat.transparent = vis < 0.999;
  }

  return {
    setSize(w: number, h: number, pr: number) { W = w; H = h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); },
    render(v: View) {
      placeCamera(v);
      const cur = v.rev === 'initial' ? F1 : F2, other = v.rev === 'initial' ? F2 : F1;
      other.g.visible = false; cur.g.visible = true;
      applyFrame(cur, v, v.frame);
      ghost.visible = v.ghost > 0.003; ghostMat.opacity = 0.22 * v.ghost;
      (v.rev === 'initial' ? U2 : U1).visible = false;
      const U = v.rev === 'initial' ? U1 : U2; U.visible = v.deform !== 0 && v.frame > 0.5; undeformMat.opacity = 0.38;
      LD1.visible = v.rev === 'initial' && v.loads > 0.003; LD2.visible = v.rev === 'final' && v.loads > 0.003; loadMat.opacity = v.loads; supMat.opacity = v.loads;
      setOp(paintMats, v.paint); bodyPaint.visible = v.paint > 0.003; for (const m of paintMats) { const tr = v.paint < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.depthWrite = !tr; }
      xrayMat.opacity = 0.1 * v.xray; bodyX.visible = v.xray > 0.003; edgeMat.opacity = (v.mode === 'mission' || v.mode === 'job' ? 0.5 : 0.32) * v.xray; bodyEdges.visible = v.xray > 0.003;
      setOp(partMats, v.parts); parts.visible = v.parts > 0.003; for (const c of inner) c.visible = v.mode !== 'show';   // 쇼룸 = 칠한 외장 안은 안 보임
      dims.visible = v.dims > 0.003; dimMat.opacity = 0.85 * v.dims; extMat.opacity = 0.35 * v.dims;
      show.visible = v.mode === 'show'; grid.visible = v.mode !== 'show'; pool.visible = v.mode !== 'show';
      car.rotation.y = v.mode === 'show' ? v.t * 0.16 : 0;
      renderer.render(scene, camera);
    },
    /** 3D 점 → 캔버스 CSS px(라벨용) */
    project(p: THREE.Vector3) { const q = p.clone().applyMatrix4(car.matrixWorld).project(camera); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H] as [number, number]; },
    dimLabels: DIM.map((d) => ({ at: d.a.clone().lerp(d.b, 0.5), label: d.label })),
    loadLabel: (rev: 'initial' | 'final') => maxLoadNode(rev === 'initial' ? R1 : R2),
    dispose() { renderer.dispose(); pmrem.dispose(); },
  };
}
export type OfScene = ReturnType<typeof createOfScene>;
