// 영상 렌더용 진입점 — 사이트의 실시간 재생기(src/films/algae3d/player.ts)를 그대로 묶어, 렌더러가 장마다 시각을 정해 그리게 한다.
// 대체 영상(WebGL2 없음)·포스터·공유 이미지가 실시간 장면과 똑같아진다.
// 묶기: npx esbuild tools/film/algae3d/live-entry.ts --bundle --format=esm --target=es2022 --outfile=tools/film/algae3d/live.js
// 썸네일: thumb-wide.html(16:9 포스터)·thumb-tall.html(4:5 목록 썸네일) — 덧그림·글 없이 3D 만
import { mountAlgae3d } from '../../../src/films/algae3d/player';

const w = window as unknown as { __ready: boolean; __live: unknown; renderAt: (t: number) => Promise<void>; __algaeCam?: unknown };
w.__ready = false;
// 모드(썸네일 쪽이 window.__mode 로 정한다): tall = 세로(4:5) 구도 — 물길 끝의 해와 앞쪽 드론이 같이 들어오게 · bare = 3D 만
const mode = String((window as unknown as { __mode?: string }).__mode ?? '') + location.search;
if (mode.includes('tall')) w.__algaeCam = { cx: 1, cy: 13, cz: 28, az: 9.4, el: 12, fov: 40 };
const box = document.getElementById('box') as HTMLElement;
const p = await mountAlgae3d(box, { inline: true, onLost: () => console.error('context lost') });
w.__live = p;
box.querySelectorAll<HTMLElement>('.fl-gl, .fl-2d, .fl-ov').forEach((n) => (n.style.transition = 'none'));   // 장마다 렌더 — 나타나는 전환을 건너뛴다
if (mode.includes('bare')) box.querySelectorAll<HTMLElement>('.fl-2d, .fl-ov').forEach((n) => (n.style.display = 'none'));
w.renderAt = async (t: number) => { p.seek(t); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
w.__ready = true;
