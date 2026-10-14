// @ts-nocheck — 비행 대표 장면(입체·실시간). 이야기 = 기존 홈페이지 비행 장면 9비트(시동 → 비행 → 일몰 → 주변 → 착륙) 그대로,
// 무대 = 실제 지형(강원 산간, Copernicus DEM + Sentinel-2) 위 가상 기지 헬기장, 헬기 = 3면도·사진으로 직접 만든 H225.
// 카메라는 서북서(285°)만 보고 좌우로 돌지 않는다 — 기지 뒤 가장 높은 산이 정면, 해는 왼쪽에서 진다. 오르내림·거리만 바뀐다.
import * as THREE from 'three';
import { createTerrain } from './terrain';
import { createSky } from './sky';
import { createTrees, createHouses, createLights, createTrack } from './world';
import { DEG, smooth, lerp } from './atmo';
import { createAtmosphere } from './atmosphere';
import { T, HOLD, POS, DUR } from './timeline';
import { drawPhone, buildMapImage, phoneLayout } from './phone';
import { drawHud } from './hud';

THREE.ColorManagement.enabled = true;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const sm = (a: number, b: number, x: number) => smooth(a, b, x);
export const AZ = 285;                 // 카메라가 보는 방위(°)

export function createFlightScene(renderer, ov2d: HTMLCanvasElement, D, opts) {
  const { meta, G, route } = D;
  const RT = route.times;
  const scene = new THREE.Scene();
  const U = {
    uSunDir: { value: new THREE.Vector3(0, 0.1, -1).normalize() }, uSunEl: { value: 5 }, uSunCol: { value: new THREE.Vector3(1, 0.6, 0.3) },
    uSkyUp: { value: new THREE.Vector3(0.1, 0.12, 0.2) }, uSkyDown: { value: new THREE.Vector3(0.02, 0.02, 0.02) }, uMoonDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
    uExposure: { value: 1 }, uTime: { value: 0 }, uNight: { value: 0 }, uCam: { value: new THREE.Vector3() },
    tTrans: { value: null }, tMS: { value: null }, tSkyView: { value: null },
  };
  const atm = createAtmosphere(renderer, D.atm);
  U.tTrans.value = atm.tTrans; U.tMS.value = atm.tMS; U.tSkyView.value = atm.skyView;
  let irrKey = '', irrCache = null;
  // ---------- 지형·하늘
  const terr = createTerrain(renderer, meta, G, D.colorBmp, D.far, U);
  scene.add(terr.farMesh, terr.mesh);
  const sky = createSky(U); scene.add(sky.mesh);
  const trees = createTrees(G, terr, U); trees?.meshes.forEach((m) => scene.add(m));
  const houses = createHouses(G, terr, U); if (houses) scene.add(houses.mesh);
  const lights = createLights(G, U); scene.add(lights.pts);
  const track = createTrack(route, terr, U); scene.add(track.mesh);

  // ---------- 해(three 재질용)·주변광(하늘 환경 지도)
  const sunL = new THREE.DirectionalLight(0xffffff, 1);
  sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.bias = -0.0003; sunL.shadow.normalBias = 0.04;
  const sc = sunL.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 1400;
  scene.add(sunL, sunL.target);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = createSky(U); envSky.mesh.scale.setScalar(40); envScene.add(envSky.mesh);
  let envRT = null, envEl = 999;

  // ---------- 기지 헬기장·능선 헬기장
  const BASE = route.waypoints[0];
  const baseRoot = D.base;
  baseRoot.position.set(BASE.x, G.baseElev - 0.12, BASE.z);
  scene.add(baseRoot);
  const ridgePad = baseRoot.getObjectByName('ridge_pad');
  const TRAIN = route.waypoints.find((w) => w.name === '능선 헬기장');
  if (ridgePad) { baseRoot.remove(ridgePad); ridgePad.position.set(TRAIN.x, G.ridgeElev - 0.15, TRAIN.z); scene.add(ridgePad); }
  const pad0 = new THREE.Vector3(); baseRoot.getObjectByName('pad_0').getWorldPosition(pad0);
  // 불빛 세기 — 장면 단위(빛 1 = 약 4만 lx, 광휘 1 = 4만 cd/m²)로 실제 등기구 값에서. 노출이 밝기를 정하므로 낮에는 묻히고 박명에 살아난다
  const LT = {
    flood: 30,          // 투광등 광도(÷4만 cd) — 착륙대 조도 ≈ 300 lx: 해 −3.5° 하늘빛의 약 2배(실제 박명의 투광 비율)
    landing: 7.5,       // 착륙등 30만 cd
    window: 0.005,      // 불 켜진 창(200 cd/m²)
    hangarIn: 0.004,    // 열린 격납고 문 안(바닥 500 lx)
    glow: { flood: 0.03, tlof: 0.004, nav: 0.003, beacon: 0.014, strobe: 0.05, landing: 0.06 },   // 눈부심 점(더하기 섞기)
  };
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,.5)'); g.addColorStop(0.4, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  const sprite = (col, size, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(col).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(size); return s; };
  const padLights = [];
  baseRoot.traverse((o) => {
    if (o.name.startsWith('L_tlof_')) { const s = sprite(0x40ff70, 0.9, LT.glow.tlof); o.add(s); padLights.push(s); }
    if (o.name.startsWith('L_flood_')) { const s = sprite(0xffe2b0, 3.2, LT.glow.flood); o.add(s); padLights.push(s); }
  });
  const floods = [];
  baseRoot.traverse((o) => {
    if (o.name.startsWith('L_flood_')) {
      const L = new THREE.SpotLight(0xffd9a8, 0, 0, 0.75, 0.6, 2); L.position.copy(o.position); const tgt = new THREE.Object3D();
      const aim = o.userData?.aim; if (aim) tgt.position.set(aim[0], aim[1], aim[2]);
      baseRoot.add(L, tgt); L.target = tgt; floods.push(L);
    }
  });
  const nightMats = [];
  baseRoot.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const m = o.material; if (m && (m.name === 'window' || m.name === 'hangar_in')) nightMats.push(m); } });
  if (ridgePad) ridgePad.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  // 풍향기 자루(주황·흰 줄, 서풍 약 6 kt → 동쪽으로 늘어짐)
  const sockPivot = new THREE.Group();
  { const ws = baseRoot.getObjectByName('windsock'); if (ws) ws.add(sockPivot);
    const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#f4f1ea' : '#f06a22'; x.fillRect(i * 12.8, 0, 12.8, 8); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.CylinderGeometry(0.42, 0.16, 2.8, 16, 4, true); g.rotateZ(-Math.PI / 2); g.translate(1.4, 0, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
    const sock = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85 })); sock.castShadow = true; sockPivot.add(sock); }

  // ---------- 물체마다 산 그림자: three 재질은 해 빛(DirectionalLight) 하나를 같이 받으므로, 셰이더에서 그 물체 자리의 '해 보임'을 곱한다
  const visHeliU = { value: 1 }, visBaseU = { value: 1 }, visRidgeU = { value: 1 };
  const LIT = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= uSunVis;');
  const sunVisMat = (root, U_) => root?.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.userData.sv) continue; m.userData.sv = 1;
      m.onBeforeCompile = (sh) => { sh.uniforms.uSunVis = U_; sh.fragmentShader = `uniform float uSunVis;${'\n'}` + sh.fragmentShader.replace('#include <lights_fragment_begin>', LIT); };
      m.customProgramCacheKey = () => 'sunvis';
    }
  });

  // ---------- 헬기
  const heli = D.heli;
  heli.rotation.order = 'YXZ';
  heli.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 1.0; } });
  scene.add(heli);
  const rotorM = heli.getObjectByName('rotor_main'), rotorT = heli.getObjectByName('rotor_tail');
  sunVisMat(heli, visHeliU); sunVisMat(ridgePad, visRidgeU); sunVisMat(baseRoot, visBaseU);
  // 회전 원판(빠르게 돌면 날개 대신): 반지름 방향 짙기 + 날개 다섯 자국이 느리게 도는 것처럼(30fps 카메라의 겉보기)
  const discMat = (r0, nb) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uPh: { value: 0 }, uCol: { value: new THREE.Color(0.10, 0.105, 0.11) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uA, uPh; uniform vec3 uCol; varying vec2 vP;
      void main(){ float r = length(vP) / ${r0.toFixed(3)}; if (r > 1.0 || r < 0.12) discard;
        float th = atan(vP.y, vP.x);
        float streak = pow(0.5 + 0.5 * cos(${nb}.0 * (th - uPh)), 10.);
        float a = (0.16 + 0.42 * streak) * smoothstep(1.0, 0.94, r) * smoothstep(0.12, 0.3, r) * uA;
        gl_FragColor = vec4(uCol, a); }`,
  });
  let discM = null, discT = null;
  if (rotorM) { const m = new THREE.Mesh(new THREE.CircleGeometry(8.1, 96), discMat(8.1, 5)); m.rotation.x = -Math.PI / 2; m.position.y = -0.06; m.renderOrder = 8; rotorM.add(m); discM = m; }
  if (rotorT) { const m = new THREE.Mesh(new THREE.CircleGeometry(1.58, 48), discMat(1.58, 4)); m.rotation.y = Math.PI / 2; m.position.x = -0.04; m.renderOrder = 8; rotorT.add(m); discT = m; }
  const bladeMeshes = [];
  rotorM?.traverse((o) => { if (o.isMesh && o !== discM && o.material?.name === 'blade') bladeMeshes.push(o); });
  const tBlades = []; rotorT?.traverse((o) => { if (o.isMesh && o !== discT && o.material?.name === 'blade_tr') tBlades.push(o); });
  // 항법등·충돌방지등·착륙등
  const heliLights = {};
  heli.traverse((o) => {
    if (!o.name.startsWith('L_')) return;
    const col = o.userData?.color;
    const k = col === 'landing' ? LT.glow.landing : o.name.includes('beacon') ? LT.glow.beacon : o.name.includes('strobe') ? LT.glow.strobe : LT.glow.nav;
    const s = sprite(col === 'red' ? 0xff3030 : col === 'green' ? 0x30ff60 : col === 'landing' ? 0xfff4dd : 0xffffff, col === 'landing' ? 1.6 : 0.7, k);
    o.add(s); heliLights[o.name] = s;
  });
  const landLight = new THREE.SpotLight(0xfff1dc, 0, 0, 0.32, 0.5, 2);
  const landTgt = new THREE.Object3D(); heli.add(landLight, landTgt);
  landLight.position.set(0, 0.7, 4.2); landTgt.position.set(0, -20, 40); landLight.target = landTgt;

  // ---------- 경로 조회
  const P = route.path, NP = P.x.length;
  const pathAt = (m) => {      // 앱 시각(17시 뒤 분) → 경로 위치·방향
    let lo = 0, hi = NP - 1;
    if (m <= P.t[0]) hi = 1; else if (m >= P.t[NP - 1]) lo = NP - 2;
    else while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (P.t[mid] <= m) lo = mid; else hi = mid; }
    const t0 = P.t[lo], t1 = P.t[hi], f = t1 > t0 ? clamp((m - t0) / (t1 - t0), 0, 1) : 0;
    // 점 사이 = Catmull–Rom(점 간격 약 40 m 에서 선형이면 점마다 속도가 계단처럼 바뀌어 가까운 카메라에서 떨림)
    const i0 = Math.max(0, lo - 1), i3 = Math.min(NP - 1, hi + 1);
    const cr = (A) => { const p0 = A[i0], p1 = A[lo], p2 = A[hi], p3 = A[i3], f2 = f * f, f3 = f2 * f;
      return 0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f3); };
    const x = cr(P.x), z = cr(P.z), y = cr(P.alt);
    const s = lerp(P.s[lo], P.s[hi], f), kt = lerp(P.kt[lo], P.kt[hi], f);
    return { x, y, z, s, kt, i: lo + f };
  };
  const headingAt = (i) => {   // 경로 방향(°, 북 0 → 동 90). 머묾(같은 자리 점)에서는 앞뒤로 넓혀 실제로 움직인 방향
    let a = Math.max(0, Math.floor(i) - 3), b = Math.min(NP - 1, Math.floor(i) + 4);
    for (let w = 0; w < 60 && Math.hypot(P.x[b] - P.x[a], P.z[b] - P.z[a]) < 2; w++) { a = Math.max(0, a - 1); b = Math.min(NP - 1, b + 1); }
    return (Math.atan2(P.x[b] - P.x[a], -(P.z[b] - P.z[a])) / DEG + 360) % 360;
  };
  const dAng = (a, b) => ((b - a + 540) % 360) - 180;          // a → b 가장 짧은 회전(°)
  const lerpAng = (a, b, k) => (a + dAng(a, b) * k + 360) % 360;
  const sunAt = (m) => {       // [고도, 방위]
    const S = route.sun; const f = clamp(m / 0.5, 0, S.length - 1.001), i = Math.floor(f), k = f - i;
    return [lerp(S[i][1], S[i + 1][1], k), lerp(S[i][2], S[i + 1][2], k)];
  };
  const moonAt = (m) => { const S = route.moon; const f = clamp(m / 2.5, 0, S.length - 1.001), i = Math.floor(f), k = f - i; return [lerp(S[i][1], S[i + 1][1], k), lerp(S[i][2], S[i + 1][2], k)]; };
  const dirFrom = (el, az, out) => out.set(Math.cos(el * DEG) * Math.sin(az * DEG), Math.sin(el * DEG), -Math.cos(el * DEG) * Math.cos(az * DEG));
  // 산이 해를 가리는지(헬기·헬기장 점): 해 쪽으로 걸어가며 올려본 각
  const sunVisAt = (x, y, z, el, az) => {
    if (el < -1) return 0;
    const dx = Math.sin(az * DEG), dz = -Math.cos(az * DEG);
    let best = -1;
    for (let d = 40; d < 26000; d *= 1.05) {
      const hh = terr.hAt(x + dx * d, z + dz * d); const ang = Math.atan2(hh - y, d) / DEG - d / 12742000 * 0.87 / DEG;
      if (ang > best) best = ang;
    }
    return sm(-0.3, 0.3, el - best);
  };

  // ---------- 앱 시각표(비트 → 17시 뒤 분)
  // 2a = 큰골을 지나 서쪽 능선으로(헬기가 카메라 방향으로 멀어져 궤적이 화면 아래에서 헬기까지 이어진다), 4a = 능선 헬기장을 떠난 직후(일몰 직후 하늘빛)
  const M = [RT.start - 0.1, RT.start + 0.35, RT.takeoff + 0.55, RT.takeoff + 7.0, RT.takeoff + 13.0, RT.sunset + 0.3, RT.train_lift + 1.4, RT.land + 0.6, RT.stop + 0.8];
  // 비트 b 의 머묾이 끝난 순간의 앱 시각 = 다음 전환의 출발점(머묾 동안 시간이 흐르므로 M[b] 보다 조금 뒤)
  const S0 = (b) => M[b] + (b === 0 ? T[1][0] : HOLD) / 60;
  function appMinutes(pos, t) {
    const b = Math.floor(pos), k = pos - b;
    if (pos >= 8) return M[8] + Math.max(0, t - T[8][1]) / 60;
    // 머묾 동안은 실제 시간처럼 흐른다(초 단위)
    const hold = (bb) => { const [, e] = T[bb] || [0, 0]; return Math.max(0, t - e) / 60; };
    if (k === 0) return M[b] + (b === 0 ? t / 60 : hold(b));
    if (b === 1) {   // 이륙: 앞 22% = 대기 시간 빨리 감기, 그 뒤 = 실제의 약 2배
      if (k < 0.22) return lerp(S0(1), RT.takeoff, eio(k / 0.22));
      return RT.takeoff + (k - 0.22) / 0.78 * (M[2] - RT.takeoff);
    }
    if (b === 6) {   // 착륙 접근
      if (k < 0.62) return lerp(S0(6), RT.land - 0.30, eio(k / 0.62));
      return lerp(RT.land - 0.30, RT.land, (k - 0.62) / 0.38);
    }
    return lerp(S0(b), M[b + 1], k);
  }

  // ---------- 화면 배치(덧그림 논리 1920×1080)
  let W = 1920, Hh = 1080;
  const camFar = new THREE.PerspectiveCamera(36, 16 / 9, 900, 420000);
  const camNear = new THREE.PerspectiveCamera(36, 16 / 9, 0.4, 1600);
  function resize(w, h) { W = w; Hh = h; ov2d.width = w; ov2d.height = h; lights.uniforms.uPx.value = h / 1080; }
  const g2 = ov2d.getContext('2d');

  // ---------- 상태
  const vTmp = new THREE.Vector3(), vTmp2 = new THREE.Vector3();
  const heliPos = new THREE.Vector3(), camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
  let rotorAng = 0, tailAng = 0, lastT = 0, envFrame = 0;
  const wb = [1, 1, 1];
  const parkHead0 = 205, landHead = 32;

  // 앱 시각을 영상 시각 ±0.48초로 고르게(삼각 가중): 전환 끝(빨리 감기 → 실제 속도)에서 헬기 속도가 한 장에 바뀌던 것을 이어지게
  function mS(t) {
    let sum = 0, wsum = 0;
    for (let j = -4; j <= 4; j++) { const tt = clamp(t + j * 0.12, 0, DUR - 0.001), w = 5 - Math.abs(j); sum += appMinutes(POS(tt), tt) * w; wsum += w; }
    return sum / wsum;
  }
  // 비행 중 방위 = 영상 시각 ±0.36초 안 경로 방향의 원형 평균(삼각 가중). 압축된 시간에서 꺾이는 곳(웨이포인트)이 한 장에 70° 넘게
  // 튀던 것을 부드러운 선회로 — 장마다 같은 t 면 같은 값(대체 영상 렌더와 실시간이 같다)
  function smoothHead(t) {
    let sx = 0, sz = 0;
    for (let j = -6; j <= 6; j++) {
      const tt = clamp(t + j * 0.06, 0, DUR - 0.001), w = 7 - Math.abs(j);
      const hd = headingAt(pathAt(appMinutes(POS(tt), tt)).i) * DEG;
      sx += Math.sin(hd) * w; sz += Math.cos(hd) * w;
    }
    return (Math.atan2(sx, sz) / DEG + 360) % 360;
  }
  function heliState(pos, t, m) {
    // 반환: 위치·자세(방위·키놀이·옆놀이)·로터 속도(0..1)
    const out = { x: pad0.x, y: pad0.y, z: pad0.z, head: parkHead0, pitch: 0, roll: 0, rpm: 0, onGround: true, landing: 0 };
    const b = Math.floor(pos), k = pos - b;
    // 로터: 시동(1a→1b 전환 15%부터 차오름) → 착륙 후 시동종료(5a→5b 전환 30%부터 줄어듦)
    out.rpm = sm(0.12, 0.95, pos) ;
    if (pos > 7) out.rpm *= 1 - 0.85 * sm(7.28, 8.0, pos);
    if (pos < 1.0 + 0.22) return out;                         // 기지 패드 위(로터만)
    if (pos < 2) {                                            // 이륙 연출
      const kk = (pos - 1);
      const lift = sm(0.22, 0.48, kk), dep = sm(0.62, 1.0, kk);
      const p0 = pathAt(RT.takeoff), hd = headingAt(Math.max(p0.i, 6));
      const yaw = lerpAng(parkHead0, hd, eio(sm(0.42, 0.66, kk)));
      out.head = yaw; out.onGround = lift < 0.02;
      out.y = pad0.y + 4.5 * eio(lift);
      out.pitch = 1.5 * sm(0.25, 0.4, kk) * (1 - sm(0.4, 0.6, kk)) - 5.5 * dep;
      if (kk > 0.62) {
        const pp = pathAt(m);
        out.x = lerp(pad0.x, pp.x, dep); out.z = lerp(pad0.z, pp.z, dep); out.y = lerp(out.y, Math.max(out.y, pp.y - 2.5), dep);   // 경로 고도로 서서히(한 장에 17 m 튀던 것)
      }
      return out;
    }
    // 경로 비행(능선 헬기장 접지·기지 착륙 포함)
    const pp = pathAt(m);
    out.x = pp.x; out.z = pp.z; out.y = pp.y - 2.5; out.onGround = false;
    out.head = smoothHead(t);
    // 옆놀이: 방향 바뀜 × 속도
    const h1 = headingAt(Math.max(0, pp.i - 6)), h2 = headingAt(Math.min(NP - 1, pp.i + 6));
    let dh = ((h2 - h1 + 540) % 360) - 180;
    const ds = Math.max(1, P.s[Math.min(NP - 1, Math.floor(pp.i) + 6)] - P.s[Math.max(0, Math.floor(pp.i) - 6)]);
    const v = pp.kt * 0.5144, omega = (dh * DEG) / (ds / Math.max(v, 1));
    out.roll = clamp(Math.atan(v * omega / 9.81) / DEG, -28, 28);
    out.pitch = -3.5 * sm(30, 90, pp.kt);
    // 능선 헬기장: 접지 동안
    if (m >= RT.train_touch - 0.05 && m <= RT.train_lift + 0.05) { out.roll *= 0.2; out.pitch = 0; out.onGround = m > RT.train_touch && m < RT.train_lift; }
    // 기지 착륙: 마지막 0.3분 = 제자리 비행 → 접지, 방위를 에이프런 축으로
    if (pos >= 6) {
      const kk = pos >= 7 ? 1 : (pos - 6);
      const hov = sm(0.60, 0.80, kk), td = sm(0.84, 0.98, kk);
      out.x = lerp(out.x, pad0.x, hov); out.z = lerp(out.z, pad0.z, hov);
      out.y = lerp(out.y, pad0.y + 4.5, hov) - 4.5 * td * hov;
      out.y = Math.max(out.y, pad0.y);
      out.head = lerpAng(out.head, landHead, eio(sm(0.62, 0.86, kk)));
      out.pitch = lerp(out.pitch, 3.5, sm(0.5, 0.66, kk) * (1 - sm(0.7, 0.84, kk)));
      out.roll *= 1 - hov; out.onGround = td > 0.98;
    }
    return out;
  }

  // 카메라 열쇠(방위 고정, 비트마다 대상·거리·내려보는 각·화각·대상의 화면 가로 위치)
  function camKey(b, hs) {
    const tk = (globalThis as any).__flCamTest?.[b];        // 점검용: 비트 카메라 바꿔 보기 {x, z, d, el, ox}
    if (tk) return { t: new THREE.Vector3(tk.x, terr.hAt(tk.x, tk.z), tk.z), d: tk.d, el: tk.el, fov: 36, ox: tk.ox ?? 0.36 };
    const hp = new THREE.Vector3(hs.x, hs.y + 2.3, hs.z);
    const along = (m) => { const p = pathAt(m); return new THREE.Vector3(p.x, terr.hAt(p.x, p.z), p.z); };
    switch (b) {
      // 1a: 비행장 전체(격납고·착륙대 표식·풍향기·투광등)와 뒤 산 — 1b 에서 헬기 쪽으로 천천히 다가간다
      case 0: return { t: new THREE.Vector3(pad0.x - 10, pad0.y + 3.0, pad0.z + 10), d: 96, el: 6.5, fov: 34, ox: 0.40 };
      case 1: return { t: new THREE.Vector3(pad0.x, pad0.y + 2.4, pad0.z), d: 38, el: 6.0, fov: 34, ox: 0.38 };
      case 2: return { t: hp, d: 115, el: 9, fov: 34, ox: 0.38 };
      case 3: { const x = 5000, z = -6000; return { t: new THREE.Vector3(x, terr.hAt(x, z), z), d: 16000, el: 11, fov: 36, ox: 0.36 }; }     // 기지 뒤 높이: 순찰 고리 전체가 겹겹 능선(산그리메) 위에 — 궤적이 그려지고 카메라는 거의 서 있다
      case 4: { const x = 3000, z = -5500; return { t: new THREE.Vector3(x, terr.hAt(x, z), z), d: 16000, el: 11, fov: 36, ox: 0.34 }; }     // 같은 자리에서 조금 앞으로(2 km) — 고리를 다 돈 궤적
      case 5: return { t: new THREE.Vector3(TRAIN.x, G.ridgeElev + 3, TRAIN.z), d: 240, el: 10, fov: 30, ox: 0.40 };
      case 6: { const x = 4500, z = -4500; return { t: new THREE.Vector3(x, terr.hAt(x, z), z), d: 17000, el: 10.5, fov: 36, ox: 0.37 }; }   // 다시 기지 뒤 높이(저녁놀): 능선 헬기장·큰봉·기지가 한 화면, 기지로 직행선
      case 7: return { t: new THREE.Vector3(pad0.x - 6, pad0.y + 3.0, pad0.z + 6), d: 80, el: 7.5, fov: 34, ox: 0.39 };
      default: return { t: new THREE.Vector3(pad0.x - 3, pad0.y + 2.8, pad0.z + 3), d: 62, el: 7.5, fov: 34, ox: 0.39 };
    }
  }
  const heliAtM = (m) => { const p = pathAt(m); return { x: p.x, y: p.y - 2.5, z: p.z }; };
  const TALL = !!(globalThis as any).__flTall;       // 세로 썸네일(4:5): 대상을 가운데로, 조금 물러서
  function camAt(pos, hs) {
    const c = camAt0(pos, hs);
    if (TALL) { c.ox = 0.5; c.d *= 1.55; }
    return c;
  }
  // 확대·이동 길(van Wijk & Nuij 2003, d3.interpolateZoom 과 같은 식, ρ = √2): 멀리 옮길 때는 물러나 높이 올라 옮기고 내려앉는다 —
  // 화면에서 느끼는 속도가 길 내내 같아서(가운데 몰림 없음) 수 km 를 옮겨도 땅이 빠르게 쓸리지 않는다. w = 시야 너비(거리에 비례)
  function zoomPath(A, B, e) {
    const rho = Math.SQRT2, w0 = A.d, w1 = B.d, dx = B.t.x - A.t.x, dz = B.t.z - A.t.z, d2 = dx * dx + dz * dz;
    if (d2 < 1e-6) return [e, w0 * Math.exp(Math.log(w1 / w0) * e)];
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + 4 * d2) / (2 * w0 * 2 * d1), b1 = (w1 * w1 - w0 * w0 - 4 * d2) / (2 * w1 * 2 * d1);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / rho, s_ = e * S;
    const u = (w0 / (2 * d1)) * (Math.cosh(r0) * Math.tanh(rho * s_ + r0) - Math.sinh(r0));
    return [u, (w0 * Math.cosh(r0)) / Math.cosh(rho * s_ + r0)];
  }
  function camAt0(pos, hs) {
    const b = Math.floor(pos), k = pos - b;
    // 이륙 뒤 → 비행(2→3): 출발점은 2비트 끝의 헬기 자리로 고정(시간이 빨리 흐르는 헬기를 낮게 쫓지 않게)
    const A = b === 2 && k > 0 ? camKey(2, heliAtM(mS(T[3][0]))) : camKey(b, hs);   // 머묾 끝 그 순간의 헬기 자리(고른 시각과 같은 값)
    if (k === 0 || b >= 8) return A;
    const B = camKey(b + 1, hs);
    let e = k;                                       // 비트 위치가 이미 들고 남(timeline POS)
    if (b === 1) e = sm(0.3, 1.0, k);               // 이륙: 떠오를 때부터 따라 올라간다
    if (b === 6) { const q = sm(0.0, 0.92, k); e = q * q * q * (q * (q * 6 - 15) + 10); }   // 착륙: 내려오며 패드로(이 전환은 선형 시간)
    const [u, w] = zoomPath(A, B, e);
    const t = new THREE.Vector3().lerpVectors(A.t, B.t, u);
    // 이륙: 떠오르는 헬기를 따라간다. 귀환→착륙: 앞 62%는 시간이 빨리 흐르므로 카메라는 기지로 내려앉기만, 헬기는 마지막 접근에서만 살짝
    if (b === 1) t.lerp(new THREE.Vector3(hs.x, hs.y + 2.3, hs.z), sm(0.4, 0.9, k));
    if (b === 6) t.lerp(new THREE.Vector3(hs.x, hs.y + 2.3, hs.z), sm(0.62, 0.74, k) * (1 - sm(0.84, 1.0, k)) * 0.5);
    // 기지로 내려앉는 끝: 기지 동쪽 언덕을 넘도록 잠깐 더 내려본다
    const el = lerp(A.el, B.el, e) + (b === 6 ? 14 * Math.sin(Math.PI * sm(0.35, 1.0, e)) : 0);
    return { t, d: w, el, fov: lerp(A.fov, B.fov, e), ox: lerp(A.ox, B.ox, e) };
  }

  // ---------- 그리기
  let quality = { shadows: true, trees: 1 };
  function setQuality(q) { quality = { ...quality, ...q }; trees?.setCount(quality.trees); sunL.castShadow = !!quality.shadows; terr.setDetail(quality.detail ?? 1); }

  function render(pos, t, target) {
    const dt = clamp(t - lastT, 0, 0.1); lastT = t;
    const m = mS(t);
    U.uTime.value = t;
    // 해·달
    const [sel, saz] = sunAt(m);
    U.uSunEl.value = sel; dirFrom(sel, saz, U.uSunDir.value);
    const sd = U.uSunDir.value;
    const [mel, maz] = moonAt(m); dirFrom(mel, maz, U.uMoonDir.value);
    U.uNight.value = sm(-0.2, -4.5, sel);
    terr.uniforms.uHorT.value = clamp((saz - opts.sunAz[0]) / (opts.sunAz[1] - opts.sunAz[0]), 0, 1);

    // 헬기
    const hs = heliState(pos, t, m);
    heli.position.set(hs.x, hs.y, hs.z);
    heli.rotation.set(-hs.pitch * DEG, (180 - hs.head) * DEG, hs.roll * DEG);   // 모형 기수 = +z. 키놀이 + = 기수 위, 옆놀이 + = 오른쪽으로 기움
    heliPos.copy(heli.position);
    // 로터: 위에서 보아 시계 방향(three y 회전 음수). 최고 265 rpm = 4.4 회/초 — 30fps 에서는 원판으로
    const rpm = hs.rpm;
    rotorAng -= dt * rpm * 4.42 * Math.PI * 2; tailAng += dt * rpm * 21.5 * Math.PI * 2;
    if (rotorM) rotorM.rotation.y = rotorAng;
    if (rotorT) rotorT.rotation.x = tailAng;
    const blur = sm(0.35, 0.8, rpm);
    if (discM) { discM.material.uniforms.uA.value = blur; discM.material.uniforms.uPh.value = -t * 0.9; }
    if (discT) { discT.material.uniforms.uA.value = blur * 0.9; discT.material.uniforms.uPh.value = t * 1.7; }
    bladeMeshes.forEach((o) => (o.visible = blur < 0.98)); tBlades.forEach((o) => (o.visible = blur < 0.98));

    // 카메라(방위 고정 + 영상 전체에 걸쳐 한 방향으로 아주 조금 흐름)
    const c = camAt(pos, hs);
    const az = (AZ + lerp(-2.5, 2.5, clamp(t / 60, 0, 1))) * DEG, el = c.el * DEG;
    const fwd = vTmp.set(Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el));
    camTgt.copy(c.t);
    camPos.copy(camTgt).addScaledVector(fwd, -c.d);
    const gmin = terr.hAt(camPos.x, camPos.z) + 2.5;
    if (camPos.y < gmin) camPos.y = gmin;
    for (const cam of [camFar, camNear]) {
      cam.position.copy(camPos); cam.up.set(0, 1, 0); cam.lookAt(camPos.clone().add(fwd)); cam.fov = c.fov;
      // 대상이 화면 가로 c.ox 에 오도록 시야를 옆으로 민다(오른쪽 = 폰 자리)
      const FW = 2 * W * (1 - Math.min(c.ox, 0.5)), X = W * (1 - 2 * Math.min(c.ox, 0.5));
      cam.aspect = FW / Hh; cam.setViewOffset(FW, Hh, X, 0, W, Hh);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }
    // 점검용 기록(globalThis.__flTrace 배열이 있을 때만): 장마다 헬기·카메라 위치와 방위 — 튐·빙빙 돎을 숫자로 찾는다(tools/film/flight3d/trace.mjs)
    const TR = (globalThis as any).__flTrace; if (TR) TR.push([t, pos, m, hs.x, hs.y, hs.z, hs.head, camPos.x, camPos.y, camPos.z, camTgt.x, camTgt.y, camTgt.z]);
    sky.mesh.position.copy(camPos); U.uCam.value.copy(camPos);
    const camH = camPos.y - terr.hAt(camPos.x, camPos.z);
    camNear.near = clamp(camH * 0.02, 0.35, 8); camNear.far = 1700; camNear.updateProjectionMatrix();
    camFar.near = 1200; camFar.updateProjectionMatrix();

    // 대기 — 이번 장 카메라 높이에서: 햇빛 색·하늘 주변광·하늘 보기 표(셰이더는 점마다 다시 구한다)
    const camHA = Math.max(camPos.y, 1);
    const sc0 = atm.sunColor(camHA, sd.y);
    U.uSunCol.value.set(sc0[0] / Math.PI, sc0[1] / Math.PI, sc0[2] / Math.PI);
    const ik = `${Math.round(camHA / 100)}|${sel.toFixed(2)}`;
    if (ik !== irrKey) { irrKey = ik; irrCache = atm.skyIrradiance(camHA, [sd.x, sd.y, sd.z]); }
    const irr = irrCache;
    U.uSkyUp.value.set(...irr.up); U.uSkyDown.value.set(...irr.down);
    atm.updateSkyView(camHA, sd);

    // 해가 헬기를 비추는지 + 헬기 높이의 햇빛(three 재질: 반사 = 반사율/π × 빛 × cos)
    const vis = sunVisAt(hs.x, hs.y + 2, hs.z, sel, saz);
    const sh = atm.sunColor(Math.max(hs.y, 1), sd.y);
    const lumH = Math.max(1e-6, (sh[0] + sh[1] + sh[2]) / 3);
    sunL.color.setRGB(sh[0] / lumH, sh[1] / lumH, sh[2] / lumH);
    sunL.intensity = lumH;
    visHeliU.value = vis; visBaseU.value = sunVisAt(pad0.x, pad0.y + 2, pad0.z, sel, saz); visRidgeU.value = sunVisAt(TRAIN.x, G.ridgeElev + 2, TRAIN.z, sel, saz);
    sunL.position.copy(heliPos).addScaledVector(sd, 600); sunL.target.position.copy(heliPos);

    // 불빛(실제 단위 — 낮에는 노출에 묻히고 박명에 살아난다)
    const night = U.uNight.value, dusk = sm(1.5, -2.0, sel);
    nightMats.forEach((mm) => (mm.emissiveIntensity = (mm.name === 'window' ? LT.window : LT.hangarIn) * night));
    padLights.forEach((s, i) => (s.material.opacity = dusk * (0.92 + 0.08 * Math.sin(t * 2 + i))));
    floods.forEach((L) => (L.intensity = LT.flood * dusk));
    for (const [name, s] of Object.entries(heliLights)) {
      const base_ = name.includes('beacon') ? (Math.sin(t * 7.5 + (name.includes('top') ? 0 : 1.5)) > 0.55 ? 1 : 0.04) * (rpm > 0.05 ? 1 : 0)
        : name.includes('strobe') ? ((t * 1.1) % 1 < 0.06 ? 1 : 0) * (pos > 1.2 ? 1 : 0)
        : name.includes('landing') ? (pos > 6.2 && pos < 7.4 ? 1 : 0) * dusk
        : (rpm > 0.05 ? 1 : 0);
      s.material.opacity = base_; s.visible = base_ > 0.01;
    }
    landLight.intensity = (heliLights['L_landing']?.material.opacity || 0) * LT.landing;
    if (sockPivot) { sockPivot.rotation.y = Math.sin(t * 0.7) * 0.18; sockPivot.rotation.z = -0.08 - 0.06 * Math.sin(t * 2.1); }

    // 지형 패치 고르기·궤적
    terr.select(camPos);
    const trackHead = pos < 2 ? 0 : pathAt(m).s;
    track.uniforms.uHead.value = trackHead; track.uniforms.uCam.value.copy(camPos);
    track.uniforms.uAlpha.value = sm(2.25, 2.85, pos) * (1 - sm(4.15, 4.6, pos)) + 0.55 * sm(5.35, 5.85, pos) * (1 - sm(6.04, 6.22, pos));   // 주변 비트에서는 직행선이 주인공이라 옅게   // 높이 본 비트(비행·주변)에만
    // 하늘 환경 지도(헬기 반사·주변광) — 해 고도가 조금 바뀔 때마다
    envFrame++;
    if (!envRT || Math.abs(sel - envEl) > 0.35 || envFrame % 45 === 0) {
      const old = envRT; envRT = pmrem.fromScene(envScene, 0, 0.1, 100); scene.environment = envRT.texture; envEl = sel; old?.dispose();
    }
    // 노출: 장면의 '열쇠 빛'(하늘빛 + 대상에 닿는 햇빛 + 기지 투광)에 반쯤만 맞춘다(지수 0.72) — 해 진 뒤는 실제처럼 어둡고 불빛이 산다.
    //  비트마다 대상 = 헬기(옆면이 받는 햇빛) ↔ 땅(낮은 해의 산 비탈 평균) 비중. 흰색 맞춤은 열쇠 빛 색을 일부만 걷는다(황금빛·박명 남색은 남는다)
    const WL = [0.3, 0.2, 0.4, 1, 1, 0.5, 1, 0.3, 0.3];
    const bb = Math.min(8, Math.floor(pos)), kk2 = pos - bb, wl = WL[bb] + (WL[Math.min(8, bb + 1)] - WL[bb]) * eio(kk2);
    const sT = atm.sunColor(Math.max(c.t.y, 1), sd.y);
    const kH = 0.5 * Math.max(vis, 0.12) * (1 - wl), kL = 0.16 * wl * sm(-0.5, 4, sel);
    const fl = 0.0083 * dusk * sm(6.3, 6.9, pos);                              // 기지 착륙대 투광 조도(LT.flood 기준)
    const FLC = [1.0, 0.86, 0.68];
    const key = [0, 1, 2].map((i) => irr.up[i] * Math.PI + sh[i] * kH + sT[i] * kL + fl * FLC[i]);
    const keyLum = Math.max(1e-6, 0.2126 * key[0] + 0.7152 * key[1] + 0.0722 * key[2]);
    U.uExposure.value = 15 * Math.pow(0.54 / keyLum, 0.62) * lerp(1, 0.66, sm(0, -3, sel));   // 해 진 뒤는 눈처럼 덜 맞춘다(어둑하게)
    const wbS = lerp(0.3, 0.5, sm(0.5, -3, sel));
    for (let i = 0; i < 3; i++) wb[i] = Math.pow(keyLum / Math.max(key[i], 1e-7), wbS);
    const wbl = 0.2126 * wb[0] + 0.7152 * wb[1] + 0.0722 * wb[2]; for (let i = 0; i < 3; i++) wb[i] /= wbl;

    // 로터 원판(흐린 날개) = 짙은 날개(반사율 0.07)가 받는 빛 — 노출과 같은 단위
    if (discM || discT) { const k = 0.07 / Math.PI; for (const d_ of [discM, discT]) d_?.material.uniforms.uCol.value.setRGB(k * (irr.up[0] * Math.PI + sh[0] * vis * 0.4 + fl * FLC[0]), k * (irr.up[1] * Math.PI + sh[1] * vis * 0.4 + fl * FLC[1]), k * (irr.up[2] * Math.PI + sh[2] * vis * 0.4 + fl * FLC[2])); }

    // 1차: 먼 것(하늘·먼 산·지형 전체)
    renderer.setRenderTarget(target);
    renderer.autoClear = false;
    renderer.clear(true, true, true);
    sky.mesh.visible = true; terr.farMesh.visible = true;
    const dpass = (globalThis as any).__flPass;
    if (dpass !== 'near') renderer.render(scene, camFar);
    // 2차: 가까운 것(깊이 지우고) — 하늘·먼 산 빼고
    renderer.clearDepth();
    sky.mesh.visible = false; terr.farMesh.visible = false;
    if (dpass !== 'far') renderer.render(scene, camNear);
    renderer.autoClear = true;
    return { m, sel, saz, hs, camPos, exposure: U.uExposure.value, wb };
  }

  const proj = (p) => { vTmp2.copy(p).project(camNear); return [(vTmp2.x + 1) / 2 * W, (1 - vTmp2.y) / 2 * Hh, vTmp2.z]; };
  // 폰 지도 바탕(덮개 → 앱의 어두운 지도 색), 27.5 m 화소
  const MC = (() => {
    const w = terr.W, h = terr.H, sx = G.LW / w, sy = G.LH / h, cls = new Uint8Array(w * h);   // 덮개(13.75 m) → 지도 화소(27.5 m): 칸 가운데 값
    for (let i = 0; i < h; i++) { const row = Math.min(G.LH - 1, Math.floor((i + 0.5) * sy)) * G.LW; for (let j = 0; j < w; j++) cls[i * w + j] = G.lc[row + Math.min(G.LW - 1, Math.floor((j + 0.5) * sx))]; }
    return buildMapImage(cls, w, h, terr.X0, terr.Z0, terr.SP);
  })();
  const LAT0 = meta.center[0], LON0 = meta.center[1];
  const MY = 111132.954 - 559.822 * Math.cos(2 * LAT0 * DEG) + 1.175 * Math.cos(4 * LAT0 * DEG), MX = 111412.84 * Math.cos(LAT0 * DEG) - 93.5 * Math.cos(3 * LAT0 * DEG);
  function overlay(pos, t, st) {
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, W, Hh);
    const s = W / 1920; g2.setTransform(s, 0, 0, s, 0, 0);
    const pp = pathAt(st.m);
    const hInfo = { x: st.hs.x, z: st.hs.z, head: st.hs.head, kt: pos >= 2 ? pp.kt : 0, i: pos >= 2 ? pp.i : 0, lat: LAT0 - st.hs.z / MY, lon: LON0 + st.hs.x / MX };
    const HL = Hh / s, f = HL / 2 / Math.tan((camNear.fov * DEG) / 2);
    const projV = (x, y, z) => {
      vTmp2.set(x, y, z).applyMatrix4(camNear.matrixWorldInverse);
      const dist = -vTmp2.z, behind = dist < 1;
      vTmp2.applyMatrix4(camNear.projectionMatrix);
      return { x: ((vTmp2.x + 1) / 2) * 1920, y: ((1 - vTmp2.y) / 2) * HL, behind, dist };
    };
    drawHud(g2, { pos, proj: projV, heli: { x: st.hs.x, y: st.hs.y, z: st.hs.z, head: st.hs.head }, heliI: pos >= 2 ? pp.i : 0, R: route, hAt: terr.hAt, focal: f, xMax: phoneLayout(1920, HL).bx - 36, H: HL });
    drawPhone(g2, pos, t, { m: st.m, sKm: pos >= 1.6 ? pp.s / 1000 : 0 }, route, { W: 1920, H: HL }, MC, hInfo);
    if ((globalThis as any).__flDebug !== undefined) {   // 진단 글
      g2.fillStyle = 'rgba(0,0,0,.6)'; g2.fillRect(20, 20, 560, 150); g2.fillStyle = '#ff0'; g2.font = '20px monospace';
      const u = U; [`pos ${pos.toFixed(3)} m ${st.m.toFixed(2)} sunEl ${st.sel.toFixed(2)} az ${st.saz.toFixed(1)}`, `exp ${st.exposure.toFixed(3)} sun ${u.uSunCol.value.toArray().map((v) => v.toFixed(3)).join(',')}`,
        `skyUp ${u.uSkyUp.value.toArray().map((v) => v.toFixed(3)).join(',')}`, `cam ${st.camPos.toArray().map((v) => v.toFixed(0)).join(',')} patches ${terr.mesh.geometry.instanceCount}`].forEach((l, i) => g2.fillText(l, 30, 50 + i * 30));
    }
  }

  function dispose() {
    terr.dispose(); sky.dispose(); envSky.dispose(); atm.dispose(); trees?.dispose(); houses?.dispose(); lights.dispose(); track.dispose(); pmrem.dispose(); envRT?.dispose();
    scene.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }
  return { scene, camera: camNear, render, overlay, resize, setQuality, dispose, appMinutes, heliState, pathAt };
}
