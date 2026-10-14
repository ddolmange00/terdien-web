// H225 모델 검수 화면 — 사진과 같은 각도로 찍어 비교한다(옆·앞 3/4·뒤 3/4·위·석양).
// 묶기: npx esbuild tools/flight3d/lookdev/h225-entry.ts --bundle --format=esm --target=es2022 --outfile=tools/flight3d/lookdev/h225.js
// 렌더: node ~/.claude/skills/motion-video/scripts/render.mjs tools/flight3d/lookdev/h225.html 6 1 --stills 0,1,2,3,4,5 --size 1600x900 --workers 1 --out <dir>
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const w = window as unknown as { __ready: boolean; renderAt: (t: number) => Promise<void> };
w.__ready = false;
const W = innerWidth, Hh = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, Hh); renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fb4c8);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 80;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xcfe0f0, 0x6a6458, 0.6));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x8c8a84, roughness: 0.92 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, W / Hh, 0.1, 500);

const gltf = await new GLTFLoader().loadAsync('../../../public/films/flight3d/h225.glb');
const heli = gltf.scene;
heli.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
scene.add(heli);
const rotor = heli.getObjectByName('rotor_main');

// 시점: 사진(D-HAFT 좌현 옆, D-HTPN 앞 3/4·뒤 3/4)과 비슷한 각도
const VIEWS = [
  { p: [26, 2.2, -1.5], t: [0, 2.2, -1.8], fov: 30, sun: [8, 10, 12] },          // 좌현 옆(사진 r0154 과 같은 쪽)
  { p: [13, 3.0, 17], t: [0, 2.0, 0.5], fov: 34, sun: [10, 12, 8] },             // 앞 왼쪽 3/4 (r0059)
  { p: [-14, 3.2, -16], t: [0, 2.4, -3.5], fov: 34, sun: [-8, 10, -4] },         // 뒤 오른쪽 3/4 (r0058) — 꼬리 로터 쪽
  { p: [0.01, 34, -2.0], t: [0, 0, -2.0], fov: 38, sun: [6, 20, 6] },           // 위
  { p: [0, 2.0, 24], t: [0, 2.2, 0], fov: 26, sun: [6, 10, 14] },                // 정면
  { p: [-20, 2.4, 9], t: [0, 2.4, -1.5], fov: 32, sun: [-30, 6, -20] },          // 우현, 석양 역광
];
w.renderAt = async (t: number) => {
  const v = VIEWS[Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))];
  cam.position.set(...(v.p as [number, number, number])); cam.fov = v.fov; cam.updateProjectionMatrix(); cam.lookAt(...(v.t as [number, number, number]));
  sun.position.set(...(v.sun as [number, number, number])); sun.target.position.set(0, 0, -2);
  if (rotor) rotor.rotation.y = 0.3;
  renderer.render(scene, cam);
};
w.__ready = true;
